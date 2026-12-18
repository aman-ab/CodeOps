# Day 66 WebSocket test matrix

Use the local API, two browser tabs, and the seeded test accounts. Never test against a production server.

| # | Scenario | How to test | Expected behaviour |
|---|---|---|---|
| 1 | Authenticated customer watches own order | Log in as Almaz (`almaz@example.et`) and watch order `1` | Socket connects; `watchOrder` acknowledges `watching`; the tab receives `order.status` when order 1 changes. |
| 2 | Missing token | Connect without `auth.token` | Server closes the socket immediately. |
| 3 | Invalid or expired token | Connect with a malformed or expired access token | Server closes the socket immediately. |
| 4 | Customer tries stranger's order | Almaz watches order `2` (owned by Dawit) | `exception` event with `Not found`; socket does not join `order:2`. |
| 5 | Other account receives nothing | Open Almaz watching order 1; change order 1 status | Almaz receives the event. A separate client watching an unrelated order receives nothing. |
| 6 | Restaurant kitchen room | Log in as `meseret@yod.et` (restaurant 1) and connect | Socket joins `restaurant:1`; a new order for restaurant 1 emits `order.created` only to that room. |
| 7 | Reconnection and catch-up | Disconnect network or restart the API, then reconnect | Socket.IO reconnects; client re-joins watched order and GETs current order state from REST. |
| 8 | Service decoupling | Inspect `orders.service.ts` | It emits application events and imports no gateway or Socket.IO class. |

## Seed data for ownership check

- Almaz is user id 2. Odd seeded order ids belong to Almaz.
- Dawit is user id 3. Even seeded order ids belong to Dawit.
- Staff may update any order status within the state machine. Abebe (courier id 4) may update only assigned orders and permitted forward transitions.
- Restaurant user `meseret@yod.et` belongs to restaurant id 1.
