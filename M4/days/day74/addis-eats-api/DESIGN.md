# Addis Eats API — Design

## 1. Purpose and scope

Addis Eats is a NestJS modular-monolith backend for a food-delivery application. It exposes a versioned REST API, authenticated WebSocket updates, and Redis-backed background jobs. This document describes the implementation in this repository, not a future target architecture.

The current scope includes customer registration and authentication, restaurant and dish catalogues, order creation and status changes, resource-level authorization, image uploads, support-message triage, notifications, and operational diagnostics.

## 2. Data model

```mermaid
erDiagram
    USER ||--o{ ORDER : places
    USER o|--o{ ORDER : delivers
    USER ||--o| RESTAURANT : manages
    RESTAURANT ||--o{ DISH : offers
    RESTAURANT ||--o{ ORDER : receives
    ORDER ||--|{ ORDER_LINE : contains
    DISH ||--o{ ORDER_LINE : referenced_by

    USER { int id string email string passwordHash string roles }
    RESTAURANT { int id string name string area boolean isOpen }
    DISH { int id int restaurantId string name int priceSantim boolean available }
    ORDER { int id int customerId int courierId int restaurantId string status int totalSantim }
    ORDER_LINE { int dishId int quantity int unitPriceSantim }
}
```

### Data rules

- Users have one or more roles; restaurant users are linked to one restaurant ID.
- An order belongs to the authenticated customer, not to an owner ID supplied in the request body.
- An order contains one or more lines. Each line stores `unitPriceSantim` at order creation, preserving the historical price.
- `totalSantim` is calculated by the server from captured line prices, quantities and an optional tip.
- Every dish on an order must belong to the selected restaurant and be available.
- Order transitions are defined centrally in `OrdersService.TRANSITIONS`; terminal states cannot be reopened.
- The current repository adapters are in-memory Maps. These are intentionally not described as durable storage.

## 3. API contract

The REST base path is `http://localhost:3000/api/v1`. Swagger UI is available at `/docs` outside production; the generated JSON is available at `/docs-json`.

| Method | Route | Access | Success |
|---|---|---|---:|
| POST | `/auth/register` | Public; creates customer role only | 201 |
| POST | `/auth/login` | Public | 200 |
| POST | `/auth/refresh` | Public; single-use refresh token | 200 |
| GET | `/auth/me` | Authenticated | 200 |
| POST | `/auth/logout` | Authenticated | 204 |
| GET | `/restaurants` | Public | 200 |
| GET | `/restaurants/:id` | Public | 200 |
| GET | `/restaurants/:id/dishes` | Public | 200 |
| GET | `/restaurants/:id/dishes/:dishId` | Public | 200 |
| POST | `/restaurants` | Staff | 201 |
| POST | `/restaurants/:id/image` | Restaurant owner or staff | 200 |
| GET | `/dishes` | Public | 200 |
| GET | `/dishes/:id` | Public | 200 |
| PATCH | `/dishes/:id` | Owning restaurant or staff | 200 |
| POST | `/dishes/:id/image` | Owning restaurant or staff | 200 |
| GET | `/orders` | Authenticated; filtered by order policy | 200 |
| GET | `/orders/:id` | Customer owner, assigned courier or staff | 200 |
| POST | `/orders` | Customer or staff | 201 |
| PATCH | `/orders/:id/status` | Assigned courier or staff, subject to transition rules | 200 |
| DELETE | `/orders/:id` | Customer owner (pending only) or staff | 204 |
| GET | `/restaurants/:restaurantId/orders` | Authenticated; filtered by order policy | 200 |
| POST | `/support-messages` | Public | 201 |
| GET | `/support-messages` | Staff | 200 |

### Development-only routes

`DebugController` is excluded from Swagger and protected by `DebugEnabledGuard`. It contains deliberate diagnostics (`boom`, `slow`, `block`, `sweep-orphans`, and `echo`). These are not normal public API features and must remain disabled in production.

### Out of scope

- Real payment processing or payment-provider integration.
- Durable database persistence and migrations.
- `GET /orders/:id/receipt` and account deletion endpoints.

## 4. Architecture

The application is a NestJS modular monolith. Controllers handle HTTP transport and DTO binding; services own business rules; repository interfaces/tokens isolate storage adapters.

```mermaid
flowchart TD
    CLIENT[REST clients / Postman] --> GUARDS[Global auth and role guards]
    GUARDS --> CONTROLLERS[Controllers and DTO validation]
    CONTROLLERS --> SERVICES[Feature services]
    SERVICES --> REPOS[Repository tokens]
    REPOS --> MEMORY[In-memory repository adapters]
    SERVICES --> EVENTS[EventEmitter2]
    EVENTS --> SOCKETS[OrdersGateway]
    EVENTS --> LISTENER[NotificationsListener]
    LISTENER --> QUEUE[BullMQ / Redis]
    QUEUE --> WORKER[JobsProcessor]
    WORKER --> MAIL[Mail preview / mail adapter]
```

### Modules

| Module | Responsibility |
|---|---|
| `AppModule` | Global configuration, event emitter, logging, guards, interceptors and feature-module composition |
| `AuthModule` / `UsersModule` | Registration, JWTs, refresh rotation, WebSocket auth and development users |
| `RestaurantsModule` / `DishesModule` | Public catalogues, restaurant ownership, dish policies and image uploads |
| `OrdersModule` | Order creation, pricing snapshots, status transitions, order policies and WebSocket gateway |
| `NotificationsModule` | Order confirmation and status-notification event consumers |
| `JobsModule` | BullMQ queue and Redis connection |
| `SupportMessagesModule` | Support intake and AI triage event listener |
| `MaintenanceModule` | Scheduled and on-demand orphan cleanup |
| `PaymentsModule` | Reserved module boundary; no live payment processing is exposed |
| `DebugModule` | Development-only diagnostic endpoints |

### Realtime and jobs

The Socket.IO namespace is `/orders`. Authenticated restaurant users join `restaurant:{restaurantId}`. A client may join `order:{orderId}` only after the same order-read policy used by HTTP permits access.

- `dish.updated` is emitted only to `restaurant:{restaurantId}`.
- `order.status.changed` is sent to `order:{orderId}` and independently consumed by `NotificationsListener` to enqueue a notification.
- Order confirmation is queued after `order.created`.
- Queue payloads carry identifiers and the correlation ID, not complete order records. The worker loads the current order when it processes a job.

## 5. Cross-cutting concerns

### Authentication and authorization

JWT access tokens are checked by the global `JwtAuthGuard`; `RolesGuard` enforces role metadata. `DishPolicyGuard` and `OrderPolicyGuard` enforce resource-specific rules. A stranger's order is deliberately returned as `404` so its existence is not disclosed.

### Validation and errors

`EdgeValidationPipe` and DTO validators reject unknown or malformed input. `AllExceptionsFilter` returns a consistent error shape with status, message, path, timestamp and request ID. Unexpected 5xx responses do not expose stack traces to clients.

### Logging and request tracking

Pino writes structured records. `RequestIdMiddleware` creates or validates the `x-request-id` and places it in AsyncLocalStorage. The logging mixin writes the same value as `reqId` on request-scoped records. The HTTP interceptor logs request arrival and outcome without logging request bodies, headers, query values or response bodies.

Order confirmation jobs copy `reqId` into the BullMQ job data. The worker includes it in the completion/failure record, allowing the original HTTP request to be followed across the queue boundary. Redaction covers authorization/API-key/cookie headers, passwords, tokens and hashes, phone numbers, and email addresses. The debug echo route intentionally exercises redaction and is disabled in production.

### Rate limiting and timeouts

The login middleware allows five attempts per IP in a 60-second window and responds with `429` plus `Retry-After` after the limit. The current counter is process-local, not a distributed rate limiter. `TimeoutInterceptor` bounds request duration.

### Background work

BullMQ uses Redis. The notifications queue handles order confirmations, order-status notifications, support-message triage and orphan cleanup. Retry behavior is configured in `JobsModule`; completed and failed jobs are logged with their job identifiers and, when originating from an HTTP request, the propagated `reqId`.

### Configuration and static files

`ConfigModule` validates the JWT secrets and token lifetimes. Some settings are still read directly from `process.env`; this remains documented in `GAPS.md`. HTTP CORS is restricted to the configured `WEB_ORIGIN` in `main.ts`; the WebSocket gateway applies the same origin setting. Development test assets are served under `/live`; uploaded images are served under `/static`.

## 6. Technical decisions

1. **Integer santim:** avoids floating-point currency calculations; clients send and receive whole santim.
2. **404 for concealed resources:** avoids revealing another customer's order or another restaurant's dish.
3. **Repository abstraction:** separates business services from the current in-memory storage implementation.
4. **BullMQ for asynchronous work:** notifications and triage run outside the request-response path and can retry.
5. **Payment boundary:** payment-provider integration is intentionally deferred rather than represented as a working feature.
6. **Development seed accounts:** predictable local accounts make authorization and demonstration repeatable; they are not production credentials.

## 7. Known divergences

No known design-to-code divergences remain open in this section. Deferred scope and verification tasks are listed in the root [GAPS.md](GAPS.md); they are not silently presented as implemented features.
