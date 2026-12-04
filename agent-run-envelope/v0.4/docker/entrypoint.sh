#!/bin/sh
# Firebreak v0.4 container entrypoint.
#
# Starts the protected system first, then the gateway in the
# foreground. Secrets handling:
#   - The protected-system credential is read from the file
#     $FIREBREAK_STATE_DIR/protected-credential.txt. On first run
#     it is created from $APEX_PROTECTED_CREDENTIAL if that env var
#     is set, otherwise generated randomly. It is NEVER printed.
#   - The operator key file is created on first run if absent and
#     then persists in the state volume — the gateway refuses to
#     start if the signed registries do not verify against it, so
#     the state volume must be protected like a key.
set -e

STATE="${FIREBREAK_STATE_DIR:-/app/state}"
PPORT="${PROTECTED_PORT:-8796}"
GPORT="${GATEWAY_PORT:-8797}"
mkdir -p "$STATE/protected" "$STATE/gateway"

CRED_FILE="$STATE/protected-credential.txt"
if [ ! -f "$CRED_FILE" ]; then
  if [ -n "$APEX_PROTECTED_CREDENTIAL" ]; then
    printf '%s' "$APEX_PROTECTED_CREDENTIAL" > "$CRED_FILE"
  else
    head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' > "$CRED_FILE"
    echo "entrypoint: generated a random protected-system credential" \
         "in the state volume (set APEX_PROTECTED_CREDENTIAL to supply your own)"
  fi
  chmod 600 "$CRED_FILE"
fi

KEYS_FILE="$STATE/operator-keys.json"
if [ ! -f "$KEYS_FILE" ]; then
  KEYS_FILE="$KEYS_FILE" python3 - <<'PY'
import base64, json, os, sys
sys.path.insert(0, "/app/v0.2")
import envelope2 as E2
seed, pub = E2.generate_keypair()
doc = {"operator": {"seed_hex": seed.hex(),
                    "public_key": base64.b64encode(pub).decode(),
                    "kid": E2.kid_for(pub)}}
with open(os.environ["KEYS_FILE"], "w") as f:
    f.write(json.dumps(doc, indent=2) + "\n")
print("entrypoint: generated a first-run operator key in the state volume; "
      "back it up — losing it means the signed registries cannot be re-signed")
PY
  chmod 600 "$KEYS_FILE"
fi

python3 /app/v0.4/protected_payments.py \
  --port "$PPORT" \
  --credential-file "$CRED_FILE" \
  --state-dir "$STATE/protected" &

# wait for the protected system before starting the gateway
i=0
while [ $i -lt 50 ]; do
  if python3 -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:$PPORT/health', timeout=2)" 2>/dev/null; then
    break
  fi
  i=$((i + 1))
  sleep 0.2
done

exec python3 /app/v0.4/gateway_service4.py \
  --port "$GPORT" \
  --state-dir "$STATE/gateway" \
  --operator-keys "$KEYS_FILE" \
  --protected-url "http://127.0.0.1:$PPORT" \
  --protected-credential-file "$CRED_FILE"
