# SRS — Site data

Module: `data`
Design: [View the approved design](http://localhost:9402)
Design system: `design/design-system.md`

> Covers only the plan item "Site data from the database". Order placing and lookup live in `orders`; sign-in and every write to the records live in `admin`.

## 1. Purpose

Mây Ngọt's cakes, kinds, delivery districts, reviews, shop rules, team, questions and fruit origins are today JSON files inside the frontend. This module moves them into the database, serves them through a read-only paged API, and makes the frontend read that API through the same hooks, so no page changes. Without it the owner could never change a price or a district without a code change, and the order and admin modules would have nothing to read.

## 2. Actors

| Actor | Who they are | What they may do in this module |
|---|---|---|
| Visitor | Anyone on the public site, not signed in | Read the public collections (never `orders`; for `products` only cakes that are on sale) |
| Admin | The owner or a staff account signed in (module `admin`) | Everything a visitor may, plus read hidden cakes (sold out, draft) and the `orders` collection |

## 3. Scope

**In scope** — the function specified below, by its plan title:

- Site data from the database

**Out of scope**

- Creating, changing or deleting records through the API — module `admin` (products, kinds, districts, reviews) and module `orders` (orders).
- The admin sign-in and session — module `admin`. Until it exists the `orders` collection is refused to everybody (DATA-007).
- Order lookup by code and phone — module `orders`.
- Words that are not records (`content.json`, page copy, owner contact details) — they stay in the file.
- A loading or error screen for any page — the pages are not changed (DATA-008); only the hooks expose `loading` and `error`.

## 4. Functional requirements

### 4.1 Site data from the database

**Requirement DATA-001 — Collections stored and seeded**

*As the* owner, *I want* every record I edited in the Studio to be in the database exactly as it was, *so that* the live site shows what I approved.

Behaviour:

1. Nine collections are stored: categories, faqs, orders, origins, products, reviews, shop, team, zones.
2. Each collection holds one column per field of `schema.json`: `price` fields as numbers in VND, `image` and `url` as text, `list` fields as ordered lists of text, `bool` fields as booleans. A record's `id` is its unique key. A `_source` value is kept as `source`.
3. A `ref:<collection>` field (product `category`, review `cake`, order `district`) must point to an existing record of that collection; a record pointing nowhere is refused.
4. A seed inserts every record of every `src/data/<name>.json` exactly as written, **except `orders`**: `orders.json` holds invented customers, phones and addresses (`_source: assumed`), so it is seeded only when the demo profile is switched on (`SEED_DEMO_ORDERS=true`, set for the test deployment and never for the live one). In the live database the `orders` table exists and starts empty, so no invented order shows in the owner's list, counts toward the day's limit or raises the "Waiting to confirm" badge. No other record is lost, renamed or re-priced; list order is kept.
5. Applying the migrations again does not duplicate records.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | The seed has been applied with the demo profile on | The row count of each of the nine collections is read directly in the database (an admin session is not needed) | Each equals the number of records in its JSON file before the seed |
| AC-1a | The seed has been applied with the demo profile off (as live) | The row count of each collection is read directly in the database | `orders` is 0; each of the other eight equals the number of records in its JSON file |
| AC-2 | The seed has been applied | The product `strawberry-red-velvet` is read | Its `price`, `price_m`, `price_l`, `name`, `category`, `status` equal the JSON values |
| AC-3 | The seed has been applied | The zone `ha-dong` is read | Its `fee` is 50000 and its `time` is "About 55 minutes" |
| AC-4 | The seed has been applied | The category `birthday` is read | `sizes` is `["16 cm","20 cm","24 cm"]` in that order and `serves` is `["4–6 people","8–10 people","12–16 people"]` |
| AC-5 | A product is inserted with a `category` that does not exist | The insert runs | It is refused and nothing is stored |
| AC-6 | The migrations have been applied once | They are applied a second time | No collection's row count changes |
| AC-7 | The seed has been applied | The `shop` record `mayngot` is read | `message_limit` is 30, `daily_limit` is 40, `free_delivery_from` is 700000, `cutoff` is "18:00" |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Invalid reference | A `ref` field names a record that is not there | Refused (AC-5) |
| Repeat run | Migrations or seed applied twice | No duplicates (AC-6) |

**Data touched** — one entity per collection; fields and types are `src/data/schema.json`. Physical schema is in `docs/architecture/erd.md`.

| Field | Type | Required | Rule |
|---|---|---|---|
| id | text | yes | Unique within its collection |
| every schema field | per schema | per schema | `required: true` fields are never empty |
| source | text | no | `owner`, `assumed` or `web:<url>`; returned as `_source` |

**Requirement DATA-002 — Paged list**

*As a* visitor's browser, *I want* a page of a collection, *so that* a page loads only what it shows.

Behaviour:

1. `GET /v1/<collection>?page=&limit=` answers `{"items": [...], "total": n, "page": p, "limit": l}`. `total` counts every match, not the page.
2. Defaults are `page=1`, `limit=12`. A `limit` above 100 is answered as 100 and `limit` in the answer says 100.
3. Without `sort` the order is the seed's order, and it is the same on every request. Records are returned with the field names the JSON used (including `id` and `_source`).
4. A page past the last answers an empty `items` with the true `total`.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | 12 or more live cakes | `GET /v1/products` | `items` has 12 records, `page` is 1, `limit` is 12, `total` is the count of live cakes |
| AC-2 | The same data | `GET /v1/products?page=2&limit=5` twice | The two answers are identical and page 2 starts where page 1 ended |
| AC-3 | Any collection | `GET /v1/zones?limit=500` | `limit` in the answer is 100 |
| AC-4 | 12 zones | `GET /v1/zones?page=9&limit=12` | `items` is empty and `total` is 12 |
| AC-5 | The seed | `GET /v1/zones` | Records come back in the order of `zones.json` |
| AC-6 | The seed | A record is read from the API and from the JSON | The set of field names is the same (and `_source` is present) |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Invalid input | `page` or `limit` is not a whole number, or is below 1 | 400 with the service error envelope; nothing else changes |
| Not found | The collection name does not exist | 404 |
| Upstream failure | The database is unreachable | 5xx with a generic envelope; no internal text in the body |

**Requirement DATA-003 — Filters and ranges**

*As a* page, *I want* to narrow a list by field, *so that* the catalogue can show "mousse under 400.000 ₫".

Behaviour:

1. `<field>=<value>` keeps records whose field equals the value. Text is compared ignoring case and accents (`đ`/`Đ` count as `d`). Booleans take `true`/`false`; numbers compare as numbers.
2. `<field>=a,b` keeps records matching any of the listed values.
3. `<field>_from=` and `<field>_to=` keep records whose field is at or above / at or below the value, inclusive, either end alone or both. Numbers compare as numbers, dates (`YYYY-MM-DD`) as dates.
4. An empty value (`category=`, `price_from=`) filters nothing. Several filters combine with AND. `total` counts after filtering.
5. Any schema field may be filtered, except where DATA-007 withholds it.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | Cakes of three kinds | `GET /v1/products?category=mousse` | Every item has `category` "mousse" and `total` is the number of mousse cakes on sale |
| AC-2 | The same | `GET /v1/products?category=birthday,mousse` | Items are of those two kinds only |
| AC-3 | Small prices differ | `GET /v1/products?price_from=300000&price_to=400000` | Every item's `price` is between 300000 and 400000 inclusive; a cake at exactly 300000 and one at exactly 400000 are included |
| AC-4 | Some cakes have no `price_l` | `GET /v1/products?price_l_from=1` | Only cakes made in the large size are returned |
| AC-5 | Reviews with dates | `GET /v1/reviews?date_from=2026-01-01` | Only reviews dated on or after that day |
| AC-6 | The seed | `GET /v1/products?category=&price_from=` | The answer equals `GET /v1/products` |
| AC-7 | The seed | `GET /v1/zones?name=ha dong` | One item, `ha-dong` |
| AC-8 | The seed | `GET /v1/reviews?id=r01,r13,r25` | The three reviews with those ids |
| AC-9 | The seed | `GET /v1/products?deal=true` | Only cakes with `deal` true |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Unknown field | `?colour=red` | 400 naming the field; not silently ignored |
| Malformed range | `price_from=abc` on a price field | 400 |
| Boundary | `price_from` greater than `price_to` | 200 with an empty `items` and `total` 0 |

**Requirement DATA-004 — Search text**

*As a* visitor, *I want* to type a word and find cakes, *so that* "strawberry" or "da lat" works without exact spelling.

Behaviour:

1. `q=<text>` keeps records where the text appears inside any searched field, ignoring case and accents (`đ` = `d`).
2. The searched fields are the ones the caller names in a companion parameter; the catalogue names `name`, `fact`, `description`, `layers`. When none are named, every text field is searched. A list field (`layers`) matches when any of its entries contains the text.
3. A blank `q` filters nothing. `q` combines with the filters of DATA-003 by AND.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | A cake named "Strawberry red velvet" | `q=STRAWBERRY` and `q=strawberry`, searching `name` | Both answers contain it and are identical |
| AC-2 | A cake with a layer containing "mango" | `q=mango`, searching `layers` | That cake is returned |
| AC-3 | The zone Hà Đông | `GET /v1/zones?q=ha dong` | It is returned |
| AC-4 | `q=strawberry` and `category=mousse` | `GET /v1/products` with both | Only mousse cakes containing the text |
| AC-5 | A word that is in no cake | `q=zzzz` | `items` empty, `total` 0 |
| AC-6 | The seed | `q=` or `q=   ` | Same as no `q` |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Unknown search field | The companion parameter names a field the collection does not have | 400 |

**Requirement DATA-005 — Sorting**

*As a* visitor, *I want* cakes by price or rating, *so that* I can read "Price, low to high" and "Best rated".

Behaviour:

1. `sort=<field>` is ascending, `sort=-<field>` descending (`price`, `-price`, `-rating`, `-date`, `fee`, `date`).
2. Numbers sort numerically, dates and text in natural order. Records with an empty sort field come last in either direction.
3. Records equal on the sort field keep the seed's order.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | Cakes with different small prices | `sort=price` | `price` never decreases down the list |
| AC-2 | The same | `sort=-price` | `price` never increases down the list |
| AC-3 | Cakes with ratings | `sort=-rating` | Highest rating first; a cake with no rating is last |
| AC-4 | Reviews | `sort=-date&limit=6` | The six most recent reviews, newest first |
| AC-5 | Two cakes with the same price | `sort=price` | They appear in seed order, on every request |
| AC-6 | The seed | `GET /v1/zones?sort=fee` | Fees ascend; Hai Bà Trưng (15000) first |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Unknown sort field | `sort=colour` | 400 |

**Requirement DATA-006 — One record**

*As a* page, *I want* one record by id, *so that* a cake page or the shop rules can load.

Behaviour:

1. `GET /v1/<collection>/<id>` answers the record with the same field names as the list.
2. An id that does not exist, or that DATA-007 hides from this caller, answers 404.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | The seed | `GET /v1/shop/mayngot` | The shop record |
| AC-2 | The seed | `GET /v1/products/strawberry-red-velvet` | That cake, equal to its list entry |
| AC-3 | No such id | `GET /v1/products/nope` | 404 |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Not found | Unknown id | 404 with the service error envelope (AC-3) |

**Requirement DATA-007 — What the public may and may not read**

*As the* owner, *I want* hidden cakes and customers' details kept out of the public API, *so that* a sold-out cake is not on the site and no stranger can read my orders.

Behaviour:

1. For a visitor, `products` answers only cakes with `status` "live" — in the list, in `total`, in the detail and in every filter. A request such as `?status=sold-out` answers an empty list, and the detail of a sold-out or draft cake answers 404.
2. For an admin (a valid session from module `admin`), `products` answers every cake, whatever its status.
3. The `orders` collection (list and detail) answers 401 to a visitor, and nothing of any order is in the body. For an admin it is served as any collection. While no admin session exists in the system, it answers 401 to everyone.
4. A field that `schema.json` marks `private` (orders: `customer`, `phone`, `address`, `note`) is never in a response to a visitor, in any collection.
5. This module offers no way to create, change or delete a record; `POST`, `PUT`, `PATCH` and `DELETE` on the public read paths `/v1/<collection>` answer 405 to every caller, signed in or not. Writes by the owner belong to module `admin` and live under a different prefix, `/v1/admin/` (ADMIN-003), so this rule stays true after that module is merged.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | A sold-out and a draft cake exist | A visitor calls `GET /v1/products` | Neither is in `items`, and `total` counts live cakes only |
| AC-2 | The same | A visitor calls `GET /v1/products?status=sold-out` | `items` is empty |
| AC-3 | The same | A visitor calls `GET /v1/products/<sold-out id>` | 404 |
| AC-4 | The same | An admin calls `GET /v1/products` | Live, sold-out and draft cakes are all returned. *Verifiable once ADMIN-002 (sign-in) is merged; until then Test checks that hidden cakes are never served to a visitor (AC-1 to AC-3) and that the hidden rows exist in the database.* |
| AC-5 | Orders exist | A visitor calls `GET /v1/orders` | 401, and the body contains no code, name, phone or address |
| AC-6 | Orders exist | A visitor calls `GET /v1/orders/<code>` | 401 |
| AC-7 | Orders exist | A visitor calls `GET /v1/orders?phone=0987654321` | 401 (the filter does not let a phone be tested) |
| AC-8 | An admin session | `GET /v1/orders` | Orders are returned with `customer`, `phone`, `address`, `note`. *Verifiable once ADMIN-002 (sign-in) is merged. Until then Test checks AC-5 to AC-7 for everyone (401 with no admin session in the system, behaviour 3) and that the stored order rows carry the private fields.* |
| AC-9 | A visitor, or (once ADMIN-002 is merged) a signed-in admin | `POST /v1/products` | 405 in both cases; the cake is created only through `POST /v1/admin/products` (ADMIN-012) |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Not permitted | A visitor asks for `orders` | 401 with the service error envelope; no hint whether the order exists |
| Expired session | An admin cookie that is no longer valid | Treated as a visitor |

**Requirement DATA-008 — Frontend hooks read the API**

*As a* page, *I want* `useCollection` and `useRecord` to keep their shape but read the API, *so that* no page or component changes.

Behaviour:

1. `src/data/index.ts` is rewritten and nothing else in the frontend is edited. It keeps every export (`useCollection`, `useRecord`, `schema`, `setCollection`, `collections`, and the types `Source`, `Row`, `Field`, `Collection`, `Filter`, `Query`) and what `useCollection` returns: `items`, `total`, `pages`, `page`, `hasMore`, `loading`, `error`, `loadMore`. `schema.json` stays and `schema` is still read from it.
2. The base is `import.meta.env.VITE_API_URL ?? "/api"`; the hooks call `<base>/v1/<name>` and `<base>/v1/<name>/<id>`.
3. A query becomes parameters: `where` scalars `field=value`; arrays `field=a,b`; ranges `field_from` / `field_to`; `q`; the searched fields; `sort`; `page`; `pageSize` as `limit` (a `pageSize` above 100 is requested as 100). An empty filter value is not sent.
4. Without `query.page`, the first page loads on mount and `loadMore()` appends the next page to `items`; `hasMore` is true while `items.length < total`. With `query.page`, `items` is that page alone and `page` is clamped into range (a page past the end shows the last page).
5. `loading` is true from the request until its answer. A failed request sets `error` to an `Error` and `loading` to false; items already loaded stay; `loadMore()` retries the failed page. When the query changes, the first page replaces `items`, and an answer to an earlier query that arrives late is ignored.
6. `useRecord` answers `{ item, loading, error }`: while loading `item` is undefined and `loading` true; a 404 gives `item` undefined, `loading` false and `error` null; another failure gives `error`.
7. Pages are unchanged: where a page already draws a loading placeholder or an empty or not-found state (DataTable's loading, the cake page's blank wait and "That cake is not on the counter any more.", admin "This record is not here"), that is what shows. No new loading or error screen is added by this function.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | The API answers | `/cakes` is opened | The first request is `GET /api/v1/products` with `limit` 12 and `status=live`, and 12 cards render |
| AC-2 | `VITE_API_URL` is set to `https://x.test` | A collection loads | The request goes to `https://x.test/v1/...` |
| AC-3 | 30 matches, no `page` in the query | `loadMore()` is called once | `items` has 24 records, `hasMore` is true, `total` is 30 |
| AC-4 | `price: {from: 300000, to: 400000}`, `category: ["birthday","mousse"]`, `q: "straw"`, `sort: "-rating"` | The request is sent | It carries `price_from=300000&price_to=400000&category=birthday,mousse&q=straw&sort=-rating` |
| AC-5 | `where: { category: "" }` | The request is sent | `category` is not in the request |
| AC-6 | A request is in flight | The hook is read | `loading` is true; after the answer it is false |
| AC-7 | The API answers 500 | The hook is read | `error` is an `Error`, `loading` false, `items` empty |
| AC-8 | Page 1 loaded, then the page-2 request fails | `error` is set | `items` still holds page 1; `loadMore()` requests page 2 again |
| AC-9 | The query changes while the first answer is pending | The first answer arrives last | Its records are not shown |
| AC-10 | `query.page` is 7 and only 3 pages exist | The hook settles | `page` is 3 and `items` is page 3 |
| AC-11 | The cake `strawberry-red-velvet` exists | `useRecord("products", id)` | `item` is that cake |
| AC-12 | The id does not exist | `useRecord` settles | `item` undefined, `loading` false, `error` null |
| AC-13 | A cake id that is sold out, as a visitor | `/cakes/<id>` is opened | "That cake is not on the counter any more." with the link back |
| AC-14 | The change is built | The diff is read | Only `src/data/index.ts` and the deleted JSON files changed under `src`; the type exports are still importable |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Upstream failure | The API is unreachable or answers 5xx | `error` set (AC-7); the page shows what it shows with no records |
| Empty result | `total` is 0 | `items` empty, `hasMore` false; the page's own empty state shows (e.g. "No cake matches that.") |
| Stale answer | An older request answers late | Ignored (AC-9) |

**Requirement DATA-009 — The JSON files are gone**

*As the* team, *I want* the JSON records removed from the frontend, *so that* the database is the only copy and the deployment can proceed.

Behaviour:

1. `src/data/` holds `schema.json` and `index.ts` only. `categories.json`, `faqs.json`, `orders.json`, `origins.json`, `products.json`, `reviews.json`, `shop.json`, `team.json`, `zones.json` are deleted.
2. The frontend builds and no module imports a deleted file or globs the folder for records.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | The change is merged | `src/data/` is listed | It contains exactly `index.ts` and `schema.json` |
| AC-2 | The same | The frontend is built | The build succeeds with no reference to a deleted file |
| AC-3 | The same | The site is opened with the API running | Home, Cakes, Cake, About and Contact show the same records as before the move |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| — | — | Not applicable: this function is a deletion with no runtime failure of its own; runtime failures are DATA-008 |

## 5. Screens

This module has no screen of its own. It changes where the existing screens' records come from, and the screens draw only what the approved design already draws.

| Screen | Section in the design | Functions it serves | States that must exist |
|---|---|---|---|
| Cakes `/cakes` | The counter: count, chips, grid | DATA-002–005, 007, 008 | default, empty ("No cake matches that.") |
| Cake `/cakes/:id` | One cake | DATA-006–008 | default, loading (blank wait area), not found ("That cake is not on the counter any more.") |
| Home, Our story, Contact, Bag, footer | Cards, reviews, team, FAQ, zones table | DATA-002, 008 | default |
| Admin lists and record pages | DataTable, record form | DATA-002, 005, 008 | default, loading (DataTable), empty ("Nothing here yet", "Nothing matches those filters"), record not found ("This record is not here") |

## 6. Non-functional requirements

| Area | Requirement |
|---|---|
| Performance | `GET /v1/products?limit=12` with a `q`, two filters and a `sort` answers within 500 ms at p95 over the seeded data on the deployed host, 50 sequential requests |
| Localisation | Search and equality ignore case and Vietnamese diacritics, `đ`/`Đ` included |
| Privacy | Customer name, phone, address and note are readable only by a signed-in admin |
| Data integrity | The seed loses no record; refs never point at a missing record |

## 7. Dependencies and assumptions

- **Depends on:** `admin` (sign-in) for the admin session DATA-007 reads; until then `orders` is refused to everyone and hidden cakes are never served.
- **Assumption (accepted for the owner):** the invented sample orders of the design (`orders.json`, `_source: assumed`) are not put in the live database; they are seeded only in the demo profile. The criteria of other modules that need orders create them themselves (by placing them, or by the test fixture) and do not rely on the seed.
- **Assumption:** criteria that need an admin session (DATA-007 AC-4 and AC-8) cannot run when this item is verified, because sign-in is a later plan item; they are marked "verifiable once ADMIN-002 is merged" and are run at the verification of the first admin item.
- **Assumption:** the admin and order stories that follow replace the pages' use of `orders` (checkout's "booked" count, admin lists) with their own endpoints. Between those merges the admin orders pages show no orders.
- **Assumption:** Home's shop rating is computed from the cakes the API serves (live cakes), so it excludes hidden cakes.
- **Assumption:** a filter value cannot itself contain a comma (a comma means "any of").

| Open question | Proposed default | Who decides |
|---|---|---|
| Should the hook show an error screen when the API is down? | No: pages unchanged; only the hook exposes `error` | Stakeholder |

## 8. Traceability

| Plan item | Requirement ids | Test cases |
|---|---|---|
| Site data from the database | DATA-001, DATA-002, DATA-003, DATA-004, DATA-005, DATA-006, DATA-007, DATA-008, DATA-009 | `test-cases/site-data-from-the-database.md` |
