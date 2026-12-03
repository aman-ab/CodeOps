#!/usr/bin/env bash
set -euo pipefail

# Run from the project root after setting ACCESS_TOKEN to a customer access token.
# This script uses the seeded open restaurant 1 (Yod Abyssinia) and dish 1 (Doro Wat).
: "${ACCESS_TOKEN:?Set ACCESS_TOKEN to a customer access token first}"
BASE_URL="${BASE_URL:-http://localhost:3000/api/v1}"

printf '\n1) Place an order; expect HTTP 201.\n'
curl -i -X POST "$BASE_URL/orders" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"customer":"Almaz Bekele","area":"Bole","restaurantId":1,"lines":[{"dishId":1,"quantity":1}]}'

printf '\n2) Check the Nest terminal: the mail recipient must be masked (e.g. alm***@example.et).\n'
printf '\n3) Open the newest HTML file in ./tmp/mail in a browser.\n'
printf '\n4) Open the matching .txt file and confirm it contains the same facts as the HTML.\n'
printf '\n5) Temporarily bind MAILER to BrokenMailerService, restart, repeat the POST: it must still return HTTP 201.\n'
printf '\n6) Restore ConsoleMailerService; call NotificationsService.orderPlaced twice for the same Order in a unit test or debugger: only one mail preview should be created.\n'
