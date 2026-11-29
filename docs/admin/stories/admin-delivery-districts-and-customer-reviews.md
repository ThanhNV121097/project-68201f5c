# Story — Admin: delivery districts and customer reviews

Module: `admin` · Priority: P3 · Implements ADMIN-016, ADMIN-017 (`docs/admin/SRS.md` §4.4)

## User story

As the **owner** (or an **admin**), I want to add, change and remove delivery districts and customer reviews from `/admin/zones` and `/admin/reviews`, so that checkout charges the fee I set and the site shows real customer words.

## In scope

- Backend, behind the shared admin session middleware: C7–C9 `POST` / `PATCH /{id}` / `DELETE /{id}` on `/v1/admin/zones` and C10–C12 on `/v1/admin/reviews`, as contracted in `docs/architecture/services.md` §3.7 (the plan text says PUT; the contract says PATCH and wins — partial update).
- Validation with the shop's sentences and field errors (`VALIDATION_FAILED`, 422): district name 1–80 chars, unique ignoring case and accents; fee whole VND 0–9.999.999; review first name 1–60, stars 1–5, date `YYYY-MM-DD`, cake must exist, words up to 1000.
- Delete of a district used by orders is `409 CONFLICT` / `IN_USE` with "<name> is used by <n> orders and cannot be deleted."; unused districts and any review are hard-deleted (204).
- Frontend: `AdminZones` and `AdminReviews` (the existing `ListPage` with its add/edit dialog and delete question) read and write through the API instead of the in-memory store; server field errors show under their field.
- Fee changes affect only orders placed afterwards (the order copies the fee when placed); checkout and the contact table read the saved value.
- A saved review appears on "Our story" (six most recent) and on its cake's page; deleting removes it everywhere; a review does not change a cake's rating figures.

## Out of scope

- Editing other lists (kinds, cakes, team, FAQs, origins) — other stories or not offered.
- Choosing which three reviews the home page shows — fixed by the design/seed, not editable here.
- Customer-submitted reviews, moderation, or reply to reviews — customers never sign in.
- Reordering districts; editing the free-delivery figure or other shop rules.
- Sign-in, the session middleware and the public read API — stories "Owner and admin sign-in" and "Site data from the database"; order placing and its fee copy — "Place a cash-on-delivery order and track it".
- Redesigning the list page, dialog or delete question (design system §2 leaves the management kit as is).

## UI scope

Screens `/admin/zones` and `/admin/reviews` inside the dashboard shell (dashboard tokens, no new components). States: default, loading, empty, no match, add/edit dialog with field errors, delete question, refusal notice for a district in use, server-failure notice. No visual changes; only the data source changes. A 401 from any call sends the visitor to `/admin/sign-in` (ADMIN-005).

## Acceptance criteria

SC-1 [ADMIN-016 AC-1]: With twelve districts, `/admin/zones` shows twelve rows with "District", "Delivery fee" and "Time on the road", from the API.
SC-2 [ADMIN-016 AC-1]: The page has the title "Delivery districts", an "Add" button and a search box "Search districts" that narrows the rows; the row menu offers "Edit" and "Delete".
SC-3 [ADMIN-016 AC-2]: Hà Đông changed from 50.000 to 55.000 and saved: the checkout list shows "Hà Đông — 55.000 ₫" and the contact table shows 55.000 ₫.
SC-4 [ADMIN-016 AC-3]: An order for Hà Đông placed before the change still has its fee of 50.000 when read.
SC-5 [ADMIN-016 AC-4]: A new order for Hà Đông placed after the change has a fee of 55.000.
SC-6 [ADMIN-016 AC-5]: Confirming "Delete" on a district used by orders shows "<name> is used by <n> orders and cannot be deleted." with the real count; the district remains (API: 409, `IN_USE`).
SC-7 [ADMIN-016 AC-6]: Confirming "Delete" on an unused district removes it from the admin list, the checkout list and the contact table (API: 204).
SC-8 [ADMIN-016 AC-7]: Saving a name that already exists (ignoring case and accents, e.g. "ha dong") shows a sentence under "District" and saves nothing (422, `DUPLICATE`).
SC-9 [ADMIN-016 AC-8]: A negative or non-numeric fee shows a sentence under "Delivery fee" and saves nothing.
SC-10 [ADMIN-016 AC-9]: An emptied district name shows a sentence under "District" and saves nothing.
SC-11 [ADMIN-016 boundary]: A fee of 0 and 9.999.999 is accepted; 10.000.000 is refused with a sentence under "Delivery fee"; a name of 80 characters is accepted and 81 refused.
SC-12 [ADMIN-016 AC-10]: `POST`, `PATCH` and `DELETE` on `/v1/admin/zones` without a session answer 401 and change nothing.
SC-13 [ADMIN-016 AC-2]: Adding a new district through "Add" makes it appear in the admin list and in checkout's district list with its fee.
SC-14 [ADMIN-017 AC-1]: With reviews present, `/admin/reviews` shows a table with first name, stars, date, cake, size and words, from the API; title "Reviews", "Add", search "Search reviews".
SC-15 [ADMIN-017 AC-1]: The row menu offers "Edit" and "Delete"; "Delete" asks "Delete <name>?" before removing.
SC-16 [ADMIN-017 AC-2]: A new review dated today for a cake, once saved, shows on `/about` among the six most recent (the Our story page).
SC-17 [ADMIN-017 AC-3]: The same review shows on that cake's page under "What people said".
SC-18 [ADMIN-017 AC-4]: A review dated before the six most recent is not on `/about`, and is on its cake's page when among that cake's six latest.
SC-19 [ADMIN-017 AC-5]: Stars 0 or 6 shows a sentence under "Stars" and saves nothing.
SC-20 [ADMIN-017 AC-6]: A blank first name shows a sentence under "First name" and saves nothing.
SC-21 [ADMIN-017 AC-7]: A date such as "5 June" shows a sentence under "Date" and saves nothing.
SC-22 [ADMIN-017 AC-8]: Confirming "Delete" on a review removes it from `/about`, the cake page and the admin list (API: 204).
SC-23 [ADMIN-017 AC-9]: Saving or deleting a review leaves the cake's rating figure and number of ratings unchanged.
SC-24 [ADMIN-017 boundary]: Words of 1000 characters are accepted; 1001 are refused with a sentence under "What they said"; a first name of 60 accepted, 61 refused.
SC-25 [ADMIN-017 AC-10]: `POST`, `PATCH` and `DELETE` on `/v1/admin/reviews` without a session answer 401 and change nothing.
SC-26 [ADMIN-016 AC-10, ADMIN-017 AC-10]: When the session ends mid-use and a save returns 401, the visitor is sent to `/admin/sign-in`.
SC-27 [ADMIN-016 behaviour 2, ADMIN-017 behaviour 2]: The add/edit dialog keeps the typed values after a field error, and a server failure shows a notice with the failure message and a way to try again.
SC-28 [ADMIN-016 AC-1, ADMIN-017 AC-1]: Loading shows the table's loading state and an empty list shows the empty state; no in-memory store is read or written by either page.

## Dependencies

- "Site data from the database" (tables `zones`, `reviews`, public read API, seed) — must land first.
- "Owner and admin sign-in" (session middleware, 401 handling, `useSession`) — must land first.
- "Place a cash-on-delivery order and track it" — the order must copy the zone's fee when placed (SC-4, SC-5) and `orders.district_id` must reference `zones` (RESTRICT) for SC-6.
- No external account or key is needed.

## Assumptions

- Owner and admin may do the same things.
- A review may be saved without a date or cake only if the form leaves them blank; a present value must be well-formed (ERD §3.5).
- New districts and reviews get a generated slug id; the id never changes after creation.
