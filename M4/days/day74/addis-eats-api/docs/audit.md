# Repository Audit — Day 74

## Inventory

This repository is a NestJS modular monolith. `AppModule` composes authentication, users, restaurants, dishes, orders, payments boundary, support messages, notifications, BullMQ jobs, maintenance and debug modules. Shared guards, policies, DTOs, filters, interceptors, middleware, storage and logging live under `src/common`.

## Runtime boundaries

- HTTP requests pass through request-ID middleware, global JWT/role guards, validation, logging and timeout interceptors, then feature controllers and services.
- User, restaurant, dish and order repositories are currently in-memory adapters.
- `EventEmitter2` fans order and dish events to the WebSocket gateway and notification listener.
- `NotificationsListener` adds order-status jobs to BullMQ; `JobsProcessor` loads current records and processes notifications.
- Redis is the queue backend and is started by `docker compose up -d redis`.
- Swagger is mounted outside production. `openapi.json` is the committed contract snapshot and can be regenerated from source with `npm run docs:export`.

## Verification boundary

Static checks completed: TypeScript syntax transpilation for 139 source files reported zero syntax diagnostics; `scripts/check-openapi.mjs` passed for 23 operations and the documented request-field examples; JavaScript, shell and JSON syntax checks passed. Dependency installation timed out in the available build environment (Node 22.16.0 here is also below the declared minimum), so this package does not claim that a full Nest build, Jest, Newman, Redis integration or the two-browser WebSocket demonstration passed here. Run `scripts/final-check.ps1` on the target Windows machine after preserving/copying `.env` and starting the API in a separate terminal.

## Known deferred work

See the root `GAPS.md`. In particular, the in-memory repositories are not durable, some environment variables remain direct `process.env` reads, and the silent README test and timed demo rehearsal require a second person and local execution.
