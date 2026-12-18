# Addis Eats API — Remaining Gaps

This file is the single current list of deferred work and verification that has not yet been demonstrated. Items remain here until evidence supports closing them.

| Priority | Gap | Current evidence | Next action |
|---|---|---|---|
| P1 | Order creation does not enforce dish availability | `DishesService` exposes `available`, but `OrdersService.create()` currently validates restaurant ownership without checking that every selected dish is available. | Reject unavailable dishes during order creation and add a regression test before treating availability as an ordering rule. |
| P1 | Data is not durable | Users, restaurants, dishes and orders use in-memory Map repositories; restarts reset changes. | Add database-backed adapters and migrations in the database module. |
| P1 | Environment configuration is partly scattered | `main.ts` (upload directory), `OrdersGateway` and debug configuration still read selected values from `process.env`. | Move remaining values into validated `ConfigService` configuration. |
| P2 | No standalone persistent seed command | Development users are seeded during app startup; restaurant, dish and order seeds are loaded by in-memory repositories. | Add an idempotent database seed command when persistence exists. |
| P2 | Standalone thirteen-attack runner is not packaged | `SECURITY.md` records the owner-confirmed Day 73 run, but this archive does not contain the `scripts/attack.sh` runner referenced by the Day 74 slide. | Re-run the thirteen checks using the course procedure and package the exact runner before claiming the final-check script is fully automated. |
| P2 | Full API collection result is not verified in this hand-off | The Newman JSON collection (41 requests, 6 `pm.test` blocks) and `npm run test:api` script are present, but this package was not run against a live local API here; it is not yet the 89-assertion suite described in the Day 74 slide. | Run `npm run test:api` with Redis and the API running; record the actual assertion count and result. |
| P2 | Clean-clone verification is pending | This hand-off could not complete `npm ci` in its build environment; no clean-clone green result is claimed. | Run the final-check script from a fresh clone on the target Node version. |
| P2 | Human README and demo rehearsals are pending | Documentation and `demo.md` are prepared, but a classmate has not yet followed the README silently and the demo has not been timed twice. | Ask another person to follow README without help; rehearse `demo.md` twice and record the second duration. |

## Deliberately out of scope

- Real payment processing.
- Database persistence until the next data module.
- Receipt retrieval and user-account deletion.

Do not remove a row because it is inconvenient. Close it only after the stated verification has actually happened.
