#!/usr/bin/env bash
# Day 60 criteria 1 to 3 (+ Day 61): is every log line JSON, correlated, and free of secrets and TOKENS?
#
#   terminal 1:  npm run build && NODE_ENV=test ENABLE_DEBUG_ROUTES=true node dist/main.js 2>&1 | tee server.log
#   terminal 2:  ./check-logs.sh                 (sends 2 requests, then checks server.log)
#                SEND=0 ./check-logs.sh          (only analyse a log you already have)
cd "$(dirname "$0")" || exit 1
HOST="${HOST:-http://localhost:3000/api/v1}"
LOG="${1:-server.log}"
KEY='d60-secret-key-ABC'          # a header some clients still send: redaction must catch it
PHONE1='0912345678'
PHONE2='+251912345678'
EMAIL='almaz@example.et'
PASS='Almaz-Passw0rd!'

# Day 61: use REAL credentials, so the check proves a real token and a real password never print
LOGIN=$(curl -s -X POST "$HOST/auth/login" -H 'Content-Type: application/json' -d "{\"email\":\"$EMAIL\",\"password\":\"$PASS\"}")
TOKEN=$(printf '%s' "$LOGIN" | node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).accessToken')
REFRESH=$(printf '%s' "$LOGIN" | node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).refreshToken')

if [ "${SEND:-1}" = "1" ]; then
  # 1) a request that carries all three secrets, to a route that logs what it receives
  curl -s -o /dev/null -X POST "$HOST/debug/echo" \
    -H 'Content-Type: application/json' -H "Authorization: Bearer $TOKEN" -H "x-api-key: $KEY" \
    -H 'x-request-id: d60-echo' -d "{\"phone\":\"$PHONE1\",\"email\":\"$EMAIL\",\"password\":\"$PASS\",\"refreshToken\":\"$REFRESH\",\"note\":\"hello\"}"
  # 2) a real order from a known request id: request, service, queue and worker lines share it
  curl -s -o /dev/null -X POST "$HOST/orders" \
    -H 'Content-Type: application/json' -H "Authorization: Bearer $TOKEN" -H 'x-request-id: d60-proof' \
    -d "{\"customer\":\"Almaz Bekele\",\"area\":\"Bole\",\"restaurantId\":1,\"tipSantim\":5000,\"phone\":\"$PHONE2\",\"lines\":[{\"dishId\":1,\"quantity\":2}]}"
  sleep 2
fi

node scripts/check-logs.mjs "$LOG" d60-proof d60-echo "$TOKEN" "$REFRESH" "$PASS" "$KEY" "$PHONE1" "$PHONE2" "$EMAIL"
