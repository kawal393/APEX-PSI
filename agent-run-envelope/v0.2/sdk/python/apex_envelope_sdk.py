#!/usr/bin/env python3
"""APEX Agent Run Envelope — thin Python SDK for the local gateway service.

Local package, not published. Wraps gateway_service.py's REST routes:

    from apex_envelope_sdk import ApexEnvelopeClient
    c = ApexEnvelopeClient("http://127.0.0.1:8791")
    reg = c.register("Example Pty Ltd", "ops@example.com", "fintech")
    c = ApexEnvelopeClient("http://127.0.0.1:8791", api_key=reg["api_key"])
    env = c.create_envelope(signed_mandate)
    c.propose(env["envelope_id"], proposal)
    out = c.gate(env["envelope_id"])          # -> {"decision": ..., "envelope": ...}
    c.execute(env["envelope_id"], "x402:...") # only after ALLOW
    c.seal(env["envelope_id"])
    report = c.verify(env["envelope_id"])

Transport: python-requests when available, urllib otherwise (service
responses are small local JSON; either is fine).
"""
import json, urllib.request, urllib.error


class GatewayError(Exception):
    def __init__(self, status, body):
        super().__init__(f"gateway {status}: {body}")
        self.status = status
        self.body = body


class ApexEnvelopeClient:
    def __init__(self, base_url: str, api_key: str = None):
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key

    # ------------------------------------------------ transport
    def _request(self, method: str, path: str, payload: dict = None):
        url = self.base_url + path
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["X-Api-Key"] = self.api_key
        try:
            import requests
            r = requests.request(method, url, json=payload, headers=headers, timeout=120)
            status, text = r.status_code, r.text
        except ImportError:
            data = json.dumps(payload).encode() if payload is not None else None
            req = urllib.request.Request(url, data=data, headers=headers, method=method)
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

    def usage(self) -> dict:
        return self._request("GET", "/usage")

    # ------------------------------------------------ envelopes
    def create_envelope(self, mandate: dict) -> dict:
        return self._request("POST", "/envelopes", {"mandate": mandate})

    def propose(self, envelope_id: str, proposal: dict) -> dict:
        return self._request("POST", f"/envelopes/{envelope_id}/proposals",
                             {"proposal": proposal})

    def gate(self, envelope_id: str) -> dict:
        return self._request("POST", f"/envelopes/{envelope_id}/gate", {})

    def execute(self, envelope_id: str, settlement_ref: str, detail: str = None) -> dict:
        payload = {"settlement_ref": settlement_ref}
        if detail:
            payload["detail"] = detail
        return self._request("POST", f"/envelopes/{envelope_id}/execute", payload)

    def seal(self, envelope_id: str) -> dict:
        return self._request("POST", f"/envelopes/{envelope_id}/seal", {})

    def get_envelope(self, envelope_id: str) -> dict:
        return self._request("GET", f"/envelopes/{envelope_id}")

    def verify(self, envelope_id: str) -> dict:
        return self._request("POST", f"/envelopes/{envelope_id}/verify", {})

    def revoke(self, mandate_id: str, reason: str = "") -> dict:
        return self._request("POST", "/revocations",
                             {"mandate_id": mandate_id, "reason": reason})
