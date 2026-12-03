# Day 57 audit: the nine naming rules against every route

Routes audited (everything written on Days 55 and 56):

```
GET    /restaurants           GET    /dishes            GET    /orders
GET    /restaurants/open      GET    /dishes/:id        GET    /orders/pending
GET    /restaurants/:id                                  GET    /orders/:id
GET    /restaurants/:id/dishes                           POST   /orders
GET    /restaurants/:id/dishes/:dishId                   PATCH  /orders/:id/status
GET    /restaurants/:id/orders                           DELETE /orders/:id
POST   /restaurants
```

## Checklist

| # | Rule | Result | Failing route(s) |
|---|---|---|---|
| 1 | Nouns, never verbs | pass | none |
| 2 | Plural for collections | pass | none |
| 3 | Lower case, hyphenated | pass | none |
| 4 | The id identifies, nothing else | pass | none |
| 5 | Nest to show belonging | pass | none |
| 6 | No file extensions | pass | none |
| 7 | No trailing slash | pass | none |
| 8 | Filters go in the query | **FAIL** | `GET /restaurants/open`, `GET /orders/pending` |
| 9 | Two levels at most | pass | deepest is `/restaurants/:id/dishes/:dishId` |

## Renames (one sentence each)

| Before | After | Why |
|---|---|---|
| `GET /restaurants/open` | `GET /restaurants?isOpen=true` | "open" is a filter on the collection, not a restaurant, and it only returned one view of it. |
| `GET /orders/pending` | `GET /orders?status=PENDING` | Keeping it would force a new route per status (`/delivered`, `/cancelled`...), while `?status=` handles all of them and combines with `?area=`. |

## Kept on purpose

| Route | Why it stays |
|---|---|
| `PATCH /orders/:id/status` | It names one field of one member that changes on its own because the transition will get rules (Day 58). It is not a filter. |
| `GET /restaurants/:id/dishes` and `/orders` | They express belonging, and the parent is validated first. |

## Behaviour changes made today (beyond naming)
- `DELETE /orders/:id` is idempotent: a second (or unknown-id) call now answers 204, not 404.
  This replaces the Day 56 behaviour.
- `POST` on restaurants and orders answers 201 with a `Location` header.
