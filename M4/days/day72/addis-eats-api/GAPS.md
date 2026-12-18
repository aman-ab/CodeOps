# Day 72 — Remaining Gaps

## Completed in Day 72
- [x] Capture each order line's `unitPriceSantim` when the order is created.
- [x] Calculate order totals from the captured line prices and quantity.
- [x] Centralize the order status state machine in `TRANSITIONS`.
- [x] Add table-driven coverage for all 25 possible status pairs.
- [x] Confirm `GET /restaurants/:id/dishes` returns the common `Page<Dish>` shape.
- [x] Confirm dish price handling uses whole integer santim values.
- [x] Update `DESIGN.md` Section 7 with completed and remaining divergences.

## Remaining
- [ ] Re-run `npm run test` and `npm run test:api` after installing dependencies in the local environment; the uploaded ZIP contains both JSON files referenced by the script.
- [ ] Replace in-memory repositories with persistent storage in a later module.
- [ ] Centralize remaining direct `process.env` access.
- [ ] Add a repeatable persistent database seed command when database storage is introduced.
