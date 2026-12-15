# Addis Eats: who may do what (Day 62)

Every rule is a function of **the user, the resource and the action**. Write the rule down first; the code
(`src/common/policies/`) and the checks (`docs/authz-matrix.md`) both follow this page.

## The roles
A role says what a person **is**. A user has an *array* of roles (a courier can also be a customer).

| Role | What it is for |
|---|---|
| `customer` | Places orders and reads their own. The default at registration. |
| `courier` | Reads orders assigned to them and moves them forward. Nothing else. |
| `restaurant` | Edits the dishes on ONE restaurant's menu (their `restaurantId`). |
| `staff` | Addis Eats employees. Read anything, cancel anything. Deliberately rare. |

Roles are enough. Introduce *permissions* the day someone says "Almaz should be able to refund but she is not staff".

## The six rules
| # | Rule | Role? | Owner? | State? | A guard alone? |
|---|---|---|---|---|---|
| 1 | Staff may read any order | yes | no | no | yes |
| 2 | A customer reads their own order | yes | yes | no | yes |
| 3 | A customer cancels their own order, only while `PENDING` | yes | yes | yes | **no**: needs a policy |
| 4 | A courier updates status, only on orders assigned to them | yes | yes | no | yes |
| 5 | A courier moves an order only forward: `PREPARING` to `ON_THE_WAY`, `ON_THE_WAY` to `DELIVERED` | yes | yes | yes | **no**: needs a policy |
| 6 | A restaurant edits dishes, only on its own menu | yes | yes | no | yes |

Plus: **staff bypass** every ownership and state rule (written once, at the top of each policy). What still
limits staff is the order state machine (Day 58): `DELIVERED` can never go back to `PENDING`, and that is a **409**.

**Decision (rule 5).** The Day 62 slides disagree with each other about couriers. The role card says a courier
moves orders to `ON_THE_WAY` *and* `DELIVERED`; rule 5 says only `ON_THE_WAY` to `DELIVERED`; the policy code accepts
orders in `PREPARING` or `ON_THE_WAY`. We follow the role card and the code: a courier **picks up** (`PREPARING` to
`ON_THE_WAY`) and **delivers** (`ON_THE_WAY` to `DELIVERED`). Nothing else, in particular never `CANCELLED`.

**Not in the table, so not granted today:** a restaurant accepting or refusing orders placed with it (the role card
mentions it, no rule specifies it). Today a `restaurant` user can read no orders. That is a *product* question to
answer before writing any guard.

## Where each rule is enforced
| Layer | Answers | Status | Rules |
|---|---|---|---|
| `JwtAuthGuard` | who are you? | 401 | all |
| `RolesGuard` (`@Roles`) | is your *kind* of user allowed here? | 403 | 3, 4, 5, 6 (the role half) |
| `OrderPolicyGuard` / `DishPolicyGuard` (`@CheckPolicy`) | may you do this to THIS thing? | 404 or 403 | 1 to 6 (the owner and state half) |
| Service | is the operation legal now, and may you make THIS move? | 409, 403 | 5 (`canMove`), the state machine |
| Collection (`findAll`) | which orders may you see? | filtered | 1, 2, 4 |

The guard cannot see the request body (guards run before pipes), so it cannot know *where* a courier wants to move an
order. `OrderPolicy.canMove(user, order, target)` is asked by the service, which also protects any future caller that
never goes through a guard (a WebSocket gateway on Day 66, a background job on Day 68).

## 404 or 403?  (the decision this module follows)
> **404 for a resource the caller has no right to *see*. 403 for an action they may not perform on a resource they
> can legitimately see.**

| Situation | Answer | Why |
|---|---|---|
| Reading someone else's order | **404** | `403` would say "it exists": iterating ids would count every order on the platform. |
| Order that really does not exist | **404** | identical status and message to the line above, so the two cannot be told apart. |
| A customer cancelling their own `ON_THE_WAY` order | **403** | they can see it; the action is what is refused. Nothing leaks. |
| A courier trying to cancel (any order) | **403** | the *role* may not cancel, whatever the order. Same answer for every order, so nothing leaks. |
| A restaurant editing another restaurant's dish | **403** | the menu is public: existence is no secret. |
| A courier moving an order not assigned to them | **404** | they may not see it. |

The truth is logged: a `404` for an order that exists is logged at `warn` with the user id, order id and action.
The caller learns nothing; we learn everything.

Consequence for `DELETE /orders/:id`: it is **idempotent for staff** (204 every time) but **not for customers**,
because "already gone" and "not yours" must look the same, and that is a 404.

## Roles are a snapshot
A role in an access token is a copy taken at login or refresh. Demote someone and their existing access token
keeps the old role for up to **15 minutes** (`JWT_ACCESS_TTL_SECONDS`). We accept and state that window.
If it is ever unacceptable: shorten the access token, or load roles in `JwtStrategy.validate` (one lookup per
request). `restaurantId` is a snapshot too.
