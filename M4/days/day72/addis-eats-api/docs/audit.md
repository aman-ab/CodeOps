# Day 70 Integration Audit



## 1. Inventory

The repository is a NestJS modular monolith. The following feature modules are imported by `AppModule`:

| Module | Responsibility visible in source |
|---|---|
| Auth | Login, token issuance/validation, WebSocket authentication |
| Users | User service and in-memory user repository |
| Restaurants | Restaurant endpoints, service, repository, uploads |
| Dishes | Dish endpoints, service, repository, policy and uploads |
| Orders | Order endpoints, repository, order policy, gateway |
| Payments | Payment module boundary |
| Notifications | Notification services |
| Jobs | BullMQ queue configuration and processor |
| SupportMessages | Support-message endpoints and AI triage listener |
| Reports | Reporting endpoints/service and CPU worker |
| Maintenance | Maintenance tasks |
| Debug | Development diagnostic routes |
| Common | Guards, policies, filters, interceptors, middleware, pipes, DTOs, storage, logging, AI abstractions |
| Docs | Swagger/OpenAPI setup |

## 2. Dependency graph (high-level)

```text
AppModule
├── ConfigModule
├── AuthModule ──> UsersModule
├── RestaurantsModule ──> DishesModule, UploadModule
├── DishesModule ──> UploadModule
├── OrdersModule ──> RestaurantsModule, DishesModule, NotificationsModule, AuthModule
├── SupportMessagesModule ──> AI / event-driven triage
├── JobsModule ──> BullMQ / Redis
├── NotificationsModule
├── ReportsModule
├── MaintenanceModule
├── PaymentsModule
└── DebugModule
```

This is a source-level high-level graph, not a generated Madge graph. Validate it with `npx madge --extensions ts --ts-config tsconfig.json --circular src` and `npx madge --extensions ts --ts-config tsconfig.json --image docs/module-graph.svg src` if Madge is installed.

## 3. Integration debt findings

### Configuration sprawl

- `ConfigModule.forRoot` validates only JWT secrets and JWT TTL values in `src/config/env.validation.ts`.
- `main.ts` reads `UPLOAD_DIR`, `EXPORT_OPENAPI`, `NODE_ENV`, and `PORT` directly from `process.env`.
- `DebugEnabledGuard` reads `ENABLE_DEBUG_ROUTES` directly.
- `OrdersGateway` reads `WEB_ORIGIN` directly.
- Other providers already use `ConfigService` for JWT, Redis, logging, AI, storage, and notifications.

**Finding:** configuration is partly centralised, not yet a single typed configuration contract. The remaining direct environment reads and incomplete validation are a Day 70 integration gap.

### Seed and storage behaviour

- Users are seeded at application bootstrap by `UsersSeeder`; it refuses to seed when `NODE_ENV=production`.
- Restaurant, dish, and order seed arrays are loaded by their in-memory repository constructors.
- All four repository implementations are in-memory maps.
- There is no standalone persistent seed command in the supplied package scripts.

**Finding:** seed data makes a local demo possible, but is not durable and cannot be seeded in one process then retained by a different process. This is a known limitation until persistent database adapters are introduced.

### Testing and packaging

- `package.json` includes build, start, lint, Jest, e2e, Newman and HTML reporter dependencies.
- It does not define a `test:api` script in the supplied version.
- The supplied README was empty.
- The supplied source includes several unit/policy specs, but a full clean-clone green run was not demonstrated by the ZIP itself.
- Day 69's current Newman collection had login requests returning HTTP 400 and only a subset of requests enabled. Full API test coverage remains unproven.

### Application-wide concerns

`AppModule` registers global JWT and role guards, logging and timeout interceptors, and the exception filter using Nest's `APP_*` providers. Request-ID middleware is applied globally. This is a coherent central registration point.

## 4. Decisions documented from source and project history

- A customer attempting to read another customer's order receives 404 to avoid disclosing the existence of another user's resource.
- Currency values use integer santim fields (for example, `priceSantim` and `totalSantim`) rather than floating-point decimals.
- Redis/BullMQ is used for background jobs.
- Development seed users are blocked in production.
- Swagger is mounted only outside production.

## 5. Verification status

This audit is based on static inspection of the supplied source archive. It does not claim that `npm ci`, `npm run build`, `npm test`, `npm run test:e2e`, Redis startup, or the full Newman suite passed in a clean environment. Run those commands locally and record their actual results before treating the capstone as verified.
