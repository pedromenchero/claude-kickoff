#!/usr/bin/env bash
# Ship the static site to the server and (re)start the stack.
# Usage: deploy/deploy.sh [ssh-host] [remote-dir]
set -euo pipefail
HOST="${1:-nwtrix-arr}"
DIR="${2:-kickoff-stack}"   # relative to the remote home
cd "$(dirname "$0")/.."

ssh "$HOST" "mkdir -p $DIR/site"
rsync -a --delete index.html styles.css src "$HOST:$DIR/site/"
rsync -a deploy/docker-compose.yml deploy/Caddyfile deploy/.env.example "$HOST:$DIR/"

if ! ssh "$HOST" "test -s $DIR/.env"; then
  echo "Files copied. Now create $DIR/.env on $HOST from .env.example (add the tunnel token), then run this again."
  exit 1
fi
ssh "$HOST" "cd $DIR && docker compose up -d && docker compose ps && curl -fsS -o /dev/null -w 'local check: HTTP %{http_code}\n' http://127.0.0.1:8282/"
