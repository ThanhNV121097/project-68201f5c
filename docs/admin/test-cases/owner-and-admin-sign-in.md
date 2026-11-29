# Test cases — Owner and admin sign-in

Module: `admin` · Story: `docs/admin/stories/owner-and-admin-sign-in.md` · Risk: high (authentication guards every write in the shop; one case per criterion, extra only where the criterion has a second outcome).

Notation: OWNER = the seeded account from `ADMIN_EMAIL` / `ADMIN_PASSWORD`. "Arrange" steps use `set_db_state`, `set_db_available` or a backend restart. Throttle and expiry cases age the `rate_events` / `sessions` rows by 15 minutes / 7 days and 1 minute through `set_db_state` (the browser or server clock is not touched). Each throttle case starts from empty `rate_events`.

## Accounts and seed

**Scenario**: Seed creates exactly one owner
**Given**: `accounts` and `sessions` emptied with `set_db_state`; both secrets set; backend restarted.
**When**: Read `accounts` with `set_db_state`; POST `/v1/admin/sign-in` with OWNER credentials.
**Then**: Exactly 1 row, email = `ADMIN_EMAIL`, role `owner`, name = part of the email before `@`, `password_hash` not equal to the plain password; sign-in answers 200 with role `owner`.
Traces: SC-1 (ADMIN-001 AC-1)
Check: fetch_url

**Scenario**: Restart with a different password keeps the old one
**Given**: One account exists; backend restarted with a different `ADMIN_PASSWORD`.
**When**: Count `accounts`; sign in with the old password; sign in with the new one.
**Then**: Count is 1; old password → 200; new password → 401 "Email or password is wrong."
Traces: SC-2 (ADMIN-001 AC-2)
Check: fetch_url

**Scenario**: No self-registration routes
**Given**: Account count is 1.
**When**: POST `/v1/accounts` and POST `/v1/register` with `{"email":"new@x.vn","password":"Passw0rd!"}`.
**Then**: Both answer 404; account count still 1.
Traces: SC-3 (ADMIN-001 AC-3)
Check: fetch_url

**Scenario**: Password is stored only as a bcrypt hash
**Given**: Seeded account exists.
**When**: Read every column of `accounts` (and search other tables for the plain password) with `set_db_state`.
**Then**: No column equals the plain password; `password_hash` starts with `$2` and the cost segment is `$12$`.
Traces: SC-4 (ADMIN-001 AC-4)
Check: fetch_url

**Scenario**: Missing secret skips seeding, site stays up
**Given**: `accounts` empty; backend restarted with `ADMIN_PASSWORD` unset.
**When**: GET `/healthz`, GET `/v1/products`, GET the public home page; count `accounts`; read backend log.
**Then**: `/healthz` 200, public API and page load; `accounts` has 0 rows; the log has a line saying sign-in is unavailable (secret missing); the secret value appears nowhere in the log.
Traces: SC-5 (ADMIN-001 failure)
Check: fetch_url

**Scenario**: Duplicate email in other capitals is refused by the database
**Given**: Seeded account `owner@mayngot.vn` (use the real seeded email).
**When**: INSERT a second account with the same email upper-cased via `set_db_state`.
**Then**: The insert fails with a unique violation; count stays 1.
Traces: SC-6 (ADMIN-001 data)
Check: fetch_url

## Sign-in, session, sign-out API

**Scenario**: Right credentials open a session
**Given**: OWNER seeded; empty `rate_events`.
**When**: POST `/v1/admin/sign-in` `{"email":ADMIN_EMAIL,"password":ADMIN_PASSWORD}`.
**Then**: 200 JSON with `email`, `name`, `role`; `Set-Cookie: mn_session=…` with `HttpOnly`, `SameSite=Lax`, `Path=/`, and expiry about 7 days ahead; body contains no `hash` / `password` key and no `$2` string.
Traces: SC-7 (ADMIN-002 AC-1)
Check: fetch_url

**Scenario**: Wrong password refused
**Given**: OWNER seeded.
**When**: POST sign-in with the right email and a wrong password.
**Then**: 401, body message "Email or password is wrong.", no `Set-Cookie`.
Traces: SC-8 (ADMIN-002 AC-2)
Check: fetch_url

**Scenario**: Unknown email gives the identical answer
**Given**: OWNER seeded.
**When**: POST sign-in with `nobody@nowhere.vn` and any password; compare with the wrong-password response.
**Then**: 401, body byte-identical to the wrong-password body, no `Set-Cookie`.
Traces: SC-9 (ADMIN-002 AC-3)
Check: fetch_url

**Scenario**: Email is case- and space-insensitive
**Given**: OWNER seeded.
**When**: POST sign-in with the seeded email upper-cased, and again with leading/trailing spaces, right password.
**Then**: Both answer 200 with the stored email in the body.
Traces: SC-10 (ADMIN-002 AC-4)
Check: fetch_url

**Scenario**: Sixth attempt for one email is throttled
**Given**: OWNER seeded; empty `rate_events`; requests from one IP.
**When**: Send 5 wrong-password attempts, then a 6th with the right password.
**Then**: Attempts 1–5 each answer 401 (the 5th included); the 6th answers 429 with a `Retry-After` header and no `Set-Cookie`.
Traces: SC-11 (ADMIN-002 AC-5)
Check: fetch_url

**Scenario**: Email lock lifts after 15 minutes
**Given**: The state after the case above; age all `rate_events` by 15 minutes and 1 minute with `set_db_state`.
**When**: POST sign-in with the right password.
**Then**: 200 with a cookie.
Traces: SC-12 (ADMIN-002 AC-6)
Check: fetch_url

**Scenario**: IP throttle across different emails
**Given**: Empty `rate_events`; one IP.
**When**: Send 20 failed attempts with 20 different emails (none repeated 5 times), then a 21st with the right OWNER credentials.
**Then**: The first 20 answer 401; the 21st answers 429 with `Retry-After`.
Traces: SC-13 (ADMIN-002 AC-13)
Check: fetch_url

**Scenario**: IP lock lifts after 15 minutes
**Given**: IP locked as above; age `rate_events` by 15 minutes and 1 minute.
**When**: POST sign-in with the right credentials.
**Then**: 200.
Traces: SC-14 (ADMIN-002 AC-14)
Check: fetch_url

**Scenario**: `me` with a valid session
**Given**: Signed in as OWNER; cookie kept.
**When**: GET `/v1/admin/me` with the cookie.
**Then**: 200 with the same `email`, `name`, `role` as sign-in.
Traces: SC-15 (ADMIN-002 AC-7)
Check: fetch_url

**Scenario**: `me` without a cookie
**Given**: No cookie.
**When**: GET `/v1/admin/me`.
**Then**: 401 and no account data in the body.
Traces: SC-16 (ADMIN-002 AC-8)
Check: fetch_url

**Scenario**: Sign-out ends the session
**Given**: Signed in; token T saved.
**When**: POST `/v1/admin/sign-out` with the cookie; then GET `/v1/admin/me` with T; read `sessions`.
**Then**: Sign-out answers 2xx with `Set-Cookie: mn_session` cleared (empty value / past expiry); `me` with T → 401; no `sessions` row remains for T (the table holds only a hash of it).
Traces: SC-17 (ADMIN-002 AC-9)
Check: fetch_url

**Scenario**: Session expires after 7 days and is not extended
**Given**: Signed in; GET `me` once (200). Then set that session's `expires_at`/created time to 7 days and 1 minute ago with `set_db_state`.
**When**: GET `/v1/admin/me`; also compare the session expiry before and after the earlier `me` call.
**Then**: Expiry in the `sessions` row is unchanged by the earlier use; `me` after ageing answers 401.
Traces: SC-18 (ADMIN-002 AC-10)
Check: fetch_url

**Scenario**: Secure flag follows the scheme
**Given**: OWNER seeded; empty `rate_events`.
**When**: Sign in once over plain http, once with `X-Forwarded-Proto: https` (and over https if the URL allows).
**Then**: The plain http cookie has no `Secure`; the https one carries `Secure`.
Traces: SC-19 (ADMIN-002 AC-11)
Check: fetch_url

**Scenario**: Invalid input gives 401, never 500
**Given**: Empty `rate_events`.
**When**: POST sign-in with (a) empty password, (b) empty email, (c) `{}`, (d) body `{not json`, (e) a 73-byte password with the right email.
**Then**: Every one answers 401 "Email or password is wrong." with no cookie.
Traces: SC-20 (ADMIN-002 AC-12)
Check: fetch_url

**Scenario**: Database unavailable at sign-in
**Given**: `set_db_available` off.
**When**: POST sign-in with right credentials.
**Then**: Generic 5xx (503 for a refused connection) in the contract's error envelope, no `Set-Cookie`, no SQL or driver text in the body. Database restored afterwards.
Traces: SC-21 (ADMIN-002 upstream failure)
Check: fetch_url

## Middleware

**Scenario**: Write methods under `/v1/admin/` need a session
**Given**: No cookie.
**When**: POST, PUT, PATCH, DELETE on `/v1/admin/orders`, `/v1/admin/cakes/1`, and `/v1/admin/not-built-yet`.
**Then**: Every one answers 401; no row in any table changes.
Traces: SC-22 (ADMIN-003 AC-1)
Check: fetch_url

**Scenario**: Reads under `/v1/admin/` need a session
**Given**: No cookie.
**When**: GET `/v1/admin/orders`, `/v1/admin/overview`, `/v1/admin/anything`.
**Then**: Every one answers 401 with no data in the body.
Traces: SC-23 (ADMIN-003 AC-2)
Check: fetch_url

**Scenario**: A valid session passes the middleware
**Given**: Signed in.
**When**: GET `/v1/admin/me`; GET `/v1/admin/not-built-yet`.
**Then**: `me` 200; the unbuilt path answers 404 (not 401).
Traces: SC-24 (ADMIN-003 AC-3)
Check: fetch_url

**Scenario**: Signed-out cookie refused everywhere
**Given**: Signed in, token T saved, then signed out.
**When**: Send T as cookie to GET `/v1/admin/me` and to POST/GET `/v1/admin/not-built-yet`.
**Then**: Every call answers 401.
Traces: SC-25 (ADMIN-003 AC-4)
Check: fetch_url

**Scenario**: Token outside the cookie is refused
**Given**: Valid token T; no cookie sent.
**When**: GET `/v1/admin/me` with `Authorization: Bearer T`; with `?token=T`; with `?session=T`.
**Then**: Each answers 401.
Traces: SC-26 (ADMIN-003 behaviour 2)
Check: fetch_url

**Scenario**: Public paths stay read-only
**Given**: Once signed in, once not.
**When**: POST, PUT, DELETE on `/v1/products`; PUT and DELETE on `/v1/orders` (public order placement by POST belongs to the orders story) — and POST `/v1/admin/sign-in` with no session.
**Then**: Products and orders writes answer 405 in both states; `sign-in` is reachable without a session (401 for bad credentials, not blocked by the middleware).
Traces: SC-27 (ADMIN-003 behaviour 3)
Check: fetch_url

## Sign-in page

**Scenario**: Sign-in page shows the approved layout and copy
**Given**: Signed out; viewport 1280px wide.
**When**: Open `/admin/sign-in`.
**Then**: Visible: logo, heading "Welcome back", the intro line, three points, email and password fields, "Sign in" button, the note, and the photograph (`main img`); at 390px the photograph is not shown. Copy matches `design/` word for word.
Traces: SC-28 (ADMIN-004 AC-1)
Check: render_url

**Scenario**: Password field hides characters
**Given**: On `/admin/sign-in`.
**When**: Type `secret123` in the password field.
**Then**: `input[type=password]` is the field's type and its displayed value is not readable text.
Traces: SC-29 (ADMIN-004 AC-2)
Check: interact_page

**Scenario**: Enter in the password field signs in
**Given**: Signed out; OWNER seeded; empty `rate_events`.
**When**: Type the OWNER email and password, press Enter in the password field.
**Then**: The address becomes `/admin` and the Overview page shows.
Traces: SC-30 (ADMIN-004 AC-3)
Check: interact_page

**Scenario**: Blank email is refused client-side
**Given**: On `/admin/sign-in`; network requests observed.
**When**: Leave email blank, type any password, press "Sign in".
**Then**: "An email address is needed" appears under the email field; no request to `/v1/admin/sign-in` is sent; page stays.
Traces: SC-31 (ADMIN-004 AC-4)
Check: interact_page

**Scenario**: Wrong password keeps the page and the typed email
**Given**: On `/admin/sign-in`; empty `rate_events`.
**When**: Type the OWNER email and a wrong password, press "Sign in".
**Then**: "Email or password is wrong." shows under the form; address still `/admin/sign-in`; email field still holds the typed value; button enabled again.
Traces: SC-32 (ADMIN-004 AC-5)
Check: interact_page

**Scenario**: Throttled message
**Given**: 5 wrong attempts already made for the OWNER email (via the API).
**When**: In the page, type the OWNER email and the right password, press "Sign in".
**Then**: "Too many tries. Please wait 15 minutes and try again." shows; email value kept; still on sign-in.
Traces: SC-33 (ADMIN-004 AC-6)
Check: interact_page

**Scenario**: Unreachable shop message
**Given**: Backend stopped (gateway answers 502).
**When**: Type an email and password, press "Sign in".
**Then**: "We could not reach the shop just now. Please try again." shows; typed email kept; backend started again afterwards.
Traces: SC-34 (ADMIN-004 AC-7)
Check: interact_page

**Scenario**: No mock acceptance remains
**Given**: Signed out; empty `rate_events`.
**When**: In the page sign in with `anyone@example.com` and password `x`; then with the OWNER email and an empty password; then reload and open `/admin`.
**Then**: Both attempts are refused (still on `/admin/sign-in`, error shown); `/admin` redirects to sign-in. Also read `src/lib/session.ts` through the PR diff: it holds no sign-in logic that accepts without the server.
Traces: SC-35 (ADMIN-004 AC-8)
Check: interact_page

**Scenario**: Signed-in visitor on the sign-in page
**Given**: Signed in as OWNER.
**When**: Open `/admin/sign-in`; press "Continue".
**Then**: Page shows "Signed in as <ADMIN_EMAIL>." and a "Continue" control; pressing it goes to `/admin`.
Traces: SC-36 (ADMIN-004 AC-9)
Check: interact_page

## Guard, hook and shell

**Scenario**: Every admin address redirects when signed out
**Given**: No session.
**When**: Open each of `/admin`, `/admin/orders`, `/admin/orders/1`, `/admin/cakes`, `/admin/cakes/1`, `/admin/kinds`, `/admin/zones`, `/admin/reviews`.
**Then**: Each ends at `/admin/sign-in` and shows no dashboard content.
Traces: SC-37 (ADMIN-005 AC-1)
Check: interact_page

**Scenario**: Old browser-storage session value does not open the area
**Given**: Signed out; `localStorage` and `sessionStorage` set to `{"email":"x@y.z"}` under the old session key (read from the pre-story `session.ts`).
**When**: Open `/admin`.
**Then**: Visitor lands on `/admin/sign-in`; no dashboard shown.
Traces: SC-38 (ADMIN-005 AC-2)
Check: interact_page

**Scenario**: Shell foot shows the person; Sign out closes the area
**Given**: Signed in as OWNER (name = part of email before `@`, role owner).
**When**: Read the shell foot; press "Sign out"; then press browser back; then GET `/v1/admin/me` with the old cookie.
**Then**: Foot shows the name, "owner" role and "Sign out"; after pressing it the address is `/admin/sign-in`; back does not show an admin page (ends on sign-in); `me` with the old cookie → 401.
Traces: SC-40 (ADMIN-005 AC-4, AC-7)
Check: interact_page

**Scenario**: Session ended on the server sends the visitor to sign-in
**Given**: Signed in and on `/admin`; then delete the `sessions` rows with `set_db_state`.
**When**: Navigate within the admin area so a protected call runs (or reload); and separately, with the backend stopped, open `/admin`.
**Then**: Both times the visitor ends on `/admin/sign-in`; no dashboard is left visible; after the first, reloading `/admin` still redirects.
Traces: SC-41 (ADMIN-005 AC-8, AC-9)
Check: interact_page

**Scenario**: Public sign-in links go through the guard
**Given**: Signed out; open the home page.
**When**: Press the header "Sign in" link; return and press the footer "Shop sign-in" link.
**Then**: Each link's target is `/admin` and, signed out, the visitor ends on `/admin/sign-in`.
Traces: SC-42 (ADMIN-005 behaviour 6)
Check: interact_page

## Not checked here

- SC-39 (guard shows an empty page while `me` is pending): needs the `me` request stubbed or delayed in the browser, which no instrument offers. Dev and TL confirm in the PR diff that the guard renders nothing (no dashboard, no redirect) while its state is "checking".
- Browser or server clock changes: expiry and throttle windows are tested by ageing rows, not by moving the clock.

## Pending-state case (no instrument delays a request)

**Scenario**: Guard shows an empty page while `me` is pending
**Given**: Signed out or signed in; the `me` request held pending (needs request delay, which no tool offers).
**When**: Open `/admin`.
**Then**: Until `me` answers the page is empty — no dashboard markup and no redirect yet. Reviewed in the PR diff: the guard returns nothing in its checking state.
Traces: SC-39 (ADMIN-005 AC-3)
Check: manual
