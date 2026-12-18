# Run this from a fresh clone after copying and editing .env.
$ErrorActionPreference = 'Stop'

npm ci
if ($LASTEXITCODE -ne 0) { throw 'npm ci failed' }
docker compose up -d redis
if ($LASTEXITCODE -ne 0) { throw 'Redis did not start' }
npm test -- --runInBand
if ($LASTEXITCODE -ne 0) { throw 'Unit tests failed' }
npm run lint
if ($LASTEXITCODE -ne 0) { throw 'Lint failed' }
npm run docs:export
if ($LASTEXITCODE -ne 0) { throw 'OpenAPI export failed' }
node scripts/check-openapi.mjs
if ($LASTEXITCODE -ne 0) { throw 'OpenAPI check failed' }
node scripts/check-no-secrets.mjs
if ($LASTEXITCODE -ne 0) { throw 'Secret scan failed' }

try { Invoke-WebRequest -Uri 'http://localhost:3000/docs' -UseBasicParsing | Out-Null }
catch { throw 'Start the API in another terminal, then rerun this script for the live checks.' }
npm run test:api
if ($LASTEXITCODE -ne 0) { throw 'Newman API collection failed' }
node scripts/authz-matrix.mjs
if ($LASTEXITCODE -ne 0) { throw 'Authorization matrix failed' }

Write-Host 'Final checks completed. Review SECURITY.md and rerun the Day 73 attack procedure before assessment.'
