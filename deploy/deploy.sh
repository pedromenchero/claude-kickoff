#!/usr/bin/env bash
# Ship the static site to the server and (re)start the stack.
# Usage: deploy/deploy.sh [ssh-host] [remote-dir]
set -euo pipefail
HOST="${1:-nwtrix-arr}"
DIR="${2:-kickoff-stack}"   # relative to the remote home
cd "$(dirname "$0")/.."

# Build a stamped copy: index.html names every file with ?v=<version> so no browser runs stale files.
BUILD="$(mktemp -d)"; trap 'rm -rf "$BUILD"' EXIT
VERSION="$(git rev-parse --short HEAD)$(git diff --quiet HEAD -- index.html styles.css sw.js src fonts || echo "-$(date +%s)")"
rsync -a --delete index.html styles.css sw.js src fonts "$BUILD/"
node deploy/stamp.mjs "$BUILD" "$VERSION"

ssh "$HOST" "mkdir -p $DIR/site"
rsync -a --delete "$BUILD/" "$HOST:$DIR/site/"
rsync -a deploy/docker-compose.yml deploy/Caddyfile deploy/.env.example "$HOST:$DIR/"

if ! ssh "$HOST" "test -s $DIR/.env"; then
  echo "Files copied. Now create $DIR/.env on $HOST from .env.example (add the tunnel token), then run this again."
  exit 1
fi
# up -d starts or updates the stack; restart caddy so a changed Caddyfile is always picked up.
ssh "$HOST" "cd $DIR && docker compose up -d --wait && docker compose restart caddy >/dev/null && docker compose ps"
# Smoke check: the page must come back as HTML (catches wrong content types).
ssh "$HOST" "for i in 1 2 3 4 5; do t=\$(curl -fsS -o /dev/null -w '%{http_code} %{content_type}' http://127.0.0.1:8282/ 2>/dev/null) && break; sleep 1; done; echo \"local check: \$t\"; case \"\$t\" in '200 text/html'*) ;; *) exit 1;; esac"
