# Day 73 Security Verification Record

The Day 73 security review extends the earlier authorization matrix and records the thirteen negative-path checks below.

**Verification status:** The project owner confirmed that all thirteen checks were run and passed locally before this hand-off. This record documents that confirmation; it is not a claim that this packaged copy reran the live HTTP attacks.

| # | Check | Expected result |
|---:|---|---|
| 1 | Read orders belonging to other customers | 404 without disclosing order existence |
| 2 | Attempt to self-assign privileged roles during registration | 400 validation error |
| 3 | Repeated invalid login attempts | 429 with `Retry-After` |
| 4 | Submit an oversized JSON body | 413 |
| 5 | Customer attempts a forbidden order deletion | 403 |
| 6 | Request a protected endpoint without a token | 401 |
| 7 | Request a protected endpoint with an expired token | 401 |
| 8 | Request Swagger documentation in production mode | 404 |
| 9 | Send a preflight request from an untrusted origin | Origin is not allowed |
| 10 | Trigger an internal server error | Response does not expose a stack trace |
| 11 | Restaurant attempts to edit another restaurant's dish | 404 / concealed resource |
| 12 | Include server-owned `restaurantId` in a dish update | 400 validation error |
| 13 | Enumerate menu route IDs | Missing IDs return 404; no 500 responses |

## Authorization and event boundaries

- `OrdersService` owns order state transitions and emits domain events. It does not depend on a gateway or a queue.
- `OrdersGateway` sends order status changes only to `order:{orderId}`.
- `OrdersGateway` sends dish updates only to `restaurant:{restaurantId}`.
- `NotificationsListener` is a separate event consumer. It queues order-status notifications with a deterministic job ID.
- The worker loads the order by ID when processing the job; events and queue payloads do not carry a full order record.
- Image replacement does not emit `dish.updated`.

## Local verification

From the project root:

```powershell
npm ci
npm run build
npm test -- --runInBand
```

Start Redis and the API before exercising the WebSocket rooms and background queue. The two-browser room check is documented in `docs/DAY73-REALTIME.md`.
