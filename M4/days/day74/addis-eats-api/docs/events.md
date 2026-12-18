# Addis Eats real-time event contract (Day 73)

Socket.IO namespace: `/orders`  
Development test client: `GET /live/live.html`

## Client → server

| Event | Payload | Result |
|---|---|---|
| `watchOrder` | `{ "orderId": 4821 }` | Checks `OrderPolicy.can(user, "read", order)` before joining `order:{id}`. A successful acknowledgement is `{ event: "watching", data: { orderId } }`. Denials return `WsException("Not found")` without confirming order existence. |
| `unwatchOrder` | `{ "orderId": 4821 }` | Leaves `order:{id}` and acknowledges `{ event: "unwatched", data: { orderId } }`. |

## Server → client

| Event | Room | Payload | When it fires |
|---|---|---|---|
| `order.status` | `order:{orderId}` | `{ orderId, from, to, customerId, courierId? }` | After a valid status transition is saved. Only clients authorized to watch the order join this room. |
| `order.created` | `restaurant:{restaurantId}` | `{ orderId, restaurantId, at }` | After an order is saved, for the restaurant's kitchen feed. |
| `dish.updated` | `restaurant:{restaurantId}` | `{ dishId, restaurantId, priceSantim, available }` | After a dish name, price, or availability update is saved. Image replacement does not emit this event. |

## Background notification flow

`order.status.changed` has two independent consumers:

1. `OrdersGateway` sends the status event to `order:{orderId}`.
2. `NotificationsListener` queues `order-status` with `{ orderId, to, reqId? }` and deterministic job ID `order-status:{orderId}:{to}`. The optional `reqId` is copied from the originating HTTP request for log correlation.

The worker loads the order fresh by ID and sends a customer status email. Neither `OrdersService` nor the event payload depends on a gateway or queue.

## Connection rules

- Connect to the `/orders` namespace and send the access token in Socket.IO's handshake `auth` payload: `io(url, { auth: { token: accessToken } })`.
- Never put a token in the URL query string.
- Invalid, missing, forged, or expired access tokens are disconnected immediately.
- On connect, the authenticated socket joins `user:{id}`. A restaurant account also joins `restaurant:{restaurantId}`.
- Order rooms are joined only after the `watchOrder` policy check; clients should emit `unwatchOrder` when leaving an order screen.
- On every reconnect, re-join the order currently displayed and re-fetch it from `GET /api/v1/orders/:id`. REST remains the source of truth; socket events are hints that it changed.

## Scale note

This project runs as one API instance and uses the in-process event emitter. If deployed to multiple instances, use a Socket.IO Redis adapter and configure sticky sessions (or WebSocket-only transport) at the load balancer. The in-process event emitter is not a durable queue.
