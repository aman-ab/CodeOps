# Day 58: expected answers

Every failure carries the same five fields:
`{ statusCode, message, path, timestamp, requestId }`, and never a stack trace.

| # | File | Rule broken | Kind of rule | Where it is caught | Code |
|---|------|-------------|--------------|--------------------|------|
| 00 | 00-valid-order.json | none | | | **201** (total = 64000: 2 x Doro Wat 32000) |
| 01 | 01-bad-phone.json | phone `0812345678` is not a TeleBirr number | format | DTO (`@IsTeleBirrNumber`) | 400 |
| 02 | 02-fractional-tip.json | `tipSantim: 240.5` is not whole santim | format | DTO (`IsSantimConstraint`) | 400 |
| 03 | 03-negative-tip.json | `tipSantim: -100` is not positive | format | DTO (`IsSantimConstraint`) | 400 |
| 04 | 04-empty-lines.json | `lines: []` | format | DTO (`@ArrayNotEmpty`), names `lines` | 400 |
| 05 | 05-line-missing-dish.json | a line has no `dishId` | format | DTO (`@ValidateNested` + `@Type`), names `lines.0.dishId` | 400 |
| 06 | 06-extra-field.json | undeclared `isAdmin` | format | pipe (`forbidNonWhitelisted`), names `isAdmin` | 400 |
| 07 | 07-bad-area.json | area `Adama` | format | DTO (`@IsIn(AREAS)`) | 400 |
| 08 | 08-tip-without-phone.json | tip given, no phone | cross-field | DTO (`PhoneRequiredWithTip`) | 400 |
| 09 | 09-unknown-restaurant.json | restaurant 99 does not exist | business | service guard 1 | 404 |
| 10 | 10-closed-restaurant.json | restaurant 3 is closed | business | service guard 2 | 409 |
| 11 | 11-dish-not-on-menu.json | dish 4 is on restaurant 2's menu | business | service guard 3 | 422 |
| 12 | 12-illegal-transition.json | order 6 is DELIVERED; DELIVERED -> PENDING | invariant | service (`ALLOWED` table) | 409 |
| 13 | (GET /orders/99999) | no such order | | service | 404 |
| 14 | (GET /orders/boom) | id is not a number | | `ParseIntPipe` | 400 |
| 15 | 15-duplicate-restaurant.json | name `Kategna` already exists | business | service | 409 |
| 16 | (GET /debug/boom) | a real TypeError | our bug | filter, `translate` case 3 | 500, `"Internal server error"` |

Call 16 needs `ENABLE_DEBUG_ROUTES=true` in the environment of the running server.
The stack trace must appear in the **server terminal only**.
