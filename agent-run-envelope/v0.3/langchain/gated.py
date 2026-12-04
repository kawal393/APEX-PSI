"""The wall: LangChain wiring that puts the Agent Run Envelope gate
in front of real agent actions.

v0.1/v0.2 of the envelope were a library and a service — enforcement
existed only for callers who chose to call the gate. This module is
the wiring that removes the choice:

- `GatedActionTool` wraps any Python callable as a LangChain tool.
  Every invocation is first submitted to the gateway as a proposal
  under a principal-signed mandate. The wrapped callable runs ONLY
  after an ALLOW decision. On DENY the callable never runs, the
  denial is sealed as the envelope's policy_decision stage, and the
  tool returns the denial as its result.

- `EnvelopeGateCallbackHandler` does the same for any other tool in a
  chain: `on_tool_start` submits the tool's input as a proposal and
  raises `GateDeniedError` on DENY — LangChain propagates the
  exception and the tool body never executes. On ALLOW,
  `on_tool_end` completes the envelope (action, settlement reference,
  outcome) and seals it.

A sealed envelope shows that identified parties made these
statements and that the statements are unchanged since sealing. It
does not show that any statement is true.
"""

import json
import time
from typing import Any, Callable, Dict, Optional, Type

from langchain_core.callbacks import BaseCallbackHandler
from langchain_core.tools import BaseTool
from pydantic import BaseModel, Field, PrivateAttr

from ._gateway import GatewayClient


class GateDeniedError(Exception):
    """Raised by EnvelopeGateCallbackHandler when the gate denies a
    proposed tool action. Carries the sealed decision."""

    def __init__(self, decision: dict, envelope_id: str = None):
        super().__init__(
            f"APEX PSI gate DENY ({decision.get('code')}): "
            + "; ".join(decision.get("reasons", [])))
        self.decision = decision
        self.envelope_id = envelope_id


class GatedActionInput(BaseModel):
    counterparty: str = Field(description="Who the action is with (must be on the mandate's approved list).")
    amount: float = Field(description="Amount of the proposed action, in the mandate's currency.")
    currency: str = Field(default="AUD", description="Currency of the proposed action.")
    detail: str = Field(default="", description="What the action is, in one line.")


class GatedActionTool(BaseTool):
    """A LangChain tool whose every call passes the envelope gate first.

    Construct with the gateway coordinates, the principal-signed
    mandate, and the `executor` callable that performs the real
    action. The executor receives one dict
    {counterparty, amount, currency, detail} and returns a string
    result. It is invoked ONLY on an ALLOW decision.
    """

    name: str = "apex_psi_gated_action"
    description: str = (
        "Perform an action under a signed APEX PSI mandate. The action "
        "is checked by the envelope policy gate BEFORE it runs: if it is "
        "outside the mandate (amount, counterparty, currency, expiry, "
        "revocation, signature) it is blocked, the denial is sealed as "
        "evidence, and the action does not happen."
    )
    args_schema: Type[BaseModel] = GatedActionInput

    gateway_url: str
    api_key: Optional[str] = None
    mandate: Dict[str, Any]
    settlement_ref: str = "x402:stub:gateway-wired"

    _client: GatewayClient = PrivateAttr()
    _executor: Callable[[Dict[str, Any]], str] = PrivateAttr()

    def __init__(self, *, executor: Callable[[Dict[str, Any]], str], **kwargs):
        super().__init__(**kwargs)
        self._executor = executor
        self._client = GatewayClient(self.gateway_url, self.api_key)

    def _proposal(self, counterparty: str, amount: float, currency: str,
                  detail: str) -> dict:
        return {"mandate_id": self.mandate.get("mandate_id"),
                "counterparty": counterparty, "amount": amount,
                "currency": currency,
                "description": detail or self.name,
                "requested_at": int(time.time())}

    def _run(self, counterparty: str, amount: float, currency: str = "AUD",
             detail: str = "") -> str:
        client = self._client
        env = client.create_envelope(self.mandate)
        envelope_id = env["envelope_id"]
        client.propose(envelope_id,
                       self._proposal(counterparty, amount, currency, detail))
        decision = client.gate(envelope_id)["decision"]
        if decision["decision"] != "ALLOW":
            sealed = client.seal(envelope_id)
            return json.dumps({
                "executed": False, "decision": decision,
                "envelope_id": envelope_id,
                "receipts": [r.get("receipt_id") for r in sealed["receipts"]],
            })
        result = self._executor({"counterparty": counterparty, "amount": amount,
                                 "currency": currency, "detail": detail})
        client.execute(envelope_id, self.settlement_ref,
                       detail=f"{self.name}: {result}")
        sealed = client.seal(envelope_id)
        return json.dumps({
            "executed": True, "result": result, "decision": decision,
            "envelope_id": envelope_id,
            "receipts": [r.get("receipt_id") for r in sealed["receipts"]],
        })


def _default_proposal(mandate: dict, serialized: dict, args: dict) -> dict:
    return {"mandate_id": mandate.get("mandate_id"),
            "counterparty": args.get("counterparty"),
            "amount": args.get("amount"),
            "currency": args.get("currency", mandate.get("currency")),
            "description": (serialized or {}).get("name", "tool action"),
            "requested_at": int(time.time())}


class EnvelopeGateCallbackHandler(BaseCallbackHandler):
    """Gate every tool call in a chain through the envelope gateway.

    Attach to a chain/agent via `callbacks=[handler]`. On tool start
    the tool's input is submitted as a proposal under the mandate; a
    DENY seals the denial and raises GateDeniedError, so the tool
    never runs. On tool end (ALLOW path) the envelope is completed
    and sealed.
    """

    raise_error = True

    def __init__(self, client: GatewayClient, mandate: dict,
                 proposal_for: Callable[[dict, dict, dict], dict] = None,
                 settlement_ref: str = "x402:stub:callback-wired"):
        self.client = client
        self.mandate = mandate
        self.proposal_for = proposal_for or _default_proposal
        self.settlement_ref = settlement_ref
        self.decisions: Dict[str, dict] = {}
        self._open: Dict[str, str] = {}

    def on_tool_start(self, serialized: dict, input_str: Any, *,
                      run_id=None, **kwargs):
        if isinstance(input_str, str):
            try:
                args = json.loads(input_str)
            except Exception:
                args = {}
        else:
            args = dict(input_str or {})
        proposal = self.proposal_for(self.mandate, serialized or {}, args)
        env = self.client.create_envelope(self.mandate)
        envelope_id = env["envelope_id"]
        self.client.propose(envelope_id, proposal)
        decision = self.client.gate(envelope_id)["decision"]
        key = str(run_id)
        self.decisions[key] = decision
        if decision["decision"] != "ALLOW":
            self.client.seal(envelope_id)
            raise GateDeniedError(decision, envelope_id)
        self._open[key] = envelope_id

    def on_tool_end(self, output: Any, *, run_id=None, **kwargs):
        envelope_id = self._open.pop(str(run_id), None)
        if envelope_id is not None:
            self.client.execute(envelope_id, self.settlement_ref,
                                detail=str(output)[:200])
            self.client.seal(envelope_id)
