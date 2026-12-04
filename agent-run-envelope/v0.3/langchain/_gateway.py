"""Minimal stdlib client for the Agent Run Envelope gateway service.

The gateway (agent-run-envelope v0.3 `gateway_service3.py`) is the
enforcement point for agent actions: a signed mandate is checked by a
fail-closed policy gate BEFORE an action executes, and both ALLOW and
DENY outcomes are sealed into the APEX PSI ledger as envelope stages.

Routes used here (all but register require the institution API key):

- POST /institutions/register     — register, get an API key (shown once)
- POST /principals                — register a principal's public key
- POST /envelopes                 — open an envelope on a signed mandate
- POST /envelopes/{id}/proposals  — submit the proposed action
- POST /envelopes/{id}/gate       — run the policy gate -> decision
- POST /envelopes/{id}/execute    — record action + settlement + outcome
- POST /envelopes/{id}/seal       — seal every stage at the public door
- GET  /envelopes/{id}            — fetch the envelope
- POST /metering/flush            — flush batched usage metering
- GET  /usage                     — usage summary + reconciliation
"""

import json
import urllib.request
import urllib.error


class GatewayError(Exception):
    def __init__(self, status, body):
        super().__init__(f"gateway {status}: {body}")
        self.status = status
        self.body = body


class GatewayClient:
    def __init__(self, base_url: str, api_key: str = None):
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key

    def _request(self, method: str, path: str, payload: dict = None):
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["X-Api-Key"] = self.api_key
        data = json.dumps(payload).encode() if payload is not None else None
        req = urllib.request.Request(self.base_url + path, data=data,
                                     headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=120) as resp:
                status, text = resp.status, resp.read().decode()
        except urllib.error.HTTPError as e:
            status, text = e.code, e.read().decode()
        try:
            body = json.loads(text)
        except Exception:
            body = {"raw": text}
        if status >= 400:
            raise GatewayError(status, body)
        return body

    # ------------------------------------------------ programme
    def register(self, name: str, contact: str, sector: str) -> dict:
        return self._request("POST", "/institutions/register",
                             {"name": name, "contact": contact, "sector": sector})

    def register_principal(self, principal: str, public_key_b64: str,
                           kid: str = None) -> dict:
        payload = {"principal": principal, "public_key": public_key_b64}
        if kid:
            payload["kid"] = kid
        return self._request("POST", "/principals", payload)

    def usage(self) -> dict:
        return self._request("GET", "/usage")

    def flush_metering(self) -> dict:
        return self._request("POST", "/metering/flush", {})

    # ------------------------------------------------ envelopes
    def create_envelope(self, mandate: dict) -> dict:
        return self._request("POST", "/envelopes", {"mandate": mandate})

    def propose(self, envelope_id: str, proposal: dict) -> dict:
        return self._request("POST", f"/envelopes/{envelope_id}/proposals",
                             {"proposal": proposal})

    def gate(self, envelope_id: str) -> dict:
        return self._request("POST", f"/envelopes/{envelope_id}/gate", {})

    def execute(self, envelope_id: str, settlement_ref: str,
                detail: str = None) -> dict:
        payload = {"settlement_ref": settlement_ref}
        if detail:
            payload["detail"] = detail
        return self._request("POST", f"/envelopes/{envelope_id}/execute", payload)

    def seal(self, envelope_id: str) -> dict:
        return self._request("POST", f"/envelopes/{envelope_id}/seal", {})

    def get_envelope(self, envelope_id: str) -> dict:
        return self._request("GET", f"/envelopes/{envelope_id}")
