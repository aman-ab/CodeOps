# Day 73 — Real-time Events and Background Jobs

## Event flow

### Dish updates

`DishesService.update()` saves the dish, then emits `dish.updated` with:

```ts
{
  dishId: number;
  restaurantId: number;
  priceSantim: number;
  available: boolean;
}
```

`OrdersGateway` forwards that event only to `restaurant:{restaurantId}`. Image replacement is intentionally not treated as a menu-price/availability update event.

### Order status changes

`OrdersService.updateStatus()` saves the transition, then emits `order.status.changed` with:

```ts
{
  orderId: number;
  from: OrderStatus;
  to: OrderStatus;
  customerId: number;
  courierId?: number;
}
```

Two independent consumers handle the same event:

1. `OrdersGateway` forwards the payload to `order:{orderId}`.
2. `NotificationsListener` queues an `order-status` job using `order-status:{orderId}:{to}` as its deterministic job ID.

The worker loads the current order from `OrdersService` when the job runs and asks `NotificationsService` to send the customer a status email. The event and queue job carry identifiers and transition data, not a serialized order.

## Local manual room test

1. Start Redis with `docker compose -f docker-compose.day68.yml up -d redis`.
2. Start the API with `npm run start:dev`.
3. Open `http://localhost:3000/live/live.html` in two separate browser tabs.
4. Connect one tab using `meseret@yod.et` / `Meseret-Passw0rd!` (Yod, restaurant 1) and the other using `kategna@addis-eats.et` / `Kategna-Passw0rd!` (Kategna, restaurant 2). Log in through `/api/v1/auth/login` and paste each access token into its own tab. Both clients connect to the `/orders` namespace.
5. Update a dish belonging to Yod through the authenticated `PATCH /api/v1/dishes/:id` endpoint.
6. Confirm that only the Yod tab receives `dish.updated`. The Kategna tab must receive nothing.
7. Connect a customer tab and join an order with the `watchOrder` message. Change that order's status through the authorized API route.
8. Confirm that the watching order tab receives `order.status` and that an `order-status` job is added to BullMQ.

Use the actual seeded restaurant IDs and credentials from `README.md` / `src/users/users.seed.ts`; do not expose production credentials in screenshots or logs.
