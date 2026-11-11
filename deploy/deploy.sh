#!/usr/bin/env bash
# Copy the static site to the server and (re)start the container.
# Usage: deploy/deploy.sh [ssh-host] [remote-dir]
set -euo pipefail
HOST="${1:-nwtrix-arr}"
DIR="${2:-~/kickoff}"
cd "$(dirname "$0")/.."
ssh "$HOST" "mkdir -p $DIR/site"
rsync -av --delete index.html styles.css src "$HOST:$DIR/site/"
rsync -av deploy/docker-compose.yml deploy/nginx.conf "$HOST:$DIR/"
ssh "$HOST" "cd $DIR && docker compose up -d && docker compose ps"
