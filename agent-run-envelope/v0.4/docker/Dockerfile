# Firebreak v0.4 — private deployment image.
#
# Build context is the agent-run-envelope/ directory (the gateway
# imports the v0.1/v0.2/v0.3 packages as siblings of v0.4/), e.g.:
#   docker build -f v0.4/docker/Dockerfile -t firebreak-gateway:0.4 .
# or simply use docker-compose.yml in this directory, which sets
# the context correctly.
#
# The image contains NO secrets. The protected-system credential
# and the operator key are created/supplied at first run by
# entrypoint.sh and live only in the state volume — see README.md.
FROM python:3.12-slim

# The only third-party dependency: the gateway's server-to-server
# client for the protected system (protected_payments.py) uses
# `requests`. Everything else is the Python standard library.
RUN pip install --no-cache-dir requests==2.32.3

WORKDIR /app
COPY . /app

ENV FIREBREAK_STATE_DIR=/app/state \
    PROTECTED_PORT=8796 \
    GATEWAY_PORT=8797

RUN chmod +x /app/v0.4/docker/entrypoint.sh \
    && mkdir -p /app/state

# Both services bind 127.0.0.1 by design (see README.md): the pack
# is meant to run with host networking, or behind a reverse proxy
# the operator controls.
EXPOSE 8796 8797

ENTRYPOINT ["/app/v0.4/docker/entrypoint.sh"]
