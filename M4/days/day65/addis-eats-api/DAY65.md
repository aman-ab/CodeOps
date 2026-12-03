# Day 65 — Email & Notifications

This is an additive update to the Day 64 Addis Eats API. It keeps the existing authentication, authorization, API security, restaurant/dish image uploads, and order endpoints.

## What was added

- `src/common/mail/`: a `MailerService` contract, `MAILER` injection token, `ConsoleMailerService`, and an intentionally failing `BrokenMailerService`.
- `src/notifications/`: `NotificationsService` plus HTML and plain-text order-confirmation templates.
- Order creation calls `NotificationsService.orderPlaced(order)` without awaiting it. The controller does not know about mail.
- The recipient is loaded from `order.customerId` using `UsersService`; no email address is accepted from the order request body.
- The subject includes the restaurant and total, and the email contains one link back to the order in the app.
- The console mailer masks the recipient in logs and writes HTML and text previews under `./tmp/mail`.
- An in-memory idempotency set uses `order-confirmed:<orderId>` so repeated calls do not create duplicate confirmations in the running process.
- The notification service catches and logs send failures. A provider outage therefore does not fail the order request.

## Setup

```bash
npm install
npm run build
npm run start:dev
```

Set `APP_URL` in `.env` if the app is hosted somewhere other than `http://localhost:3000`.

## Test the order confirmation

1. Log in as the seeded customer and copy the access token.
2. Set `ACCESS_TOKEN` in your shell.
3. Run `starter/mail-matrix.sh` from the project root, or create an order in Postman:

`POST http://localhost:3000/api/v1/orders`

Authorization: Bearer Token. Body → raw → JSON:

```json
{
  "customer": "Almaz Bekele",
  "area": "Bole",
  "restaurantId": 1,
  "lines": [{ "dishId": 1, "quantity": 1 }]
}
```

The seeded restaurant 1 is Yod Abyssinia and dish 1 is Doro Wat. The order should return `201` even if the mailer is deliberately broken.

4. Inspect `./tmp/mail/*.html` in a browser and the matching `.txt` file.
5. Check the terminal: the email address must be masked, never fully logged.
6. To demonstrate the outage criterion, temporarily change the `MAILER` binding in `src/common/mail/mail.module.ts` from `ConsoleMailerService` to `BrokenMailerService`, restart, and place another order. Confirm the API still returns `201` and an error is logged. Restore the console binding afterwards.

## Acceptance checklist

- [ ] Rendered HTML opens and reads correctly.
- [ ] Plain text contains every key fact in the HTML: customer greeting, restaurant, line items, total, delivery area, order number, and link.
- [ ] No log line contains a full email address.
- [ ] With `BrokenMailerService`, `POST /orders` still returns `201`.
- [ ] Calling `orderPlaced` twice for the same order sends once (same key: `order-confirmed:<id>`).
- [ ] `/tmp` is ignored by Git.

## Scope and deliberate limitations

- The console implementation is for local development; it does not deliver real email.
- A real SMTP/provider implementation can replace the `MAILER` binding later without changing `NotificationsService` or the order controller.
- Idempotency is in memory for this exercise. It resets on restart; Day 68's persistent queue/job design is the appropriate production solution.
- This exercise sends transactional confirmations only. It does not add marketing email, SMS, push notifications, or a real provider integration.

## Automated checks

```bash
npm test -- --runInBand src/notifications/notifications.service.spec.ts
```

The test verifies duplicate suppression (including concurrent calls), recipient selection from the order owner, the subject content, and graceful handling of a provider failure.
