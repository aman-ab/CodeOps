#!/usr/bin/env bash
# Run from the project root after starting the API and exporting a valid JWT.
# Usage: TOKEN='...' ./starter/upload-matrix.sh
set -euo pipefail
BASE="${BASE_URL:-http://localhost:3000/api/v1}"
TOKEN="${TOKEN:?Set TOKEN to a staff access token}"
CUSTOMER_TOKEN="${CUSTOMER_TOKEN:?Set CUSTOMER_TOKEN to a customer access token}"
FIXTURES="$(cd "$(dirname "$0")/fixtures" && pwd)"
run() { local label="$1" expected="$2"; shift 2; local code; code=$(curl -sS -o /tmp/addis-upload-response.json -w '%{http_code}' "$@"); printf '%-28s expected=%s actual=%s\n' "$label" "$expected" "$code"; cat /tmp/addis-upload-response.json; printf '\n'; }
# IDs 1 and 1 are seeded restaurant/dish records. Restaurant token must own restaurant 1,
# or use the staff token. Add an Authorization header for the allowed requests.
run 'valid restaurant JPEG' 200 -X POST "$BASE/restaurants/1/image" -H "Authorization: Bearer $TOKEN" -F "file=@$FIXTURES/valid.jpg;type=image/jpeg"
run 'valid dish PNG' 200 -X POST "$BASE/dishes/1/image" -H "Authorization: Bearer $TOKEN" -F "file=@$FIXTURES/valid.png;type=image/png"
run 'missing file' 422 -X POST "$BASE/restaurants/1/image" -H "Authorization: Bearer $TOKEN"
run 'oversize image (3 MB)' 413 -X POST "$BASE/restaurants/1/image" -H "Authorization: Bearer $TOKEN" -F "file=@$FIXTURES/large.jpg;type=image/jpeg"
run 'PDF renamed jpg' 422 -X POST "$BASE/restaurants/1/image" -H "Authorization: Bearer $TOKEN" -F "file=@$FIXTURES/fake-pdf.jpg;type=image/jpeg"
run 'PHP renamed jpg' 422 -X POST "$BASE/restaurants/1/image" -H "Authorization: Bearer $TOKEN" -F "file=@$FIXTURES/shell.php.jpg;type=image/jpeg"
run 'no authorization' 401 -X POST "$BASE/restaurants/1/image" -F "file=@$FIXTURES/valid.jpg;type=image/jpeg"
run 'customer cannot upload' 403 -X POST "$BASE/restaurants/1/image" -H "Authorization: Bearer $CUSTOMER_TOKEN" -F "file=@$FIXTURES/valid.jpg;type=image/jpeg"
run 'replace restaurant image' 200 -X POST "$BASE/restaurants/1/image" -H "Authorization: Bearer $TOKEN" -F "file=@$FIXTURES/valid.png;type=image/png"
