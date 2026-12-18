# Addis Eats API

A NestJS REST API for a food-delivery application in Addis Ababa. The capstone demonstrates JWT authentication, role and resource policies, restaurant and dish menus, order workflows, image validation, WebSocket room updates, Pino logging, BullMQ jobs, support-message triage, and OpenAPI documentation.

> **Storage note:** users, restaurants, dishes and orders currently use in-memory repositories. Data is reseeded when the API starts and changes are not durable across restarts. This is a learning capstone, not a production deployment.

## Requirements

- Node.js **22.22.3+**, **24.15.0+**, or **26.0.0+** (the supported versions declared by the current Nest toolchain dependencies).
- npm 10 or newer.
- Docker Desktop with Docker Compose (Redis is used by BullMQ).
- Git.

## Run locally (Windows PowerShell)

```powershell
# From the repository root
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

If you already have a working `.env`, keep it; do not overwrite it. Otherwise, create it from `.env.example`. Generate two different secrets and paste them into `.env`. Keep `WEB_ORIGIN` set to the exact frontend origin you use (the local default is `http://localhost:3000`):

```powershell
node -e "const c=require('crypto'); console.log('JWT_ACCESS_SECRET='+c.randomBytes(48).toString('base64url')); console.log('JWT_REFRESH_SECRET='+c.randomBytes(48).toString('base64url'))"
```

Start Redis, then the API:

```powershell
docker compose up -d redis
npm run start:dev
```

The API listens at `http://localhost:3000`. Seed users are created automatically during application startup in non-production environments; restaurant, dish and order seed records are loaded by their in-memory repositories. There is **no separate `npm run seed` command** in this project.

## Development accounts

These accounts are for local demonstrations only. Never reuse their passwords in a shared environment.

| Email | Role / ownership | Development password |
|---|---|---|
| `staff@addis-eats.et` | Staff | `Staff-Passw0rd!` |
| `almaz@example.et` | Customer (user 2) | `Almaz-Passw0rd!` |
| `dawit@example.et` | Customer (user 3) | `Dawit-Passw0rd!` |
| `abebe@addis-eats.et` | Courier | `Abebe-Passw0rd!` |
| `meseret@yod.et` | Restaurant 1 — Yod Abyssinia | `Meseret-Passw0rd!` |
| `kategna@addis-eats.et` | Restaurant 2 — Kategna | `Kategna-Passw0rd!` |

## Verify and test

Run these from the repository root:

```powershell
npm run build
npm test -- --runInBand
npm run lint
```

With the API running and Redis available, run the saved Postman collection through Newman:

```powershell
npm run test:api
```

The collection and local environment template are in `postman/`. Review its variables before running it. The HTML report is written to `reports/api-tests.html`. A successful build does not imply that every live integration test has passed; record the actual output from your machine. From a fresh Git clone, `scripts/final-check.ps1` runs the local build, tests, OpenAPI check, secret scan and live API checks (keep the API running in another terminal for the final part).

With Redis running, export the generated OpenAPI contract (the Nest application is booted in export-only mode):

```powershell
npm run docs:export
node scripts/check-openapi.mjs
```

The export command is Windows-compatible and updates the committed `openapi.json` from the running Nest application in export-only mode.

## API documentation and live updates

- Swagger UI: `http://localhost:3000/docs` (not mounted when `NODE_ENV=production`).
- OpenAPI JSON: `http://localhost:3000/docs-json` in development.
- Development WebSocket client: `http://localhost:3000/live/live.html`.
- REST base path: `/api/v1`.
- WebSocket namespace: `/orders`.

The WebSocket test page accepts an **access token**, not a refresh token. Open it in two browser tabs to verify restaurant-room isolation or enter an order ID to watch an order.

## Useful project documents

- [DESIGN.md](DESIGN.md) — data model, API contract, architecture and decisions.
- [GAPS.md](GAPS.md) — honest deferred work and verification still required.
- [SECURITY.md](SECURITY.md) — Day 73 security verification record.
- [AUDIT.md](AUDIT.md) — repository inventory and integration notes.
- [demo.md](demo.md) — eight-step capstone demonstration script.
- [docs/events.md](docs/events.md) and [docs/DAY73-REALTIME.md](docs/DAY73-REALTIME.md) — event and WebSocket behavior.

## Key design decisions

- Another customer's order is concealed with `404`, rather than disclosing its existence with `403`.
- Money is represented as integer santim (for example, `32000` means `320.00 ETB`).
- Order lines capture the unit price when the order is placed.
- Global guards, interceptors and exception handling are registered through Nest dependency injection.
- BullMQ keeps notification and triage work outside the HTTP request path.
- Payment processing and durable database storage are not implemented in this module; see [GAPS.md](GAPS.md).
