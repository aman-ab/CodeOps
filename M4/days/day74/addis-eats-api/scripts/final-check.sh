#!/usr/bin/env bash
# Run this from a fresh clone after copying and editing .env.
set -euo pipefail

npm ci
docker compose up -d redis
npm test -- --runInBand
npm run lint
npm run docs:export
node scripts/check-openapi.mjs
node scripts/check-no-secrets.mjs

if ! curl --fail --silent http://localhost:3000/docs >/dev/null; then
  echo 'Start the API in another terminal, then rerun this script for the live checks.' >&2
  exit 2
fi
npm run test:api
node scripts/authz-matrix.mjs

echo 'Final checks completed. The separate thirteen-attack record is in SECURITY.md; rerun those attacks using the course test procedure before assessment.'
