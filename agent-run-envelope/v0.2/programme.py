#!/usr/bin/env python3
"""Free-programme machinery (local): institution registration, API keys,
usage metering.

Design rules:
  - An institution registers with name / contact / sector. It is issued
    an API key ONCE; the store keeps only the SHA-256 hash of the key.
    The raw key never lands in the store, the usage ledger, or any log
    this module writes.
  - Every authenticated gateway call is metered: one line appended to
    usage-ledger.jsonl {ts, institution_id, endpoint, receipt_id,
    source}. The receipt comes from sealing the usage record at the
    APEX PSI public door (envelope.door_seal); if the door is
    unreachable the line is recorded with source "local-fallback" and
    receipt_id null — the failure is on the record, never hidden.
  - The ledger is the raw material of a "dependents" list: who is
    registered, how much they used, and the PSI receipt proving each
    counted use.
"""
import hashlib, json, pathlib, secrets, time, uuid

KEY_PREFIX = "apex-inst-"


def hash_key(raw_key: str) -> str:
    return hashlib.sha256(raw_key.encode()).hexdigest()


class ProgrammeStore:
    def __init__(self, state_dir):
        self.dir = pathlib.Path(state_dir)
        self.dir.mkdir(parents=True, exist_ok=True)
        self.institutions_path = self.dir / "institutions.json"
        self.ledger_path = self.dir / "usage-ledger.jsonl"
        if not self.institutions_path.exists():
            self._save({"institutions": {}})

    # ------------------------------------------------ institutions
    def _load(self) -> dict:
        return json.loads(self.institutions_path.read_text())

    def _save(self, data: dict):
        self.institutions_path.write_text(json.dumps(data, indent=2, sort_keys=True) + "\n")

    def register(self, name: str, contact: str, sector: str) -> dict:
        """Create an institution and its API key. Returns the record
        including the raw key — the ONLY place the raw key ever exists
        outside the caller's hands."""
        raw_key = KEY_PREFIX + secrets.token_urlsafe(24)
        inst_id = "inst-" + uuid.uuid4().hex[:12]
        data = self._load()
        data["institutions"][inst_id] = {
            "institution_id": inst_id, "name": name, "contact": contact,
            "sector": sector, "key_hash": hash_key(raw_key),
            "created_at": int(time.time())}
        self._save(data)
        return {"institution_id": inst_id, "api_key": raw_key, "name": name,
                "contact": contact, "sector": sector}

    def authenticate(self, raw_key: str):
        """Return the institution record for a raw key, or None."""
        if not raw_key:
            return None
        h = hash_key(raw_key)
        for rec in self._load()["institutions"].values():
            if secrets.compare_digest(rec["key_hash"], h):
                return rec
        return None

    def institutions(self) -> list:
        return list(self._load()["institutions"].values())

    # ------------------------------------------------ usage metering
    def meter(self, institution_id: str, endpoint: str, door_seal_fn) -> dict:
        """Append one metered use and seal it at the door.

        door_seal_fn(content_str, context_str) -> receipt dict (the
        v0.1 envelope.door_seal). Door failure is recorded, not raised.
        """
        event = {"institution_id": institution_id, "endpoint": endpoint,
                 "ts": int(time.time())}
        try:
            receipt = door_seal_fn(json.dumps(event, sort_keys=True),
                                   f"agent-run-envelope-usage:{institution_id}")
            line = {**event, "receipt_id": receipt.get("receipt_id"),
                    "source": receipt.get("source", "public-door")}
        except Exception as e:
            line = {**event, "receipt_id": None, "source": "local-fallback",
                    "error": str(e)}
        with self.ledger_path.open("a") as f:
            f.write(json.dumps(line, sort_keys=True) + "\n")
        return line

    def usage_ledger(self) -> list:
        if not self.ledger_path.exists():
            return []
        return [json.loads(l) for l in self.ledger_path.read_text().splitlines() if l.strip()]

    def usage_summary(self) -> dict:
        ledger = self.usage_ledger()
        per = {}
        for line in ledger:
            s = per.setdefault(line["institution_id"],
                               {"calls": 0, "receipt_ids": [], "local_fallback": 0})
            s["calls"] += 1
            if line.get("receipt_id"):
                s["receipt_ids"].append(line["receipt_id"])
            if line.get("source") == "local-fallback":
                s["local_fallback"] += 1
        names = {i["institution_id"]: i["name"] for i in self.institutions()}
        return {"institutions": {iid: {**s, "name": names.get(iid)}
                                 for iid, s in per.items()},
                "total_calls": len(ledger)}
