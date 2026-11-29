# Service & Interface Design — Mây Ngọt

Last updated: 2026-11-29
Source: `docs/data/SRS.md`, `docs/orders/SRS.md`, `docs/admin/SRS.md`, `docs/site/SRS.md`, `docs/architecture/erd.md`, `docs/architecture/overview.md`

Every path below is written the way the backend mounts it, **without `/api`**. Browsers reach it as `/api/v1/...` through the deploy proxy, which strips `/api`. Handlers and the backend review use `/v1/...` only.

## 1. Service map

```mermaid
flowchart LR
    Browser[Vite + React frontend] -->|HTTPS / JSON, same origin via /api proxy| API[Go API service]
    API -->|SQL, pgx| DB[(PostgreSQL 16)]
    API -->|HTTPS, background, best effort| AT[Agent Team inbox]
    Browser -->|HTTPS, contact form only| AT
```

| Service | Responsibility | Owns (tables) | Depends on | Deploy unit |
|---|---|---|---|---|
| `api` (Go, `code/backend/cmd/api`) | Public read API for the nine collections, picture serving, order placing and lookup, sign-in and sessions, the whole `/v1/admin/` area | all of the ERD: `categories`, `products`, `zones`, `reviews`, `origins`, `faqs`, `team`, `shop`, `orders`, `order_lines`, `accounts`, `sessions`, `rate_events`, `uploads` | PostgreSQL; Agent Team inbox (optional) | one container |

**Why these boundaries** — single service: no boundary justified yet. One shop, tens of orders a day, one owner; a second service would have to deploy with the first on every change. Inside the binary, one Go package owns the SQL of each table group (only the owner writes it; others call it): `data` reads all catalogue tables and `orders`; `admin` writes `products`, `categories`, `zones`, `reviews` and changes `orders.status`; `orders` writes `orders` and `order_lines`; `auth` writes `accounts` and `sessions`; `uploads` writes `uploads`; `rate_events` is written through one shared throttle helper (`internal/httpx`) by `auth` and `orders`.

**Frontend ownership** — the frontend owns no data. The one thing it sends elsewhere is the contact-form message, which the browser posts straight to Agent Team through `src/site.ts` (SITE-011). That is not an endpoint of this service and is specified in §5 only so nobody builds one.

## 2. Cross-cutting contract

### 2.1 Base

- Base URL: `{scheme}://{host}/v1` (browser: `/api/v1`, or `${VITE_API_URL}/v1`). `GET /healthz` is the only route outside `/v1`; it is infrastructure and not part of this contract.
- Content type: requests and responses are `application/json; charset=utf-8`, except the picture upload (`multipart/form-data`, §3.5) and picture download (`image/*`). A write with any other request content type is `400 MALFORMED_REQUEST`.
- Versioning: URL path major version. Everything here is `v1`.
- Trace header: `X-Request-Id` is accepted from the caller if it matches `^[A-Za-z0-9._-]{8,64}$`, otherwise generated; echoed on every response and in every log line.
- Field naming: JSON is `snake_case`. The public records keep the field names the frontend already uses (`price_m`, `date`, `text`, `q`, `_source` …), which are the `schema.json` names, not the column names (ERD D7).
- Timestamps are RFC 3339 UTC (`2026-11-28T03:12:00Z`); calendar days are `YYYY-MM-DD` in Hà Nội time (`Asia/Ho_Chi_Minh`); money is a whole number of VND.
- Unknown route in `/v1`: `404 NOT_FOUND` in the envelope (the mux's plain-text 404/405 never reaches a client).
- Same origin only: no CORS headers are sent. The deployed proxy and the dev proxy make browser and API one origin.

### 2.2 Authentication and authorization

| Aspect | Decision |
|---|---|
| Mechanism | Server-side session. Sign-in creates a `sessions` row and sets a cookie; the cookie value is a random 32-byte token (base64url), only its SHA-256 is stored |
| Cookie | Name `mn_session`; `Path=/`; `HttpOnly`; `SameSite=Lax`; `Max-Age=604800` (7 days); `Secure` when the request came over https (`r.TLS != nil` or `X-Forwarded-Proto: https` from the proxy) |
| Token lifetime | 7 days from sign-in, **not extended by use** (ADMIN-002 b.1) |
| Refresh | None. After 7 days the owner signs in again |
| Transport | The cookie only. No `Authorization` header, no token in a URL or body. A browser on another site cannot send it on a cross-site write (SameSite=Lax) |
| Roles | `owner` and `admin`. They can do exactly the same things; the role is shown, not enforced (ADMIN §2), so no endpoint returns `PERMISSION_DENIED` |
| Enforcement point | **One middleware wrapping the whole `/v1/admin/` subtree.** It runs before routing inside the subtree, so an unknown `/v1/admin/...` path answers 401 to a visitor (never 404, which would reveal what exists) and a new route cannot skip it. Outside `/v1/admin/`, `GET /v1/products` and `GET /v1/orders…` (collection API) read the session *optionally*; `GET /v1/sessions/current` and `DELETE /v1/sessions/current` check it themselves |
| Sign-in secrets | `ADMIN_EMAIL`, `ADMIN_PASSWORD` (declared with `request_secret`): at start, after migrations, **only if `accounts` is empty and both are non-empty**, the backend creates one `owner` account (bcrypt cost 12; name = the email's first part). A pair that is empty is skipped, logged ("sign-in unavailable"), and the public site keeps working. A later start with accounts present changes nothing, including the password (ADMIN-001 AC-2) |
| Session signing key | **None exists.** Sessions are opaque random tokens looked up in Postgres, so there is no signing or HMAC secret to supply, generate or lose, and none may be added. Restarting the service does not end sessions |

A session that is missing, unknown, expired or signed out is treated as "no session": admin routes answer `401 UNAUTHENTICATED`; collection routes treat the caller as a visitor (DATA-007 "Expired session"). A new sign-in made while a valid cookie is present ends the old session first.

### 2.3 Error contract

Every non-2xx response from every `/v1` endpoint has this shape:

```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Human-readable sentence, safe to show a user.",
    "details": [
      { "field": "lines[0].wish", "code": "TOO_LONG", "message": "A message can have at most 30 letters." }
    ],
    "request_id": "01HX…"
  }
}
```

- `details` is present only for `VALIDATION_FAILED`, `MALFORMED_REQUEST` (naming the bad parameter or field) and `CONFLICT` (`IN_USE`, `DAY_FULL`); otherwise omitted. `field` is a JSON path in the request (`lines[1].size`, `price_m`) or a query parameter name.
- Consumers branch on `error.code`, then on `details[].code`. `message` is display text.
- **The shop's sentences are the one place `message` is relied on for display**: where the SRS quotes a sentence (sign-in, order refusals, deletion refusals, upload refusals) the server returns exactly that sentence in `error.message`, and for `VALIDATION_FAILED` on `POST /v1/checkouts` and on every admin write, `error.message` equals the **first** `details[].message` so a client can show one line without iterating. The frontend shows `error.message`; it never branches on its text.
- `request_id` is omitted on the two answers that must be byte-identical for different causes (§3.3 sign-in 401, §3.6 lookup 404); the header `X-Request-Id` still carries it. A byte-identical constant body is what ADMIN-002 AC-3 and ORDERS-007 AC-6 demand.
- Internal detail (SQL, stack, host names) is logged under the `request_id`, never returned.

**Error catalog** — the full closed set for this project.

| Code | HTTP | Meaning | Retryable |
|---|---|---|---|
| `MALFORMED_REQUEST` | 400 | Body is not valid JSON or not a JSON object, wrong request content type, a query parameter that is malformed or not defined by the endpoint (`page=abc`, `?colour=red`, `sort=colour`), a body field the contract does not define, or the honeypot field is filled | no |
| `VALIDATION_FAILED` | 422 | Well-formed request whose values break a rule — length, range, format, blank, wrong type of a defined body field, unknown reference, duplicate name, picture type or size, order rules (earliest day, wish length, cake no longer on sale) | no |
| `UNAUTHENTICATED` | 401 | No valid session (admin routes, `orders` collection, `GET /v1/sessions/current`), or sign-in credentials wrong | no |
| `NOT_FOUND` | 404 | Unknown route, collection, record, picture, order code, or lookup that does not match | no |
| `METHOD_NOT_ALLOWED` | 405 | A write on a public read path (`/v1/<collection>…`); the `Allow` header lists `GET, HEAD` | no |
| `CONFLICT` | 409 | A state rule: the day is full (`DAY_FULL`), or a delete refused because the record is in use (`IN_USE`) | no |
| `RATE_LIMITED` | 429 | Sign-in lock, order creation limit, lookup limit — honour `Retry-After` (whole seconds) | yes, after the wait |
| `INTERNAL` | 500 | Unexpected failure, including a query or insert that failed; logged, not returned | yes |
| `UNAVAILABLE` | 503 | The database refused the connection, or the process is shutting down | yes |

`PERMISSION_DENIED` (403) is **not** in this catalog: no endpoint distinguishes owner from admin and customers have no accounts.

**`details[].code` set** (closed): `REQUIRED`, `INVALID_FORMAT`, `TOO_LONG`, `TOO_SHORT`, `OUT_OF_RANGE`, `NOT_ONE_OF`, `UNKNOWN_REF`, `DUPLICATE`, `FILE_TYPE`, `FILE_TOO_LARGE`, `EARLIEST_DAY`, `CAKE_UNAVAILABLE`, `SIZE_UNAVAILABLE` (all under `VALIDATION_FAILED`); `DAY_FULL`, `IN_USE` (under `CONFLICT`); `UNKNOWN_PARAMETER`, `INVALID_PARAMETER`, `UNKNOWN_FIELD` (under `MALFORMED_REQUEST`). A client that meets a `details[].code` it does not know treats it as a generic field error.

**Wrong type of a defined body field is 422, not 400** (deviation from the template's catalog wording, deliberate): the admin forms must show "a sentence under the field" for `"abc"` in a price (ADMIN-012 AC-8). `400` is kept for syntax, shape and undefined names.

### 2.4 Pagination

One scheme for the whole project: **offset paging, `page` and `limit`**, answering `{ "items": [...], "total": n, "page": p, "limit": l }`.

```
GET /v1/products?page=2&limit=12
```

```json
{ "items": [ … ], "total": 30, "page": 2, "limit": 12 }
```

| Aspect | Decision |
|---|---|
| Style | Offset (`page`, 1-based, `limit`). Deviation from the project convention of `{data, next_cursor}`: DATA-002 fixes the shape, the frontend hooks (`useCollection`: `total`, `pages`, `page`, `loadMore`) are built on it, and every list is a small, admin-readable or catalogue list (12–15 cakes, ≤ ~15,000 orders a year, filtered by day) where a page that drifts under a concurrent write is harmless |
| Default limit | 12 (`GET /v1/{collection}`); 20 (`GET /v1/admin/orders`) |
| Max limit | 100 |
| Over the max limit | **Clamped to 100 and the answer says `limit: 100`** — DATA-002 b.2 requires it, and one rule is better than two, so the admin list does the same. (Deviation from "reject, never clamp", accepted for this project.) `limit` or `page` that is not a whole number or is below 1 is `400 MALFORMED_REQUEST` |
| Past the last page | `200` with empty `items` and the true `total` |
| Default sort | Must be stable and unique: collections — `seq` (seed order, new records last); orders — `placed_at, code`; admin order list — receive day, slot, `placed_at`, `code`. Every explicit `sort` appends the default order as a tiebreaker (equal values keep seed order, DATA-005 b.3) |

Collections that are not lists (`GET /v1/admin/overview`, a single record) are not paged.

### 2.5 Validation boundary

**The edge is the HTTP handler layer of package `internal/httpx` plus each module's `decode…` / `parse…` function**, which run before any SQL. They: cap the body at 64 KiB (5 MiB + 64 KiB for the upload), decode with `json.Decoder.DisallowUnknownFields()` and reject a second JSON value, reject a non-object body, reject a wrong request content type, trim and NFC-normalise every string, then check type, range, length, format and set membership of every defined field. A field the contract does not define is **rejected with `400 MALFORMED_REQUEST`** (`details[].code` `UNKNOWN_FIELD`, or `UNKNOWN_PARAMETER` for a query parameter) — never accepted and ignored. Downstream (SQL helpers, order pricing) trusts what the edge passed; the database `CHECK`s and foreign keys are the last line, and a violation that slips through is `500`, never a leaked constraint name.

Rules that only the database can answer (cake exists and is live, day total, name unique ignoring accents, record in use) are checked in the same transaction as the write; their refusals are part of the endpoint's own error table below.

Identifiers (table, column, sort field) never come from a request: a Go-side registry maps an API field name to a column. A request field or `sort` value not in the registry is `UNKNOWN_FIELD` / `UNKNOWN_PARAMETER`.

**Explicitly defined-but-ignored inputs** (not "undefined fields"): the SRS requires some tampering to be *ignored* rather than refused, so those names are defined and ignored by design, once, in §3.5 (`POST /v1/checkouts`): `code`, `status`, `subtotal`, `delivery_fee`, `total` and `lines[].unit_price`, `lines[].line_total`. `website` is the honeypot (must be empty).

### 2.6 Idempotency and throttling

| Item | Rule |
|---|---|
| Idempotent by nature | `GET`, `HEAD`, `PATCH /v1/admin/orders/{code}` (same status twice = same stored state), every admin `PATCH`, `DELETE` (a second delete of a gone record is `404`, not `204`) |
| `POST /v1/checkouts` | **No server-side `Idempotency-Key`.** A double press is prevented by the disabled button (ORDERS-005 b.5) and the 5-per-10-minutes limit; two different orders are never merged. A client that loses the answer to a placed order must not blindly retry — the checkout says "try again, or call us". Adding a key later is additive (§8) |
| Other `POST`s | Not idempotent (create) and take no key |
| Throttles | Counted in `rate_events` (ERD §3.14), client IP = the last `X-Forwarded-For` value the proxy appended, else the socket address |

| Limit | Bucket | Rule | Answer |
|---|---|---|---|
| Sign-in per email | `login_email`, key = lower-cased submitted email (whether or not the account exists) | **Failed** attempts only; ≥ 5 in the last 15 minutes locks that email: further attempts, even with the right password, are refused and **not recorded** (so the lock does not extend itself) | 429 `RATE_LIMITED`, `Retry-After` = seconds until the oldest counted failure is 15 minutes old |
| Sign-in per IP | `login_ip` | Failed attempts, ≥ 20 in 15 minutes | same |
| Order creation | `order_ip` | **Accepted** orders only, ≥ 5 in 10 minutes from one IP; checked before the transaction, recorded after commit | 429, `Retry-After` |
| Order lookup | `lookup_ip` | Every lookup attempt, ≥ 10 in the last 60 seconds | 429, `Retry-After` |

The fifth failure answers 401; the sixth attempt answers 429 (ADMIN-002 boundary). Expired `rate_events` (older than 1 hour) are deleted opportunistically in the same statement that inserts a new event; no job.

## 3. Endpoints

| Id | Method and path | Auth | Traces to |
|---|---|---|---|
| P1 | `GET /v1/{collection}` | public (`orders`: session) | DATA-002–005, 007, 008; ADMIN-003 AC-5, ADMIN-011; ORDERS-008; SITE-005–010 |
| P2 | `GET /v1/{collection}/{id}` | public (`orders`: session) | DATA-006, 007; ORDERS-008 |
| P3 | `POST` `PUT` `PATCH` `DELETE` on any P1/P2 path | — (always 405) | DATA-007 b.5 |
| P4 | `GET /v1/uploads/{id}` | public | ADMIN-013 AC-6 |
| S1 | `POST /v1/sessions` | public | ADMIN-002 |
| S2 | `GET /v1/sessions/current` | session | ADMIN-002, 005 |
| S3 | `DELETE /v1/sessions/current` | public (idempotent) | ADMIN-002, 005 |
| O1 | `POST /v1/checkouts` | public | ORDERS-001–006, ADMIN-014 AC-3 |
| O2 | `GET /v1/orders/lookup` | public | ORDERS-007, 009, 010 |
| A1 | `GET /v1/admin/overview` | session | ADMIN-009, 010 |
| A2 | `GET /v1/admin/orders` | session | ADMIN-006, 009 |
| A3 | `GET /v1/admin/orders/{code}` | session | ADMIN-007 |
| A4 | `PATCH /v1/admin/orders/{code}` | session | ADMIN-008 |
| A5 | `POST /v1/admin/uploads` | session | ADMIN-013 |
| C1–C12 | `POST` / `PATCH /{id}` / `DELETE /{id}` on `/v1/admin/products`, `/v1/admin/categories`, `/v1/admin/zones`, `/v1/admin/reviews` | session | ADMIN-011, 012, 014, 015, 016, 017 |

Routing note for the implementer: Go 1.22 `ServeMux` prefers the more specific pattern, so `GET /v1/orders/lookup`, `GET /v1/uploads/{id}`, `/v1/sessions…`, `/v1/checkouts` and `/v1/admin/…` win over `/v1/{collection}` and `/v1/{collection}/{id}`. Those two catch-alls are registered **without a method** so that every method reaches one handler that answers in the envelope. Order of decisions there: unknown collection → 404 (any method, so `POST /v1/accounts` and `POST /v1/register` are 404, ADMIN-001 AC-3) → method other than `GET`/`HEAD` → 405 → visibility rules.

### 3.1 Collections (module `data`)

#### P1 `GET /v1/{collection}`

**Purpose** — a page of one collection. **Traces to** — DATA-002…005, 007. **Auth** — public; `orders` needs a session (a signed-in admin also sees hidden cakes in `products`).

`{collection}` is one of `categories`, `faqs`, `origins`, `products`, `reviews`, `shop`, `team`, `zones`, `orders`. Anything else is `404 NOT_FOUND`.

**Query parameters** — a closed set; anything else that is not a field of the collection (below) is `400 MALFORMED_REQUEST` with `details[].code` `UNKNOWN_PARAMETER` naming it (DATA-003 "Unknown field").

| Name | Type | Required | Constraints | Description |
|---|---|---|---|---|
| `page` | int | no | ≥ 1; default 1 | |
| `limit` | int | no | ≥ 1; default 12; > 100 is answered as 100 | |
| `<field>` | string | no | any field of the collection, plus `id`; empty value = no filter | Equality, ignoring case and accents (`đ`=`d`); numbers compare as numbers; booleans take `true`/`false`; `a,b` = any of; a list field matches when any entry equals |
| `<field>_from`, `<field>_to` | number or `YYYY-MM-DD` | no | field must be a number, price or date-like field (`date`) | Inclusive range, either end alone; `from` > `to` is `200` with `items: []`, `total: 0` |
| `q` | string | no | blank or spaces = no filter | Text appears inside any searched field, ignoring case and accents (input NFC-normalised, `app_fold` in SQL); a list field matches when any entry contains it; ANDs with filters |
| `q_fields` | string | no | comma list of fields of the collection | The fields `q` searches (the catalogue sends `name,fact,description,layers`); absent = every text, longtext and list field that is neither `private` nor hidden; a name the collection lacks is 400 `UNKNOWN_PARAMETER` |
| `sort` | string | no | `field` or `-field` for a scalar (non-list) field of the collection | Numbers numerically, dates and text in natural order; records with an empty value come last in either direction; ties keep seed order |

Notes on names: `faqs` has a field called `q`; on that collection `q` is always the search parameter, so the question field is searchable but not filterable by equality. A malformed value for a typed field (`price_from=abc`, `deal=maybe`, `date_from=5 June`) is `400` with `INVALID_PARAMETER` naming it.

**Visibility (applied before every other rule)**

| Caller | `products` | `orders` | Private fields |
|---|---|---|---|
| Visitor / expired session | only `status = live`; the filter `?status=sold-out` therefore answers an empty list; `total` counts live cakes | `401 UNAUTHENTICATED`, empty-handed: no query parameter is evaluated, nothing is echoed, so `?phone=` cannot probe | `schema.json` fields marked `private` are never returned |
| Admin session | every status | served like any collection, with the private fields | included |

**Success response** — `200`

```json
{
  "items": [
    { "id": "strawberry-red-velvet", "name": "Strawberry red velvet", "category": "birthday", "status": "live",
      "price": 320000, "price_m": 420000, "fact": "…", "deal": true, "month": false, "layers": ["…"],
      "rating": 4.8, "review_count": 112, "image": "/images/strawberry.jpg", "image_back": "uploads/3f1c…",
      "_source": "owner" }
  ],
  "total": 14, "page": 1, "limit": 12
}
```

Record shape = the field names of `schema.json` plus `id` and `_source` (only when present). Rules: money is an integer; lists are arrays of strings; booleans are booleans; a **nullable field with no value is omitted** (`price_m`, `price_l`, `rating`; a review's `rating`, `date`, `cake`), so "not made in this size" is the absence of the key; `reviews.date` is `YYYY-MM-DD`; `_invented` and `_picture` (hidden fields) are returned to admins only. A picture field (`type: image`: `image`, `image_back`, `image_detail`, categories' `image`) holds either a static path (`/images/…`) or `uploads/<uuid>`. **The API returns it verbatim; the frontend data hook (`src/data/index.ts`) turns `uploads/<uuid>` into `<base>/v1/uploads/<uuid>`** for every field `schema.json` types `image`, so the backend stays ignorant of the `/api` proxy prefix.

The `orders` record (admin only) is the **Order object** of §3.4 (`id` = `code`).

| Field | Type | Nullable | Description |
|---|---|---|---|
| `items` | array of records | no | the page, possibly empty |
| `total` | int | no | every match, not the page |
| `page`, `limit` | int | no | as applied (limit after clamping) |

**Errors**

| Code | HTTP | Trigger |
|---|---|---|
| `MALFORMED_REQUEST` | 400 | `page`/`limit` not a whole number or < 1; unknown parameter or field; typed value that does not parse; unknown `sort` field |
| `UNAUTHENTICATED` | 401 | `orders` without a session |
| `NOT_FOUND` | 404 | unknown collection |
| `METHOD_NOT_ALLOWED` | 405 | see P3 |
| `INTERNAL` / `UNAVAILABLE` | 500 / 503 | database failure (generic body) |

**Notes** — read-only, cacheable by nobody: `Cache-Control: no-store` on `orders`; other collections `Cache-Control: no-cache` (a price change must show at once, ADMIN-012 b.3). Performance target §6.

#### P2 `GET /v1/{collection}/{id}`

**Purpose** — one record. **Traces to** — DATA-006, 007, ORDERS-008. **Auth** — as P1.

Path `{id}`: the record's id (for `orders`, the code). Success `200` with the record exactly as in P1's list. A hidden cake (sold out / draft) for a visitor, an unknown id, and an id of another collection's shape are all `404 NOT_FOUND`. `orders`: `401` for a visitor whether or not the code exists; for an admin `404` when absent.

| Code | HTTP | Trigger |
|---|---|---|
| `UNAUTHENTICATED` | 401 | `orders` without a session |
| `NOT_FOUND` | 404 | unknown collection, id, or hidden from this caller |
| `METHOD_NOT_ALLOWED` | 405 | see P3 |
| `INTERNAL` / `UNAVAILABLE` | 500 / 503 | database failure |

A query string on P2 is not allowed (`400 UNKNOWN_PARAMETER`).

#### P3 Writes on the public read paths

`POST`, `PUT`, `PATCH`, `DELETE` on `/v1/{collection}` or `/v1/{collection}/{id}` (a known collection) answer `405 METHOD_NOT_ALLOWED` with `Allow: GET, HEAD` to **every** caller, signed in or not, and change nothing (DATA-007 b.5, AC-9). The method check comes before the session check, so `POST /v1/orders` is 405 for a visitor, not 401. Catalogue writes live under `/v1/admin/` (§3.8); order placing is `POST /v1/checkouts` (§3.5).

#### P4 `GET /v1/uploads/{id}`

**Purpose** — serve a stored photograph. **Traces to** — ADMIN-013 AC-6. **Auth** — public.

`{id}` is the upload's uuid. Success `200`, body = the stored bytes, `Content-Type` = the type stored at upload (`image/jpeg`, `image/png`, `image/webp`), `Cache-Control: public, max-age=31536000, immutable` (an upload is never modified, a replaced picture gets a new id), `ETag: "<id>"` (`If-None-Match` → `304`), `X-Content-Type-Options: nosniff`. A malformed uuid or an absent row is `404 NOT_FOUND` (envelope). Other errors: `500`/`503`. The list queries never select `data`.

### 3.2 Notes shared by the order endpoints

Order status values (closed set, enum on the wire): `received`, `baking`, `delivering`, `done`. Mode: `delivery`, `pickup`. Line size: `small` (16 cm / box of 6), `medium` (20 cm / box of 12), `large` (24 cm / box of 20). Payment: `cod`. Display words ("Being made", "Ready to collect" for a pickup order's `delivering`) are the frontend's, not the API's.

**Line object** (in every order answer)

| Field | Type | Description |
|---|---|---|
| `cake` | string | cake id |
| `name` | string | the cake's name at placing (snapshot, ERD D5) |
| `size` | enum | `small` / `medium` / `large` |
| `size_label` | string | "20 cm", "Box of 12" at placing |
| `wish` | string | `""` when none |
| `quantity` | int | 1–10 |
| `unit_price`, `line_total` | int | VND, server-set |

**Public order view** (`OrderView`, answers O1 and O2): `code`, `status`, `mode`, `date`, `slot`, `lines[]`, `subtotal`, `delivery_fee`, `total`, `payment`, and — for delivery only — `district_name` and `address`. It never carries the customer's name, phone or note, or any other order.

### 3.3 Sign-in and session (module `admin`, package `auth`)

#### S1 `POST /v1/sessions`

**Purpose** — sign in. **Traces to** — ADMIN-002, 004. **Auth** — public.

```json
{ "email": "owner@mayngot.vn", "password": "…" }
```

| Field | Type | Required | Constraints | Description |
|---|---|---|---|---|
| `email` | string | yes\* | ≤ 254 chars, compared ignoring case | |
| `password` | string | yes\* | ≤ 72 bytes (bcrypt limit) | |

\* "Required" at the contract level; a missing, empty, blank, or over-long value is **not** a field error: it answers the same 401 as a wrong password (ADMIN-002 b.2, AC-12), so the form cannot be used to probe. Invalid JSON, a non-object body, or an undefined field is 400.

**Success** — `200`, `Set-Cookie: mn_session=…` (§2.2). Body: `{ "email": "…", "name": "…", "role": "owner" }` (`role` ∈ `owner`, `admin`). The password hash is never returned.

**Errors**

| Code | HTTP | Trigger |
|---|---|---|
| `MALFORMED_REQUEST` | 400 | not JSON / not an object / undefined field / wrong content type |
| `UNAUTHENTICATED` | 401 | unknown email, wrong password, empty or missing fields — one constant body (`message` "Email or password is wrong.", no `details`, no `request_id`) |
| `RATE_LIMITED` | 429 | the lock of §2.6, `message` "Too many tries. Please wait 15 minutes and try again.", `Retry-After` |
| `INTERNAL` / `UNAVAILABLE` | 500 / 503 | database failure; no session is started |

**Notes** — the lock is checked first; then the account is loaded; a bcrypt comparison is always run (against a fixed dummy hash when the email is unknown) so timing does not reveal the email. A failure is recorded in `login_email` (when an email was given) and `login_ip`; a success records nothing and clears nothing. The page's own sentence for an unreachable server is the client's.

#### S2 `GET /v1/sessions/current`

**Purpose** — "who am I", the only source of truth for the browser's session (ADMIN-005 b.1). **Auth** — session. `200` `{ "email", "name", "role" }`; `401 UNAUTHENTICATED` (no cookie, unknown, expired, signed out); `500`/`503`. `Cache-Control: no-store`.

#### S3 `DELETE /v1/sessions/current`

**Purpose** — sign out. **Auth** — none required (idempotent). Deletes the session row of the cookie when there is one and clears the cookie (`Max-Age=0`). `204` always, with or without a valid session; `500`/`503` on database failure (the cookie is still cleared). The old cookie opens nothing afterwards (ADMIN-002 AC-9).

### 3.4 The Order object (admin reads)

Returned by `GET /v1/orders`, `GET /v1/orders/{code}` (collection API, admin), A2, A3, A4.

| Field | Type | Nullable | Description |
|---|---|---|---|
| `id`, `code` | string | no | `MN-DDMM-NNNN`; the same value twice (`id` is the collection's key) |
| `date` | string | no | the day wanted, `YYYY-MM-DD` |
| `slot` | string | no | one of `shop.slots`, e.g. `09:00–11:00` |
| `status` | enum | no | `received` / `baking` / `delivering` / `done` |
| `status_changed` | string | no | RFC 3339; equals `placed` until the first real change |
| `mode` | enum | no | `delivery` / `pickup` |
| `customer`, `phone` | string | no | `phone` is digits only (ERD D6) |
| `district`, `district_name` | string | omitted for pickup | zone id and its current name |
| `address`, `note` | string | no | `""` for pickup / when none |
| `items` | string[] | no | one display line per cake line (`"Strawberry red velvet · 20 cm × 1"`), for the "Cakes" column |
| `lines` | Line[] | no | §3.2 |
| `subtotal`, `delivery_fee`, `total` | int | no | VND |
| `payment` | string | no | always `cod` |
| `placed` | string | no | RFC 3339 UTC |

### 3.5 Place an order (module `orders`)

#### O1 `POST /v1/checkouts`

**Purpose** — price and place a cash-on-delivery order. **Traces to** — ORDERS-001…006, ADMIN-014 AC-3. **Auth** — public, throttled.

The path is a noun for the act of checking out; `/v1/orders` cannot take the `POST` because the collection API owns that path and answers 405 there (P3).

**Request body**

```json
{
  "mode": "delivery",
  "date": "2026-12-05",
  "slot": "09:00–11:00",
  "customer": "Minh Anh",
  "phone": "090 123 4567",
  "district": "ha-dong",
  "address": "12 Ngõ Huế",
  "note": "Please ring the bell",
  "website": "",
  "lines": [ { "cake": "strawberry-red-velvet", "size": "medium", "wish": "Chúc mừng sinh nhật Lan", "quantity": 1 } ]
}
```

| Field | Type | Required | Constraints | Description |
|---|---|---|---|---|
| `mode` | enum | yes | `delivery` / `pickup` | |
| `date` | string | yes | `YYYY-MM-DD`, a real day, ≥ the earliest day | Earliest day = tomorrow if the server's Hà Nội time is **before** `shop.cutoff`, else the day after tomorrow; applied at the moment of placing (a stale page is refused) |
| `slot` | string | yes | one of `shop.slots` | |
| `customer` | string | yes | 1–100 characters after trim | |
| `phone` | string | yes | spaces, `.`, `-`, `(`, `)` and a leading `+` are removed; the rest must be 9–15 digits | stored as digits |
| `district` | string | delivery: yes | an existing zone id | for `pickup` it is accepted and **ignored** (stored NULL) |
| `address` | string | delivery: yes | 1–200 characters | for `pickup` accepted and ignored (stored `''`) |
| `note` | string | no | ≤ 500 characters | |
| `website` | string | yes, must be `""` | the honeypot | non-empty → `400 MALFORMED_REQUEST`, nothing stored, not counted by the throttle |
| `lines` | array | yes | 1–20 items | |
| `lines[].cake` | string | yes | an existing cake with `status = live` | |
| `lines[].size` | enum | yes | `small` / `medium` / `large`; the cake must have a price for it | |
| `lines[].wish` | string | no | ≤ `shop.message_limit` **characters** (runes, after NFC), `""` allowed | |
| `lines[].quantity` | int | yes | 1–10 | |
| `payment` | string | no | if present must be `cod` | else `422 NOT_ONE_OF` |
| `code`, `status`, `subtotal`, `delivery_fee`, `total`, `lines[].unit_price`, `lines[].line_total` | any | no | **defined and ignored**: the server's values are always stored (ORDERS-004 AC-1/6, ORDERS-006 AC-5) | |

"Required unless X" appears for `district`/`address` only because the SRS fixes it (ORDERS-003 b.3): delivery needs both, pickup ignores both.

**Success response** — `201`, body = the public order view (§3.2), e.g.

```json
{ "code": "MN-0512-4830", "status": "received", "mode": "delivery", "date": "2026-12-05", "slot": "09:00–11:00",
  "lines": [ { "cake": "strawberry-red-velvet", "name": "Strawberry red velvet", "size": "medium", "size_label": "20 cm",
               "wish": "Chúc mừng sinh nhật Lan", "quantity": 1, "unit_price": 420000, "line_total": 420000 } ],
  "subtotal": 420000, "delivery_fee": 50000, "total": 470000, "payment": "cod",
  "district_name": "Hà Đông", "address": "12 Ngõ Huế" }
```

No `Location` header (deviation from the convention): the only public read of an order needs the phone as well (O2), so there is no URL to point at. `Cache-Control: no-store`.

**Pricing** — all inside the placing transaction: unit price = the cake's current price column for the size; `line_total = unit_price × quantity`; `subtotal` = sum; `delivery_fee` = the zone's current fee for delivery, `0` for pickup, `0` when `subtotal ≥ shop.free_delivery_from`; `total = subtotal + delivery_fee`; status `received`; payment `cod`; `placed_at = now()`. The order keeps these numbers (later price or fee changes never touch it). Code: `MN-` + `DDMM` of the Hà Nội day + four random digits; on a unique-constraint conflict the server draws again (up to 20 times; exhaustion is a `500`) and the customer never sees it.

**Order of checks** — (1) body size, JSON, content type, undefined fields → 400; (2) honeypot → 400; (3) throttle → 429; (4) every field-level rule above, **all collected** into `details` → 422; (5) inside one transaction that first takes `pg_advisory_xact_lock(<receive date as int>)`: each line's cake is live and has the size (first failure → 422), the day total `SUM(quantity)` over all orders of that `receive_date`, whatever their status, plus this order must be ≤ `shop.daily_limit` (else 409), then insert order and lines. Two simultaneous orders for the last place therefore cannot both succeed.

**Errors** — `error.message` is the first detail's sentence.

| Code | HTTP | Trigger |
|---|---|---|
| `MALFORMED_REQUEST` | 400 | bad JSON, undefined field, wrong content type, honeypot filled |
| `VALIDATION_FAILED` | 422 | `REQUIRED`, `INVALID_FORMAT`, `TOO_LONG`, `TOO_SHORT`, `OUT_OF_RANGE`, `NOT_ONE_OF` (mode, slot, payment, size), `UNKNOWN_REF` (district), plus: `EARLIEST_DAY` on `date` — "The earliest day for a new order is {date}."; `TOO_LONG` on `lines[i].wish` — "A message can have at most {limit} letters."; `CAKE_UNAVAILABLE` on `lines[i].cake` — "{name} is no longer available" (sold out, draft, deleted, or unknown id); `SIZE_UNAVAILABLE` on `lines[i].size` — "{name} is not made in that size." Nothing is stored |
| `CONFLICT` | 409 | `DAY_FULL` on `date` — "That day is full. Please choose another day or call us." No partial order |
| `RATE_LIMITED` | 429 | more than 5 accepted orders in 10 minutes from this IP — "Too many tries. Please wait 10 minutes, or call us." |
| `INTERNAL` / `UNAVAILABLE` | 500 / 503 | database failure; the transaction rolled back, no partial order |

**Side effect** — after commit, a copy goes to the owner's Agent Team inbox (§5). Its failure never changes this answer.

#### O2 `GET /v1/orders/lookup`

**Purpose** — the customer's order status by code and phone. **Traces to** — ORDERS-007, 008, 009, 010. **Auth** — public, throttled. (The literal path wins over `GET /v1/{collection}/{id}`; no order code can be `lookup`.)

| Name | In | Type | Required | Constraints | Description |
|---|---|---|---|---|---|
| `code` | query | string | yes | trimmed, upper-cased, must match `^MN-[0-9]{4}-[0-9]{4}$`, ≤ 40 chars before trimming | whole-value match, no wildcard |
| `phone` | query | string | yes | spaces `.` `-` `(` `)` and a leading `+` removed; ≥ 8 digits remaining, ≤ 40 chars before cleaning | matched on the **last 8 digits** (`orders.phone_tail`, ERD D6), so `0901234567`, `+84 901 234 567` and `090 123 4567` agree |

Any other query parameter is also answered 404 (a lookup is never a way to learn what is accepted).

**Success response** — `200`, the public order view (§3.2), `Cache-Control: no-store` (a status change shows on the next call, ORDERS-007 b.5). Never contains `customer`, `phone`, `note` or any other order.

**Errors**

| Code | HTTP | Trigger |
|---|---|---|
| `NOT_FOUND` | 404 | wrong code, wrong phone, either missing, malformed, too short, extra parameter — **one constant body** (`message` "Order not found.", no `details`, no `request_id`); the code is looked up first, then the tail compared in constant time |
| `RATE_LIMITED` | 429 | 10 lookups in the last 60 seconds from this IP (every attempt counts, found or not); `message` "Too many tries. Please wait a minute, or call us.", `Retry-After` |
| `INTERNAL` / `UNAVAILABLE` | 500 / 503 | database failure |

The throttle is checked and recorded **before** the lookup, so guessing a code costs an attempt whether or not it exists.

### 3.6 The owner's area (module `admin`)

Every endpoint of §3.6–3.8 answers `401 UNAUTHENTICATED` ("Please sign in.") without a valid session, before anything else, and changes nothing. In each table below that 401 and the 500/503 pair are implied and are not repeated.

#### A1 `GET /v1/admin/overview`

**Purpose** — the first screen's figures and the menu badge. **Traces to** — ADMIN-009, 010. No parameters (any parameter → 400 `UNKNOWN_PARAMETER`).

```json
{
  "today": "2026-11-29",
  "tomorrow": "2026-11-30",
  "orders": { "wanted_tomorrow": 3, "baking": 2, "received": 4 },
  "cakes": { "live": 10, "sold_out": 2, "draft": 1 }
}
```

All numbers are server counts (never capped at 100). `today`/`tomorrow` are Hà Nội days, so the browser's clock and zone are never used. `orders.received` is the menu badge. `Cache-Control: no-store`.

#### A2 `GET /v1/admin/orders`

**Purpose** — the orders list, server-side filtered, searched, sorted, paged. **Traces to** — ADMIN-006, 009.

| Name | In | Type | Required | Constraints | Description |
|---|---|---|---|---|---|
| `date` | query | `YYYY-MM-DD` | no | a real day; not together with `date_from`/`date_to` (→ 400 `INVALID_PARAMETER`) | receive day |
| `date_from`, `date_to` | query | `YYYY-MM-DD` | no | inclusive | the overview panel's "today and tomorrow" |
| `status` | query | enum | no | one of the four | |
| `mode` | query | enum | no | `delivery` / `pickup` | |
| `q` | query | string | no | ≤ 100 chars; blank = none | matches part of the code (case-insensitive), part of the customer's name (ignoring case and accents), or — only when `q` holds **at least 3 digits** and nothing but digits, spaces and `+ . -` — part of the phone digits. `%` and `_` in `q` are literal |
| `sort` | query | string | no | `code`, `date`, `slot`, `total`, `status`, each optionally prefixed `-`; default = receive day, slot, placed time, code | `date` sorts day then slot; `status` sorts in pipeline order (received → done); ties fall back to the default order |
| `page`, `limit` | query | int | no | §2.4; default limit 20 | |

**Success response** — `200`

```json
{ "items": [ /* Order objects, §3.4 */ ], "total": 250, "page": 13, "limit": 20, "days": ["2026-12-01", "2026-12-02"] }
```

`days` = every distinct receive day that has an order, ascending, **independent of the filters and the page** (the "Day" filter's values, ADMIN-006 b.6). Empty database: `items: []`, `total: 0`, `days: []`.

**Errors** — `400 MALFORMED_REQUEST` (`UNKNOWN_PARAMETER`, `INVALID_PARAMETER`: bad day, bad enum, bad page/limit, bad sort).

#### A3 `GET /v1/admin/orders/{code}`

**Purpose** — one order in full. **Traces to** — ADMIN-007. `{code}` is matched upper-cased. `200` Order object; `404 NOT_FOUND` for an unknown code.

#### A4 `PATCH /v1/admin/orders/{code}`

**Purpose** — change an order's status. **Traces to** — ADMIN-008, 010.

```json
{ "status": "baking" }
```

| Field | Type | Required | Constraints | Description |
|---|---|---|---|---|
| `status` | enum | yes | `received`, `baking`, `delivering`, `done` | any value from any value, forward or back (ADMIN-008 b.2); status is the **only** field of an order that can be changed — any other field is `400 UNKNOWN_FIELD` |

**Success** — `200`, the updated Order object. The server runs `UPDATE orders SET status = $1, status_changed_at = now() WHERE code = $2 AND status <> $1`; setting the status it already has is `200` and leaves `status_changed` untouched. Two overlapping requests are both `200` and the last applied wins (no `If-Match`, no 409).

| Code | HTTP | Trigger |
|---|---|---|
| `MALFORMED_REQUEST` | 400 | bad JSON, undefined field |
| `VALIDATION_FAILED` | 422 | `status` missing (`REQUIRED`), not a string (`INVALID_FORMAT`), or not one of the four (`NOT_ONE_OF`, e.g. `shipped`); the order is unchanged |
| `NOT_FOUND` | 404 | unknown code |

There is no `DELETE` and no `POST` for orders: orders are never deleted or created by hand (ADMIN §3). Those methods on `/v1/admin/orders…` answer `405 METHOD_NOT_ALLOWED` once the session check passed.

#### A5 `POST /v1/admin/uploads`

**Purpose** — store a cake or kind picture before the record that uses it is saved. **Traces to** — ADMIN-013.

Request: `multipart/form-data` with exactly one part `file` (any other part → `400 UNKNOWN_FIELD`; a different content type → 400). The body is cut off at 5 MiB + 64 KiB while reading. The type is decided from the first 512 **bytes** (`http.DetectContentType`), never from the part's header or file name; only `image/jpeg`, `image/png`, `image/webp` pass. The stored `content_type` is the sniffed one.

**Success** — `201`

```json
{ "ref": "uploads/3f1c2a9e-5d0b-4c8e-9a47-1b2c3d4e5f60", "content_type": "image/png", "size_bytes": 1048576 }
```

`ref` is the value to put in a record's `image`, `image_back` or `image_detail`; its public address is P4. `Location: /v1/uploads/<uuid>`.

| Code | HTTP | Trigger |
|---|---|---|
| `MALFORMED_REQUEST` | 400 | not multipart, extra part |
| `VALIDATION_FAILED` | 422 | no `file` part (`REQUIRED`); any type other than the three, incl. a PDF or a renamed file (`FILE_TYPE`); more than 5 MiB (`FILE_TOO_LARGE`) — both with the sentence "Use a JPEG, PNG or WebP picture of at most 5 MB." Nothing stored |

Timeout for this route: 30 s (others 10 s). An upload that is never referenced stays until a later clean-up (ERD §3.15); not a job at launch.

### 3.7 Catalogue writes (C1–C12)

Four resources share one set of semantics, so the shared part is written once and each resource has its own field table.

| Resource | Create | Change | Delete | Reads (collection API) |
|---|---|---|---|---|
| cakes | C1 `POST /v1/admin/products` | C2 `PATCH /v1/admin/products/{id}` | C3 `DELETE /v1/admin/products/{id}` | `/v1/products` (admin sees all statuses) |
| kinds | C4 `POST /v1/admin/categories` | C5 `PATCH /v1/admin/categories/{id}` | C6 `DELETE /v1/admin/categories/{id}` | `/v1/categories` |
| districts | C7 `POST /v1/admin/zones` | C8 `PATCH /v1/admin/zones/{id}` | C9 `DELETE /v1/admin/zones/{id}` | `/v1/zones` |
| reviews | C10 `POST /v1/admin/reviews` | C11 `PATCH /v1/admin/reviews/{id}` | C12 `DELETE /v1/admin/reviews/{id}` | `/v1/reviews` |

There is no `GET /v1/admin/<resource>`: the owner reads through the collection API with the session, which adds the hidden cakes.

**Shared behaviour**

- **Create** — `201` with the full record (same shape as P1 items, admin view) and `Location: /v1/<collection>/<id>`. The `id` is generated by the server from the name (cakes, kinds, districts: lower case, accents removed with `đ`→`d`, every run of other characters becomes one hyphen, trimmed, at most 80 characters; a taken id gets `-2`, `-3` …; a name that yields an empty slug is `422 INVALID_FORMAT` on `name`) or, for reviews, `r` + the next number (`r41`, at least two digits). The client never sends `id`. The id is **never rewritten** when the name later changes (ERD D1).
- **Change** — `PATCH`, partial: a key that is **absent is unchanged**; `null` **clears** a nullable field; the one leniency in the contract is that an empty string `""` on a nullable number, date or reference field is read as `null` (an emptied form field). `200` with the full updated record. An empty body `{}` is `200` and changes nothing. Last write wins; no `If-Match`.
- **Delete** — `204`, no body. A record that is in use is `409 CONFLICT` with `details[0].code = IN_USE`, the SRS sentence in `error.message`, and nothing changes. An absent record is `404`.
- **Writable fields** are exactly the fields listed in each table. `id`, `_source`, `_invented`, `_picture`, `seq`, timestamps, and any key not listed are `400 UNKNOWN_FIELD`: the admin form must send only its own fields.
- **Strings** are trimmed; a required string that is empty after trimming is `REQUIRED`. Lengths count characters. A JSON value of the wrong type for a defined field (a string in a price, a number in a name) is `422 INVALID_FORMAT` on that field. Whole-number fields reject `1.5` and `1e3` (`INVALID_FORMAT`).
- **Picture fields** (`image`, `image_back`, `image_detail`) accept `""` (no picture), `uploads/<uuid>` of an existing upload (`UNKNOWN_REF` otherwise), or a static path matching `^/images/[A-Za-z0-9._/-]{1,200}$` without `..` (so a seeded cake can be saved unchanged). Anything else is `INVALID_FORMAT`.
- **A save is one transaction**; any refusal leaves the database as it was. Field refusals are collected, all of them, in `details`.
- `error.message` of a `VALIDATION_FAILED` is its first detail's sentence, a sentence a form can put under the field.
- Changes are visible to the public API at the next request (no cache layer), so a saved price shows on the cake page, counter and home page at once (ADMIN-012 b.3) and a hidden cake leaves them at once (ADMIN-014).

**Errors common to C1–C12** (per-resource rules add the 422/409 triggers below)

| Code | HTTP | Trigger |
|---|---|---|
| `MALFORMED_REQUEST` | 400 | bad JSON, non-object, wrong content type, undefined or read-only field (create and change) |
| `VALIDATION_FAILED` | 422 | any field rule below |
| `NOT_FOUND` | 404 | change or delete of an unknown id |
| `CONFLICT` | 409 | `IN_USE` on delete (below) |

#### Cakes — C1, C2, C3

| Field | Type | Create | Rule |
|---|---|---|---|
| `name` | string | required | 1–120 characters |
| `category` | string | required | id of an existing kind (`UNKNOWN_REF`) |
| `status` | enum | optional, default `draft` | `live` / `sold-out` / `draft` (`NOT_ONE_OF`) |
| `price` | int | required | 1–99,999,999 (small size, 16 cm or box of 6); not clearable |
| `price_m`, `price_l` | int or null | optional | the same range; absent/`null` = **not made in this size**, not orderable, not shown |
| `fact` | string | optional | ≤ 200 |
| `description` | string | optional | ≤ 4000 |
| `deal`, `month` | bool | optional, default false | `month: true` makes this the only cake of the month: the previous holder is cleared **first, in the same transaction** (the unique partial index would otherwise refuse) |
| `layers` | string[] | optional | ≤ 12 entries, each 1–120 characters, top to bottom |
| `allergens`, `keeps` | string | optional | ≤ 300 |
| `rating` | number or null | optional | 0–5 with at most one decimal; `null` = not rated |
| `review_count` | int | optional, default 0 | 0–1,000,000 |
| `image`, `image_back`, `image_detail` | string | optional | picture fields above |

C3 deletes a cake only when no `order_lines` and no `reviews` row points at it (the application counts first; the foreign keys are the safety net and a violation that slips through is the same 409): `409` with message "{name} is in orders or reviews and cannot be deleted. Mark it sold out instead." Saving a cake never changes its reviews or its past orders (order lines are snapshots, ERD D5).

#### Kinds — C4, C5, C6

| Field | Type | Create | Rule |
|---|---|---|---|
| `name` | string | required | 1–80 |
| `line` | string | optional | ≤ 300 |
| `image` | string | optional | picture field |
| `sizes` | string[] | required | 1–3 labels, each 1–40 characters, small to large ("16 cm", "Box of 6") |
| `serves` | string[] | required | same length as `sizes`, each 1–40 characters (`INVALID_FORMAT` on `serves` when the lengths differ) |

`tint` is not writable; a new kind gets `max(tint) + 1` so its card has its own tint. C6: refused while any cake has this kind — `409` "{n} cakes still use {name}. Move or delete them first."

#### Delivery districts — C7, C8, C9

| Field | Type | Create | Rule |
|---|---|---|---|
| `name` | string | required | 1–80, unique ignoring case and accents (`DUPLICATE`; the unique index is the safety net under a race) |
| `fee` | int | optional, default 0 | 0–9,999,999 (`OUT_OF_RANGE` for 10,000,000 or a negative) |
| `time` | string | optional | ≤ 80, e.g. "About 55 minutes" |

A fee change applies to orders placed afterwards; placed orders keep theirs. C9: refused while any order points at the district — `409` "{name} is used by {n} orders and cannot be deleted."

#### Reviews — C10, C11, C12

| Field | Type | Create | Rule |
|---|---|---|---|
| `name` | string | required | 1–60 (first name) |
| `rating` | int or null | optional | 1–5 whole stars |
| `date` | string or null | optional | `YYYY-MM-DD`, a real calendar day (`"5 June"` is `INVALID_FORMAT`) |
| `cake` | string or null | optional | id of an existing cake of any status (`UNKNOWN_REF`) |
| `size` | string | optional | ≤ 40 |
| `text` | string | optional | ≤ 1000 characters (1001 → `TOO_LONG`) |

C12 always succeeds for an existing review (`204`); nothing references a review. A review never changes a cake's `rating` or `review_count` (ADMIN-017 b.3).

## 4. Asynchronous work

The service has no queue and no scheduled job. Three pieces of work leave the request path:

| Name | Trigger | Payload | Retry | Backoff | Dead letter | Idempotent |
|---|---|---|---|---|---|---|
| Owner's copy of an order | after the O1 transaction commits, in a goroutine started by the handler | the §5 message | 2 more attempts (3 in all), only on a network error, timeout or 5xx | 1 s, then 3 s | none: the third failure is logged (`request_id`, order `code`, status — no customer data) and dropped | no (a retry after an unreadable answer can deliver a duplicate message; harmless, accepted) |
| Demo orders | boot, after migrations, only when `SEED_DEMO_ORDERS=true` and `orders` has no row | seven rows, `source = 'assumed'` | none | — | — | yes (guarded by "orders empty") |
| First owner | boot, after migrations (§2.2) | `ADMIN_EMAIL`, `ADMIN_PASSWORD` | none | — | — | yes (guarded by "accounts empty") |

Housekeeping is opportunistic, in the request that makes the mess: expired `sessions` (older than their expiry) are deleted when a sign-in is recorded, `rate_events` as in §2.6. On `SIGTERM` the server stops accepting, answers new requests 503, lets in-flight requests and pending order copies finish for up to 10 s, then exits.

## 5. External integrations

| System | Purpose | Protocol | Timeout | Retry | On failure | Secrets |
|---|---|---|---|---|---|---|
| Agent Team site inbox (from the **backend**) | A copy of each placed order to the owner (ORDERS-005 b.6) | `POST {AGENT_TEAM_SITE_API}/{AGENT_TEAM_SITE_KEY}/messages`, JSON `{ "name": <customer>, "reply_to": <phone>, "message": <text: code, each line with size and wish, day, slot, mode, address, total>, "details": { "code": "MN-…", "date": "…", "slot": "…", "mode": "…", "total": "…" }, "website": "", "page": "/checkout" }` — the same shape `src/site.ts` `Enquiry` sends | 5 s per attempt | §4: 3 attempts, 1 s / 3 s | Logged and dropped. **The customer sees nothing wrong and the order stands** (AC-8). The owner can still read every order in the admin desk | `AGENT_TEAM_SITE_API`, `AGENT_TEAM_SITE_KEY` — see §9, not owner credentials; unset → the copy is skipped and logged once at start |
| Agent Team site inbox (from the **browser**) | The contact form (SITE-011) | `POST {api}/{key}/messages` from `src/site.ts`; key and address from `src/site.json` | browser default | none | The form shows the service's sentence or "The message could not be sent. Please try again, or call us." and keeps the typed text | none server-side — **no endpoint of this service exists for it, and none may be built** |
| Google Maps embed, `zalo.me`, `tel:`, `mailto:` | Map, chat and call links on the contact page and dock | links / iframe in the page | — | — | Presentation only; nothing in the backend | none |

No payment gateway: payment is cash on delivery only, so none of VNPay, OnePay or Stripe is called or declared. The only third-party-issued values are the two Agent Team ones above; the sign-in pair `ADMIN_EMAIL` / `ADMIN_PASSWORD` is the owner's own and is declared (`request_secret`). No callback address needs registering anywhere, so there is no `request_setup` step. Environment keys (`.env.example`, no values): `DATABASE_URL` (required), `PORT`/`APP_PORT`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SEED_DEMO_ORDERS`, `AGENT_TEAM_SITE_API`, `AGENT_TEAM_SITE_KEY`. In production the service **refuses to start** only when `DATABASE_URL` is missing; the others degrade as described (no owner account / no copy), loudly in the log.

## 6. Non-functional targets

| Aspect | Target |
|---|---|
| p95 latency (read) | ≤ 500 ms: `GET /v1/products` with `q`, two filters and a `sort` (DATA §6); the admin orders list for one day of up to 100 orders (ADMIN §6), 50 sequential requests |
| p95 latency (write) | ≤ 1 s for `POST /v1/checkouts` and `GET /v1/orders/lookup` (ORDERS §6) |
| Availability | Single instance, restart-safe: migrations apply on boot under an advisory lock; sessions survive restarts (they live in Postgres) |
| Rate limit | §2.6: sign-in 5/email and 20/IP per 15 min (failures); orders 5 per 10 min per IP; lookups 10 per min per IP. No other endpoint is limited |
| Payload cap | JSON bodies 64 KiB; upload 5 MiB (+ 64 KiB overhead); `lines` ≤ 20; strings as in each table |
| Timeout (inbound) | `ReadHeaderTimeout` 5 s; per-request deadline 10 s (30 s for A5) propagated to every query through `context`; a deadline hit is `503 UNAVAILABLE` only if the database was unreachable, otherwise `500 INTERNAL` |
| Database | pgx pool with a bounded size; the app role needs no extension privilege (`app_fold` is plain SQL, ERD D3) |

## 7. Observability

- One structured JSON line per request (`slog`): `ts`, `level`, `request_id`, `method`, `route` (the matched pattern, e.g. `GET /v1/orders/lookup` — **never the raw path or query string**, which can hold a code and a phone), `status`, `duration_ms`, `account_id` (admin routes only).
- Counters per `route`: request rate, error rate by `error.code`, duration histogram; plus `rate_limited_total` per bucket and `order_copy_failed_total`.
- Never logged: passwords, session tokens or cookies, bcrypt hashes, request bodies, query strings, customer name, phone, address or note, the Agent Team key. Rate-limit keys (email, IP) are stored in `rate_events` only.
- `/healthz` is 200 only after migrations and `SELECT 1` (overview §6); it is not counted in the error metrics.

## 8. Contract evolution

This is the first version of the contract, so nothing here is a change yet. The rules for later:

| Change | Additive or breaking | Migration path |
|---|---|---|
| New optional request field, new response field, new endpoint, new optional query parameter | Additive | none; clients ignore response fields they do not know |
| New `details[].code`, new top-level error code for a new condition | Additive | clients treat an unknown code as the generic one for its HTTP status |
| New enum value (order status, cake status, mode, size) | **Breaking** unless the client was specified to ignore it; the four order statuses and three cake statuses are closed | add the value behind a new endpoint or `/v2`; the CHECK constraints and the frontend's labels change together |
| `Idempotency-Key` on `POST /v1/checkouts` | Additive (optional header) | needs a nullable unique `orders.idempotency_key` column — an additive ERD change |
| Moving the collection API from offset to cursor paging | Breaking | `/v2` for the collections; v1 stays until the hooks move |
| Admin account management (create staff, change password) | Additive (new endpoints under `/v1/admin/`) | `accounts` already supports it |

## 9. Open questions

| Question | Owner | Blocking |
|---|---|---|
| **Agent Team wiring for the order copy.** The backend needs `AGENT_TEAM_SITE_API` and `AGENT_TEAM_SITE_KEY`, whose values today sit only in `code/frontend/src/site.json` (written by the platform at project start). A variable named only in a contract arrives empty, so unless the deployer copies those two values into the backend's environment, the copy is silently skipped. They are not owner credentials, so `request_secret` is not used. Needs the orchestrator/deployer to inject them; the shop works without. | Orchestrator | no |
| ADMIN-001 AC-2 says a changed `ADMIN_PASSWORD` on a later start changes nothing, which this contract follows. The owner enters the pair in the console, and a forgotten or later-changed password then needs a developer. If PM wants an update-on-start (reset the owner's hash from the environment each start) it is a one-line boot-step change and an SRS change. | PM | no |
| `POST /v1/checkouts` has no server-side idempotency key (§2.6); a customer who loses the answer to a successful order could place a second one. Accepted for tens of orders a day, with the phone call as the fallback. | TL (accepted) | no |
| Query parameter naming the searched fields: the SRS says "a companion parameter" without a name; this contract fixes `q_fields`. The data story's `useCollection` must send it. | Dev (data story) | no |
| The frontend's admin forms must send only their own writable fields (§3.7): a whole record round-tripped with `id`, `_source` or hidden fields is `400`. | Dev (admin stories) | no |

## 10. Traceability

Every requirement that reads or writes data maps to at least one endpoint; every endpoint maps back to a requirement (§3 table). Requirements about presentation or boot only are named at the end.

| Requirement | Endpoint(s) |
|---|---|
| DATA-002, 003, 004, 005 (paging, filters, search, sort) | P1 |
| DATA-006 (one record) | P2 |
| DATA-007 (visibility, 405) | P1, P2, P3 |
| DATA-008 (hooks read the API) | P1, P2, P4 (the hook's URL for `uploads/…`) |
| ORDERS-001–006 (wish, day and hour, mode, pricing, who/payment, code) | O1 |
| ORDERS-007 (lookup) | O2 |
| ORDERS-008 (no public listing) | P1, P2 (401), O2 |
| ORDERS-009, ORDERS-010 (track pages) | O2 |
| ADMIN-002 (sign-in, session, sign-out) | S1, S2, S3 |
| ADMIN-003 (every write and private read needs a session) | the `/v1/admin/` middleware, A1–A5, C1–C12, P1 (`orders`) |
| ADMIN-004, ADMIN-005 (sign-in page, guard, shell) | S1, S2, S3, A1 (badge) |
| ADMIN-006 (orders list) | A2 |
| ADMIN-007 (one order) | A3 |
| ADMIN-008 (status change) | A4 |
| ADMIN-009, ADMIN-010 (overview, badge) | A1, A2 |
| ADMIN-011 (cakes list) | P1 (`products`, admin), C2 (hide/show via `status`), C3 |
| ADMIN-012 (add and edit a cake) | C1, C2, C3, P1, P2 |
| ADMIN-013 (photographs) | A5, P4 |
| ADMIN-014 (hidden cakes cannot be seen or bought) | P1, P2, O1 |
| ADMIN-015 (kinds) | C4, C5, C6, P1 |
| ADMIN-016 (districts) | C7, C8, C9, P1, O1 (fee at placing) |
| ADMIN-017 (reviews) | C10, C11, C12, P1 |
| SITE-005, 006, 007, 009, 010 (home, counter, cake, story, contact tables) | P1, P2 (reads only) |

**Map to no endpoint** (presentation, boot or deletion only):

- `data` DATA-001 (tables and seed) and `admin` ADMIN-001 (first owner) — boot and migration steps, §2.2 and §4; ADMIN-001 AC-3 is the *absence* of any account endpoint (404).
- `data` DATA-009 and `orders` ORDERS-011 — deleting frontend files.
- `site` SITE-001 header, SITE-002 footer, SITE-003 bag drawer, SITE-004 call and Zalo dock, SITE-008 bag page, SITE-012 page titles — static content and browser-side state; the bag prices lines from the records read through P1/P2.
- `site` SITE-011 message form — the browser posts straight to Agent Team (§5); this service has no endpoint for it.

