# Firebreak v0.4 — private deployment pack

Run the Firebreak gateway on your own machine or server. The
gateway is the **only** route to the protected system behind it:
agents talk to the gateway, the gateway decides — **ALLOW, DENY or
REQUIRE_APPROVAL** — before anything executes, and every decision
and state is sealed into an APEX PSI envelope.

## What runs

One container, two processes (started by `entrypoint.sh`):

| Process | Port | What it is |
|---|---|---|
| `gateway_service4.py` | 8797 | The Firebreak gateway: mandates, gate decisions, signed approvals, one-time authorisations, execution, sealing, verification |
| `protected_payments.py` | 8796 | A **fake** protected payments system, standing in for your real backend so the pack runs end to end out of the box |

Both bind `127.0.0.1` in code — deliberately. The compose file
uses host networking so those loopback ports are reachable on the
host and nowhere else by default.

## Run it

```bash
cd agent-run-envelope/v0.4/docker
docker compose up --build
curl http://127.0.0.1:8797/health
# {"ok": true, "service": "firebreak-gateway", "version": "0.4"}
```

Then register an institution and work through the API (every route
except `/health` and `/institutions/register` needs the
`X-Api-Key` returned at registration):

```bash
curl -X POST http://127.0.0.1:8797/institutions/register \
  -H 'Content-Type: application/json' \
  -d '{"name": "Example Pty Ltd", "contact": "dev@example.com", "sector": "finance"}'
```

`../demo_firebreak.py` drives this exact API end to end (ALLOW →
settled, DENY with the executor never running, REQUIRE_APPROVAL →
signed approval → executed) and is the fastest way to see the
shapes of the requests.

## Secrets — where keys and credentials come from

**No secret is in this repository or in the image.** Everything is
created or supplied at first run, and lives only in the
`firebreak-state` volume:

| Secret | Source | Notes |
|---|---|---|
| Protected-system credential | `$APEX_PROTECTED_CREDENTIAL` if set (see `.env.example`), else generated randomly on first run | Stored at `state/protected-credential.txt` (mode 600). Known only to the gateway process and the protected system |
| Operator key (signs the principal/revocation registries) | Generated on first run into `state/operator-keys.json` | Back it up. The gateway refuses to start if the signed registries do not verify against this key; losing it means re-creating the registries |
| Institution API keys | Issued by `POST /institutions/register` | One per institution; this is the only credential an integrating system (or agent framework) ever holds |

**The protected-system credential never leaves the gateway.** It
is not returned in any API response, never written into an
envelope, and never given to agents. The protected system refuses
any call that does not present it (HTTP 401) — an agent that tries
to bypass the gateway and call the protected system directly gets
nothing executed. Protect the state volume like a key: it holds
the operator key, the credential, the signed registries and every
envelope.

Environment variables (all optional):

| Variable | Default | Purpose |
|---|---|---|
| `APEX_PROTECTED_CREDENTIAL` | *(generated)* | Supply your own protected-system credential instead of a generated one |
| `FIREBREAK_STATE_DIR` | `/app/state` | Where state is written inside the container |
| `PROTECTED_PORT` | `8796` | Protected system port |
| `GATEWAY_PORT` | `8797` | Gateway port |

## Replacing the fake protected system with a real one

`protected_payments.py` is a simulation. A real deployment points
the gateway at your own backend instead:

1. Your backend must accept `POST /execute` only with the shared
   credential in the `X-Gateway-Credential` header, and refuse
   everything else — the gateway-only rule is enforced by the
   protected side, not by politeness.
2. Run the gateway without the bundled protected process (start
   from `gateway_service4.py`'s flags: `--protected-url`,
   `--protected-credential-file`) and give it your backend's URL
   and the credential file.

## Boundaries of this pack — read before production

- **Loopback only, no TLS.** The services bind `127.0.0.1`. For a
  server deployment, terminate TLS in a reverse proxy you control
  in front of port 8797 and keep 8796 unreachable from anywhere
  but the gateway host.
- **Settlement here is simulated.** The fake protected system
  reports settlement inside its own process; live settlement
  (x402) remains a stub in v0.4 and envelope states say so.
- **Sealing uses the public APEX PSI door.** Envelope stages are
  sealed at the public door (with a local fallback receipt if the
  door is unreachable — verification reports which source each
  receipt came from).
