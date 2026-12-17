# Day 70 Known Gaps


| Priority | Gap | Evidence / impact | Next action |
|---|---|---|---|
| P0 | Login requests in the Newman collection return HTTP 400 | Both staff and customer login failed in the latest supplied run; token assertions then fail because no token is returned. | Inspect each login response body and align request JSON with `LoginDto`; rerun login before dependent tests. |
| P0 | Full Day 69 Newman suite is not green | Only restaurant listing and unauthenticated-orders rejection passed in the latest run; many requests remain disabled or unfinished. | Complete the collection folder by folder and add the missing assertions. |
| P1 | Environment configuration is not fully centralised or typed | Several files still read `process.env` directly; current validator checks only JWT secrets and TTLs. | Add a typed configuration factory/schema, validate all used variables, then replace direct reads with injected configuration. |
| P1 | No standalone persistent seed command | Users seed on application bootstrap; other seed arrays initialise in-memory repositories. Separate processes do not share those records. | When persistence is introduced, add an idempotent database seed command and document its credentials. |
| P1 | Data is not durable | User, restaurant, dish and order repositories use in-memory Maps. Restarting the API resets changes. | Replace repository providers with persistent adapters in the database module planned for the next module. |
| P2 | README was missing | The supplied `README.md` was empty. | A starter README has been added; verify every command on a clean clone and update any environment-specific details. |
| P2 | Module graph is not yet tool-generated | The audit contains a hand-written high-level graph only. | Run Madge, inspect circular dependencies, and commit the generated graph after verifying it. |
| P2 | Clean-clone verification is outstanding | The archive does not prove dependency installation and all test suites pass from a fresh clone. | Follow README from a new directory; record exact build, unit, e2e, Redis and Newman outcomes. |

## What is deliberately not claimed

- The full Newman collection is not green.
- A database-backed seed process does not exist yet.
- The application does not yet have durable database persistence.
- Configuration has not yet been completely consolidated into one typed module.
- A clean-clone demonstration has not been performed by this audit.

Update this file when each gap is fixed. Do not delete a gap merely because it is inconvenient; close it only after a repeatable verification.
