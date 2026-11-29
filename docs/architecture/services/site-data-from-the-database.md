# Services — Site data from the database

Story: "Site data from the database" (module `data`, DATA-001 … DATA-009). Backend package `internal/data` (reads), plus the shared `internal/httpx` that this story creates because it is the first to need it. Tables: `docs/architecture/erd/site-data-from-the-database.md`. This file **extends** `docs/architecture/services.md` (the project-wide contract): the paths, the error catalog and the paging scheme there stand and are only made precise here; nothing is renamed.

All paths are written as the backend mounts them, **without `/api`**. The browser calls `/api/v1/...` (or `${VITE_API_URL}/v1/...`); the edge proxy strips `/api`. No route is mounted under `/api`.

## 1. Decisions made in this story

| # | Decision | Why / rejected alternative |
|---|---|---|
| S1 | **Who is an admin is a seam, not a dependency.** `data.New(pool, viewer)` takes `viewer func(*http.Request) (isAdmin bool, err error)`. In this story it is wired to a function that always returns `false` (no session exists in the system). Story 4 replaces that one wiring line with the real session lookup; no handler changes. | Importing `internal/auth` would make story 2 depend on story 4, which `overview.md` §7 forbids (3 and 4 are built in parallel on top of 2). Consequence stated in the story: until story 4 merges `orders` answers 401 to everyone and hidden cakes are never served; SC-36 waits. |
| S2 | **One query engine for all nine collections, driven by a Go-side registry** (§3). A request field name is looked up in the registry; only the registry's column expression is ever put in SQL; every value is a bind parameter. | Nine hand-written handlers would nine-fold the filter/sort/search rules. Rejected: building SQL from request names (injection), a generic `records` JSONB table (no FKs, no typed prices — `overview.md` §3). |
| S3 | **Hidden fields**: only the two keys that begin with `_` apart from `_source` (`products._invented`, `products._picture`) are admin-only. `categories.tint` is a `hidden` schema field too but is **returned to everyone** — the card tint is design the visitor's page draws. | `services.md` P1 says "hidden fields are admin only"; read literally it would strip `tint` and break the kind cards. The rule is stated per field in the registry. |
| S4 | **The unfiltered "does it exist for me" rule is 404, never 403**, and `orders` is 401 before any parameter is read. | A 403, or a 400 for a bad parameter, would confirm that an order or field exists. |
| S5 | **`count` and the page are two statements in one `READ ONLY` transaction** (`REPEATABLE READ`). | A window `count(*) OVER()` is lost when the page is empty, but DATA-002 AC-4 requires the true `total` on an empty page. One snapshot keeps `total` and `items` consistent. |
| S6 | **A parameter given twice (`?category=a&category=b`) is `400 INVALID_PARAMETER`**; the comma form is the only "any of". | Two readings (last wins, first wins, merge) would differ between clients and test tools. |
| S7 | **`q` is cut to 100 characters after trimming** (not refused); `a,b` lists hold at most 50 values (more is `400 INVALID_PARAMETER`); `page` above 1,000,000 is `400 INVALID_PARAMETER` (offset arithmetic stays in range). | A pasted paragraph in the search box must not become an error screen; the other two bounds only stop abuse. |
| S8 | **Text search uses `strpos(app_fold(col), app_fold($n)) > 0`, not `LIKE`.** | No escaping of `%`, `_`, `\`, so a user's `100%` is a literal. |

## 2. Cross-cutting contract (the foundation this story builds; later stories reuse it)

- **Base** `{scheme}://{host}/v1`. JSON, `snake_case`, `application/json; charset=utf-8`. Calendar days `YYYY-MM-DD` in `Asia/Ho_Chi_Minh`; timestamps RFC 3339 UTC; money whole VND (an integer in JSON). `GET /healthz` is the only route outside `/v1`.
- **Unknown route under `/v1`** answers `404 NOT_FOUND` in the envelope (register a `/v1/` catch-all) — the mux's plain-text 404/405 never reaches a client.
- **Trace header** `X-Request-Id`: accepted when it matches `^[A-Za-z0-9._-]{8,64}$`, else generated; echoed on every response and in every log line.
- **Error envelope** (every non-2xx of every `/v1` endpoint):

```json
{ "error": { "code": "MALFORMED_REQUEST", "message": "Human-readable sentence.",
             "details": [ { "field": "price_from", "code": "INVALID_PARAMETER", "message": "price_from must be a whole number." } ],
             "request_id": "01HX…" } }
```

  `details` only for `MALFORMED_REQUEST`; otherwise omitted. Consumers branch on `error.code`, then `details[].code`. SQL, stack, host names and constraint names are logged under the `request_id` and never returned.

- **Error catalog used by this story** (the project catalog; the rest of it belongs to later stories):

| Code | HTTP | Used here for |
|---|---|---|
| `MALFORMED_REQUEST` | 400 | `page`/`limit` not a whole number or below 1; a parameter that is not a field of the collection; a malformed typed value; a bad `sort`; a bad `q_fields` entry; a duplicated parameter; any query string on the detail route |
| `UNAUTHENTICATED` | 401 | `orders` (list or detail) without an admin session — today, always |
| `NOT_FOUND` | 404 | unknown route, collection, record; a record hidden from this caller |
| `METHOD_NOT_ALLOWED` | 405 | `POST`/`PUT`/`PATCH`/`DELETE` on `/v1/<collection>` or `/v1/<collection>/<id>`; header `Allow: GET, HEAD` |
| `INTERNAL` | 500 | a query that failed; a deadline that hit while the database *was* reachable |
| `UNAVAILABLE` | 503 | the database refused the connection (pgx connect error, `connection refused`, pool closed) |

  `details[].code` values used: `UNKNOWN_PARAMETER` (name not a field/parameter), `INVALID_PARAMETER` (value does not parse, duplicate, out of bounds). A client that meets a code it does not know treats it as a generic field error.

- **Pagination** (one scheme project-wide): `page` (1-based, default 1), `limit` (default **12**, max **100**). A `limit` above 100 is **answered as 100** and the answer says `limit: 100`; `page`/`limit` not a whole number or `< 1` is 400. Answer `{ "items": [...], "total": n, "page": p, "limit": l }`; `total` counts every match after filtering, not the page; a page past the last is `200` with empty `items` and the true `total`.
- **Default order** is total and stable: `seq` for catalogue collections, `(placed_at, code)` for `orders`. Every explicit `sort` appends the default order as the tiebreaker, so equal values keep seed order on every request.
- **Request deadline** 10 s, propagated to every query through `context`. **Pool**: bounded `pgx` pool.
- **Observability** (`services.md` §7 applies): one `slog` line per request with the matched route pattern — never the raw path or query string (an order code or phone could be in it).
- **`internal/httpx` contents this story creates**: request-id middleware, panic recovery to `500 INTERNAL`, `httpx.WriteError(w, r, code, message, details...)`, the `/v1/` not-found handler. No other helper is invented in advance.

## 3. Endpoints

| Id | Method and path | Auth | Traces to |
|---|---|---|---|
| P1 | `GET /v1/{collection}` | public; `orders`: admin session | DATA-002 … 005, 007, 008 |
| P2 | `GET /v1/{collection}/{id}` | public; `orders`: admin session | DATA-006, 007 |
| P3 | `POST` `PUT` `PATCH` `DELETE` on any P1/P2 path | none — always 405 | DATA-007 b.5 |

`{collection}` ∈ `categories, faqs, origins, products, reviews, shop, team, zones, orders`; anything else is 404. Routing: register `/v1/{collection}` and `/v1/{collection}/{id}` **without a method** so one handler answers every method inside the envelope. Order of decisions: unknown collection → 404 (any method; `POST /v1/accounts` is 404) → method other than `GET`/`HEAD` → 405 (so `POST /v1/orders` is 405, not 401) → `orders` and no admin → 401 (**before any parameter is parsed**, so `?phone=` cannot probe) → parse parameters → visibility → query. More specific patterns registered by later stories (`/v1/orders/lookup`, `/v1/checkouts`, `/v1/sessions…`, `/v1/uploads/{id}`, `/v1/admin/…`) win over the catch-alls by Go 1.22 pattern precedence.

### 3.1 Field registry (the contract of what can be filtered, sorted, searched, returned)

Kinds: `text`, `int`, `money` (bigint VND), `num` (numeric, returned as a JSON number), `bool`, `date` (`YYYY-MM-DD`), `ts` (timestamp), `list` (text[]), `ref` (id of another collection), `derived` (computed on read, returned only). Column names that differ from the API name are in the second column (project ERD D7). Flags: **F** filter by equality, **R** range `_from`/`_to` (kinds `int`, `money`, `num`, `date`, `ts`), **S** sortable (scalar, non-derived), **Q** searched by `q` when no `q_fields` is given, **A** returned to admins only, **P** private (never in a visitor's response; a visitor naming it is `UNKNOWN_PARAMETER`).

`id` is a field of every collection (F, S, Q off).

| Collection | Fields (API name → column; kind; flags) |
|---|---|
| `categories` | `name` text F S Q · `line` text F S Q · `image` text F · `sizes` list F Q · `serves` list F Q · `tint` int F R S |
| `zones` | `name` text F S Q (equality uses `app_fold`, so `name=ha dong` finds Hà Đông) · `fee` money F R S · `time` text F S Q |
| `shop` | `name` text · `founded` int · `cakes_baked` int · `cutoff` text · `daily_limit` int · `message_limit` int · `free_delivery_from` money · `slots` list · `extras`, `change_rule`, `no_show_rule` text — all F; scalars S; text/list Q; numbers R |
| `origins` | `name` · `what` · `search` — text F S Q |
| `faqs` | `q` → `question`, `a` → `answer` — text, **Q only** (a field named `q` collides with the search parameter: on `faqs` `q` is always the search parameter, so the question is searchable but not filterable or sortable) |
| `team` | `name` · `role` · `line` — text F S Q |
| `products` | `category` → `category_id` ref F S Q off · `name` text F S Q · `status` text F S · `price` money F R S · `price_m`, `price_l` money (nullable) F R S · `fact`, `description`, `allergens`, `keeps` text F S Q · `deal`, `month` bool F S · `layers` list F Q · `rating` num (nullable) F R S · `review_count` int F R S · `image`, `image_back`, `image_detail` text F · `_invented` → `invented` list **A** · `_picture` → `picture_note` text **A** |
| `reviews` | `name` text F S Q · `rating` int (nullable) F R S · `date` → `review_date` date (nullable) F R S · `cake` → `cake_id` ref (nullable) F S · `size` text F S Q · `text` → `body` text F Q |
| `orders` (admin only) | `code` text F S Q · `date` → `receive_date` date F R S · `slot` text F S · `status` text F S · `mode` text F S · `customer` text F S Q **P** · `phone` text F Q **P** · `district` → `district_id` ref (omitted for pickup) F S · `address` text F Q **P** · `note` text Q **P** · `subtotal`, `delivery_fee`, `total` money F R S · `payment` text F · `placed` → `placed_at` ts F R S · derived, returned only: `status_changed`, `district_name`, `items`, `lines` (§3.4) |

Typed values: a `money`/`int`/`num` that does not parse is `INVALID_PARAMETER`; a `bool` takes `true`/`false` only; a `date` takes `YYYY-MM-DD` that is a real calendar day; a `ts` takes `YYYY-MM-DD` (a `_to` day includes the whole Hà Nội day) or RFC 3339; the empty value is "no filter" for every type before it is parsed.

### 3.2 P1 `GET /v1/{collection}`

**Query parameters** — a closed set: `page`, `limit`, `q`, `q_fields`, `sort`, and per field `<field>`, `<field>_from`, `<field>_to` as the registry allows. Anything else is `400 MALFORMED_REQUEST` with `details[]` `{ "field": "<name>", "code": "UNKNOWN_PARAMETER" }`, never silently ignored (`?colour=red`). A name that is a real field but not allowed for that operation (a `_from` on text, a filter on a derived field, an admin-only or private field for a visitor) is also `UNKNOWN_PARAMETER` for the visitor and `INVALID_PARAMETER` for an admin; for the visitor it must be indistinguishable from a field that does not exist.

| Parameter | Rule |
|---|---|
| `<field>=v` | text: `app_fold(col) = app_fold(v)` (case, accents, `đ`=`d`); `int`/`money`/`num`: numeric equality; `bool`: `= v::bool`; `date`/`ts`: exact day; `ref`: slug equality; `list`: true when **any entry** equals `v` after folding |
| `<field>=a,b` | any of the listed values (the comma is the separator; a value cannot contain one); ANDs with other parameters |
| `<field>_from`, `<field>_to` | inclusive; either end alone; both ends allowed; numbers compare as numbers, dates as dates; a NULL value never matches a range (so `price_l_from=1` returns only cakes made in the large size); `from > to` is `200` with `items: []` and `total: 0` |
| empty value (`category=`, `price_from=`, `q=`, `sort=`) | filters nothing; equals the parameter being absent |
| `q=text` | trimmed, NFC-normalised, cut to 100 characters; blank = no filter. Matches when the folded text occurs inside the folded value of **any searched field**; a `list` field matches when any entry contains it. ANDs with every filter |
| `q_fields=a,b` | the fields `q` searches (the catalogue sends `name,fact,description,layers`). Absent or blank = every field flagged Q. A name that is not a field of the collection, or is not searchable, is `UNKNOWN_PARAMETER` naming it. Ignored when `q` is blank, but still validated |
| `sort=field` / `sort=-field` | ascending / descending on an S field. Numbers numerically, dates as dates, text by `app_fold(col)`. A NULL **or empty-string** value sorts last in either direction (`NULLS LAST`, empty text ranked after text). Ties fall to the default order. `sort=colour` is 400. At most one sort field |

SQL shape (identifiers come only from the registry; values only as bind parameters):

```sql
-- statement 1
SELECT count(*) FROM <table> [JOIN …] WHERE <visibility> AND <filters> AND <q>;
-- statement 2
SELECT <columns, never bytea or phone_tail> FROM <table> WHERE … ORDER BY <sort expr>, <default order> LIMIT $l OFFSET $o;
```

**Visibility** (applied first, ANDed to everything else; the registry does the dropping, not the handler):

| Caller | `products` | `orders` | Private (P) and admin-only (A) fields |
|---|---|---|---|
| Visitor, or a session that is missing, unknown, expired or signed out | `AND status = 'live'` in the list, in `total`, in every filter and the detail; `?status=sold-out` therefore returns `items: []`, `total: 0` | `401 UNAUTHENTICATED` for list and detail, body is the standard envelope only: no code, name, phone or address, no echo of any parameter | never returned; never filterable, sortable or searchable |
| Admin session (story 4) | every status | served like any collection with the P and A fields | included |

**Success** — `200`

```json
{ "items": [ { "id": "strawberry-red-velvet", "name": "Strawberry red velvet", "category": "birthday", "status": "live",
               "price": 320000, "price_m": 420000, "fact": "…", "deal": true, "month": false, "layers": ["…"],
               "rating": 4.8, "review_count": 112, "image": "/images/…", "_source": "owner" } ],
  "total": 14, "page": 1, "limit": 12 }
```

**Record shape (all collections, list and detail identical):** the `schema.json` field names plus `id` and `_source` (present only when `source` is not NULL). A **nullable column that is NULL is omitted** (`price_m`, `price_l`, `rating` of a cake; `rating`, `date`, `cake` of a review; `district` of an order) — "not made in this size" is the absence of the key. A NOT NULL text column is always present, `""` when empty. Lists are arrays of strings (`[]` when empty), money and counts are integers, `rating` of a cake is a JSON number (`4.8`, cast `::float8`), booleans are booleans, a review `date` is `YYYY-MM-DD`. Picture fields are returned **verbatim** (`/images/…` or `uploads/<uuid>`); the frontend hook turns `uploads/<uuid>` into `<base>/v1/uploads/<uuid>` (§4). Scanning into a typed struct per collection is generated from the registry, not hand-written per handler.

**Headers** — `Content-Type: application/json; charset=utf-8`; `Cache-Control: no-store` on `orders`, `no-cache` elsewhere (a price change must show at once); `X-Request-Id`.

**Errors** — `400 MALFORMED_REQUEST` (parameters), `401 UNAUTHENTICATED` (`orders`), `404 NOT_FOUND` (unknown collection), `405 METHOD_NOT_ALLOWED` (P3), `500 INTERNAL` (failed query, generic body), `503 UNAVAILABLE` (database refused the connection, generic body).

### 3.3 P2 `GET /v1/{collection}/{id}`

The record exactly as P1 returns it in a list, same visibility. `404 NOT_FOUND` for an unknown id, for a sold-out or draft cake as seen by a visitor, and for an id that is not a plausible slug (no query is run for it). `orders`: `401` for a visitor whether or not the code exists; for an admin `404` when absent; `{id}` is matched upper-cased. A query string on P2 is `400 UNKNOWN_PARAMETER`. Errors as P1.

### 3.4 P3 Writes on the public read paths

`POST`, `PUT`, `PATCH`, `DELETE` on `/v1/{collection}` or `/v1/{collection}/{id}` of a known collection answer `405 METHOD_NOT_ALLOWED` with `Allow: GET, HEAD` to every caller, signed in or not, change nothing, and read no body. Writes belong to `/v1/admin/…` (admin stories) and `POST /v1/checkouts` (orders story).

### 3.5 The `orders` record (admin reads; written by the orders story)

`id` = `code` (the same value twice, as `code`); `date`; `slot`; `status`; `status_changed` (RFC 3339 UTC, derived from `status_changed_at`); `mode`; `customer`, `phone` (digits only), `address`, `note` (all four private); `district` (omitted for pickup) and `district_name` (the zone's current name, omitted for pickup); `subtotal`, `delivery_fee`, `total`; `payment` (`cod`); `placed` (RFC 3339 UTC); `lines[]` (the order's lines by `position`: `cake`, `name`, `size`, `size_label`, `wish`, `quantity`, `unit_price`, `line_total`); `items[]` — one display string per line, `"<name> · <size_label> × <quantity>"` (e.g. `"Strawberry red velvet · 20 cm × 1"`), for the "Cakes" column. Lines are loaded for the page with **one** extra query (`WHERE order_id = ANY($1) ORDER BY order_id, position`), never one per order. `phone_tail` is never returned.

**Differences from the design's `orders.json`, with their frontend impact:** `items` is `"<name> · <size_label> × <n>"` (the JSON was `"1 × name, size — “wish”"`), `lines` is an array of objects (the JSON was pipe-joined strings), `district` is absent for pickup (the JSON had `""`), `placed` is a UTC instant (the JSON had a local time without a zone). The only frontend readers of `orders` are `Checkout` (`total` of `where: { date }` — a count, unaffected), the admin sidebar badge (`total` of `where: { status: "received" }`) and the admin order pages, which the admin stories move to `/v1/admin/orders`; none reads `items`/`lines`/`district`/`placed` through the data hook in this story. Until the admin session exists these reads answer 401, so `total` is 0 and no order is shown (accepted in the story's assumptions).

## 4. Frontend contract — `src/data/index.ts` (the only frontend file that changes)

The hooks keep every export and return shape (`useCollection`: `items, total, pages, page, hasMore, loading, error, loadMore`; `useRecord`: `item, loading, error`; `schema`, `setCollection`, `collections`, and the types `Source, Row, Field, Collection, Filter, Query`). `schema` is still read from `schema.json`. These decisions are the design's answer to DATA-008 and are binding on Dev:

| Topic | Decision |
|---|---|
| Base and URL | `const base = import.meta.env.VITE_API_URL ?? "/api"`; collection `GET ${base}/v1/${name}?…`, record `GET ${base}/v1/${name}/${encodeURIComponent(id)}`. Fetch with the browser's default `credentials` (same origin), so the admin session cookie travels once story 4 lands; no CORS is configured or needed |
| Query → parameters | `where` scalar → `field=value`; array → `field=a,b`; `{from,to}` → `field_from`, `field_to`; `q`; `search` → **`q_fields=a,b`**; `sort`; `page`; `pageSize` → `limit` (a `pageSize` above 100 is requested as 100). A filter that is empty (`""`, `[]`, `{}`, a range with neither end, `undefined`) is **not sent**. Values are `encodeURIComponent`-ed; the comma joining an array is the separator |
| Paging | Without `query.page`: page 1 on mount and whenever the query key changes; `loadMore()` requests `loaded page + 1` and appends; `hasMore = items.length < total`. With `query.page`: `items` is that page alone; `page` clamped into `1..pages` where `pages = max(1, ceil(total / limit))` — a page past the end re-requests the last page |
| Stale answers | Each request carries a sequence number; an answer to an earlier query or page is ignored (or `AbortController` abort plus the same guard) |
| Failure | Non-2xx or network failure → `error = new Error(...)` (message from the envelope when it parses, else a generic one), `loading = false`; items already loaded stay; `loadMore()` retries the page that failed. A `401` from `orders` is just such an error with `items: []`, `total: 0` |
| `useRecord` | `404` → `{ item: undefined, loading: false, error: null }`; other failures → `error`; while in flight `item` undefined and `loading` true |
| Pictures | Every field `schema.json` types `image` whose value starts with `uploads/` is rewritten to `${base}/v1/${value}` after the answer is parsed, so components never see the storage form |
| `setCollection` / `collections()` | Kept and unchanged in behaviour (the admin mock store and Studio use them): `collections()` starts empty (`{}`) and returns what `setCollection` wrote **plus rows the hooks have fetched**, merged by `id`, never overwriting a row written by `setCollection`. This keeps the admin forms' reference labels (`fields.tsx`) working after the JSON files are gone: `Form.tsx` loads referenced collections with `pageSize: 200`, which is requested as 100 — enough for every ref collection (≤ 15 kinds, ~12 districts, ≤ 100 cakes) |
| Deletion | The nine record JSON files are deleted; `src/data/` holds exactly `index.ts` and `schema.json`; no `import.meta.glob` of records remains |

Known, accepted effect: the admin order mock `lib/mock/orders.ts` reads `collections().orders`, which is empty until story 5 replaces it with `/v1/admin/orders`, so admin order pages show no orders between the two merges (the SRS says the same).

## 5. Tests the design requires of the implementation

- `app_fold`: every letter of the map in both cases, `đ`/`Đ`, an NFD input after NFC, and under a `C`-locale database.
- Query engine, table-driven against a real database (`TEST_DATABASE_URL`, skipped without it like the rest): each of SC-9 … SC-35 through the HTTP handler — paging/clamping, equality/any-of/ranges incl. exact boundaries, `from > to`, `q` with and without `q_fields`, `faqs` `q`, sort with NULLs and ties, unknown field/sort/q_fields, duplicates, 405 on the four methods, 401 body free of `code|customer|phone|address`, sold-out and draft cakes present in the table and absent from every visitor answer.
- Seed: row counts per collection (constants taken from the JSON before deletion), SC-3, 4, 5, 8; a second `Migrate` changes no count; `INSERT INTO products` with an unknown category fails and stores nothing; every stored string is NFC; demo orders: flag on → 7 orders with lines whose sums match, flag off → 0 rows.
- Failure injection: a closed pool answers `503 UNAVAILABLE` with the generic body; a forced query error answers `500 INTERNAL`; neither body contains SQL, a table name or a host.
- Frontend (Vitest, fetch mocked): SC-37 … SC-41 and the stale-answer and retry cases.

## 6. Compatibility with the merged contracts

No conflict with `erd.md` or `services.md`. Precisions only: S3 reads "hidden fields admin only" as the two `_` fields (so `tint` stays public); `app_fold` maps both cases (S2 of the ERD file); `UNAVAILABLE` stays "database refused the connection", a failed query is `INTERNAL`; the detail route refuses a query string; `q_fields` is the companion parameter (the open question of `services.md` §9, answered here and sent by the hook). The viewer seam (S1) is the only structural addition and exists so stories 2 and 4 stay independent.
