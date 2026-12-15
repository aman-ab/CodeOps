# Day 66 — WebSockets & Real-Time

This project extends the existing Day 65 Addis Eats API. It adds the Day 66 slide 28 exercise: authenticated live order updates, room-based targeting, application events, and a reconnecting browser test client.

## Added packages

```bash
npm install @nestjs/websockets @nestjs/platform-socket.io socket.io @nestjs/event-emitter eventemitter2
```

## Start

1. Keep your Day 65 `.env` file. Add `WEB_ORIGIN=http://localhost:3000` for the local test page (change it to your actual frontend origin if different).
2. Install dependencies: `npm install`.
3. Build: `npm run build`.
4. Start: `npm run start:dev`.
5. Open `http://localhost:3000/live/live.html`.

The socket namespace is `http://localhost:3000/orders`. The REST API remains under `/api/v1`.

## Test accounts

Use the existing Day 65 seed credentials from `src/users/users.seed.ts`. The main ownership test is Almaz (`almaz@example.et`) watching order 1 (hers) versus order 2 (Dawit's). The restaurant feed account is `meseret@yod.et`, assigned to restaurant 1. Use a staff account to move order 1 from `PENDING` to `PREPARING` through `PATCH /api/v1/orders/1/status`.

The browser test page takes an **accessToken**, not a refresh token. Open it in two tabs to compare who receives the event. Do not paste tokens into screenshots or commit them. For the status test, Almaz watches order 1 and staff sends `PATCH /api/v1/orders/1/status` with `{ "status": "PREPARING" }`. For the kitchen test, Meseret watches the restaurant feed while Almaz creates an order with `restaurantId: 1` and `lines: [{ "dishId": 1, "quantity": 1 }]`.

## How the implementation maps to slide 28

- `src/orders/orders.gateway.ts`: `/orders` namespace, explicit CORS, connect/disconnect logging, user and restaurant rooms, `watchOrder`, `unwatchOrder`, policy check, and room-targeted events.
- `src/auth/ws-auth.service.ts`: verifies access tokens in the handshake `auth` payload and rejects invalid or expired credentials.
- `src/orders/order-events.ts`: typed event contract and minimal payloads.
- `OrdersService`: emits application events; it does not import a gateway.
- `NotificationsService`: continues Day 65 email confirmations by listening to `order.created`.
- `starter/public/live.html`: static browser test client; on every reconnect it re-joins the current order and re-fetches state from REST.
- `docs/events.md`: event contract documentation.
- `starter/ws-matrix.md`: eight manual test scenarios.

## Important design notes

- A room name is not permission. `watchOrder` calls the existing Day 62 `OrderPolicy` before joining.
- A denied order watch returns the same `Not found` socket error for a missing order or an order the caller cannot read.
- The customer/order status event contains only `{ orderId, status, at }`; the client can fetch the rest over REST.
- The in-process event emitter is not durable and is intended for this single-instance exercise. Multi-instance deployment requires a Socket.IO Redis adapter and sticky sessions (or WebSocket-only transport).
- Socket.IO rooms are server-side. The client must re-join after reconnecting and fetch the latest REST state because events may have been missed while disconnected.

## Day 66 scope

This is the single-instance in-class exercise. The Redis adapter is documented as a scale requirement, not enabled by default; the Day 66 slides say a single instance does not need that extra complexity.
