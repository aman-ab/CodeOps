#!/usr/bin/env bash
# Day 68 verification matrix. Run from the project root after Redis and the API are running.
set -euo pipefail
BASE="${BASE_URL:-http://localhost:3000/api/v1}"
TOKEN="${ACCESS_TOKEN:-}"

printf '\n1. Blocking route (event-loop p99 should spike):\n'
curl -sS "$BASE/debug/block?ms=3000"; echo

printf '\n2. Queue a support triage job (response should be PENDING):\n'
curl -sS -X POST "$BASE/support-messages" -H 'Content-Type: application/json' -d '{"message":"My delivery is late and has not arrived."}'; echo

printf '\n3. Enqueue the orphan sweep (debug routes must be enabled):\n'
curl -sS -X POST "$BASE/debug/sweep-orphans"; echo

printf '\n5. Place an order with your authenticated requests.http request.\n'
printf '6. Temporarily switch MAILER to BrokenMailerService and place another order to watch five attempts.\n'
printf '7. Stop/restart the API during backoff to prove the Redis job remains queued.\n'
printf '8. Enqueue a duplicate with the same deterministic jobId and confirm only one notification preview is generated.\n'
