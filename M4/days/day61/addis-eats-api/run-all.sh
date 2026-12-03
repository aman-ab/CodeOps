#!/usr/bin/env bash
# Posts every bad request and compares the status code with what is expected.
# Usage:  ./run-all.sh          (server on localhost:3000)
#         HOST=http://localhost:3000/api/v1 ./run-all.sh
cd "$(dirname "$0")" || exit 1
HOST="${HOST:-http://localhost:3000/api/v1}"
BODY="$(mktemp)"; pass=0; fail=0

# Day 61: /orders needs a token. Log in as the seeded customer once and send it on every call.
TOKEN=$(curl -s -X POST "$HOST/auth/login" -H 'Content-Type: application/json' \
  -d '{"email":"almaz@example.et","password":"Almaz-Passw0rd!"}' \
  | node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).accessToken' 2>/dev/null)
if [ -z "$TOKEN" ] || [ "$TOKEN" = "undefined" ]; then echo "could not log in as almaz@example.et: is the server running with JWT secrets set?"; exit 1; fi
AUTH="Authorization: Bearer $TOKEN"
have_jq=0; command -v jq >/dev/null 2>&1 && have_jq=1

run() {   # run <label> <expected> <method> <path> [json-file]
  local label="$1" expected="$2" method="$3" path="$4" file="${5:-}" code shape="-"
  if [ -n "$file" ]; then
    code=$(curl -s -o "$BODY" -w '%{http_code}' -X "$method" "$HOST$path" \
           -H 'Content-Type: application/json' -H "$AUTH" -d @"bad-requests/$file")
  else
    code=$(curl -s -o "$BODY" -w '%{http_code}' -X "$method" "$HOST$path" -H "$AUTH")
  fi
  # criterion 2 and 3: failures must carry the SAME five fields and never a stack trace
  if [ "$have_jq" = 1 ] && [ "$expected" -ge 400 ]; then
    if jq -e 'has("statusCode") and has("message") and has("path") and has("timestamp") and has("requestId")' \
         "$BODY" >/dev/null 2>&1 && ! grep -q "    at " "$BODY"; then shape="5 fields"; else shape="BAD SHAPE"; fi
  fi
  if [ "$code" = "$expected" ] && [ "$shape" != "BAD SHAPE" ]; then pass=$((pass+1)); mark="PASS"; else fail=$((fail+1)); mark="FAIL"; fi
  printf '%-4s %-26s want %s got %s  [%s]\n' "$mark" "$label" "$expected" "$code" "$shape"
  if [ "$have_jq" = 1 ]; then jq -c '.message // .' "$BODY" 2>/dev/null | sed 's/^/       /'; else sed 's/^/       /' "$BODY"; echo; fi
}

echo "== sanity: a valid order =="
run "00 valid order"            201 POST  /orders 00-valid-order.json
echo "== the twelve bad requests =="
run "01 bad phone"              400 POST  /orders 01-bad-phone.json
run "02 fractional tip"         400 POST  /orders 02-fractional-tip.json
run "03 negative tip"           400 POST  /orders 03-negative-tip.json
run "04 empty lines"            400 POST  /orders 04-empty-lines.json
run "05 line missing dishId"    400 POST  /orders 05-line-missing-dish.json
run "06 extra field isAdmin"    400 POST  /orders 06-extra-field.json
run "07 bad area"               400 POST  /orders 07-bad-area.json
run "08 tip without phone"      400 POST  /orders 08-tip-without-phone.json
run "09 unknown restaurant"     404 POST  /orders 09-unknown-restaurant.json
run "10 closed restaurant"      409 POST  /orders 10-closed-restaurant.json
run "11 dish not on menu"       422 POST  /orders 11-dish-not-on-menu.json
run "12 delivered -> pending"   409 PATCH /orders/6/status 12-illegal-transition.json
echo "== extras =="
run "13 missing order"          404 GET   /orders/99999
run "14 id is not a number"     400 GET   /orders/boom
run "15 duplicate restaurant"   409 POST  /restaurants 15-duplicate-restaurant.json
run "16 forced TypeError (needs ENABLE_DEBUG_ROUTES=true)" 500 GET /debug/boom
AUTH="X-No-Token: 1"   # Day 61: the same calls WITHOUT a token
run "17 /orders with no token"  401 GET   /orders
run "18 /restaurants is public" 200 GET   /restaurants

echo; echo "passed: $pass   failed: $fail"
rm -f "$BODY"
[ "$fail" -eq 0 ]
