#!/bin/sh
# Runs as root so it can fix up the bind-mounted /data directory, which Docker
# creates owned by root on the host the first time `docker compose up` runs
# there's no ./data yet. Then drops to the unprivileged `node` user for the app.
set -e
mkdir -p /data
chown -R node:node /data
exec setpriv --reuid=node --regid=node --init-groups node build/index.js
