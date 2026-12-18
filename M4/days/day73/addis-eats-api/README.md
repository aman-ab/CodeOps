# Addis Eats API

A NestJS REST API for the Addis Eats food-ordering application. It demonstrates authentication and role-based access, restaurant and dish catalogues, order ownership and status policies, uploads, notifications, background jobs, WebSocket updates, AI-assisted support-message triage, and API documentation.

> **Current storage limitation:** the repository uses in-memory repositories. Seeded records are recreated when the application starts and changes are not durable across restarts. PostgreSQL, MongoDB, and Neo4j integration is planned for later modules.

## Requirements

- Node.js 22 (the project was developed and tested with a recent Node.js release; use the version required by your course environment).
- npm
- Docker Desktop (for Redis background jobs)
- Git (for cloning)

## Getting started

1. Clone the repository and enter `addis-eats-api`.
2. Install dependencies:

   ```bash
   npm ci
   ```

3. Create your local environment file:

   ```bash
   cp .env.example .env
   ```

   On Windows PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

4. Generate two different JWT secrets:

   ```bash
   node -e "const c=require('crypto'); console.log('JWT_ACCESS_SECRET='+c.randomBytes(48).toString('base64url')); console.log('JWT_REFRESH_SECRET='+c.randomBytes(48).toString('base64url'))"
   ```

   Put each generated value into the matching variable in `.env`. Do not commit `.env` or share its values.

5. Start Redis:

   ```bash
   docker compose -f docker-compose.day68.yml up -d redis
   ```

6. Start the API:

   ```bash
   npm run start:dev
   ```

The development users are seeded by `UsersSeeder` during application bootstrap. Restaurant, dish, and order repositories load their seed arrays when their in-memory repositories are created. This is automatic development seeding, not a persistent database migration or standalone seed command.

## Development accounts

These are development-only accounts from `src/users/users.seed.ts`. They are refused in production. Change passwords before using any shared or deployed environment.

| Email | Role | Development password |
|---|---|---|
| `staff@addis-eats.et` | staff | `Staff-Passw0rd!` |
| `almaz@example.et` | customer | `Almaz-Passw0rd!` |
| `dawit@example.et` | customer | `Dawit-Passw0rd!` |
| `abebe@addis-eats.et` | courier | `Abebe-Passw0rd!` |
| `meseret@yod.et` | restaurant (Yod Abyssinia, restaurant 1) | `Meseret-Passw0rd!` |
| `kategna@addis-eats.et` | restaurant (Kategna, restaurant 2) | `Kategna-Passw0rd!` |

## Testing

Run the policy and unit tests:

```bash
npm test
```

Run end-to-end tests:

```bash
npm run test:e2e
```

Run the Postman collection with Newman (after importing/configuring the collection and Local environment):

```bash
npm run test:api
```

The Day 69 Newman collection currently has known gaps; see [docs/GAPS.md](docs/GAPS.md). Do not interpret a partial or failing collection as a green full-system test.

## API documentation

When `NODE_ENV` is not `production`, Swagger UI is mounted at:

- http://localhost:3000/docs

The OpenAPI JSON is available at `/docs-json` in development. The API global prefix is `api` and URI versioning defaults to `1`, so application routes commonly begin with `/api/v1`. The development WebSocket test page is available at `http://localhost:3000/live/live.html`.

## Architecture

The application is a NestJS modular monolith. `AppModule` composes feature modules and registers global authentication/role guards, logging and timeout interceptors, the exception filter, and request-ID middleware.

```text
AppModule
├── ConfigModule
├── AuthModule ───── UsersModule
├── RestaurantsModule ── DishesModule
├── OrdersModule ── RestaurantsModule, DishesModule, NotificationsModule, AuthModule
├── PaymentsModule
├── SupportMessagesModule ── AI services / event handling
├── JobsModule ── BullMQ / Redis
├── MaintenanceModule
├── NotificationsModule
├── ReportsModule
└── DebugModule
```

Feature modules expose services or repository tokens rather than sharing controllers directly. The repository interfaces are intended to allow database implementations to replace the in-memory implementations in a later module.

## Decisions

- **404 for another customer's order:** hiding whether a resource exists prevents leaking another customer's order existence.
- **Money in santim:** integer minor units avoid floating-point currency errors.
- **Global guards through dependency injection:** `APP_GUARD` lets Nest construct guards and inject their dependencies.
- **Background work through BullMQ:** Redis-backed jobs keep asynchronous work out of the request-response path.
- **Development-only seeded accounts and Swagger:** convenient for local learning, but not exposed as production defaults.
- **In-memory repositories for this module:** simple for learning the service/repository boundary; not durable and not suitable for production persistence.

## Known gaps

See [docs/GAPS.md](docs/GAPS.md) for the prioritised integration gap list and [docs/AUDIT.md](docs/AUDIT.md) for the repository inventory and audit findings.
