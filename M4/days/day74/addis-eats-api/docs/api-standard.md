# Addis Eats API standard

One page. The API and this document must agree with each other.

## Naming
- Plural nouns, lower case, hyphenated (`/restaurants`, `/order-items`). No verbs in paths.
- The id identifies and nothing else (`/orders/4821`, never `/orders/get/4821`).
- Nest to show belonging, two levels at most (`/restaurants/1/dishes/7`).
- No file extensions and no trailing slash.
- Filters are NEVER paths. They go in the query string
  (`/orders?status=PENDING`, not `/orders/pending`).
- One deliberate exception: `PATCH /orders/:id/status`. It is a named sub-action
  on a single member (the transition will get rules on Day 58), not a filter.

## Versioning
- URI versioning: `/api/v1/...`, configured once in `main.ts`
  (`defaultVersion: "1"`). The unversioned path (`/api/orders`) answers 404.
- The whole surface moves together. We never version a single endpoint, and
  never with a query parameter.
- Adding endpoints or optional fields is NOT a breaking change. Renaming,
  removing or tightening is, and needs a new version.

## Methods
- `GET` reads and changes nothing (safe and idempotent).
- `POST` creates. The server assigns the id. Answers `201`; a `Location` header is returned by endpoints that expose a stable member URL.
- `PATCH` changes part of a member. Omitted fields are untouched.
- `PUT` is NOT used: clients never hold a whole representation.
- `DELETE` is idempotent **for staff**: it answers `204` every time, even if the order was already
  deleted or never existed. For a customer an order that is gone answers `404`, because "gone" and
  "not yours" must look the same (Day 62).

## Responses
- Collections: `{ items, total, limit, offset }`  (`Page<T>`), even with one item.
- Members: the object itself, with no wrapper.
- Errors (Day 58): ONE shape for every failure, five fields:
  `{ statusCode, message, path, timestamp, requestId }`.
  `message` is a string, or an array of strings for validation failures.
  `requestId` is the `x-request-id` of the request (see Cross-cutting behaviour).
- Never a stack trace in a response. An unexpected error answers
  `500 "Internal server error"`; the detail goes to the log only.

## Query controls (reserved)
These names are reserved. No resource may have a field called:

| Name | Meaning | Where implemented |
|---|---|---|
| `limit` | page size, default 20, max 50 | every collection |
| `offset` | records to skip, default 0 | every collection |
| `after` | cursor (reserved for cursor paging, not implemented yet) | none yet |
| `sort` | `?sort=name`, `?sort=-totalSantim` (minus = descending), `?sort=area,-totalSantim` (first key wins ties) | every collection |
| `fields` | `?fields=id,status` for a sparse response | `GET /orders` and `GET /restaurants/:id/orders` |
| `q` | free-text search (reserved, not implemented yet) | none yet |

Filtering convention (applied identically everywhere):
- Equality: `?status=PENDING`, `?area=Bole`, `?isOpen=true`
- Several values: comma separated, one key: `?status=PENDING,PREPARING`
- Ranges (when needed): `?minTotalSantim=` and `?maxTotalSantim=` (two explicit keys)
- Order of work in every service: filter, then sort, then page.

## Status codes
| Code | Used for |
|---|---|
| 200 | successful read, successful `PATCH` |
| 201 | resource created; a `Location` header is supplied by endpoints that expose a stable member URL |
| 204 | `DELETE` (empty body, repeatable) |
| 400 | malformed request or failed validation (a shape rule or a cross-field rule) |
| 402 | payment declined (first used Day 61) |
| 401 | authentication failed: no token, or it is expired, altered or the wrong kind; or login with wrong credentials. Fix: send proof of identity |
| 403 | authenticated, but not allowed to do THIS: the role does not fit the route, or it is a resource they may see but not change. Fix: nothing the caller can send |
| 404 | the thing (or its parent) does not exist, **or the caller may not see it** (the two are deliberately identical) |
| 409 | valid request, but the current state refuses it: closed restaurant, illegal status change, duplicate name |
| 422 | well-formed and valid, but semantically impossible: a dish that is not on this restaurant's menu |
| 408 | the handler took longer than 60 seconds (the work may still finish) |
| 500 | our bug, never on purpose. Always the generic message. |

## Validation (Day 58)
- Validate at the edge with DTO classes. The global `EdgeValidationPipe` uses
  `whitelist` and `transform`, and reports every failure at once.
- **Writes reject** an undeclared field (`forbidNonWhitelisted`, 400 naming the field).
  **Queries strip** it silently.
- Nested objects and arrays need BOTH `@ValidateNested({ each: true })` and `@Type()`.
- Where a rule lives (the test: *can the request alone decide it?*):

| Kind | Example | Lives in | Answers |
|---|---|---|---|
| Format | phone matches the TeleBirr pattern | DTO | 400 |
| Cross-field | a tip needs a phone | DTO (`args.object`) | 400 |
| Business rule | the restaurant is open; the dish is on its menu | service | 409 / 422 |
| Invariant | DELIVERED can never go back to PENDING | service (`ALLOWED` table) | 409 |

- The client never sends a total. `totalSantim` is computed on the server from the captured dish prices
  (plus an optional client-chosen `tipSantim`). Dish availability is editable, but the current order service does not yet reject unavailable dishes; see `GAPS.md`.
- Service guard order: existence (404), state (409), relationships (422), then work.

### Order status transitions
`PENDING -> PREPARING | CANCELLED`, `PREPARING -> ON_THE_WAY | CANCELLED`,
`ON_THE_WAY -> DELIVERED`. `DELIVERED` and `CANCELLED` are terminal.

## Cross-cutting behaviour (Day 59)
All of it lives in `src/common/` and is applied globally. No handler contains any of it.

| Concern | Where | Behaviour |
|---|---|---|
| Request id | `RequestIdMiddleware` (stage 1) | Every API response has an `x-request-id` header. A caller-sent id is kept if it is 1-64 characters of `A-Z a-z 0-9 . _ : -`; otherwise a UUID is generated. The same id is in error bodies and request-scoped log records; order jobs carry it into worker logs. |
| Authentication | `JwtAuthGuard` (stage 2) | Global. Every route needs `Authorization: Bearer <accessToken>` unless it says `@Public()`. No, expired, altered or wrong-kind token: 401, always the same message. Puts the real user on `req.user`. |
| Authorisation | `RolesGuard` (stage 2) | Runs AFTER the JWT guard. `@Roles("staff")` on a method overrides one on its controller. A valid token without the required role: 403. Order policies then apply ownership and assignment rules. |
| Logging | `LoggingInterceptor` (stages 3 and 6) | Two structured records per request that reaches the interceptor pipeline: arrival and outcome (see Logging). |
| Timeout | `TimeoutInterceptor` | 60,000 ms, then `408`. The underlying work may continue after the client receives the timeout. |
| Login rate limit | `LoginRateLimitMiddleware` | Five attempts per IP in 60 seconds; subsequent login requests answer `429` with `Retry-After`. The current counter is process-local. |
| CORS | `main.ts` / `OrdersGateway` | HTTP and Socket.IO origins are restricted to the configured `WEB_ORIGIN`; CORS is not authentication. |
| `?area=` | `ParseAreaPipe` | Case-insensitive, comma lists allowed (`?area=bole,PIASSA`), anything else is a 400. Used on restaurants and orders. |

Guard refusals (401/403), pipe failures that happen before the pipeline, and unknown routes
do not reach interceptors; the exception filter logs them at debug level instead.

Debug routes (`/api/v1/debug/boom`, `/debug/slow`) answer 404 unless `ENABLE_DEBUG_ROUTES=true`.
They are not part of the public API.

### Order a request travels
1 RequestIdMiddleware, 2 JwtAuthGuard, 3 RolesGuard, 4 LoggingInterceptor (before),
5 TimeoutInterceptor (before), 6 pipes (EdgeValidationPipe, ParseIntPipe, ParseAreaPipe),
7 handler, 8 TimeoutInterceptor (after), 9 LoggingInterceptor (after),
10 AllExceptionsFilter (only if something above threw).

## Logging (Day 60)
- **Structured**: one JSON object per line on stdout (pino via `nestjs-pino`). The application never opens a
  log file; whatever runs it collects stdout (twelve-factor, factor XI).
- **Level from configuration**: `LOG_LEVEL` (`error`, `warn`, `info`, `debug`, `trace`), default `info`.
  Pretty one-line output only when `NODE_ENV=development`; JSON everywhere else.
- **Level = who acts on it.** `error`: a person should know (every 5xx, with the stack). `warn`: odd but
  handled. `info`: a fact worth keeping (request served, order created). `debug`: detail while diagnosing
  (every 4xx rejection). Never log a 400 as an error: the alert would fire constantly and be muted.
- **Fields, not sentences**: `logger.info({ orderId, area }, "order created")`, never an interpolated string.
- **Correlation**: request-scoped lines carry top-level `reqId` (same value as the `x-request-id` header),
  added automatically from a per-request store. Order-confirmation and order-status BullMQ jobs copy this id into
  job data so worker completion/failure lines can be joined to the originating HTTP request. A service never takes the id as an argument.
- **Never in a log**: passwords, tokens and API keys, full TeleBirr numbers, card or bank details, whole request
  bodies (`JSON.stringify(dto)`), another customer's data. Log ids, not contents; log named fields, never whole objects.
- **Redaction lives in the logger** (`src/common/logging/logger.config.ts`, `REDACT_PATHS`): authorization and API-key/cookie headers, email, phone, password, password hashes, refresh hashes and access/refresh tokens print as `[redacted]`. Console mail logs use `[redacted]` for the recipient rather than retaining an email fragment.
- Request records: `request received` and `request handled`; fields include `method`, query-free `path`, `handler`, `userId` when authenticated, `outcome`, `statusCode` and `durationMs`.

## Documentation (Day 60)
- Generated from the code with `@nestjs/swagger`. Request DTOs explicitly use `@ApiProperty` / `@ApiPropertyOptional` so the exported contract does not depend on an unconfigured CLI plugin.
- Browsable and callable at `/docs` (raw document at `/docs-json`). **Not served when `NODE_ENV=production`.**
- `Authorize` takes the `accessToken` from `POST /auth/login` (bearer authentication).
- Every endpoint has a one-line summary, a tag, and every failure code it can return with *when* it happens.
- Add by hand only what a generator cannot know: units (whole santim), who computes a field, odd behaviour
  (closed restaurants still appear), and examples that really work when pasted into Try it out.
- `openapi.json` is exported with `npm run docs:export` (Redis must be running because the app module includes BullMQ) and committed. Check it with `node scripts/check-openapi.mjs`.

## Authentication (Day 61)
Authentication asks *who are you?* (401). Authorisation asks *may you do this?* (403). Two guards, in that order.

| Decision | Choice | Why |
|---|---|---|
| Sessions or tokens | **Tokens (JWT)** | Stateless: any instance verifies any token; mobile clients send a header. Costs: no instant revocation (below). |
| Password storage | **argon2id**, salt inside the hash | Slow in time and memory. Never MD5/SHA-256, never reversible. Policy: 10 to 128 characters. |
| Algorithm | **HS256**, pinned on every verify | A shared secret is right for one service. The token's own header never decides how it is checked (`alg: none`). |
| Access token | 15 minutes (`JWT_ACCESS_TTL_SECONDS`) | It travels on every request, so its short life is the defence. Payload: `sub` (string), `email`, `roles`, `type: "access"`, `iat`, `exp`, `iss`. |
| Refresh token | 7 days (`JWT_REFRESH_TTL_SECONDS`), **single use** | Sent only to `POST /auth/refresh`. Payload: `sub`, `type: "refresh"`, `jti`. No roles, no email. |
| Secrets | `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`, different, 32+ characters | From `.env`; the application refuses to start without them. Never in git. |
| Where a client keeps them | Browser: access in memory, refresh in an httpOnly Secure SameSite cookie. Mobile: memory + Keychain/EncryptedSharedPreferences. **Never localStorage.** | XSS can read localStorage. All of this assumes HTTPS. |
| Public routes | `register`, `login`, `refresh`, `GET /restaurants/**`, `GET /dishes/**` | The menu is marketing. Everything else is protected by default (`PATCH /dishes/:id` is not public). |

Endpoints: `POST /auth/register` (201, 409), `POST /auth/login` (200, 401), `POST /auth/refresh` (200, 401),
`GET /auth/me`, `POST /auth/logout` (204).

- **A payload is a postcard.** base64url is encoding, not encryption: anyone can read it, nobody can change it.
  Put in who this is and what they may do. Never a hash, a phone number or an address.
- **One message for both login failures** ("Invalid credentials"), at the same cost (an unknown email is verified
  against a dummy hash), so neither the words nor the response time reveal which emails exist.
- **Never returned**: a password, `passwordHash` or `refreshHash`. A `UserDto` is built by explicit mapping.
- **Rotation**: every refresh issues a new refresh token and the old one stops working at once. Re-using an old one
  is rejected and logged as a warning (a possible stolen token).
- **Roles are a snapshot** taken at login/refresh. A demoted user keeps the old roles until their access token expires.
- **The revocation window, stated honestly:** logout kills the refresh token immediately, but an access token already
  issued works until it expires (**up to 15 minutes**). To shorten it: a shorter access lifetime (more refreshes), or
  add state (a per-request user check or a `jti` denylist), which gives up the statelessness chosen above.
- **Roles for self-registration are always `customer`.** A `roles` field in the body is rejected (400). Couriers, restaurant users and staff are created by staff (seeded in development).

## Authorisation (Day 62)
The full rules are in [rules.md](rules.md) and the checked table is [authz-matrix.md](authz-matrix.md).

- **Roles**: `customer`, `courier`, `restaurant`, `staff`; an array on the user. A `restaurant` user also has a
  `restaurantId` (a role says *restaurant*, never *which one*).
- **Layers**: `JwtAuthGuard` (401), `RolesGuard` (403, token alone), policy guard (404/403, needs the resource),
  service (409, and a re-check that also holds for callers that never meet a guard).
- **Policies**: `OrderPolicy.can(user, action, order)` and `DishPolicy.can(user, action, dish)`. One boolean function of
  user + action + resource, with a `never` default, so a new action does not compile until its rule exists.
- **Guard for "may you touch THIS?", service for "is it legal NOW?"**: authorisation in guards, business invariants
  in the service (409). A rule that must hold for every caller is also enforced in the service.
- **404 hides, 403 refuses**: see rules.md. 404 for a resource the caller may not see; 403 for an action on a resource
  they can see.
- **Collections filter themselves** with the same `policy.can('read')` as the member route, *before* paging, so
  `total` never counts orders the caller cannot see. A guard protects `/orders/:id` and can do nothing for `/orders`.
- **Ownership comes from the token**, never from the body: an order's `customerId` is `req.user.id`.
- **Who may do what with routes today**: `POST /orders` customer or staff; `PATCH /orders/:id/status` courier or staff;
  `DELETE /orders/:id` customer or staff; `PATCH /dishes/:id` restaurant or staff; `POST /restaurants` staff.
- **The window**: roles and `restaurantId` are a snapshot in the access token (up to 15 minutes).
