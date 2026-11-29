# Story — Site data from the database

Module: `data` · Plan item: "Site data from the database" · Requirements: DATA-001 to DATA-009 (`docs/data/SRS.md`)

## User story

As the owner of Mây Ngọt, I want every cake, kind, district, review and shop rule the design shows to live in the database and be served by a read-only paged API, so that the live site shows what I approved and later stories (orders, admin) have records to read and edit. Visitors' browsers are the API's caller; hidden cakes and customers' details never reach them.

## In scope

- Backend (`internal/data`, migrations + seed): nine tables (categories, faqs, orders, origins, products, reviews, shop, team, zones), one typed column per `schema.json` field, `ref:` foreign keys, `_source` stored as `source`, money as whole VND.
- Idempotent seed of every `src/data/<name>.json` in file order. `orders.json` only when `SEED_DEMO_ORDERS=true`; live `orders` starts empty. The seed runs only into empty tables so a redeploy never undoes owner edits.
- `GET /v1/<collection>` with `page`, `limit` (default 12, max 100), `<field>=v`, `a,b`, `_from`/`_to`, `q` with a companion parameter naming searched fields, `sort`/`-sort`; `GET /v1/<collection>/<id>`. Case- and accent-insensitive (`đ`=`d`).
- Visibility: visitors see only `status=live` cakes; `orders` answers 401 to everyone until admin sign-in exists; `private` fields never shown to visitors; 405 on POST/PUT/PATCH/DELETE on `/v1/<collection>`.
- Frontend: rewrite `code/frontend/src/data/index.ts` only; keep every export and return shape; read `VITE_API_URL ?? "/api"`; delete the nine JSON record files; keep `schema.json`.

## Out of scope

- Any write to records (module `admin` under `/v1/admin/`, module `orders`).
- Admin sign-in and session (module `admin`); admin-only criteria DATA-007 AC-4 and AC-8 are verified when ADMIN-002 merges.
- Order placing and lookup (module `orders`).
- `content.json`, page copy and owner contact details stay in files.
- New loading or error screens in any page or component; only the hooks expose `loading`/`error`. No component edits.
- Photo upload and storage (admin story).

## UI scope

No screen is added or changed. Existing screens read the API through the unchanged hooks: Cakes `/cakes` (default, "No cake matches that."), Cake `/cakes/:id` (blank wait, "That cake is not on the counter any more."), Home, Our story, Contact, Bag, footer, and admin DataTable/record pages (loading, empty, "This record is not here"). The UI stages for this story verify those existing states against the API and the deleted JSON files; there is nothing new to design.

## Acceptance criteria

Data and seed
- SC-1 [DATA-001 AC-1]: With `SEED_DEMO_ORDERS=true`, the row count of each of the nine collections equals the record count of its JSON file.
- SC-2 [DATA-001 AC-1a]: With the demo profile off, `orders` has 0 rows and each other collection equals its JSON count.
- SC-3 [DATA-001 AC-2]: Product `strawberry-red-velvet` has `price`, `price_m`, `price_l`, `name`, `category`, `status` equal to the JSON.
- SC-4 [DATA-001 AC-3]: Zone `ha-dong` has `fee` 50000 and `time` "About 55 minutes".
- SC-5 [DATA-001 AC-4]: Category `birthday` has `sizes` `["16 cm","20 cm","24 cm"]` and `serves` `["4–6 people","8–10 people","12–16 people"]` in that order.
- SC-6 [DATA-001 AC-5]: Inserting a product whose `category` does not exist is refused and nothing is stored.
- SC-7 [DATA-001 AC-6]: Applying migrations and seed a second time changes no collection's row count.
- SC-8 [DATA-001 AC-7]: Shop `mayngot` has `message_limit` 30, `daily_limit` 40, `free_delivery_from` 700000, `cutoff` "18:00".

Paged list
- SC-9 [DATA-002 AC-1]: `GET /v1/products` returns 12 items, `page` 1, `limit` 12, `total` = live cakes.
- SC-10 [DATA-002 AC-2]: `?page=2&limit=5` twice gives identical answers and page 2 continues where page 1 ended.
- SC-11 [DATA-002 AC-3]: `GET /v1/zones?limit=500` answers `limit` 100.
- SC-12 [DATA-002 AC-4]: `GET /v1/zones?page=9&limit=12` has empty `items` and `total` 12.
- SC-13 [DATA-002 AC-5, AC-6]: Zones come back in `zones.json` order, and each record has the same field names as its JSON (with `_source`).
- SC-14 [DATA-002 failure]: Non-integer or below-1 `page`/`limit` → 400 envelope; unknown collection → 404; database down → 5xx generic envelope with no internal text.

Filters and search
- SC-15 [DATA-003 AC-1, AC-2]: `category=mousse` returns only mousse; `category=birthday,mousse` returns only those two kinds; `total` counts after filtering.
- SC-16 [DATA-003 AC-3]: `price_from=300000&price_to=400000` includes cakes at exactly 300000 and 400000 and none outside.
- SC-17 [DATA-003 AC-4, AC-5]: `price_l_from=1` returns only cakes with a large size; `reviews?date_from=2026-01-01` returns only reviews on or after that day.
- SC-18 [DATA-003 AC-6]: `category=&price_from=` equals the unfiltered list.
- SC-19 [DATA-003 AC-7, AC-8, AC-9]: `zones?name=ha dong` → `ha-dong` only; `reviews?id=r01,r13,r25` → those three; `products?deal=true` → only deal cakes.
- SC-20 [DATA-003 failure]: unknown field `?colour=red` → 400 naming it; `price_from=abc` → 400; `price_from` > `price_to` → 200, empty, total 0.
- SC-21 [DATA-004 AC-1]: `q=STRAWBERRY` and `q=strawberry` searching `name` give identical answers containing "Strawberry red velvet".
- SC-22 [DATA-004 AC-2]: `q=mango` searching `layers` returns a cake with a layer containing "mango".
- SC-23 [DATA-004 AC-3]: `zones?q=ha dong` returns Hà Đông.
- SC-24 [DATA-004 AC-4]: `q=strawberry&category=mousse` returns only mousse cakes containing the text.
- SC-25 [DATA-004 AC-5, AC-6]: `q=zzzz` → empty, total 0; `q=` and `q=   ` equal no `q`.
- SC-26 [DATA-004 failure]: a search-field parameter naming a field the collection lacks → 400.

Sorting and one record
- SC-27 [DATA-005 AC-1, AC-2]: `sort=price` never decreases; `sort=-price` never increases.
- SC-28 [DATA-005 AC-3]: `sort=-rating` puts the highest first and unrated cakes last.
- SC-29 [DATA-005 AC-4]: `reviews?sort=-date&limit=6` returns the six newest reviews, newest first.
- SC-30 [DATA-005 AC-5, AC-6]: equal prices keep seed order on every request; `zones?sort=fee` ascends with Hai Bà Trưng (15000) first.
- SC-31 [DATA-005 failure]: `sort=colour` → 400.
- SC-32 [DATA-006 AC-1 to AC-3]: `/v1/shop/mayngot` returns the shop; `/v1/products/strawberry-red-velvet` equals its list entry; `/v1/products/nope` → 404 envelope.

Visibility
- SC-33 [DATA-007 AC-1, AC-2, AC-3]: With a sold-out and a draft cake present, a visitor's `GET /v1/products` omits both and `total` counts live only; `?status=sold-out` is empty; the sold-out cake's detail is 404; the hidden rows exist in the database.
- SC-34 [DATA-007 AC-5, AC-6, AC-7]: A visitor's `GET /v1/orders`, `/v1/orders/<code>` and `/v1/orders?phone=0987654321` all answer 401 with no code, name, phone or address in the body. While no admin session exists, the same holds for everyone.
- SC-35 [DATA-007 AC-9]: `POST`, `PUT`, `PATCH`, `DELETE` on `/v1/products` answer 405.
- SC-36 [DATA-007 AC-4, AC-8]: *Verifiable once ADMIN-002 is merged:* an admin sees live, sold-out and draft cakes and orders with `customer`, `phone`, `address`, `note`; an expired cookie is treated as a visitor.

Frontend hooks and deletion
- SC-37 [DATA-008 AC-1, AC-2]: Opening `/cakes` first requests `GET /api/v1/products` with `limit=12` and `status=live` and renders 12 cards; with `VITE_API_URL=https://x.test` requests go to `https://x.test/v1/...`.
- SC-38 [DATA-008 AC-3, AC-4, AC-5]: With 30 matches and no `page`, one `loadMore()` gives 24 items, `hasMore` true, `total` 30; a query with ranges, array, `q` and `sort` sends `price_from=300000&price_to=400000&category=birthday,mousse&q=straw&sort=-rating`; an empty filter value is not sent.
- SC-39 [DATA-008 AC-6 to AC-9]: `loading` is true while in flight and false after; a 500 gives an `Error`, `loading` false, empty items; a failed page-2 request keeps page 1 and `loadMore()` retries page 2; a late answer to an earlier query is ignored.
- SC-40 [DATA-008 AC-10]: `query.page` 7 with 3 pages settles at `page` 3 showing page 3's items.
- SC-41 [DATA-008 AC-11, AC-12, AC-13]: `useRecord("products","strawberry-red-velvet")` returns that cake; an unknown id gives `item` undefined, `loading` false, `error` null; `/cakes/<sold-out id>` shows "That cake is not on the counter any more." with the link back.
- SC-42 [DATA-008 AC-14, DATA-009 AC-1, AC-2, AC-3]: Under `src`, only `data/index.ts` changed and the nine record JSON files are deleted; `src/data/` holds exactly `index.ts` and `schema.json`; the type exports still import; the build succeeds; with the API running, Home, Cakes, Cake, About and Contact show the same records as before.

Counts: 42 criteria (a few combine closely related SRS criteria; a split is not needed).

## Dependencies

- Needs the merged architecture docs (`erd.md`, `services.md`) and scaffold (migration runner, `internal/server`).
- Admin session from module `admin`: not required to merge; SC-36 waits for it.
- Stories "Place a cash-on-delivery order and track it" and "Owner and admin sign-in" read tables created here; the `orders` table must already hold what the orders story writes.
- Open architecture point: accent folding. Use `unaccent` if the server allows `CREATE EXTENSION`, otherwise a Go-folded search column.

## Assumptions

- Demo orders are seeded only with `SEED_DEMO_ORDERS=true`; never live.
- Seed runs only into empty tables so owner edits survive redeploys.
- Until the admin and orders stories land, pages that read `orders` (checkout's "booked" count, admin order lists) show no orders.
- Home's shop rating is computed from live cakes only.
- A filter value cannot contain a comma.
