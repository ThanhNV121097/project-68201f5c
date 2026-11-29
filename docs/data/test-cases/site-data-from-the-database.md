# Test cases — Site data from the database

Module `data` · Plan item "Site data from the database" · Requirements DATA-001 to DATA-009 · Story SC-1 to SC-42.

Risk level: medium-high. The function moves every record the owner approved and gates private order data; a lost or re-priced record or a leaked order is not recoverable by the visitor. Depth is highest on seed fidelity, visibility (DATA-007) and the hook contract.

Conventions: the API base is `/api` at the deployed URL (the edge strips it, so `/api/v1/zones` is served as `/v1/zones`). "Error envelope" is the service's standard error body from `docs/architecture/services.md` (a code and a generic message). "JSON" means the record in the original `src/data/<name>.json` as it was before deletion (read from git history of the base branch). The test deployment runs with `SEED_DEMO_ORDERS=true`; a second deployment/database without it stands for live. Counts of the `orders` table are read with the database-state instrument because the API refuses it.

## Data and seed

**Scenario**: Demo profile row counts equal the JSON counts
**Given**: The seed applied with `SEED_DEMO_ORDERS=true`.
**When**: The row count of each of the nine tables is read (eight through `GET /v1/<collection>?limit=1` `total`, with products counted for all statuses in the database; `orders` read from the database).
**Then**: categories, faqs, orders, origins, products, reviews, shop, team and zones each equal the number of records in their JSON file.
Traces: SC-1 (DATA-001 AC-1)
Check: fetch_url

**Scenario**: Live profile starts with no orders
**Given**: A database seeded with `SEED_DEMO_ORDERS` unset or false.
**When**: The row count of every table is read.
**Then**: `orders` is 0; the other eight equal their JSON counts.
Traces: SC-2 (DATA-001 AC-1a)
Check: fetch_url

**Scenario**: Product strawberry-red-velvet matches the JSON
**Given**: The seed applied.
**When**: `GET /v1/products/strawberry-red-velvet`.
**Then**: 200; `price`, `price_m`, `price_l`, `name`, `category`, `status` equal the JSON values exactly (prices are numbers in whole VND).
Traces: SC-3 (DATA-001 AC-2)
Check: fetch_url

**Scenario**: Zone ha-dong fee and time
**Given**: The seed applied.
**When**: `GET /v1/zones/ha-dong`.
**Then**: `fee` is 50000 (a number) and `time` is "About 55 minutes".
Traces: SC-4 (DATA-001 AC-3)
Check: fetch_url

**Scenario**: Category birthday lists keep order
**Given**: The seed applied.
**When**: `GET /v1/categories/birthday`.
**Then**: `sizes` is exactly `["16 cm","20 cm","24 cm"]` and `serves` is exactly `["4–6 people","8–10 people","12–16 people"]`, in that order.
Traces: SC-5 (DATA-001 AC-4)
Check: fetch_url

**Scenario**: Product with a missing category is refused
**Given**: The seed applied and the product count known.
**When**: A product row with `category` "no-such-kind" is inserted directly in the database.
**Then**: The insert fails with a foreign-key violation and the product count is unchanged.
Traces: SC-6 (DATA-001 AC-5)
Check: fetch_url

**Scenario**: Migrations and seed applied twice change nothing
**Given**: Row counts of all nine tables recorded.
**When**: The backend is restarted (migrations and seed run again), and the counts are read again.
**Then**: Every count is identical; an owner edit made to one record before the restart (e.g. a changed zone fee) is still there.
Traces: SC-7 (DATA-001 AC-6)
Check: fetch_url

**Scenario**: Shop mayngot rules
**Given**: The seed applied.
**When**: `GET /v1/shop/mayngot`.
**Then**: `message_limit` 30, `daily_limit` 40, `free_delivery_from` 700000, `cutoff` "18:00".
Traces: SC-8 (DATA-001 AC-7)
Check: fetch_url

## Paged list

**Scenario**: Default product page
**Given**: 12 or more live cakes.
**When**: `GET /v1/products`.
**Then**: `items` has 12 records, `page` 1, `limit` 12, `total` equals the number of live cakes (not 12).
Traces: SC-9 (DATA-002 AC-1)
Check: fetch_url

**Scenario**: Pages are stable and contiguous
**Given**: The same data.
**When**: `GET /v1/products?page=1&limit=5` once and `GET /v1/products?page=2&limit=5` twice.
**Then**: The two page-2 bodies are byte-identical; page 2's first id is the 6th live cake in the unpaged seed order and no id repeats across pages 1 and 2.
Traces: SC-10 (DATA-002 AC-2)
Check: fetch_url

**Scenario**: Limit capped at 100
**Given**: The seed applied.
**When**: `GET /v1/zones?limit=500`.
**Then**: 200; `limit` in the body is 100.
Traces: SC-11 (DATA-002 AC-3)
Check: fetch_url

**Scenario**: Page past the end
**Given**: 12 zones.
**When**: `GET /v1/zones?page=9&limit=12`.
**Then**: 200; `items` is `[]`, `total` is 12, `page` 9.
Traces: SC-12 (DATA-002 AC-4)
Check: fetch_url

**Scenario**: Seed order and field names preserved
**Given**: The seed applied.
**When**: `GET /v1/zones?limit=100`.
**Then**: Ids appear in the order of `zones.json`; each record has exactly the JSON's field names plus `_source` (and `id`); no extra field such as `source` or `created_at`.
Traces: SC-13 (DATA-002 AC-5, AC-6)
Check: fetch_url

**Scenario**: Bad paging input and unknown collection
**Given**: The seed applied.
**When**: Requests `/v1/zones?page=abc`, `?page=0`, `?limit=0`, `?limit=-3`, `?limit=1.5`, and `/v1/nope`.
**Then**: The first five answer 400 with the error envelope (the malformed-request code); `/v1/nope` answers 404 with the envelope.
Traces: SC-14 (DATA-002 failure)
Check: fetch_url

**Scenario**: Database unreachable on list
**Given**: The backend is up and the database refuses connections.
**When**: `GET /v1/zones`.
**Then**: 503 with the error envelope; the body contains no SQL, host name, driver text or stack trace. Afterwards the database is restored and `GET /v1/zones` answers 200.
Traces: SC-14 (DATA-002 failure)
Check: fetch_url

## Filters and search

**Scenario**: Equality and any-of on category
**Given**: Live cakes of three kinds.
**When**: `GET /v1/products?category=mousse` and `GET /v1/products?category=birthday,mousse`.
**Then**: First: every item has `category` "mousse" and `total` is the mousse cakes on sale. Second: every item is birthday or mousse, and both kinds appear; `total` is the sum of both kinds' live cakes.
Traces: SC-15 (DATA-003 AC-1, AC-2)
Check: fetch_url

**Scenario**: Inclusive price range
**Given**: Live cakes, including one priced exactly 300000 and one exactly 400000 (the seed has them; if not, the test arranges them in the database as live cakes and removes them afterwards).
**When**: `GET /v1/products?price_from=300000&price_to=400000&limit=100`.
**Then**: Every item's `price` is within 300000..400000; the cake at 300000 and the cake at 400000 are both present; no cake priced 299999 or 400001 is.
Traces: SC-16 (DATA-003 AC-3)
Check: fetch_url

**Scenario**: Optional size and date ranges
**Given**: Some cakes have no `price_l`; reviews have dates.
**When**: `GET /v1/products?price_l_from=1&limit=100` and `GET /v1/reviews?date_from=2026-01-01&limit=100`.
**Then**: First: only cakes that have a `price_l`. Second: only reviews with `date` >= 2026-01-01, compared as dates, and one dated exactly 2026-01-01 (if present) is included.
Traces: SC-17 (DATA-003 AC-4, AC-5)
Check: fetch_url

**Scenario**: Empty filter values filter nothing
**Given**: The seed applied.
**When**: `GET /v1/products?category=&price_from=` and `GET /v1/products`.
**Then**: The two bodies are identical.
Traces: SC-18 (DATA-003 AC-6)
Check: fetch_url

**Scenario**: Accent-insensitive equality, id list, boolean
**Given**: The seed applied.
**When**: `GET /v1/zones?name=ha dong`, `GET /v1/reviews?id=r01,r13,r25`, `GET /v1/products?deal=true`.
**Then**: First: one item, id `ha-dong`. Second: exactly the three reviews r01, r13, r25, total 3. Third: every item has `deal` true and the total equals the live deal cakes.
Traces: SC-19 (DATA-003 AC-7, AC-8, AC-9)
Check: fetch_url

**Scenario**: Filter errors and inverted range
**Given**: The seed applied.
**When**: `GET /v1/products?colour=red`, `GET /v1/products?price_from=abc`, `GET /v1/products?price_from=500000&price_to=100000`.
**Then**: First: 400 envelope whose message names `colour`. Second: 400 envelope. Third: 200 with `items` `[]` and `total` 0.
Traces: SC-20 (DATA-003 failure)
Check: fetch_url

**Scenario**: Search ignores case
**Given**: A cake named "Strawberry red velvet".
**When**: `GET /v1/products?q=STRAWBERRY&<search-fields>=name` and the same with `q=strawberry` (the search-field parameter is the one the technical design defines in services.md; the hook sends it for `name`).
**Then**: Both bodies are identical and both contain `strawberry-red-velvet`.
Traces: SC-21 (DATA-004 AC-1)
Check: fetch_url

**Scenario**: Search inside a list field
**Given**: A cake whose `layers` has an entry containing "mango".
**When**: `GET /v1/products?q=mango` searching `layers`.
**Then**: That cake is in `items`; every item has a layer entry containing "mango" (case-folded).
Traces: SC-22 (DATA-004 AC-2)
Check: fetch_url

**Scenario**: Search ignores accents
**Given**: The seed applied.
**When**: `GET /v1/zones?q=ha dong`.
**Then**: `ha-dong` (Hà Đông) is in `items`.
Traces: SC-23 (DATA-004 AC-3)
Check: fetch_url

**Scenario**: Search combined with a filter
**Given**: Cakes matching "strawberry" in several kinds.
**When**: `GET /v1/products?q=strawberry&category=mousse` searching `name`, `fact`, `description`, `layers`.
**Then**: Every item has `category` "mousse" and contains "strawberry" in a searched field; `total` is below the unfiltered search total when other kinds match.
Traces: SC-24 (DATA-004 AC-3 combination; DATA-004 AC-4)
Check: fetch_url

**Scenario**: No match and blank q
**Given**: The seed applied.
**When**: `GET /v1/products?q=zzzz`, then `?q=` and `?q=%20%20%20`, each compared with `GET /v1/products`.
**Then**: First: `items` `[]`, `total` 0. The other two bodies equal the plain list.
Traces: SC-25 (DATA-004 AC-5, AC-6)
Check: fetch_url

**Scenario**: Unknown search field
**Given**: The seed applied.
**When**: `GET /v1/zones?q=ha` with the search-field parameter naming `colour`.
**Then**: 400 with the error envelope naming the field.
Traces: SC-26 (DATA-004 failure)
Check: fetch_url

## Sorting and one record

**Scenario**: Sort by price both ways
**Given**: Live cakes with different small prices.
**When**: `GET /v1/products?sort=price&limit=100` and `?sort=-price&limit=100`.
**Then**: In the first, `price` never decreases down the list; in the second it never increases; both have the same `total`.
Traces: SC-27 (DATA-005 AC-1, AC-2)
Check: fetch_url

**Scenario**: Sort by rating puts unrated last
**Given**: Cakes with ratings and at least one without (arranged in the database if the seed has none).
**When**: `GET /v1/products?sort=-rating&limit=100`.
**Then**: The highest `rating` is first, ratings never increase, and every cake with no rating comes after all rated cakes.
Traces: SC-28 (DATA-005 AC-3)
Check: fetch_url

**Scenario**: Newest six reviews
**Given**: The seeded reviews.
**When**: `GET /v1/reviews?sort=-date&limit=6`.
**Then**: Exactly 6 items, dates never increase down the list, and the sixth's date is >= the date of every review not returned.
Traces: SC-29 (DATA-005 AC-4)
Check: fetch_url

**Scenario**: Ties keep seed order; zones by fee
**Given**: Two live cakes with the same `price`; the seeded zones.
**When**: `GET /v1/products?sort=price&limit=100` three times; `GET /v1/zones?sort=fee`.
**Then**: The tied cakes appear in seed order in all three answers (identical bodies). Zone fees never decrease and the first item is Hai Bà Trưng with `fee` 15000.
Traces: SC-30 (DATA-005 AC-5, AC-6)
Check: fetch_url

**Scenario**: Unknown sort field
**Given**: The seed applied.
**When**: `GET /v1/products?sort=colour` and `?sort=-colour`.
**Then**: Both answer 400 with the error envelope.
Traces: SC-31 (DATA-005 failure)
Check: fetch_url

**Scenario**: One record by id
**Given**: The seed applied.
**When**: `GET /v1/shop/mayngot`, `GET /v1/products/strawberry-red-velvet`, and `GET /v1/products?limit=100`, then `GET /v1/products/nope`.
**Then**: The shop record has id `mayngot`. The cake detail equals that cake's entry in the list (same field names and values). `nope` answers 404 with the error envelope.
Traces: SC-32 (DATA-006 AC-1, AC-2, AC-3)
Check: fetch_url

## Visibility

**Scenario**: Hidden cakes never reach a visitor
**Given**: One sold-out and one draft cake exist in the database (arranged by changing the status of two cakes, restored afterwards); the hidden rows are confirmed present in the database.
**When**: A visitor requests `GET /v1/products?limit=100`, `GET /v1/products?status=sold-out`, `GET /v1/products?status=draft` and `GET /v1/products/<sold-out id>` and `<draft id>`.
**Then**: Neither cake is in the list and `total` counts live cakes only; the status-filtered requests answer 200 with `items` `[]` and `total` 0; both detail requests answer 404 with the envelope.
Traces: SC-33 (DATA-007 AC-1, AC-2, AC-3)
Check: fetch_url

**Scenario**: Orders refused to a visitor
**Given**: Demo orders are seeded (the demo profile is on) so orders exist.
**When**: A visitor with no cookie requests `GET /v1/orders`, `GET /v1/orders/<an existing order code>`, `GET /v1/orders?phone=0987654321`, and `GET /v1/orders/NOPE`.
**Then**: All four answer 401 with the error envelope, identical in shape (no hint whether the order exists); the bodies contain no order code, customer name, phone or address from the seed.
Traces: SC-34 (DATA-007 AC-5, AC-6, AC-7)
Check: fetch_url

**Scenario**: Writes on public paths are 405
**Given**: A visitor, no session.
**When**: `POST`, `PUT`, `PATCH` and `DELETE` on `/v1/products` and on `/v1/products/strawberry-red-velvet`.
**Then**: Every request answers 405 and the product count and the cake's values are unchanged afterwards.
Traces: SC-35 (DATA-007 AC-9)
Check: fetch_url

**Scenario**: Private fields never in a public response
**Given**: The seed applied.
**When**: A visitor reads every public collection (`/v1/<name>?limit=100` for the eight public ones).
**Then**: No response body contains a key marked `private` in `schema.json` (`customer`, `phone`, `address`, `note`).
Traces: SC-34 (DATA-007 behaviour 4)
Check: fetch_url

**Scenario**: Admin views (deferred)
**Given**: Admin sign-in (ADMIN-002) is merged and a valid admin cookie exists.
**When**: The admin calls `GET /v1/products` and `GET /v1/orders`; then an expired cookie is sent to the same paths.
**Then**: Live, sold-out and draft cakes are all returned, and orders carry `customer`, `phone`, `address`, `note`; with the expired cookie the response equals a visitor's (hidden cakes absent, orders 401); `POST /v1/products` answers 405 with the admin cookie. If sign-in is not merged when this runs, the case is reported UNVERIFIED with that reason, and SC-33/SC-34 carry the checkable part.
Traces: SC-36 (DATA-007 AC-4, AC-8)
Check: fetch_url

## Frontend hooks and deletion

**Scenario**: Cakes page requests the API and draws 12 cards
**Given**: The deployed site with the API running.
**When**: `/cakes` is opened.
**Then**: The first collection request observed is `GET /api/v1/products` with `limit=12` and `status=live`, and 12 cake cards are rendered.
Traces: SC-37 (DATA-008 AC-1)
Check: render_url

**Scenario**: Base URL override
**Given**: A frontend build made with `VITE_API_URL=https://x.test` (reading the built bundle).
**When**: The bundle's data module is inspected for the request base.
**Then**: Requests are composed as `https://x.test/v1/<name>`; with the variable unset the base is `/api`. Where no such build is available this case is UNVERIFIED (no instrument builds a second frontend).
Traces: SC-37 (DATA-008 AC-2)
Check: fetch_url

**Scenario**: Load more appends and ranges are serialised
**Given**: `/cakes` open with the API answering; a catalogue with more than 12 live cakes.
**When**: The "load more" control is pressed once; then the price, kind, search and sort controls are set (price 300000–400000, birthday and mousse, text "straw", best rated).
**Then**: After one press the grid holds the first two pages' cards (24 when 30 or more exist, otherwise all) and the control is still present while cards remain unshown; the next request URL carries `price_from=300000`, `price_to=400000`, `category=birthday,mousse`, `q=straw`, `sort=-rating`; clearing the kind chips removes `category` from the next request URL (no `category=`).
Traces: SC-38 (DATA-008 AC-3, AC-4, AC-5)
Check: interact_page

**Scenario**: Loading and error states of the hook
**Given**: `/cakes` open.
**When**: The page is loaded with the products request delayed, and with the backend stopped (502 from the gateway), then `loadMore` is pressed after a page-2 failure and the backend restarted.
**Then**: While in flight the grid shows the loading placeholder, after the answer it shows cards; with the backend down the grid shows the page's own empty state "No cake matches that." and no JavaScript error escapes; page-1 cards remain when page 2 fails, and pressing load more again requests page 2 again. A check that needs a delayed or stubbed request, and the late-answer-ignored rule, are listed under Not checked here.
Traces: SC-39 (DATA-008 AC-6, AC-7, AC-8)
Check: interact_page

**Scenario**: Page number past the end is clamped
**Given**: An admin or catalogue list that takes `query.page` (the admin DataTable with its page control).
**When**: The list is opened with a page number past the last page.
**Then**: The page shown is the last page and its rows are the last page's rows.
Traces: SC-40 (DATA-008 AC-10)
Check: interact_page

**Scenario**: Cake page found, missing and hidden
**Given**: The site with the API; one cake sold out (arranged, restored afterwards).
**When**: `/cakes/strawberry-red-velvet`, `/cakes/nope` and `/cakes/<sold-out id>` are opened.
**Then**: The first shows the cake's name "Strawberry red velvet" and its prices; the other two show "That cake is not on the counter any more." with the link back to the cakes, and no error screen.
Traces: SC-41 (DATA-008 AC-11, AC-12, AC-13)
Check: render_url

**Scenario**: JSON files deleted and types intact
**Given**: The PR head.
**When**: `code/frontend/src/data/` is listed, and the diff under `code/frontend/src` is read.
**Then**: The folder holds exactly `index.ts` and `schema.json`; the nine record JSON files are deleted; the only other file under `src` changed is none (only `data/index.ts` and the deletions); `index.ts` still exports `useCollection`, `useRecord`, `schema`, `setCollection`, `collections` and the types `Source`, `Row`, `Field`, `Collection`, `Filter`, `Query`.
Traces: SC-42 (DATA-008 AC-14, DATA-009 AC-1)
Check: fetch_url

**Scenario**: Pages show the same records as before
**Given**: The site deployed with the API running and the seed applied.
**When**: Home, `/cakes`, `/cakes/strawberry-red-velvet`, About and Contact are rendered.
**Then**: The build is the one deployed (DATA-009 AC-2); Home shows live cakes, reviews and the zones/FAQ it showed before; Cakes shows 12 cards with their JSON names and prices; the cake page shows the JSON values; About shows the team and origins; Contact shows the delivery zones with their JSON fees — each matches the JSON values the earlier cases read.
Traces: SC-42 (DATA-009 AC-2, AC-3)
Check: render_url

## Not checked here

- Late answer to an earlier query is ignored (DATA-008 AC-9): needs one request delayed past a second; no instrument delays a request.
- `loading` true during flight measured exactly, and `useRecord` returning `loading` true: needs a stubbed or delayed request.
- p95 latency 500 ms over 50 requests (non-functional): no instrument times a series of requests.
- The `q` plus filters plus sort query's response time on the deployed host: same reason.
