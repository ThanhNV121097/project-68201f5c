# Architecture overview — Mây Ngọt

Cake shop at 12 Ngõ Huế, Hà Nội. Shape: **fullstack** (frontend + Go backend + PostgreSQL). Customers never sign in; only the owner and admins do. Payment is cash on delivery only. Schema and API contracts are NOT in this file: `docs/architecture/erd.md` and `services.md` are written per story (steps 6 of the delivery flow) and extend this one.

## 1. Stack

| Part | Choice | Notes |
|---|---|---|
| Frontend | Vite 6 + React 19 + TypeScript + Tailwind 4, react-router-dom 6 | The approved design in `code/frontend/`. Served by nginx on :3000. Not touched by the scaffold. |
| Backend | Go (module `github.com/ThanhNV121097/project-68201f5c/backend`), stdlib `net/http` (Go 1.22 method patterns), `log/slog` | One binary: `code/backend/cmd/api`. |
| Database | PostgreSQL 16 via `pgx/v5` `database/sql` driver | `DATABASE_URL` only; never assembled from parts. |
| Tests | Go `testing`; Vitest on the frontend | Backend DB tests read `TEST_DATABASE_URL` and skip without it (CI provides one). |

## 2. Layout

```
code/backend/
  cmd/api/main.go            config -> open DB -> migrate -> listen (in that order)
  internal/config/           env -> Config (PORT, APP_PORT, DATABASE_URL, ...)
  internal/db/               Open (waits for Postgres) + Migrate (the runner)
  internal/server/           root handler, /healthz; routes register here
  migrations/                embed.go + <timestamp>_<name>.up.sql / .down.sql
  # added by stories, one package each: internal/data, internal/auth,
  # internal/orders, internal/admin, internal/uploads, internal/httpx
code/frontend/               unchanged design (src/pages, src/components, src/data, src/lib, ...)
docs/architecture/           this file, erd.md, services.md
```

Rules: handlers stay thin and call a package that owns the SQL; every query is parameterised; identifiers (table, column, sort field) never come from a request — they come from a Go-side registry. One package per module (`data`, `auth`, `orders`, `admin`, `uploads`).

## 3. Decisions

| Decision | Rejected alternative and why |
|---|---|
| stdlib `ServeMux` | chi / gin: Go 1.22 patterns (`GET /v1/products/{id}`) cover our routing; one dependency fewer. |
| Own ~100-line migration runner (`internal/db/migrate.go`) | goose / golang-migrate: the runtime needs an embedded, self-applying, advisory-locked runner that also runs `CREATE INDEX CONCURRENTLY` outside a transaction; wrapping a library to do that costs more than the runner. |
| Hand-written SQL, no ORM | gorm / sqlc: the data API needs dynamic filters over a whitelist; an ORM hides the SQL we must review. |
| Server-side sessions in Postgres (`sessions` table; random 32-byte token in an HttpOnly, SameSite=Lax cookie; only its SHA-256 stored; 7 days, not extended) | JWT: sign-out must end the session at once (ADMIN-002 AC-9), which needs a server record anyway. |
| Passwords: bcrypt (cost 12) via `golang.org/x/crypto` | argon2id: equally valid; bcrypt chosen for the smaller API surface. The only new dependency beyond pgx. |
| Login and order throttles counted in Postgres (a `rate_events` table keyed by email / IP, window by timestamp) | In-memory limiter: lost on restart and wrong with two replicas. |
| Day limit enforced by `pg_advisory_xact_lock` on the pick-up date, then sum + insert in one transaction | Check-then-insert: two simultaneous orders could both pass (ORDERS-002 AC-8). |
| Cake photos stored in Postgres (`bytea`, served by `GET /v1/uploads/{id}` with long cache headers) | Filesystem: the backend container is `read_only` with no volume, so files vanish on redeploy. Object storage: no account or credential exists. 5 MB cap keeps rows small. |
| Money is a whole number of VND (`bigint`), never a float | — |
| All shop-day logic (cut-off 18:00, earliest day, order-code date) uses `Asia/Ho_Chi_Minh` | UTC: a 19:00 Hà Nội order would be dated the wrong day. The runtime image has tzdata. |
| Order code `MN-DDMM-NNNN`: random 4 digits, UNIQUE constraint, redraw on conflict | Sequence: reveals order volume to anyone holding a code. |
| One table per collection with typed columns (not JSONB blobs) | Generic `records` table: cannot enforce `ref:` foreign keys or price types. |

Open point for the data story: accent-insensitive search (`đ` = `d`). Preferred: SQL `unaccent` (a trusted extension) plus `translate(x, 'đĐ', 'dD')`; the data story must confirm the shared server allows `CREATE EXTENSION`, else store a Go-folded `search` column per record.

## 4. Conventions

- Public read API is `/v1/<collection>` and is read-only (405 on writes). Everything private or mutating lives under `/v1/admin/` behind one shared session middleware, so a new route cannot skip it. Placing and looking up an order use their own paths, defined in `services.md`; `POST /v1/orders` is not one of them, because the data API owns `/v1/orders` and answers 405 to writes there.
- **No `/api` prefix in the backend.** The deployment proxy mounts the backend at `/api/*` and strips it; the frontend's base is `import.meta.env.VITE_API_URL ?? "/api"`. Service contracts and handlers use `/v1/...`.
- Errors: one JSON envelope, defined in `services.md` by the first story that needs it, then reused. Internal errors are logged, never returned.
- Migrations: `YYYYMMDDHHMMSS_<snake_name>.up.sql` + `.down.sql`. Applied in filename order, recorded in `schema_migrations`. A file containing `CONCURRENTLY` runs outside a transaction, statement by statement: only plain `;`-separated statements, no bodies containing `;`. Never edit an applied file; add a new one.
- Seeding the design's records (`src/data/*.json`) is a migration step or boot step of the data story; it is idempotent. `orders.json` is seeded only when `SEED_DEMO_ORDERS=true`.
- Go: `gofmt`, `go vet` clean, tests beside the code (`*_test.go`), DB tests skip without `TEST_DATABASE_URL`. Frontend: PascalCase components/pages, tokens only (`bg-surface`, `text-ink`...), never edit `theme.css`, `index.css`, `package.json`, `eslint.config.js`; ESLint caps files at 300 lines and complexity at 20.
- Client IP for throttling: the last `X-Forwarded-For` value the proxy appended, else the socket address.

## 5. Environment variables

| Service | Key | Meaning |
|---|---|---|
| backend | `DATABASE_URL` (required), `PORT` (then `APP_PORT`, then 8080) | Injected by compose and the deployer. |
| backend | `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Create the owner account on first start when none exists (secrets, supplied in the console). Missing: log it, skip, public site still works. |
| backend | `SEED_DEMO_ORDERS` | `true` only on the test deployment. |
| backend | `AGENT_TEAM_SITE_API`, `AGENT_TEAM_SITE_KEY` | Where the owner's copy of each order is sent (`POST {api}/{key}/messages`); the values are the ones in `code/frontend/src/site.json`. Unset: the copy is skipped, the order still stands. |
| frontend | `VITE_API_URL` | Optional; build-time; default `/api`. |
| compose | `POSTGRES_USER/PASSWORD/DB`, `BACKEND_PORT`, `FRONTEND_PORT` | See root `.env.example`. |

Each service has a tracked `.env.example`. `docker-compose.yml`, both Dockerfiles and `.github/` are committed infrastructure and are not edited by stories.

## 6. Run

- Everything: `docker compose --profile local up --build` (Postgres + backend :8080 + frontend :3000). `GET http://localhost:8080/healthz` is 200 only after migrations ran and `SELECT 1` works.
- Backend alone: `cd code/backend && DATABASE_URL=... go run ./cmd/api`. Checks: `go build ./... && go vet ./... && go test ./...`.
- Frontend alone: `cd code/frontend && npm ci && npm run dev`; checks `npm run lint && npm run build && npm test`.
- **Known limit of the local compose stack:** its nginx has no `/api` route and compose still passes `NEXT_PUBLIC_*` names that Vite ignores, so the browser app under `docker compose up` cannot reach the backend by `/api`. The deployed stack (proxy strips `/api`) and `run_project` do. To use the compose frontend against the compose backend, build it with `VITE_API_URL=http://localhost:8080`, which also needs a backend CORS allowance for that origin (a story adds it only if a reviewer needs this path).

## 7. Stories and where they land

| # | Plan item | Backend package | Frontend change | Notes |
|---|---|---|---|---|
| 1 | The site as designed | — | done (mock data in `src/data/*.json`) | merged design |
| 2 | Site data from the database | `internal/data`, migrations + seed | rewrites `src/data/index.ts` only, then deletes JSON the API serves (keeps `schema.json`) | tables for the nine collections: categories, faqs, orders, origins, products, reviews, shop, team, zones; paging, filters, `_from/_to`, `q`, `sort`, visibility rules (DATA-007) |
| 3 | Place a COD order and track it | `internal/orders` | Checkout posts to the API | server prices the order, issues the code, enforces cut-off, daily limit, honeypot `website`, 5/10min/IP limit, sends the owner's copy |
| 4 | Owner and admin sign-in | `internal/auth` | `src/lib/session.ts` calls the API; pages unchanged | `accounts`, `sessions`, `rate_events`; first-owner seed; shared session middleware |
| 5 | Admin: orders by pick-up day | `internal/admin` (orders) | admin order pages read `/v1/admin/orders` | server-side filter/search/sort/page; status change under `/v1/admin/orders/{code}` |
| 6 | Admin: cakes, prices, kinds | `internal/admin` (catalogue), `internal/uploads` | admin forms save through `/v1/admin/...` | photo upload (JPEG/PNG/WebP, 5 MB, type sniffed from bytes, not the header) |
| 7 | Admin: districts and reviews | `internal/admin` | same | P3, last |
| 8 | Track an order by code and phone | `internal/orders` (lookup) | `/track`, `/track/:code` | never returns name, address or note; wrong code and wrong phone answer identically |

Dependencies between stories: 3 and 4 read the tables from 2; 5 to 7 need 4's middleware; 8 needs 3's table. Story 2's `orders` table must already hold what 3 writes (lines with wish, subtotal, delivery fee, payment `cod`, placed time), so its ERD is written with 3 in view.

## 8. Risks and unknowns

- **Photos in Postgres**: fine at 12–15 cakes × 3 pictures; revisit if the catalogue grows past a few hundred images.
- **Seed vs. owner edits**: the seed must run only on an empty table, or a redeploy would undo the owner's price changes.
- **Shared Postgres in deployment**: the deployed role may not be allowed `CREATE EXTENSION`; story 2 verifies before relying on `unaccent`.
- **Local compose frontend** cannot reach the backend (section 6); the deployed stack can.
- **Design tokens**: `src/theme.css` was read, not changed. Any token the design system names that the file lacks is recorded by the story that needs it and added by TL, never by the story.
- **Agent Team inbox**: the contact form posts straight from the browser through `src/site.ts`; only the order copy goes from the backend.
