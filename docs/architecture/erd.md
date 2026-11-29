# Database Design (ERD) — Mây Ngọt

Engine: PostgreSQL 16
Last updated: 2026-11-29
Source requirements: `docs/data/SRS.md`, `docs/orders/SRS.md`, `docs/admin/SRS.md`, `docs/site/SRS.md`; stack and conventions in `docs/architecture/overview.md`. API contracts are in `docs/architecture/services.md` (written per story).

## 1. Overview

The schema stores the shop's catalogue (kinds, cakes, delivery districts, reviews, fruit origins, questions, team, the shop's rules), the customers' orders with their cake lines, and the owner's side (accounts, sessions, throttle counters, uploaded photographs). Aggregate roots: `orders` (owns `order_lines`), `products`, `accounts` (owns `sessions`).

Kept out of the database: the site's words and the owner's contact details (`content.json`); the contact-form message and the owner's copy of each order (both go to Agent Team's inbox, nothing is stored here); customer accounts (none exist); card payment (none exists).

### Decisions that shape the schema

| # | Decision | Why |
|---|---|---|
| D1 | **Catalogue tables use a `text` slug as primary key** (`birthday`, `strawberry-red-velvet`, `ha-dong`, `r01`). Order, line, account, session and upload tables use `uuid`; `rate_events` uses `bigint identity`. | Deviation from "one key type everywhere": the slug is the record's public identity in the API (`/v1/products/{id}`), in `ref:` fields and in the seed. It is generated once from the name (ADMIN-012 b.5, ADMIN-015 b.2) and **never rewritten when the name changes**, so it is not a mutable business value. |
| D2 | **List order is a `seq bigint GENERATED ALWAYS AS IDENTITY` column**, unique per table. | DATA-002 b.3 and DATA-005 b.3: "seed order, same on every request", ties keep seed order. The seed inserts in file order; new records land last. |
| D3 | **Accent-insensitive search without an extension**: an `IMMUTABLE` SQL function `app_fold(text)` = `translate(lower($1), <every Vietnamese precomposed letter>, <its base letter>)`, mapping `đ`→`d` too. Used in queries and in expression indexes. The Go side normalises input to NFC before it reaches SQL. | Closes the open point in `overview.md` §3: the shared server may refuse `CREATE EXTENSION unaccent`; `translate` is built in, needs no privilege, and is `IMMUTABLE` so it can back a unique index (district name uniqueness, ADMIN-016 b.2). |
| D4 | **Money is `bigint` whole VND**, never `numeric` or float. | Overview decision; VND has no minor unit. |
| D5 | **Order lines snapshot the cake name, size label and unit price.** | ORDERS-004 b.3 / AC-10: an order keeps what it was placed at. A renamed cake or a renamed size label must not rewrite history. The delivery fee and totals are stored on the order for the same reason. |
| D6 | **Phone numbers are stored as digits only** (spaces, dots, dashes, brackets and `+` stripped on write) plus a generated `phone_tail` (last 8 digits). | ORDERS-005 AC-15 / ORDERS-007 b.1: the lookup compares the last 8 digits. Storing the tail makes that an equality test. |
| D7 | **JSON field names ≠ column names in a few places** (`category`→`category_id`, `cake`→`cake_id`, `district`→`district_id`, `date`→`review_date` / `receive_date`, `price`→`price`, `text`→`body`, `q`→`question`, `a`→`answer`, `placed`→`placed_at`, `_source`→`source`). The Go-side registry (not the request) maps API field → column, per `overview.md` §2. | Follow naming conventions (foreign keys end in `_id`, no reserved or type-name identifiers) while the API keeps the field names the frontend already uses (DATA-002 b.3). |
| D8 | **Every table is created by the story that first needs it, but all tables a later story reads exist after story 2** — except `accounts`, `sessions` (story 4) and `uploads` (story 6). `rate_events` ships with story 2 because stories 3 and 8 throttle with it and cannot depend on story 4. | Stories 3 and 4 are built in parallel on separate branches; neither may rely on the other's migration. |

## 2. Diagram

```mermaid
erDiagram
    CATEGORIES ||--o{ PRODUCTS : "classifies"
    PRODUCTS |o--o{ REVIEWS : "is reviewed in"
    ORDERS ||--|{ ORDER_LINES : "contains"
    PRODUCTS ||--o{ ORDER_LINES : "is sold as"
    ZONES |o--o{ ORDERS : "delivered to"
    ACCOUNTS ||--o{ SESSIONS : "signs in with"

    CATEGORIES {
        text id PK
        bigint seq UK
        text name
        text line
        text image
        text_array sizes
        text_array serves
        smallint tint
        text source
    }
    PRODUCTS {
        text id PK
        bigint seq UK
        text category_id FK
        text name
        text status
        bigint price
        bigint price_m
        bigint price_l
        boolean deal
        boolean month
        numeric rating
        integer review_count
        text image
        text_array layers
    }
    ZONES {
        text id PK
        bigint seq UK
        text name
        text name_key UK
        bigint fee
        text time
    }
    REVIEWS {
        text id PK
        bigint seq UK
        text cake_id FK
        text name
        smallint rating
        date review_date
        text size
        text body
    }
    ORIGINS {
        text id PK
        text name
        text what
        text search
    }
    FAQS {
        text id PK
        text question
        text answer
    }
    TEAM {
        text id PK
        text name
        text role
        text line
    }
    SHOP {
        text id PK
        text name
        integer daily_limit
        integer message_limit
        bigint free_delivery_from
        text cutoff
        text_array slots
    }
    ORDERS {
        uuid id PK
        text code UK
        date receive_date
        text slot
        text status
        timestamptz status_changed_at
        text mode
        text customer
        text phone
        text phone_tail
        text district_id FK
        text address
        text note
        bigint subtotal
        bigint delivery_fee
        bigint total
        text payment
        timestamptz placed_at
    }
    ORDER_LINES {
        uuid id PK
        uuid order_id FK
        smallint position
        text cake_id FK
        text cake_name
        text size
        text size_label
        text wish
        smallint quantity
        bigint unit_price
        bigint line_total
    }
    ACCOUNTS {
        uuid id PK
        text email UK
        text password_hash
        text name
        text role
    }
    SESSIONS {
        uuid id PK
        uuid account_id FK
        bytea token_hash UK
        timestamptz expires_at
    }
    RATE_EVENTS {
        bigint id PK
        text bucket
        text key
        timestamptz occurred_at
    }
    UPLOADS {
        uuid id PK
        text content_type
        bytea data
    }
```

`SHOP`, `ORIGINS`, `FAQS`, `TEAM`, `RATE_EVENTS` and `UPLOADS` have no foreign keys. `PRODUCTS.image`, `image_back`, `image_detail` and `CATEGORIES.image` hold a text reference to an `UPLOADS` row (or a static asset path) and are deliberately **not** foreign keys (§3.4).

Cardinality notation: `||` exactly one, `o|` zero or one, `}o` zero or many, `}|` one or many. Read left to right.

## 3. Entities

Common to every table unless stated: `created_at timestamptz NOT NULL DEFAULT now()` and `updated_at timestamptz NOT NULL DEFAULT now()` (the application sets `updated_at` on every update). They are omitted from the column tables below to keep them readable, except where a table differs. `source text` (the JSON `_source`: `owner`, `assumed` or `web:<url>`) exists on every catalogue table and is nullable for one reason: a record the owner creates in the admin has no provenance (returned as `_source` only when present).

### 3.1 `categories` (kinds)

**Purpose** — the kinds of cake and the names of their sizes ("16 cm" for a mousse, "Box of 6" for choux). **Traces to** — DATA-001, ADMIN-015, SITE-006.

| Column | Type | Null | Default | Unique | Description |
|---|---|---|---|---|---|
| `id` | `text` | no | | PK | Slug (D1), `CHECK (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$')` |
| `seq` | `bigint` | no | `GENERATED ALWAYS AS IDENTITY` | UQ | List order (D2) |
| `name` | `text` | no | | | `CHECK (char_length(name) BETWEEN 1 AND 80)` |
| `line` | `text` | no | `''` | | One line about the kind |
| `image` | `text` | no | `''` | | Picture reference (§3.4) |
| `sizes` | `text[]` | no | `'{}'` | | Size labels, small to large |
| `serves` | `text[]` | no | `'{}'` | | How many each size serves, same order |
| `tint` | `smallint` | no | `0` | | Card tint index (hidden field) |
| `source` | `text` | yes | | | See page intro |

**Nullable columns** — `source` only.

**Foreign keys** — none.

**Constraints** — `ck_categories_sizes_serves_len`: `cardinality(sizes) = cardinality(serves)` and `cardinality(sizes) BETWEEN 1 AND 3` (a size label always has its "serves" text; at most small/medium/large). `ck_categories_tint_range`: `tint >= 0`.

**Indexes**

| Name | Columns | Type | Query it serves |
|---|---|---|---|
| `uq_categories_seq` | `seq` | unique btree | `GET /v1/categories` in seed order, footer and chip lists |

**Lifecycle** — hard delete, only through ADMIN-015: refused while any `products.category_id` points here (FK `RESTRICT`; the application counts first to build the "<n> cakes still use <name>" sentence).

### 3.2 `products` (cakes)

**Purpose** — a cake with up to three prices by size, its status and its content. **Traces to** — DATA-001, 003–007, ADMIN-011–014, ORDERS-004, SITE-005–007.

| Column | Type | Null | Default | Unique | Description |
|---|---|---|---|---|---|
| `id` | `text` | no | | PK | Slug from the name (D1) |
| `seq` | `bigint` | no | `GENERATED ALWAYS AS IDENTITY` | UQ | List order (D2) |
| `category_id` | `text` | no | | | API field `category` |
| `name` | `text` | no | | | `CHECK (char_length(name) BETWEEN 1 AND 120)` |
| `status` | `text` | no | `'draft'` | | `live` / `sold-out` / `draft`; default is the safe one: a half-made cake is not public |
| `price` | `bigint` | no | | | Small size (16 cm or box of 6), VND |
| `price_m` | `bigint` | yes | | | Medium size; NULL = the cake is not made in this size |
| `price_l` | `bigint` | yes | | | Large size; NULL = not made in this size |
| `fact` | `text` | no | `''` | | One line under the name |
| `description` | `text` | no | `''` | | |
| `deal` | `boolean` | no | `false` | | "Lead with it" (home page led cards) |
| `month` | `boolean` | no | `false` | | "Cake of the month" |
| `layers` | `text[]` | no | `'{}'` | | Top to bottom |
| `allergens` | `text` | no | `''` | | "Contains" |
| `keeps` | `text` | no | `''` | | How to keep it |
| `rating` | `numeric(2,1)` | yes | | | The shop's rating; NULL = not rated yet (sorts last, DATA-005 AC-3; 0 would mean "rated zero") |
| `review_count` | `integer` | no | `0` | | Number of ratings |
| `image` | `text` | no | `''` | | Photograph reference (§3.4) |
| `image_back` | `text` | no | `''` | | Second picture |
| `image_detail` | `text` | no | `''` | | Detail picture |
| `invented` | `text[]` | no | `'{}'` | | JSON `_invented`: which fields the design invented (hidden field) |
| `picture_note` | `text` | no | `''` | | JSON `_picture` (hidden field) |
| `source` | `text` | yes | | | See page intro |

**Nullable columns** — `price_m`, `price_l`: absence means "not made in this size", different from any price, and is exactly what the order service tests (ORDERS-004 AC-8). `rating`: absence means "no rating", which must sort last and must not average as zero. `source`: see page intro.

**Foreign keys**

| Column | References | On delete | On update | Why |
|---|---|---|---|---|
| `category_id` | `categories(id)` | RESTRICT | NO ACTION (ids never change) | A kind with cakes cannot be deleted (ADMIN-015 b.3); a cake pointing nowhere is refused (DATA-001 AC-5). Constraint `fk_products_category_id`. |

**Constraints**

- `ck_products_status`: `status IN ('live','sold-out','draft')`.
- `ck_products_price_range`: `price BETWEEN 1 AND 99999999`; `ck_products_price_m_range` / `ck_products_price_l_range`: `price_m IS NULL OR price_m BETWEEN 1 AND 99999999` (same for `price_l`) — ADMIN-012 b.2.
- `ck_products_size_order`: `price_l IS NULL OR price_m IS NOT NULL` is **not** imposed (a cake made only in small and large is not forbidden by the SRS).
- `ck_products_rating_range`: `rating IS NULL OR rating BETWEEN 0 AND 5`; `ck_products_review_count`: `review_count >= 0`.
- `uq_products_one_month`: unique partial index `ON products ((true)) WHERE month` — at most one cake of the month, enforced by the database (ADMIN-012 b.4). Setting it on cake B clears it on A **in the same transaction, clear first**.
- `ck_products_id_slug`: same slug pattern as §3.1.

**Indexes**

| Name | Columns | Type | Query it serves |
|---|---|---|---|
| `uq_products_seq` | `seq` | unique btree | Default list order of `GET /v1/products` (admin: all statuses) |
| `idx_products_status_seq` | `(status, seq)` | btree | Public list: `WHERE status = 'live' ORDER BY seq` — every visitor request (DATA-007 b.1, SITE-006) |
| `idx_products_category_id` | `category_id` | btree | `?category=mousse` filter; "<n> cakes still use <name>" count; the FK check on kind delete |
| `uq_products_one_month` | `((true)) WHERE month` | unique partial | Cake-of-the-month rule; also the home page's month lookup |

No index for price range, sort by `price` / `rating`, or text search: 12–15 live rows (a few hundred at the very most); a sequential scan is cheaper than any index. Revisit if the catalogue passes ~5,000 rows.

**Lifecycle** — hard delete, refused by the application when an `order_lines` or `reviews` row references the cake (both FKs are `RESTRICT`; the application counts first for the sentence in ADMIN-012 b.6). "Hiding" is `status`, not deletion, so no soft-delete column and no partial-unique complications.

### 3.3 `zones` (delivery districts)

**Purpose** — districts with delivery fee and road time. **Traces to** — DATA-001, ORDERS-003/004, ADMIN-016.

| Column | Type | Null | Default | Unique | Description |
|---|---|---|---|---|---|
| `id` | `text` | no | | PK | Slug (D1) |
| `seq` | `bigint` | no | `GENERATED ALWAYS AS IDENTITY` | UQ | List order (D2) |
| `name` | `text` | no | | | `CHECK (char_length(name) BETWEEN 1 AND 80)` |
| `fee` | `bigint` | no | `0` | | VND, `CHECK (fee BETWEEN 0 AND 9999999)` |
| `time` | `text` | no | `''` | | "About 55 minutes" |
| `source` | `text` | yes | | | See page intro |

`time` is a type name but not a reserved word in PostgreSQL as a column identifier; it is kept because it is the API field the frontend already reads. The registry may expose it under the same name without quoting trouble (`"time"` is quoted in generated SQL to be safe).

**Nullable columns** — `source` only.

**Foreign keys** — none.

**Constraints** — `uq_zones_name_fold`: unique index on `(app_fold(name))` — district names are unique ignoring case and accents (ADMIN-016 b.2). The application checks first for the field sentence; the index is the safety net under a race.

**Indexes**

| Name | Columns | Type | Query it serves |
|---|---|---|---|
| `uq_zones_seq` | `seq` | unique btree | Default list order; checkout district list |
| `uq_zones_name_fold` | `app_fold(name)` | unique btree (expression) | Duplicate-name refusal; `?name=ha dong` equality filter (DATA-003 AC-7) |

**Lifecycle** — hard delete, refused while any `orders.district_id` points here (FK `RESTRICT`, sentence "<name> is used by <n> orders").

### 3.4 Picture references and `uploads`

`categories.image`, `products.image`, `products.image_back`, `products.image_detail` are `text NOT NULL DEFAULT ''`. Empty means "no picture" (the form's "Leave empty"), and an empty string is a legitimate display state, so no NULL. A value is either a static asset path (`/images/...`, the seed) or `uploads/<uuid>`; the data API expands the latter to the public URL (`services.md`). They are **not** foreign keys: a seed value is not an upload, and a replaced picture must not block the save. The cost is that a deleted `uploads` row would leave a dangling reference — the application never deletes an `uploads` row that a cake or kind references (§3.12 lifecycle).

### 3.5 `reviews`

**Purpose** — customer words shown on the cake page, "Our story" and the home page. **Traces to** — DATA-001, 003, 005, ADMIN-017, SITE-005.

| Column | Type | Null | Default | Unique | Description |
|---|---|---|---|---|---|
| `id` | `text` | no | | PK | Slug (D1): `r01`, … ; new ones are generated by the admin |
| `seq` | `bigint` | no | `GENERATED ALWAYS AS IDENTITY` | UQ | List order (D2) |
| `name` | `text` | no | | | First name, `CHECK (char_length(name) BETWEEN 1 AND 60)` |
| `rating` | `smallint` | yes | | | Stars, `CHECK (rating IS NULL OR rating BETWEEN 1 AND 5)` |
| `review_date` | `date` | yes | | | API field `date` (`YYYY-MM-DD`) |
| `cake_id` | `text` | yes | | | API field `cake` |
| `size` | `text` | no | `''` | | Size label as bought, free text |
| `body` | `text` | no | `''` | | API field `text`, `CHECK (char_length(body) <= 1000)` |
| `source` | `text` | yes | | | See page intro |

**Nullable columns** — `rating`, `review_date`, `cake_id`: `schema.json` does not mark them required and ADMIN-017 refuses only a *malformed* value, so an owner may save a review with no cake or no date; absence is "not given", not "empty". `source`: see page intro.

**Foreign keys**

| Column | References | On delete | On update | Why |
|---|---|---|---|---|
| `cake_id` | `products(id)` | RESTRICT | NO ACTION | A cake with reviews cannot be deleted (ADMIN-012 b.6); the owner marks it sold out. `fk_reviews_cake_id`. |

**Constraints** — `ck_reviews_rating_range`, `ck_reviews_body_len` as above.

**Indexes**

| Name | Columns | Type | Query it serves |
|---|---|---|---|
| `uq_reviews_seq` | `seq` | unique btree | Default list order |
| `idx_reviews_review_date` | `review_date DESC` | btree | `sort=-date&limit=6` — "Our story" six most recent (ADMIN-017 b.3, DATA-005 AC-4) |
| `idx_reviews_cake_id_review_date` | `(cake_id, review_date DESC)` | btree | Cake page: that cake's six most recent; the `RESTRICT` check on cake delete |

**Lifecycle** — hard delete (ADMIN-017 b.4: "Deleting removes it everywhere"). Nothing references a review.

### 3.6 `origins`, 3.7 `faqs`, 3.8 `team` (small text collections)

**Purpose** — "Where the fruit comes from" marks (home), the questions and answers (contact / FAQ), the people on "Our story". **Traces to** — DATA-001, SITE-005 b.3. Read-only through the public API; the SRS offers no admin page for them (out of scope in ADMIN §3), so they change only by a migration.

| Table | Columns (all `text NOT NULL` unless noted) | Constraint |
|---|---|---|
| `origins` | `id` PK slug, `seq bigint identity UQ`, `name` (1–80 chars), `what DEFAULT ''`, `search DEFAULT ''` (the word `/cakes?q=` searches), `source` (nullable) | `ck_origins_name_len` |
| `faqs` | `id` PK slug, `seq bigint identity UQ`, `question` (JSON `q`, 1–300 chars), `answer DEFAULT ''` (JSON `a`), `source` (nullable) | `ck_faqs_question_len` |
| `team` | `id` PK slug, `seq bigint identity UQ`, `name` (1–80 chars), `role DEFAULT ''`, `line DEFAULT ''`, `source` (nullable) | `ck_team_name_len` |

**Nullable columns** — `source` only. **Foreign keys** — none. **Indexes** — `uq_origins_seq`, `uq_faqs_seq`, `uq_team_seq` (default list order). **Lifecycle** — hard delete by migration only.

### 3.9 `shop`

**Purpose** — the shop's rules and figures; one row (`mayngot`). **Traces to** — DATA-001 AC-7, ORDERS-001/002/004 (limits, slots, cut-off, free-delivery figure), SITE-005.

| Column | Type | Null | Default | Unique | Description |
|---|---|---|---|---|---|
| `id` | `text` | no | | PK | `mayngot` |
| `name` | `text` | no | | | "Mây Ngọt" |
| `founded` | `smallint` | no | | | Year opened |
| `cakes_baked` | `integer` | no | | | Home page proof figure |
| `cutoff` | `text` | no | | | `HH:MM`, Hà Nội time; `CHECK (cutoff ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$')` |
| `daily_limit` | `integer` | no | | | Cakes per receive day, `CHECK (daily_limit >= 1)` |
| `message_limit` | `integer` | no | | | Letters on a cake, `CHECK (message_limit BETWEEN 0 AND 200)` |
| `free_delivery_from` | `bigint` | no | | | VND, `CHECK (free_delivery_from >= 0)` |
| `slots` | `text[]` | no | | | The five time slots `HH:MM–HH:MM`, in order; `CHECK (cardinality(slots) >= 1)` |
| `extras` | `text` | no | `''` | | |
| `change_rule` | `text` | no | `''` | | |
| `no_show_rule` | `text` | no | `''` | | |
| `source` | `text` | yes | | | See page intro |

No defaults on the business numbers: they are the owner's rules and the seed states them; a silent default would hide a missing value. **Nullable columns** — `source` only. **Foreign keys** — none. **Indexes** — none beyond the PK (one row). **Lifecycle** — never deleted; changed by migration (editing rules is out of scope, ADMIN §3). The order service reads this row on every order.

### 3.10 `orders`

**Purpose** — one customer order: who, when, how, what it cost. Lines are in `order_lines`. **Traces to** — DATA-001, 007, ORDERS-002–008, ADMIN-006–010.

| Column | Type | Null | Default | Unique | Description |
|---|---|---|---|---|---|
| `id` | `uuid` | no | `gen_random_uuid()` | PK | Internal key. The API's `id` for an order is its `code`. |
| `code` | `text` | no | | UQ | `MN-DDMM-NNNN` (ORDERS-006); `CHECK (code ~ '^MN-[0-9]{4}-[0-9]{4}$')`. A business value shown to the customer, so unique constraint rather than key |
| `receive_date` | `date` | no | | | API field `date`: the day wanted, Hà Nội calendar day |
| `slot` | `text` | no | | | One of `shop.slots` (application-checked, §7); `CHECK (slot ~ '^[0-9]{2}:[0-9]{2}–[0-9]{2}:[0-9]{2}$')` |
| `status` | `text` | no | `'received'` | | `received` / `baking` / `delivering` / `done` |
| `status_changed_at` | `timestamptz` | no | `now()` | | Time of the last status change (ADMIN-008); equals `placed_at` until the first change. **Not moved** when the same status is set again |
| `mode` | `text` | no | | | `delivery` / `pickup` |
| `customer` | `text` | no | | | 1–100 chars; private |
| `phone` | `text` | no | | | Digits only (D6), 9–15 digits; private |
| `phone_tail` | `text` | no | `GENERATED ALWAYS AS (right(phone, 8)) STORED` | | Last 8 digits, for the lookup |
| `district_id` | `text` | yes | | | API field `district`; NULL for pickup |
| `address` | `text` | no | `''` | | Street address, ≤ 200; `''` for pickup; private |
| `note` | `text` | no | `''` | | ≤ 500; private |
| `subtotal` | `bigint` | no | | | Sum of line totals, VND |
| `delivery_fee` | `bigint` | no | | | The fee at the moment of placing; 0 for pickup or free delivery |
| `total` | `bigint` | no | | | `subtotal + delivery_fee` |
| `payment` | `text` | no | `'cod'` | | Always `cod` |
| `placed_at` | `timestamptz` | no | `now()` | | API field `placed`; UTC, displayed in Hà Nội time |
| `source` | `text` | yes | | | `assumed` on demo rows only (`SEED_DEMO_ORDERS`); real orders have none |
| `created_at`, `updated_at` | `timestamptz` | no | `now()` | | |

**Nullable columns** — `district_id`: a pickup order has no district; the empty string would break the foreign key. `source`: real orders have no provenance.

**Foreign keys**

| Column | References | On delete | On update | Why |
|---|---|---|---|---|
| `district_id` | `zones(id)` | RESTRICT | NO ACTION | A district used by orders cannot be deleted (ADMIN-016 b.4). `fk_orders_district_id`. |

**Constraints**

- `ck_orders_status`: `status IN ('received','baking','delivering','done')` — a status outside the four is a 422 in the API and cannot be stored.
- `ck_orders_mode`: `mode IN ('delivery','pickup')`; `ck_orders_payment`: `payment = 'cod'`.
- `ck_orders_delivery_fields`: `(mode = 'delivery' AND district_id IS NOT NULL AND char_length(address) BETWEEN 1 AND 200) OR (mode = 'pickup' AND district_id IS NULL AND address = '')` — ORDERS-003 b.3 ("for pickup it ignores any district and address").
- `ck_orders_total`: `total = subtotal + delivery_fee`; `ck_orders_money_nonneg`: `subtotal >= 0 AND delivery_fee >= 0`.
- `ck_orders_customer_len`: `char_length(customer) BETWEEN 1 AND 100`; `ck_orders_phone_digits`: `phone ~ '^[0-9]{9,15}$'`; `ck_orders_note_len`: `char_length(note) <= 500`.

**Indexes**

| Name | Columns | Type | Query it serves |
|---|---|---|---|
| `uq_orders_code` | `code` | unique btree | Lookup `WHERE code = $1` (ORDERS-007); admin order page `/v1/admin/orders/{code}`; code-collision redraw (ORDERS-006) |
| `idx_orders_receive_date_slot` | `(receive_date, slot, placed_at)` | btree | Admin default list "by receive day then slot" (ADMIN-006 b.3); `date=` filter; "Today and tomorrow" panel; **the day-limit sum** `SUM(quantity)` over `order_lines JOIN orders WHERE receive_date = $1` (ORDERS-002 b.3); distinct receive days for the "Day" filter |
| `idx_orders_status_receive_date` | `(status, receive_date)` | btree | `status=` filter; overview figures "Being made" / "Waiting to confirm" counts and the sidebar badge (ADMIN-009/010) |
| `idx_orders_district_id` | `district_id` | btree | "<name> is used by <n> orders" count; FK check on district delete |

Not indexed, with reason: customer-name / phone search (ADMIN-006 b.4) is `ILIKE` / `LIKE` on the order list of an owner-only page, thousands of rows a year at most; `mode` filter has two values; sort by `total` is an admin sort on that same size. Revisit past ~100,000 orders.

**Lifecycle** — **never deleted** (ADMIN §3: "orders are never deleted"). No soft-delete column. Personal data (name, phone, address, note) is retained as the shop's own record; see §7.

### 3.11 `order_lines`

**Purpose** — one cake line of an order: cake, size, the wish to write on it, quantity and the price it was sold at. **Traces to** — ORDERS-001, 004, ADMIN-007, SITE-007.

| Column | Type | Null | Default | Unique | Description |
|---|---|---|---|---|---|
| `id` | `uuid` | no | `gen_random_uuid()` | PK | |
| `order_id` | `uuid` | no | | | Parent order |
| `position` | `smallint` | no | | | 1-based position in the order; keeps the line order the customer saw |
| `cake_id` | `text` | no | | | The cake sold |
| `cake_name` | `text` | no | | | Snapshot of `products.name` at placing (D5) |
| `size` | `text` | no | | | `small` / `medium` / `large` — which price column was used |
| `size_label` | `text` | no | | | Snapshot of the kind's size label ("20 cm", "Box of 12") (D5) |
| `wish` | `text` | no | `''` | | The message on the cake; `''` = none. Limit is `shop.message_limit`, checked by the application; the table caps it at 200 characters |
| `quantity` | `smallint` | no | | | 1–10 |
| `unit_price` | `bigint` | no | | | Server-set price for that size at the time, VND |
| `line_total` | `bigint` | no | | | `unit_price * quantity` |

**Nullable columns** — none (an empty wish is `''`, which means the same as "no wish").

**Foreign keys**

| Column | References | On delete | On update | Why |
|---|---|---|---|---|
| `order_id` | `orders(id)` | CASCADE | NO ACTION | A line has no meaning without its order. No application path deletes an order, so the cascade cannot fire from a user action; it exists for test teardown. `fk_order_lines_order_id`. |
| `cake_id` | `products(id)` | RESTRICT | NO ACTION | A cake that was ever sold cannot be deleted (ADMIN-012 b.6). `fk_order_lines_cake_id`. |

**Constraints** — `uq_order_lines_order_id_position` (`UNIQUE (order_id, position)`); `ck_order_lines_size`: `size IN ('small','medium','large')`; `ck_order_lines_quantity`: `quantity BETWEEN 1 AND 10`; `ck_order_lines_wish_len`: `char_length(wish) <= 200` (characters, not bytes, so diacritics count as one); `ck_order_lines_money`: `unit_price >= 1 AND line_total = unit_price * quantity`. No unique on `(order_id, cake_id, size)`: two lines of the same cake with different wishes are valid (ORDERS-001 AC-7).

**Indexes**

| Name | Columns | Type | Query it serves |
|---|---|---|---|
| `uq_order_lines_order_id_position` | `(order_id, position)` | unique btree | Load an order's lines in order (lookup, admin order page, owner copy); the FK join |
| `idx_order_lines_cake_id` | `cake_id` | btree | "Is this cake in any order?" before cake delete (ADMIN-012 b.6) |

**Lifecycle** — never deleted, as its order.

### 3.12 `accounts`

**Purpose** — the owner and staff who sign in. **Traces to** — ADMIN-001, 002. There is no customer account.

| Column | Type | Null | Default | Unique | Description |
|---|---|---|---|---|---|
| `id` | `uuid` | no | `gen_random_uuid()` | PK | |
| `email` | `text` | no | | UQ | Lower-cased on write; `CHECK (email = lower(email))`. Unique ignoring case (ADMIN-001) with no `citext` dependency |
| `password_hash` | `text` | no | | | bcrypt cost 12 (`overview.md` §3); never returned (ADMIN-001 AC-4) |
| `name` | `text` | no | | | From the email's first part at seed |
| `role` | `text` | no | | | `owner` / `admin`; `CHECK (role IN ('owner','admin'))` |
| `created_at`, `updated_at` | `timestamptz` | no | `now()` | | |

**Nullable columns** — none. **Foreign keys** — none. **Indexes** — `uq_accounts_email` (`email`, unique btree): sign-in lookup `WHERE email = lower($1)`. **Lifecycle** — never deleted; no endpoint creates, lists or changes one (ADMIN-001 b.3). The first-owner row is inserted at boot by the auth package when the table is empty (§8, not a migration: it needs the secrets).

### 3.13 `sessions`

**Purpose** — server-side sign-in sessions. **Traces to** — ADMIN-002, 003, 005.

| Column | Type | Null | Default | Unique | Description |
|---|---|---|---|---|---|
| `id` | `uuid` | no | `gen_random_uuid()` | PK | |
| `account_id` | `uuid` | no | | | Who signed in |
| `token_hash` | `bytea` | no | | UQ | SHA-256 of the cookie token (32 bytes); the token itself is never stored |
| `expires_at` | `timestamptz` | no | | | `created_at + 7 days`; **not extended by use** (ADMIN-002 b.1) |
| `created_at` | `timestamptz` | no | `now()` | | |

**Nullable columns** — none. **Foreign keys** — `account_id` → `accounts(id)` **CASCADE** (`fk_sessions_account_id`): a session cannot outlive its account. **Constraints** — `ck_sessions_token_len`: `octet_length(token_hash) = 32`. **Indexes**

| Name | Columns | Type | Query it serves |
|---|---|---|---|
| `uq_sessions_token_hash` | `token_hash` | unique btree | The shared session middleware: `WHERE token_hash = $1 AND expires_at > now()` on every admin request |
| `idx_sessions_account_id` | `account_id` | btree | FK; ending all of an account's sessions |
| `idx_sessions_expires_at` | `expires_at` | btree | Purge of expired rows |

**Lifecycle** — sign-out hard-deletes the row (the session "no longer opens anything", ADMIN-002 b.4); expired rows are deleted by the auth package at boot and with each sign-in. No soft delete.

### 3.14 `rate_events`

**Purpose** — counters for the throttles: 5 failed sign-ins per email and 20 per IP per 15 min (ADMIN-002), 5 orders per 10 min per IP (ORDERS-005), 10 lookups per minute per IP (ORDERS-007). **Traces to** — those requirements; the table is shared by `auth` and `orders` (D8).

| Column | Type | Null | Default | Unique | Description |
|---|---|---|---|---|---|
| `id` | `bigint` | no | `GENERATED ALWAYS AS IDENTITY` | PK | `bigint`: internal, high churn, never exposed (D1) |
| `bucket` | `text` | no | | | `login_email` / `login_ip` / `order_ip` / `lookup_ip`; `CHECK` on those four |
| `key` | `text` | no | | | Lower-cased email or IP address; personal data |
| `occurred_at` | `timestamptz` | no | `now()` | | |

**Nullable columns** — none. **Foreign keys** — none (a throttled email need not be an account — that is the point). **Indexes**

| Name | Columns | Type | Query it serves |
|---|---|---|---|
| `idx_rate_events_bucket_key_occurred_at` | `(bucket, key, occurred_at)` | btree | `COUNT(*) WHERE bucket=$1 AND key=$2 AND occurred_at > now() - $window` on each sign-in, order and lookup; the `Retry-After` value from `MIN(occurred_at)` in the window |

**Lifecycle** — hard delete: rows older than 1 hour are deleted opportunistically by the code that inserts (`DELETE ... WHERE occurred_at < now() - interval '1 hour'`, limited to the same bucket). Longest window is 15 minutes, so nothing older is ever read.

### 3.15 `uploads`

**Purpose** — cake and kind photographs uploaded by the owner. **Traces to** — ADMIN-013; decision in `overview.md` §3 (Postgres, because the backend container has no volume and no object storage exists).

| Column | Type | Null | Default | Unique | Description |
|---|---|---|---|---|---|
| `id` | `uuid` | no | `gen_random_uuid()` | PK | Appears in the public picture URL |
| `content_type` | `text` | no | | | `image/jpeg` / `image/png` / `image/webp`, taken from the sniffed bytes, not the request header |
| `data` | `bytea` | no | | | The file; `CHECK (octet_length(data) BETWEEN 1 AND 5242880)` (5 MB) |
| `created_at` | `timestamptz` | no | `now()` | | |

**Deviation from conventions** (`bytea` only for small files): accepted, with the 5 MB cap and 12–15 cakes × 3 pictures (~45 rows, tens of MB at the very most). **Nullable columns** — none. **Foreign keys** — none (see §3.4). **Indexes** — PK only; the picture is always fetched by id (`GET /v1/uploads/{id}`). **Lifecycle** — hard delete is permitted only for a row no `products.image*` / `categories.image` references and older than 24 hours (an upload happens before the cake is saved). No job is required at launch; replaced pictures cost storage only. The list queries never select `data`.

## 4. Enumerations

| Name | Values | Mechanism | Why |
|---|---|---|---|
| Cake status | `live`, `sold-out`, `draft` | check constraint `ck_products_status` | Only a deploy adds a status; the owner never does (ADMIN-012 b.2) |
| Order status | `received`, `baking`, `delivering`, `done` | check constraint `ck_orders_status` | Four fixed steps; any may be set from any (ADMIN-008). The API shows `delivering` as "Ready to collect" for pickup — a display rule, not a fifth value |
| Order mode | `delivery`, `pickup` | check constraint | Fixed |
| Payment | `cod` | check constraint `payment = 'cod'` | Always cash on delivery; a column exists so the field is returned and a future method needs one migration |
| Line size | `small`, `medium`, `large` | check constraint | Which price column applies; the label (16 cm / Box of 6) lives in the kind |
| Account role | `owner`, `admin` | check constraint | Fixed (ADMIN §2) |
| Throttle bucket | `login_email`, `login_ip`, `order_ip`, `lookup_ip` | check constraint | Fixed set of limits |
| Time slot | the five values in `shop.slots` | **application check** against `shop.slots`, plus a format `CHECK` on `orders.slot` | The owner may later edit the slot list; a hard `CHECK` of today's five would reject tomorrow's valid slot |

No pg enums (removing a value needs a type rewrite) and no lookup tables (no stakeholder-editable enumeration exists).

## 5. Access patterns

| # | Pattern | Frequency | Index used |
|---|---|---|---|
| 1 | Public cake list, `status = 'live'`, filter by kind, price band, large size, text, sort, 12 per page | Every visitor page (highest) | `idx_products_status_seq`, `idx_products_category_id`; price/text/sort by scan of ≤ 15 rows |
| 2 | One cake `GET /v1/products/{id}`; one record of any collection | Every cake page | PK |
| 3 | Kinds, districts, reviews (six most recent), origins, FAQs, team, shop row — list in seed order | Every page load | `uq_*_seq`, `idx_reviews_review_date`, `idx_reviews_cake_id_review_date` |
| 4 | Accent-insensitive text search (`q`) over name, fact, description, layers | Cakes page, typed word | Scan with `app_fold(...) LIKE`; table is tiny. Acceptable until ~5,000 cakes |
| 5 | Place an order: `pg_advisory_xact_lock(date)`, `SUM(quantity)` for `receive_date`, insert order + lines, in one transaction | Per order (tens a day) | `idx_orders_receive_date_slot`, `idx_order_lines_*` via `order_id` |
| 6 | Order code draw: insert, on `uq_orders_code` conflict draw again | Per order | `uq_orders_code` |
| 7 | Lookup by code + phone tail | Per customer check; capped 10/min/IP | `uq_orders_code`, then compare `phone_tail` on the single row |
| 8 | Admin order list: filter day / status / mode, search code / name / phone (≥ 3 digits), sort, page of 20, `total` count | Owner, tens a day | `idx_orders_receive_date_slot`, `idx_orders_status_receive_date`; search by scan (admin-only, see §3.10) |
| 9 | Distinct receive days that have orders (the "Day" filter) | Each list load | `idx_orders_receive_date_slot` (index-only distinct) |
| 10 | Overview counts: orders for tomorrow, `baking`, `received`, cakes by status; sidebar badge (`received`) | Every admin page open | `idx_orders_status_receive_date`, `idx_orders_receive_date_slot`, `idx_products_status_seq` |
| 11 | Status change `UPDATE orders SET status=$1, status_changed_at=now() WHERE code=$2 AND status <> $1` (a no-op when equal keeps the time) | Owner, per order | `uq_orders_code` |
| 12 | Session check on every admin request | Owner, many per page | `uq_sessions_token_hash` |
| 13 | Throttle count and insert | Per sign-in / order / lookup | `idx_rate_events_bucket_key_occurred_at` |
| 14 | "Is the cake / kind / district in use?" before delete | Rare, admin | `idx_order_lines_cake_id`, `idx_reviews_cake_id_review_date`, `idx_products_category_id`, `idx_orders_district_id` |
| 15 | Picture by id | Every cake image (cacheable, long `Cache-Control`) | PK |

## 6. Data volume and growth

| Table | Rows at launch | Growth | Retention |
|---|---|---|---|
| `categories`, `origins`, `faqs`, `team`, `shop` | ≤ 15 each | ~0 | Forever |
| `products` | 12–15 | a few a month | Forever (hidden by status, not deleted) |
| `zones` | ~12 | ~0 | Forever |
| `reviews` | ~40 | tens a month at most | Forever |
| `orders` | 0 live (demo profile: 7) | ≤ ~40 a day (daily limit 40 cakes) → ≤ ~15,000 a year | Forever |
| `order_lines` | 0 | ~1.2 per order | Forever |
| `accounts` | 1 | 0 | Forever |
| `sessions` | 0 | one per sign-in | Until expiry (7 days) or sign-out |
| `rate_events` | 0 | ≤ a few hundred a day | ≤ 1 hour |
| `uploads` | 0 (seed pictures are static assets) | a few a month, ≤ 5 MB each | Until unreferenced and older than 24 h |

Nothing approaches 10M rows; no partitioning or archival is needed.

## 7. Integrity, privacy, and security

**Enforced by the database** — every foreign key and its `RESTRICT`; slug format; status / mode / role / size sets; non-negative money and `total = subtotal + delivery_fee`, `line_total = unit_price × quantity`; delivery-vs-pickup field consistency; unique order code, account email, district name (folded) and session token hash; at most one cake of the month; sizes/serves list length; upload size cap.

**Enforced by the application, and why** —
- *Day limit and cut-off / earliest day* — depend on `now()` in Hà Nội and on the sum across rows; done in one transaction under `pg_advisory_xact_lock` keyed on `receive_date` (the lock is what makes two simultaneous orders safe; a CHECK cannot see other rows).
- *Slot ∈ `shop.slots`, wish ≤ `shop.message_limit`, quantity vs. limit, only live cakes and priced sizes orderable* — the rule values are rows the owner may change; they cannot be CHECK literals.
- *Server pricing* — unit price and fee are read from `products` / `zones` inside the placing transaction and copied onto the order; the browser's numbers are ignored.
- *Throttle limits, bot field `website`, 401/404 sentences* — HTTP concerns.

**Personal data** — `orders.customer`, `phone`, `phone_tail`, `address`, `note`; `rate_events.key` (email, IP); `accounts.email`. Orders are the shop's own business record (delivery, disputes, tax) and are retained indefinitely; the owner has no deletion screen by design (ADMIN §3). Never in a public response: every `orders` field the schema marks `private` (DATA-007 b.4); the lookup returns neither name, phone nor note (ORDERS-007 b.2). `rate_events` is purged within an hour. No customer account exists, so no account-deletion path is required.

**Secrets** — passwords: bcrypt cost 12 in `accounts.password_hash`, plain text never stored or logged. Session tokens: only the SHA-256 is stored; the token lives in an HttpOnly, SameSite=Lax cookie. `ADMIN_EMAIL` / `ADMIN_PASSWORD` are environment secrets, not stored.

**Row-level access** — none in PostgreSQL. Access is by the HTTP layer: public reads of `/v1/<collection>` filter `status = 'live'` for `products`, refuse `orders` without a session, and drop private fields. The application's database role needs `SELECT/INSERT/UPDATE/DELETE` on its own tables and `CREATE` for migrations; nothing more is assumed.

## 8. Migrations

Timestamps continue after the baseline `20261129000000_baseline`. A story takes the next free timestamp when it opens its branch; the order **within** a story is fixed below. Cross-story order is guaranteed because story 2 merges before stories 3–8 (their code reads its tables, `overview.md` §7). Every migration's `.down.sql` drops in reverse dependency order.

| # | Story | Change | Forward | Backward | Safe on non-empty table |
|---|---|---|---|---|---|
| 1 | 2 | `app_fold(text)` function (D3) | `…_fold_function.up.sql`: `CREATE FUNCTION app_fold(text) RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE …` | `DROP FUNCTION app_fold(text)` (after any index using it is gone, i.e. after #2's down) | n/a (no data) |
| 2 | 2 | Catalogue tables: `categories`, `zones`, `products`, `reviews`, `origins`, `faqs`, `team`, `shop` with all constraints and indexes of §3.1–3.9 | `…_catalogue.up.sql` (create in dependency order: categories, zones, shop, origins, faqs, team, products, reviews). Index creation is plain `CREATE INDEX` — the tables are new and empty, so no `CONCURRENTLY` | `…_catalogue.down.sql`: drop reviews, products, then the rest | n/a (new tables) |
| 3 | 2 | `orders`, `order_lines`, `rate_events` (§3.10, 3.11, 3.14) | `…_orders.up.sql` | `…_orders.down.sql`: drop order_lines, orders, rate_events. **Destroys orders** — acceptable only before launch; after launch the down file is not run (§9 rule below) | n/a (new tables) |
| 4 | 2 | **Data migration** — seed of the eight catalogue collections from `src/data/*.json`, in file order, `source` kept; written as plain `INSERT … ON CONFLICT (id) DO NOTHING` statements generated once from the JSON before DATA-009 deletes it | `…_seed_catalogue.up.sql` | `…_seed_catalogue.down.sql`: `DELETE` of exactly the seeded ids | Safe: runs once (recorded in `schema_migrations`), so a redeploy never overwrites the owner's later edits to prices (`overview.md` §8). `ON CONFLICT DO NOTHING` makes a manual rerun harmless (DATA-001 AC-5/6) |
| 5 | 2 | Demo orders — **boot step, not a migration**, because it depends on `SEED_DEMO_ORDERS=true` | In Go after migrations: if the flag is `true` and `orders` has no row, insert the 7 demo orders + lines with `source='assumed'`, `status_changed_at = placed_at` | Flag off: nothing; to remove demo rows, `DELETE FROM orders WHERE source = 'assumed'` | Safe: guarded by "orders empty", so it never mixes demo rows into real ones; never set live |
| 6 | 4 | `accounts`, `sessions` (§3.12, 3.13) | `…_auth.up.sql` | `…_auth.down.sql`: drop sessions, accounts | n/a (new tables) |
| 7 | 4 | First owner — **boot step** | In Go after migrations: if `accounts` is empty and both `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set, insert role `owner`, `email` lower-cased, bcrypt hash, `name` = email's first part. Missing secret → log, skip. Never updates an existing row | none (delete the row by hand) | Safe: only runs on an empty table (ADMIN-001 AC-1, AC-2) |
| 8 | 6 | `uploads` (§3.15) | `…_uploads.up.sql` | `…_uploads.down.sql`: drop table (cakes then show no picture; seed paths unaffected) | n/a (new table) |

**Rules for later change** — never edit an applied file; add a new one. Adding a column to `orders` / `order_lines` after launch is *add nullable (or with a constant default) → backfill in batches → set `NOT NULL`*; new indexes on `orders` after launch use `CREATE INDEX CONCURRENTLY` (the runner supports it, `overview.md` §4). A down migration that drops `orders` or `order_lines` is irreversible once real orders exist: **do not run it on the live database**; restore from backup instead.

**Order-code and phone normalisation are application rules on write**, not migrations: `phone` is stripped to digits before insert (D6) and the `ck_orders_phone_digits` check refuses anything else.

## 9. Open questions

| Question | Owner | Blocking |
|---|---|---|
| The ERD gives the `app_fold` function a full Vietnamese precomposed-letter map. Dev must unit-test it against `đ/Đ`, every toned vowel and an NFD-typed input (the Go side NFC-normalises first). Not a question for the owner. | Dev (test) | no |
| Does the owner want a review or a cake to be created without a date / cake link (nullable in §3.5)? The SRS only refuses a malformed value, so the schema allows absence. If PM wants the form to require them, only the application check and the `NOT NULL` of `reviews.review_date` change. | PM | no |
| Picture URL form: `uploads/<uuid>` is stored; how the API presents it under the `/api` proxy is for `services.md` (story 6). | TL (services) | no |
