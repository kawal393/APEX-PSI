"""Offline unit tests for the gateway wiring (the wall).

The gateway client is faked: no network, no service. The properties
under test are the enforcement properties:

- ALLOW: the wrapped executor runs exactly once, after the gate.
- DENY: the wrapped executor NEVER runs; the denial envelope is sealed.
- Callback handler: DENY raises GateDeniedError at on_tool_start (so
  LangChain never executes the tool); ALLOW + on_tool_end completes
  and seals the envelope.
"""

import json
import uuid

import pytest

from langchain_apex_psi.gated import (
    EnvelopeGateCallbackHandler,
    GateDeniedError,
    GatedActionTool,
)

MANDATE = {"mandate_id": "mdt-test-0001", "principal": "Test Principal",
           "max_amount": 5000, "currency": "AUD"}


class FakeGateway:
    """Records every call; gate decision is configurable."""

    def __init__(self, decision="ALLOW", code="WITHIN_MANDATE"):
        self.decision = decision
        self.code = code
        self.calls = []
        self._n = 0

    def create_envelope(self, mandate):
        self._n += 1
        env_id = f"env-fake-{self._n}"
        self.calls.append(("create_envelope", env_id))
        return {"envelope_id": env_id}

    def propose(self, envelope_id, proposal):
        self.calls.append(("propose", envelope_id, proposal["amount"]))
        return {}

    def gate(self, envelope_id):
        self.calls.append(("gate", envelope_id))
        return {"decision": {"decision": self.decision, "code": self.code,
                             "reasons": ["fake"]}}

    def execute(self, envelope_id, settlement_ref, detail=None):
        self.calls.append(("execute", envelope_id))
        return {}

    def seal(self, envelope_id):
        self.calls.append(("seal", envelope_id))
        return {"receipts": [{"receipt_id": "APEX-NTR-FAKE"}]}


def make_tool(fake, executed):
    tool = GatedActionTool(
        gateway_url="http://127.0.0.1:0", api_key="k", mandate=MANDATE,
        executor=lambda req: executed.append(req) or "done",
    )
    tool._client = fake          # swap the real client for the fake
    return tool


def test_gated_tool_allow_executes_once_after_gate():
    fake, executed = FakeGateway("ALLOW"), []
    out = json.loads(make_tool(fake, executed)._run("supplier-a", 3200))
    assert out["executed"] is True and out["result"] == "done"
    assert len(executed) == 1 and executed[0]["amount"] == 3200
    kinds = [c[0] for c in fake.calls]
    assert kinds == ["create_envelope", "propose", "gate", "execute", "seal"]


def test_gated_tool_deny_never_executes_and_seals_denial():
    fake, executed = FakeGateway("DENY", "AMOUNT_OVER_LIMIT"), []
    out = json.loads(make_tool(fake, executed)._run("supplier-a", 7500))
    assert out["executed"] is False
    assert out["decision"]["code"] == "AMOUNT_OVER_LIMIT"
    assert executed == []                      # the wall held
    kinds = [c[0] for c in fake.calls]
    assert kinds == ["create_envelope", "propose", "gate", "seal"]


def test_callback_deny_raises_before_tool_would_run():
    fake = FakeGateway("DENY", "AMOUNT_OVER_LIMIT")
    handler = EnvelopeGateCallbackHandler(fake, MANDATE)
    with pytest.raises(GateDeniedError) as exc:
        handler.on_tool_start(
            {"name": "buy"}, json.dumps({"counterparty": "supplier-a",
                                         "amount": 7500, "currency": "AUD"}),
            run_id=uuid.uuid4())
    assert exc.value.decision["code"] == "AMOUNT_OVER_LIMIT"
    assert [c[0] for c in fake.calls] == ["create_envelope", "propose", "gate", "seal"]


def test_callback_allow_completes_and_seals_on_tool_end():
    fake = FakeGateway("ALLOW")
    handler = EnvelopeGateCallbackHandler(fake, MANDATE)
    run_id = uuid.uuid4()
    handler.on_tool_start(
        {"name": "buy"}, json.dumps({"counterparty": "supplier-a",
                                     "amount": 100, "currency": "AUD"}),
        run_id=run_id)
    handler.on_tool_end("bought", run_id=run_id)
    assert [c[0] for c in fake.calls] == [
        "create_envelope", "propose", "gate", "execute", "seal"]
