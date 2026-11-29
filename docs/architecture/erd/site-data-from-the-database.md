# ERD — Site data from the database

Story: "Site data from the database" (module `data`, DATA-001 … DATA-009). Engine: PostgreSQL 16. Conventions, decisions D1–D8 and the access patterns of `docs/architecture/erd.md` (the project-wide design) stand; this file **extends** them with what this story creates and decides, and restates nothing that another story owns (`accounts`, `sessions` → story 4; `uploads` → story 6).

This story creates eleven tables: the nine collections of `schema.json` (`categories`, `faqs`, `orders`, `origins`, `products`, `reviews`, `shop`, `team`, `zones`), `order_lines` (a child of `orders`, needed so the `orders` table "already holds what the orders story writes", `overview.md` §7) and `rate_events` (D8: stories 3 and 8 throttle with it and may not depend on story 4), plus the SQL function `app_fold`.

## 1. Decisions made in this story

| # | Decision | Why / rejected alternative |
|---|---|---|
| S1 | **Accent folding is `app_fold(text)`, built in, no extension** — closes the open point in `overview.md` §3 and the story's "unaccent or Go-folded column". | `unaccent` needs `CREATE EXTENSION`, which the shared deployed role may not hold (`overview.md` §8). A Go-folded `search` column per row duplicates every text and goes stale on every admin write. |
| S2 | **`app_fold` maps both letter cases explicitly, then lower-cases.** `lower(translate($1, <from>, <to>))`: the `from` string holds every accented Vietnamese letter in upper **and** lower case (including `đ` and `Đ`), the `to` string their lower-case ASCII base at the same positions, so `Đ` becomes `d` before `lower` runs. | `lower()` follows the database's `LC_CTYPE`; under a `C` locale it lowercases ASCII only, so `lower('Đ')` stays `Đ` and `q=Đống` would miss. An explicit map in both cases is correct under any locale. Test: `app_fold` run against a database created with `LC_CTYPE 'C'`. |
| S3 | **The catalogue seed is a migration (once-only), demo orders are a boot step.** | A migration is recorded in `schema_migrations`, so it runs once and a redeploy never undoes the owner's later edits ("seed runs only into empty tables", DATA-001 b.4). Orders depend on a flag, which a migration cannot read, so they are a Go boot step guarded by "`orders` has no row". |
| S4 | **The seed data lives in the migration SQL; the demo orders live in one embedded file `code/backend/internal/data/demo_orders.json`** (a copy of `orders.json`, `go:embed`). | DATA-009 deletes every JSON file from the frontend in the same change, so the backend must own its copy of what it still needs at boot. The catalogue SQL is generated once from the JSON and committed; there is no runtime dependency on the frontend folder. |
| S5 | **Stored text is NFC.** The seed generator NFC-normalises every string, and every write path does (`services.md` §2.5). | `app_fold` folds precomposed letters; an NFD-typed string would not match. A seed test asserts `value = normalize(value, NFC)` for every stored text. |
| S6 | **A dangling `ref` in the seed fails the migration (boot stops) — it is never silently dropped.** Dev checks every `category`, `cake` and `district` in the JSON before generating the SQL; if one dangles, Dev reports it to TL instead of editing the record. | DATA-001 b.4: "no other record is lost, renamed or re-priced". |
| S7 | **Demo orders are written as an order plus its lines**, mapped as in §4. The JSON `lines` strings (`"cake-id|size label|wish|qty"`) become `order_lines` rows; the JSON `items` strings are not stored (they are derived on read, `services.md` §3). | The schema field `items` is a display list for the admin's "Cakes" column; storing it would duplicate `order_lines` and drift. |

## 2. Diagram (tables created here)

```mermaid
erDiagram
    CATEGORIES ||--o{ PRODUCTS : "classifies"
    PRODUCTS |o--o{ REVIEWS : "is reviewed in"
    ORDERS ||--|{ ORDER_LINES : "contains"
    PRODUCTS ||--o{ ORDER_LINES : "is sold as"
    ZONES |o--o{ ORDERS : "delivered to"
```

`SHOP`, `ORIGINS`, `FAQS`, `TEAM` and `RATE_EVENTS` have no foreign keys. Column lists are in §3.

## 3. Tables

Common to every table: `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()` (the application sets `updated_at` on every update; omitted below). Every catalogue table also has `seq bigint GENERATED ALWAYS AS IDENTITY` with `CONSTRAINT uq_<table>_seq UNIQUE (seq)` — the stable list order (D2) — and `source text NULL` (the JSON `_source`: `owner`, `assumed`, `web:<url>`; NULL only for records an admin creates later). Primary keys are the `id text` slug for the catalogue, with `CHECK (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$')` named `ck_<table>_id_slug`. Column ↔ API-field names are D7 of the project ERD; the full field registry is `services.md` §3.1.

### 3.1 `categories`

| Column | Type | Null | Default | Rule |
|---|---|---|---|---|
| `id` | text | no | | PK, slug |
| `name` | text | no | | `ck_categories_name_len`: 1–80 chars |
| `line` | text | no | `''` | one line about the kind |
| `image` | text | no | `''` | picture reference (static path or `uploads/<uuid>`; **not** a FK) |
| `sizes` | text[] | no | `'{}'` | size labels, small to large; order kept |
| `serves` | text[] | no | `'{}'` | what each size serves, same order |
| `tint` | smallint | no | `0` | `ck_categories_tint_range`: `>= 0`; hidden schema field, **returned to everyone** (the card tint is design, not private) |

`ck_categories_sizes_serves_len`: `cardinality(sizes) = cardinality(serves) AND cardinality(sizes) BETWEEN 1 AND 3`. No FK. Hard delete only through admin (refused while a cake uses it, FK `RESTRICT` on `products`).

### 3.2 `zones`

| Column | Type | Null | Default | Rule |
|---|---|---|---|---|
| `id` | text | no | | PK, slug |
| `name` | text | no | | `ck_zones_name_len`: 1–80 |
| `fee` | bigint | no | `0` | VND, `ck_zones_fee_range`: 0–9999999 |
| `time` | text | no | `''` | "About 55 minutes"; generated SQL quotes it as `"time"` |

Index `uq_zones_name_fold` — unique on `(app_fold(name))`: duplicate district names ignoring case/accents (ADMIN-016 b.2); also serves `?name=ha dong`.

### 3.3 `shop` (one row, `mayngot`)

| Column | Type | Null | Default | Rule |
|---|---|---|---|---|
| `id` | text | no | | PK |
| `name` | text | no | | |
| `founded` | smallint | no | | |
| `cakes_baked` | integer | no | | `>= 0` |
| `cutoff` | text | no | | `ck_shop_cutoff`: `~ '^([01][0-9]\|2[0-3]):[0-5][0-9]$'` |
| `daily_limit` | integer | no | | `ck_shop_daily_limit`: `>= 1` |
| `message_limit` | integer | no | | `ck_shop_message_limit`: 0–200 |
| `free_delivery_from` | bigint | no | | `>= 0` |
| `slots` | text[] | no | | `ck_shop_slots`: `cardinality(slots) >= 1` |
| `extras`, `change_rule`, `no_show_rule` | text | no | `''` | |

No defaults on the business numbers: a silent default would hide a missing owner rule. Changed by migration only.

### 3.4 `origins`, `faqs`, `team`

| Table | Columns (all `text NOT NULL` unless noted) | Check |
|---|---|---|
| `origins` | `id` PK, `name`, `what` default `''`, `search` default `''` | `ck_origins_name_len` 1–80 |
| `faqs` | `id` PK, `question` (API field `q`), `answer` default `''` (API field `a`) | `ck_faqs_question_len` 1–300 |
| `team` | `id` PK, `name`, `role` default `''`, `line` default `''` | `ck_team_name_len` 1–80 |

### 3.5 `products`

| Column | Type | Null | Default | Rule |
|---|---|---|---|---|
| `id` | text | no | | PK, slug |
| `category_id` | text | no | | API field `category`; FK below |
| `name` | text | no | | `ck_products_name_len` 1–120 |
| `status` | text | no | `'draft'` | `ck_products_status`: `live`, `sold-out`, `draft` (the safe default: a half-made cake is not public) |
| `price` | bigint | no | | `ck_products_price_range`: 1–99999999 |
| `price_m`, `price_l` | bigint | **yes** | | NULL = "not made in this size"; when set, 1–99999999 |
| `fact`, `description`, `allergens`, `keeps` | text | no | `''` | |
| `deal`, `month` | boolean | no | `false` | `uq_products_one_month`: unique partial index on `((true)) WHERE month` |
| `layers` | text[] | no | `'{}'` | top to bottom |
| `rating` | numeric(2,1) | **yes** | | NULL = not rated (sorts last, never averaged as 0); `0..5` |
| `review_count` | integer | no | `0` | `>= 0` |
| `image`, `image_back`, `image_detail` | text | no | `''` | picture references, not FKs |
| `invented` | text[] | no | `'{}'` | API field `_invented`; **admin only** |
| `picture_note` | text | no | `''` | API field `_picture`; **admin only** |

FK `fk_products_category_id (category_id) → categories(id) ON DELETE RESTRICT ON UPDATE NO ACTION` — a cake pointing nowhere is refused (DATA-001 AC-5), a kind in use cannot be deleted.

| Index | Columns | Query it serves |
|---|---|---|
| `uq_products_seq` | `seq` | default order of `GET /v1/products` for an admin |
| `idx_products_status_seq` | `(status, seq)` | the visitor's list: `WHERE status='live' ORDER BY seq` on every page view |
| `idx_products_category_id` | `category_id` | `?category=mousse`; the FK check on kind delete |
| `uq_products_one_month` | `((true)) WHERE month` | at most one cake of the month |

No index for price range, `sort=price|-rating` or `q`: 12–15 live rows, a sequential scan is cheaper (revisit past ~5,000 cakes).

### 3.6 `reviews`

| Column | Type | Null | Default | Rule |
|---|---|---|---|---|
| `id` | text | no | | PK, slug (`r01`…) |
| `name` | text | no | | 1–60 |
| `rating` | smallint | yes | | 1–5 |
| `review_date` | date | yes | | API field `date`, `YYYY-MM-DD` |
| `cake_id` | text | yes | | API field `cake` |
| `size` | text | no | `''` | size label as bought, free text |
| `body` | text | no | `''` | API field `text`, ≤ 1000 chars |

FK `fk_reviews_cake_id (cake_id) → products(id) ON DELETE RESTRICT ON UPDATE NO ACTION`. Nullable columns mean "not given": `schema.json` does not require them.

| Index | Columns | Query it serves |
|---|---|---|
| `uq_reviews_seq` | `seq` | default order |
| `idx_reviews_review_date` | `(review_date DESC)` | `sort=-date&limit=6`, `date_from=` (DATA-005 AC-4, DATA-003 AC-5) |
| `idx_reviews_cake_id_review_date` | `(cake_id, review_date DESC)` | a cake's newest reviews; the `RESTRICT` check on cake delete |

### 3.7 `orders`

Created here, **written** by the orders story, **read** (admin only) by this story's collection API. Identity: the API's `id` is `code`.

| Column | Type | Null | Default | Rule |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | PK (internal; `pgcrypto` not needed on PG 16) |
| `code` | text | no | | `uq_orders_code`; `ck_orders_code`: `~ '^MN-[0-9]{4}-[0-9]{4}$'` |
| `receive_date` | date | no | | API field `date`, Hà Nội calendar day |
| `slot` | text | no | | `ck_orders_slot`: `~ '^[0-9]{2}:[0-9]{2}–[0-9]{2}:[0-9]{2}$'`; membership of `shop.slots` is the application's check |
| `status` | text | no | `'received'` | `ck_orders_status`: `received`, `baking`, `delivering`, `done` |
| `status_changed_at` | timestamptz | no | `now()` | API `status_changed`; equals `placed_at` until the first real change |
| `mode` | text | no | | `ck_orders_mode`: `delivery`, `pickup` |
| `customer` | text | no | | private; `ck_orders_customer_len` 1–100 |
| `phone` | text | no | | private; digits only, `ck_orders_phone_digits`: `~ '^[0-9]{9,15}$'` |
| `phone_tail` | text | no | generated `right(phone, 8)` stored | the lookup key (ORDERS-007); never returned |
| `district_id` | text | **yes** | | API field `district`; NULL for pickup (`''` would break the FK) |
| `address` | text | no | `''` | private; ≤ 200 |
| `note` | text | no | `''` | private; `ck_orders_note_len` ≤ 500 |
| `subtotal`, `delivery_fee`, `total` | bigint | no | | VND; `ck_orders_total`: `total = subtotal + delivery_fee`; `ck_orders_money_nonneg` |
| `payment` | text | no | `'cod'` | `ck_orders_payment`: `= 'cod'` |
| `placed_at` | timestamptz | no | `now()` | API field `placed` |
| `source` | text | yes | | `assumed` on demo rows only |

`ck_orders_delivery_fields`: `(mode='delivery' AND district_id IS NOT NULL AND char_length(address) BETWEEN 1 AND 200) OR (mode='pickup' AND district_id IS NULL AND address='')`.
FK `fk_orders_district_id (district_id) → zones(id) ON DELETE RESTRICT ON UPDATE NO ACTION`. Never deleted by any path.

| Index | Columns | Query it serves |
|---|---|---|
| `uq_orders_code` | `code` | detail `GET /v1/orders/{code}`; lookup; code-collision redraw |
| `idx_orders_receive_date_slot` | `(receive_date, slot, placed_at)` | `?date=` filter, the day-limit sum, admin list by day |
| `idx_orders_status_receive_date` | `(status, receive_date)` | `?status=received` (the waiting badge), overview counts |
| `idx_orders_district_id` | `district_id` | "used by n orders"; FK check |

Default list order for the collection API: `placed_at, code` (orders have no `seq`; `code` is unique, so the order is total).

### 3.8 `order_lines`

| Column | Type | Null | Default | Rule |
|---|---|---|---|---|
| `id` | uuid | no | `gen_random_uuid()` | PK |
| `order_id` | uuid | no | | FK |
| `position` | smallint | no | | 1-based; `uq_order_lines_order_id_position (order_id, position)` |
| `cake_id` | text | no | | FK |
| `cake_name` | text | no | | snapshot of `products.name` (D5) |
| `size` | text | no | | `ck_order_lines_size`: `small`, `medium`, `large` |
| `size_label` | text | no | | snapshot ("20 cm", "Box of 12") |
| `wish` | text | no | `''` | ≤ 200 chars (`ck_order_lines_wish_len`); the shop's limit is the application's |
| `quantity` | smallint | no | | 1–10 |
| `unit_price`, `line_total` | bigint | no | | `ck_order_lines_money`: `unit_price >= 1 AND line_total = unit_price * quantity` |

FKs: `fk_order_lines_order_id (order_id) → orders(id) ON DELETE CASCADE` (a line has no meaning without its order; no application path deletes an order, the cascade exists for test teardown); `fk_order_lines_cake_id (cake_id) → products(id) ON DELETE RESTRICT` (a cake ever sold cannot be deleted). Index `idx_order_lines_cake_id (cake_id)`: "is this cake in any order?" and the FK check. Lines of an order are read through the unique `(order_id, position)` index.

### 3.9 `rate_events`

`id bigint GENERATED ALWAYS AS IDENTITY PK`, `bucket text NOT NULL` (`ck_rate_events_bucket`: `login_email`, `login_ip`, `order_ip`, `lookup_ip`), `key text NOT NULL` (lower-cased email or IP — personal data), `occurred_at timestamptz NOT NULL DEFAULT now()`. No FK. Index `idx_rate_events_bucket_key_occurred_at (bucket, key, occurred_at)` serves the windowed count and `Retry-After`. Rows older than one hour are deleted by the inserting code. **Nothing in this story reads or writes it.**

### 3.10 Function `app_fold(text)`

`CREATE FUNCTION app_fold(text) RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT AS $$ SELECT lower(translate($1, '<every accented Vietnamese letter, upper and lower case, plus đĐ>', '<its ASCII base letter, same positions>')) $$`. `IMMUTABLE` so it can back `uq_zones_name_fold`. The letters covered: `àáạảãâầấậẩẫăằắặẳẵ èéẹẻẽêềếệểễ ìíịỉĩ òóọỏõôồốộổỗơờớợởỡ ùúụủũưừứựửữ ỳýỵỷỹ đ` and their capitals, mapped to `a e i o u y d`. Because the body is a single `translate` followed by `lower`, a `;`-free file is not needed (the runner applies this file in a transaction; the `$$` body holds no `;`).

## 4. Seed

**Catalogue (migration, once).** Eight collections, in the order `categories, zones, shop, origins, faqs, team, products, reviews` (dependency order), each record **one `INSERT` statement in file order** so the identity `seq` follows file order. Every JSON key maps by D7; a missing optional key takes the column default; `_source` → `source`; `_invented` → `invented`; `_picture` → `picture_note`; a missing `price_m`/`price_l`/`rating` is NULL (never 0). `ON CONFLICT (id) DO NOTHING` on every insert. No value is altered: prices, names, statuses and list order are copied byte for byte (after NFC).

**Demo orders (boot step, flag-guarded).** After migrations, if `SEED_DEMO_ORDERS=true` and `SELECT NOT EXISTS (SELECT 1 FROM orders)`: in one transaction insert the seven orders of `demo_orders.json`, `source='assumed'`, `status_changed_at = placed_at`:

| JSON | Column | Mapping |
|---|---|---|
| `code` (= `id`) | `code` | as is |
| `date` | `receive_date` | as is |
| `placed` (`2026-11-28T10:12`, no zone) | `placed_at` | read as Hà Nội time (`+07:00`) |
| `district: ""` | `district_id` | NULL (pickup); `address: ""` stays `''` |
| `lines[]` `cake\|size label\|wish\|qty` | `order_lines` | `position` = index + 1; `cake_id` = cake; `size_label` = label; `size` = the index of the label in the cake's category `sizes` (0 small, 1 medium, 2 large); `cake_name` = `products.name`; `unit_price` = the cake's `price` / `price_m` / `price_l` for that size; `quantity` = qty; `line_total` = `unit_price × qty` |
| `items[]` | — | not stored (S7) |

The step **asserts** `sum(line_total) = subtotal` and `subtotal + delivery_fee = total` for each order before commit; a mismatch aborts the step with an error naming the code (boot stops — better than demo money that disagrees). Flag off or unset (live): nothing, `orders` stays empty. `order_lines` of a demo order are removed with the order (`CASCADE`).

## 5. Migration plan

Next free timestamps after `20261129000000_baseline`. Order inside the story is fixed.

| # | File | Forward | Backward | Safe on a populated table |
|---|---|---|---|---|
| 1 | `20261129000100_fold_function` | `CREATE FUNCTION app_fold` | `DROP FUNCTION app_fold(text)` (after #2 is down) | no data; the function is stateless |
| 2 | `20261129000200_catalogue` | create `categories, zones, shop, origins, faqs, team, products, reviews` with every constraint and index above; plain `CREATE INDEX` (new empty tables) | drop `reviews, products`, then the rest | new tables only; **down destroys catalogue data** — run only before launch; afterwards restore from backup |
| 3 | `20261129000300_orders` | create `orders, order_lines, rate_events` | drop `order_lines, orders, rate_events` — **destroys orders**; never run on the live database once a real order exists (restore from backup) | new tables only |
| 4 | `20261129000400_seed_catalogue` | the `INSERT … ON CONFLICT (id) DO NOTHING` statements | `DELETE` of exactly the seeded ids, reviews and products before the rest | runs once (recorded in `schema_migrations`), so it never overwrites later owner edits; a manual rerun is harmless (AC-6). A second apply inserts 0 rows |
| — | boot step | demo orders (§4) | `DELETE FROM orders WHERE source = 'assumed'` | guarded by "orders empty", never mixes demo and real rows; flag unset live |

Rules for later change (unchanged from the project ERD): never edit an applied file; a new column on `orders` / `order_lines` is *add nullable or with a constant default → backfill in batches → `SET NOT NULL`*; indexes on `orders` after launch use `CREATE INDEX CONCURRENTLY`.

## 6. Access patterns this story relies on

| Pattern | Index |
|---|---|
| Visitor product list, live only, filter / price band / `q` / sort, 12 a page | `idx_products_status_seq`, `idx_products_category_id`; the rest by scan of ≤ 15 rows with `app_fold(...)` |
| One record by id of any collection | primary key |
| Six newest reviews, `date_from` | `idx_reviews_review_date` |
| Kinds, districts, origins, FAQs, team, shop, in seed order | `uq_*_seq` |
| `GET /v1/orders` filtered by `date`, `status` (admin) | `idx_orders_receive_date_slot`, `idx_orders_status_receive_date` |
| `count(*)` of the filtered set, then the page | same indexes; two statements in one read-only transaction |

## 7. Open points

| Point | Owner | Blocking |
|---|---|---|
| `app_fold` letters must be unit-tested: every letter of the map, `đ`/`Đ`, an NFD-typed input after Go's NFC step, and a database created with `LC_CTYPE 'C'` (S2). | Dev | no |
| The seed generator is a one-off; the committed SQL is the artefact. Dev states the record counts per collection in the seed test (counts taken from the JSON before it is deleted: the test is the only record of them afterwards). | Dev | no |
