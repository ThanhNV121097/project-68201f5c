# Story — Owner and admin sign-in

Module: `admin` · SRS: `docs/admin/SRS.md` (ADMIN-001 to ADMIN-005) · Plan item 4

## User story

As the **owner** (or a staff **admin**), I want to sign in with my email and password and sign out again, so that only I can open the management area and change the shop. Customers never sign in.

## In scope

- Backend (`internal/auth`): `accounts` table (email unique case-insensitive, bcrypt cost-12 hash, name, role `owner|admin`), `sessions` table (SHA-256 of a random 32-byte token, 7-day fixed expiry), `rate_events` table for throttling.
- First-owner seed at start from `ADMIN_EMAIL` / `ADMIN_PASSWORD` when no account exists (name = part of the email before `@`). Missing secret: log it, skip, the public site still works.
- `POST /v1/admin/sign-in`, `POST /v1/admin/sign-out`, `GET /v1/admin/me`.
- Throttle: 5 failures / 15 min per email, 20 / 15 min per IP, then 429 with `Retry-After`.
- One shared session middleware mounted on the whole `/v1/admin/` prefix (401 without a valid session), so later stories (5–7) cannot skip it. A tiny authenticated probe is not needed: `GET /v1/admin/me` proves it; later stories attach their routes to the same group.
- Frontend: `AdminSignIn` calls the API with the real error states; `src/lib/session.ts` keeps `useSession`, `signIn`, `signOut` but asks the server (`me`) instead of browser storage; the guard around every `/admin` route; any admin API 401 clears the session and redirects; sign-out from the dashboard shell.

## Out of scope

- Registration, listing accounts, password change, "forgot password", more accounts (ADMIN-001 behaviour 3, SRS §3).
- Any admin data endpoint (orders, cakes, districts, reviews, uploads) — plan items 5–7; this story delivers only the middleware they use.
- Customer accounts and order lookup (modules `orders`, `data`).
- Changing the shell's menu groups, badge and menu fold (ADMIN-005 behaviours 4, AC-4 to AC-6, AC-10): already in the approved design; the menu "Orders" lit state and the waiting badge belong with the orders story. This story only proves the name/role/Sign out foot.
- Redesign of the sign-in page layout, copy or tokens (unchanged from the approved design).
- Two-factor sign-in, email notices on sign-in, session extension on use.

## UI scope

Screens: `/admin/sign-in` (existing) and the guard around `/admin`, `/admin/orders`, `/admin/orders/:id`, `/admin/cakes`, `/admin/cakes/:id`, `/admin/kinds`, `/admin/zones`, `/admin/reviews`; the dashboard shell's foot (name, role, "Sign out"). Management look (`[data-dashboard]`) per `design/design-system.md`; sign-in page keeps the approved layout (heading "Welcome back", form, note, photo from 1024px). States to build: idle, submitting (button disabled), field error (blank email: "An email address is needed"), wrong credentials ("Email or password is wrong."), throttled ("Too many tries. Please wait 15 minutes and try again."), offline ("We could not reach the shop just now. Please try again."), already signed in ("Signed in as <email>." + "Continue"), and the guard's checking state (empty page, no redirect, no dashboard flash). The typed email stays after any error. No raw hex or arbitrary values; no edits to `theme.css` / `index.css`.

## Assumptions decided (not the owner's to answer)

- Table is named `accounts` (SRS and architecture), not `admins`.
- Throttle counts failed attempts only; a successful sign-in does not reset them. Locked attempts are not counted again.
- Email compared lower-cased and trimmed; passwords are not trimmed. Password over 72 bytes is rejected as wrong (bcrypt limit).
- Sign-in always runs a hash comparison (a dummy hash for an unknown email) so timing does not reveal whether the email exists.
- Cookie name `mn_session`, Path `/`, `Secure` when the request is https (or `X-Forwarded-Proto: https`).
- Expired and ended sessions are deleted lazily.

## Acceptance criteria

**Accounts and seed**

- SC-1 [ADMIN-001 AC-1]: With an empty `accounts` table and both secrets set, starting the service creates exactly one account with that email, role `owner`, and a `password_hash` that is not the plain text.
- SC-2 [ADMIN-001 AC-2]: Restarting with accounts present and a different `ADMIN_PASSWORD` leaves the count at 1; the old password still signs in and the new one does not.
- SC-3 [ADMIN-001 AC-3]: `POST /v1/accounts` and `POST /v1/register` answer 404 and create nothing.
- SC-4 [ADMIN-001 AC-4]: No column of `accounts` (or any table) holds the plain password; the hash is a bcrypt string.
- SC-5 [ADMIN-001 failure]: With no account and a secret missing, no account is created, a log line says sign-in is unavailable, and `/healthz` and public pages still work.
- SC-6 [ADMIN-001 data]: Creating a second account with the same email in different capitals is refused by the database (unique, case-insensitive).

**Sign-in, session, sign-out API**

- SC-7 [ADMIN-002 AC-1]: Right email and password → 200 with `email`, `name`, `role`, and a `Set-Cookie` that is HttpOnly, SameSite=Lax, with a 7-day expiry; the response never contains the hash.
- SC-8 [ADMIN-002 AC-2]: Right email, wrong password → 401 "Email or password is wrong." and no cookie.
- SC-9 [ADMIN-002 AC-3]: Unknown email → 401 with a body byte-identical to SC-8's.
- SC-10 [ADMIN-002 AC-4]: The seeded email typed in capitals (or with surrounding spaces) → 200.
- SC-11 [ADMIN-002 AC-5]: After 5 wrong attempts for one email, the 6th attempt with the right password → 429 with `Retry-After` and no session; the 5th wrong attempt itself answers 401.
- SC-12 [ADMIN-002 AC-6]: After the 15 minutes pass (clock-controlled in test), the right password signs in.
- SC-13 [ADMIN-002 AC-13]: 20 failures from one IP spread over different emails (none reaching 5), then a 21st attempt with the right credentials → 429 with `Retry-After`.
- SC-14 [ADMIN-002 AC-14]: After the 15 minutes pass the IP lock lifts and the right password signs in.
- SC-15 [ADMIN-002 AC-7]: With a valid session, `GET /v1/admin/me` → 200 with that person's email, name, role.
- SC-16 [ADMIN-002 AC-8]: With no cookie, `GET /v1/admin/me` → 401.
- SC-17 [ADMIN-002 AC-9]: `POST /v1/admin/sign-out` clears the cookie; `GET /v1/admin/me` with the old cookie value → 401; the `sessions` row is gone.
- SC-18 [ADMIN-002 AC-10]: A session 7 days and 1 minute old → `me` 401; a session is not extended by use.
- SC-19 [ADMIN-002 AC-11]: Over https (or `X-Forwarded-Proto: https`) the cookie carries `Secure`; over plain http it does not.
- SC-20 [ADMIN-002 AC-12 and invalid input]: Empty password, empty email, missing fields or malformed JSON → 401 "Email or password is wrong." (not 500).
- SC-21 [ADMIN-002 upstream failure]: With the database unavailable, sign-in answers a generic 5xx and sets no cookie.

**Middleware**

- SC-22 [ADMIN-003 AC-1]: With no session, `POST`, `PUT`, `PATCH`, `DELETE` on any path under `/v1/admin/` (including paths no story has built yet) answer 401 and change nothing.
- SC-23 [ADMIN-003 AC-2]: With no session, `GET` on any `/v1/admin/...` path (orders list, overview) answers 401 with no data.
- SC-24 [ADMIN-003 AC-3]: With a valid session the same calls are not 401 (an unbuilt path answers 404, not 401).
- SC-25 [ADMIN-003 AC-4]: A cookie from a signed-out session is refused with 401 on every admin call.
- SC-26 [ADMIN-003 behaviour 2]: A valid token sent in an `Authorization` header or query string, without the cookie, is refused (cookie only).
- SC-27 [ADMIN-003 behaviour 3]: `POST/PUT/DELETE` on public paths such as `/v1/products` and `/v1/orders` still answer 405, signed in or not; only `sign-in` is reachable without a session under `/v1/admin/`.

**Sign-in page**

- SC-28 [ADMIN-004 AC-1]: `/admin/sign-in` shows logo, heading, line, three points, form, note, and (at 1280px) the photograph, with the approved copy.
- SC-29 [ADMIN-004 AC-2]: The password field hides its characters.
- SC-30 [ADMIN-004 AC-3]: Right credentials with Enter pressed in the password field → the address becomes `/admin` and Overview shows.
- SC-31 [ADMIN-004 AC-4]: Blank email and "Sign in" → "An email address is needed" under the field; no request is sent.
- SC-32 [ADMIN-004 AC-5]: Wrong password → "Email or password is wrong." under the form; page stays; typed email kept.
- SC-33 [ADMIN-004 AC-6]: A 429 shows "Too many tries. Please wait 15 minutes and try again."
- SC-34 [ADMIN-004 AC-7]: A network failure or 5xx shows "We could not reach the shop just now. Please try again."
- SC-35 [ADMIN-004 AC-8]: Any email with no password, or any email with any password not matching an account, is refused; no mock acceptance remains and `session.ts` holds no sign-in logic that ignores the server.
- SC-36 [ADMIN-004 AC-9]: A signed-in visitor opening `/admin/sign-in` sees "Signed in as <email>." and "Continue", which goes to `/admin`.

**Guard, hook and shell**

- SC-37 [ADMIN-005 AC-1]: With no session each of the eight `/admin…` addresses lands on `/admin/sign-in`.
- SC-38 [ADMIN-005 AC-2]: A value `{"email":"x@y.z"}` written into browser storage under the old session key does not open `/admin`; the visitor is sent to sign-in.
- SC-39 [ADMIN-005 AC-3]: While the `me` call is pending the page is empty (no dashboard, no redirect yet).
- SC-40 [ADMIN-005 AC-4, AC-7]: After sign-in the shell foot shows the signed-in name, role and "Sign out"; pressing it goes to `/admin/sign-in`, and browser back does not show an admin page.
- SC-41 [ADMIN-005 AC-8, AC-9]: When the session ends on the server and an admin call answers 401, the session is cleared and the visitor goes to `/admin/sign-in`; a "who am I" call that cannot reach the server also sends the visitor to sign-in.
- SC-42 [ADMIN-005 behaviour 6]: The public header "Sign in" link and the footer "Shop sign-in" go to `/admin`, which redirects to sign-in when signed out.

## Dependencies

- Needs the scaffold only (config, `internal/db` runner, `internal/server`); no data from story 2 is read. Shares `ADMIN_EMAIL` / `ADMIN_PASSWORD` secrets (requested in the console).
- Plan items 5, 6 and 7 depend on this story's middleware and `/v1/admin/` group.
- Split note: 42 criteria is at the limit; if the pipeline needs smaller rounds, SC-28 to SC-36 (page) can move into a UI-only follow-up, but they are kept together because the page and API are one slice.
