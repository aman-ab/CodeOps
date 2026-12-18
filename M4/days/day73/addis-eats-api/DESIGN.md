# Backend Capstone — Design

## 1. Purpose and Scope

This document describes the design and architecture of the Addis Eats backend API.

The purpose of this document is to explain how the existing backend is structured, how its main components communicate, what data it manages, and what rules the system must enforce.

The design covers:

- The main data entities and their relationships.
- The API endpoints, authentication requirements, and response statuses.
- The backend architecture and module structure.
- Cross-cutting concerns such as validation, authorization, error handling, and configuration.
- Important technical decisions and known differences between the current implementation and the intended design.

This document describes the system as it currently exists. Any missing features or differences from the intended design will be documented as known divergences.
## 2. Data Model

The Addis Eats API has the following main entities and relationships:

```mermaid
erDiagram
    USER ||--o{ ORDER : places
    USER o|--o{ ORDER : delivers
    USER ||--o| RESTAURANT : owns
    RESTAURANT ||--o{ DISH : contains
    RESTAURANT ||--o{ ORDER : receives
    ORDER ||--|{ ORDER_LINE : contains
    DISH ||--o{ ORDER_LINE : references
    USER ||--o{ SUPPORT_MESSAGE : sends

    USER {
        int id
        string email
        string passwordHash
        string role
    }

    RESTAURANT {
        int id
        string name
    }

    DISH {
        int id
        int restaurantId
        string name
        int priceSantim
    }

    ORDER {
        int id
        int customerId
        int courierId
        int restaurantId
        string status
        int totalSantim
    }

    ORDER_LINE {
        int id
        int orderId
        int dishId
        int quantity
        int unitPriceSantim
    }

    SUPPORT_MESSAGE {
        int id
        int userId
        string message
    }
```

### 2.1 Entity Relationships

- A user can place many orders as a customer.
- A user can deliver many orders as a courier.
- A restaurant account owns a restaurant.
- A restaurant can contain many dishes and receive many orders.
- An order contains one or more order lines.
- Each order line references a dish and stores the unit price captured when the order was placed.
- A user can send many support messages.

The courier relationship is optional because an order can exist before a courier is assigned.

### 2.2 Important Data Rules

- Order quantities must be at least one.
- An order must contain at least one item.
- The order total must match the sum of its items.
- Every dish in an order must belong to the selected restaurant.
- Order status must follow the six transitions defined in `TRANSITIONS` in `OrdersService`.
- User email addresses must be unique.
- Historical order prices should be captured when the order is placed, rather than calculated from a dish's changing current price.
### 2.3 Invariants and Enforcement

| Invariant | Intended enforcement point |
|---|---|
| An order must contain at least one line. | CreateOrderDto — `@ArrayMinSize(1)` |
| Every order quantity must be at least 1. | OrderLineDto — `@Min(1)` |
| The order total must equal the sum of each line's captured unit price multiplied by quantity, plus tip. | OrdersService — order creation |
| Every dish must belong to the selected restaurant. | OrdersService — order creation |
| Order status must follow valid transitions. | OrdersService — `updateStatus()` |
| A cancelled order must never become delivered. | OrdersService — status transition rules |
| User email addresses must be unique. | UsersService — registration |

**Implementation note:** These are the intended enforcement locations. They must be checked against the actual source code. Any missing enforcement will be recorded as a known divergence. Database constraints should provide additional protection when persistent database storage is introduced.
## 3. API Contract

The API uses the global prefix `/api/v1`. The following table records the main routes and their expected behavior.

| Route | Method | Authentication | Success | Refuses with |
|---|---|---|---|---|
| `/auth/register` | POST | Public | 201 UserDto | 400, 409, 429 |
| `/auth/login` | POST | Public | 200 TokenPair | 401, 429 |
| `/auth/refresh` | POST | Public | 200 TokenPair | 401, 429 |
| `/auth/me` | GET | Any user | 200 UserDto | 401 |
| `/restaurants` | GET | Public | 200 Page | — |
| `/restaurants/:id` | GET | Public | 200 RestaurantDto | 404 |
| `/restaurants/:id/image` | POST | Restaurant, staff | 201 RestaurantDto | 401, 403, 413, 422 |
| `/orders` | POST | Customer | 201 OrderDto | 400, 401, 404, 409 |
| `/orders` | GET | Any user | 200 Page | 401 |
| `/orders/:id` | GET | Read policy | 200 OrderDto | 401, 404 |
| `/orders/:id` | DELETE | Cancel policy | 204 | 401, 404, 409 |
| `/orders/:id/status` | PATCH | Update-status policy | 200 OrderDto | 401, 404, 409 |
| `/support-messages` | POST | Any user | 201 MessageDto | 400, 401 |

### 3.1 Planned and Out-of-Scope Endpoints

The three Day 72 endpoints are implemented in the current source:

| Route | Purpose | Current implementation |
|---|---|---|
| `GET /restaurants/:id/dishes` | Display a restaurant menu | `RestaurantsController.findDishes()` returns `Page<Dish>`. |
| `PATCH /dishes/:id` | Update dish details or price | `DishesController.update()` uses `DishPolicyGuard` and `DishPolicy`. |
| `POST /auth/logout` | Log out and clear the refresh token | `AuthController.logout()` calls `AuthService.logout()`, which clears the stored refresh hash. |

The following remain outside the current scope:

| Route | Purpose | Decision |
|---|---|---|
| `GET /orders/:id/receipt` | Retrieve an order receipt | Out of scope |
| Payment endpoints | Process customer payments | Out of scope |
| `DELETE /users/:id` | Delete a user account | Out of scope |
## 3. API Contract

The API uses the base URL `http://localhost:3000/api/v1`.

### 3.1 Endpoint Reference

| Method | Endpoint | Authentication / Authorization | Success |
|---|---|---|---|
| POST | `/auth/register` | Public | 201 |
| POST | `/auth/login` | Public | 200 |
| POST | `/auth/refresh` | Public | 200 |
| GET | `/auth/me` | Authenticated | 200 |
| POST | `/auth/logout` | Authenticated | 204 |
| GET | `/restaurants` | Public | 200 |
| GET | `/restaurants/:id` | Public | 200 |
| GET | `/restaurants/:id/dishes` | Public | 200 |
| GET | `/restaurants/:id/dishes/:dishId` | Public | 200 |
| POST | `/restaurants/:id`/image | Restaurant or staff; ownership policy applies | 200 |
| POST | `/restaurants` | Staff only | 201 |
| GET | `/dishes` | Public | 200 |
| GET | `/dishes/:id` | Public | 200 |
| POST | `/dishes/:id/image` | Restaurant or staff; ownership policy applies | 200 |
| PATCH | `/dishes/:id` | Restaurant or staff; ownership policy applies | 200 |
| GET | `/orders` | Authenticated; results filtered by permissions | 200 |
| GET | `/orders/:id` | Authenticated; customer, assigned courier, or staff | 200 |
| POST | `/orders` | Customer or staff | 201 |
| PATCH | `/orders/:id/status` | Courier or staff; order policy applies | 200 |
| DELETE | `/orders/:id` | Customer or staff; cancellation policy applies | 204 |
| GET | `/restaurants/:restaurantId/orders` | Authenticated; results filtered by permissions | 200 |
| GET | `/reports/cpu-worker` | Authenticated | 200 |
| POST | `/support-messages` | Public | 201 |
| GET | `/support-messages` | Authenticated | 200 |

### 3.2 Development-Only Debug Endpoints

These endpoints are protected by `DebugEnabledGuard` and excluded from the Swagger API documentation.

| Method | Endpoint | Access | Success |
|---|---|---|---|
| GET | `/debug/boom` | Development debug guard | 500 (intentional error) |
| GET | `/debug/slow` | Development debug guard | 200 |
| GET | `/debug/block` | Development debug guard | 200 |
| POST | `/debug/sweep-orphans` | Development debug guard | 201 |
| POST | `/debug/echo` | Development debug guard | 201 |

### 3.3 API Contract Notes

- Public endpoints do not require an access token.
- Protected endpoints require authentication.
- Role guards and policy guards enforce additional authorization rules.
- Invalid request data is rejected by the global validation pipe.
- The API uses standard HTTP status codes.
- Collection endpoints use pagination where implemented.
- Order visibility depends on the authenticated user's role and relationship to the order.
- Debug endpoints are development tools, not normal public API features.
## 4. Architecture

The Addis Eats API follows a modular NestJS architecture. Each feature is organized into modules containing controllers, services, and supporting components.

### 4.1 Layer Architecture

```mermaid
flowchart TD
    A[HTTP Client / Postman]
    B[Controllers]
    C[Services]
    D[Repository Interfaces / Tokens]
    E[In-Memory Repository Implementations]
    F[Data Stored in Memory]

    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
```

**Layer responsibilities:**

- **Controllers:** Receive HTTP requests, validate route inputs through DTOs, and return responses.
- **Services:** Implement application logic and coordinate operations between components.
- **Repository interfaces and tokens:** Separate application logic from specific data-storage implementations.
- **Repository implementations:** Provide the actual data access. The current users, restaurants, dishes, and orders repositories use in-memory storage.

### 4.2 Main Modules

| Module | Responsibility |
|---|---|
| AuthModule | Registration, login, JWT authentication, and token management |
| UsersModule | User management and user seeding |
| RestaurantsModule | Restaurant operations |
| DishesModule | Dish operations and dish policies |
| OrdersModule | Order creation, status updates, and restaurant order operations |
| PaymentsModule | Payment-related functionality |
| NotificationsModule | Notification functionality |
| JobsModule | Background job processing |
| SupportMessagesModule | Support messages and related processing |
| ReportsModule | Reports and performance information |
| MaintenanceModule | Maintenance operations |
| DebugModule | Development debugging endpoints |

### 4.3 Module Dependencies

```mermaid
flowchart TD
    APP[AppModule]
    AUTH[AuthModule]
    USERS[UsersModule]
    REST[RestaurantsModule]
    DISH[DishesModule]
    ORD[OrdersModule]
    NOTIF[NotificationsModule]
    JOBS[JobsModule]
    SUPPORT[SupportMessagesModule]
    COMMON[Common Modules]

    APP --> AUTH
    APP --> USERS
    APP --> REST
    APP --> DISH
    APP --> ORD
    APP --> SUPPORT
    APP --> JOBS
    AUTH --> USERS
    REST --> DISH
    ORD --> REST
    ORD --> DISH
    ORD --> NOTIF
    SUPPORT --> JOBS
    AUTH --> COMMON
    REST --> COMMON
    DISH --> COMMON
```

### 4.4 Current Architecture Limitation

The repository abstraction makes it possible to replace in-memory implementations with database-backed implementations later. However, the current users, restaurants, dishes, and orders repositories do not provide persistent database storage. Their data is held in memory and can be lost when the application restarts.
## 5. Cross-Cutting Concerns

### 5.1 Authentication

The API uses JWT-based authentication.

- `JwtAuthGuard` checks access tokens.
- `JwtStrategy` validates JWT credentials.
- Public routes use the `@Public()` decorator.
- Authentication is registered globally in `AppModule`.

### 5.2 Authorization

Authorization determines what an authenticated user can access.

- `RolesGuard` checks user roles.
- `DishPolicyGuard` and `OrderPolicyGuard` enforce resource access rules.
- Policy classes contain additional authorization logic.

### 5.3 Validation

The application uses DTOs and validation pipes to validate incoming request data.

- `EdgeValidationPipe` is registered globally in `main.ts`.
- DTOs define the expected request fields and validation rules.
- Invalid requests are rejected before reaching application logic.

### 5.4 Error Handling

`AllExceptionsFilter` handles application errors globally.

- HTTP exceptions are translated into appropriate status codes.
- Domain errors are translated into HTTP responses.
- Unexpected server errors return a generic message.
- Error responses include status code, message, path, timestamp, and request ID.
- Stack traces are kept out of client responses.

### 5.5 Logging and Request Tracking

The application uses Pino structured logging.

- `RequestIdMiddleware` assigns a request ID.
- `LoggingInterceptor` records request method, URL, outcome, status, and duration.
- `AllExceptionsFilter` logs server errors.
- Request IDs help trace requests across application components.

### 5.6 Configuration

`ConfigModule` loads environment variables and makes configuration available through `ConfigService`.

`validateEnv()` checks:
- JWT access and refresh secrets are at least 32 characters.
- The two JWT secrets must be different.
- JWT expiration values must be positive whole numbers.

**Known limitation:** Some environment variables are still accessed directly through `process.env` in the application.

### 5.7 Rate Limiting and Timeout

The project includes a `TimeoutInterceptor` for request timeouts.

Rate limiting should be verified separately; a dedicated rate-limiting implementation is not established by the inspected files.

### 5.8 Background Jobs and Asynchronous Work

The application uses BullMQ and Redis for background processing.

The notification queue supports:
- Order confirmation notifications.
- Support-message classification.
- Orphan-resource maintenance.

Jobs are configured with up to five attempts and exponential backoff. Failed jobs are logged.

### 5.9 CORS and Static Files

- CORS is enabled in `main.ts`.
- Public menu assets are served through `/live`.
- Uploaded files are served through `/static`.
## 6. Technical Decisions (ADRs)

### ADR 001: Store Money as Integer Santim

**Context:** Floating-point values can introduce rounding errors when calculating prices and order totals.

**Decision:** Store monetary values as integers in santim.

**Consequence:** Calculations are more predictable and accurate. API clients must understand that monetary values are represented in santim.

**Status:** Accepted.

### ADR 002: Return 404 for Inaccessible Resources

**Context:** Returning 403 can reveal that a resource exists even when the current user cannot access it.

**Decision:** Use 404 for resources that the current user is not allowed to discover, where the resource access policy requires hiding its existence.

**Consequence:** Unauthorized users receive less information about protected resources.

**Status:** Accepted.

### ADR 003: Use Repository Abstraction

**Context:** Application services should not depend directly on a particular storage implementation.

**Decision:** Use repository interfaces and dependency-injection tokens to separate business logic from data access.

**Consequence:** In-memory repositories can later be replaced with database-backed repositories with less impact on application services.

**Status:** Accepted.

### ADR 004: Retry Failed Background Jobs

**Context:** Temporary failures can prevent notifications and other background tasks from completing.

**Decision:** Use BullMQ retries with exponential backoff.

**Consequence:** Temporary failures can recover automatically, although permanently failing jobs still require monitoring.

**Status:** Accepted.

### ADR 005: Keep Payment Integration Separate

**Context:** Payment processing introduces external dependencies and additional security requirements.

**Decision:** Keep payment functionality separated from the core order workflow until a payment provider is selected and integrated.

**Consequence:** The application can develop its ordering functionality independently, but real payment processing remains incomplete.

**Status:** Proposed.
## 7. Known Divergences

Day 72 resolves four implementation/design mismatches. Completed rows are struck through.

| Date | Priority | Known divergence | Evidence and next action |
|---|---|---|---|
| 2026-12-17 | P0 | ~~Order lines did not preserve historical prices.~~ | ~~`OrderLine` now stores `unitPriceSantim` captured from the dish when the order is placed; totals are calculated from the snapshot.~~ |
| 2026-12-17 | P0 | ~~Order status transitions were not represented as a complete table.~~ | ~~`OrdersService.TRANSITIONS` now defines six allowed transitions; a table-driven spec checks all 25 status pairs.~~ |
| 2026-12-17 | P0 | ~~The restaurant menu route needed to use the common page response.~~ | ~~`GET /restaurants/:id/dishes` returns `Page<Dish>` and maps image URLs within `items`.~~ |
| 2026-12-17 | P0 | ~~Santim values needed consistent integer handling.~~ | ~~Dish DTOs and services use `priceSantim` as an integer amount in santim; no conversion to birr is performed in the backend price path.~~ |
| 2026-12-17 | P0 | Newman collection packaging is inconsistent. | `package.json` points to `postman/Addis Eats API Test.postman_collection.json`, but that JSON file is not present in the uploaded project. The Postman folder contains YAML request definitions. Restore/export the runnable JSON collection or update the script to the actual collection path. |
| 2026-12-17 | P1 | Data is not persistent. | Users, restaurants, dishes, and orders use in-memory Map repositories. Introduce database-backed repository implementations in a later module. |
| 2026-12-17 | P1 | Environment configuration is not fully centralized. | Some files still access `process.env` directly. Move these settings into validated configuration. |
| 2026-12-17 | P1 | No standalone persistent seed command exists. | Seed data is initialized during application startup. Add an idempotent database seed command when persistence is introduced. |

### 7.1 Future Work

- Restore a runnable Newman collection and make `npm run test:api` point to it.
- Introduce persistent database storage.
- Centralize and validate environment configuration.
- Implement a repeatable database seeding process.
- Keep the API and `DESIGN.md` endpoint contract synchronized.
