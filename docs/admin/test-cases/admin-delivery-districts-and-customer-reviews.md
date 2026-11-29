# Test cases — Admin: delivery districts and customer reviews

Module: admin · Implements ADMIN-016, ADMIN-017 · Risk: medium (admin writes; fee affects money at checkout, so the fee-copy and delete-refusal cases are treated as high).

Conventions: "signed in" means a valid admin session cookie. Field errors are the shop's sentences under the field, API status 422 `VALIDATION_FAILED` with a field error entry. A request field the contract does not define is rejected with 400 (malformed request). Unauthenticated calls answer 401 and change nothing.

## Districts

**Scenario**: Zones page lists all twelve districts from the API
**Given**: Signed in; the database holds twelve districts.
**When**: Open `/admin/zones`.
**Then**: The table shows twelve rows under the column headings "District", "Delivery fee" and "Time on the road"; the row values equal `GET /v1/zones`; no in-memory store is read (changing a fee in the database and reloading shows the new value).
Traces: SC-1, SC-28
Check: render_url

**Scenario**: Zones page chrome and search
**Given**: Signed in, `/admin/zones` loaded.
**When**: Read the title, type "Hà" into the box labelled "Search districts", then open a row menu.
**Then**: Title is "Delivery districts"; an "Add" button exists; the rows narrow to districts matching "Hà" only; the row menu offers exactly "Edit" and "Delete".
Traces: SC-2
Check: interact_page

**Scenario**: Fee change reaches checkout list and contact table
**Given**: Signed in; Hà Đông fee is 50.000.
**When**: Row menu "Edit" on Hà Đông, set Delivery fee to 55.000, save; then open checkout and `/contact`.
**Then**: The dialog closes; the checkout district list shows "Hà Đông — 55.000 ₫"; the contact table row for Hà Đông shows 55.000 ₫; `GET /v1/zones` returns fee 55000.
Traces: SC-3
Check: interact_page

**Scenario**: Existing order keeps its old fee after the fee change
**Given**: An order for Hà Đông was placed while the fee was 50.000; then the fee is changed to 55.000 via `PATCH /v1/admin/zones/{id}`.
**When**: Read that order via the admin orders API / tracking lookup.
**Then**: The order's delivery fee is still 50000.
Traces: SC-4
Check: fetch_url

**Scenario**: New order after the fee change gets the new fee
**Given**: Hà Đông fee is 55.000 (changed as above).
**When**: Place a new delivery order for Hà Đông and read it back.
**Then**: The new order's delivery fee is 55000 and the earlier order is still 50000.
Traces: SC-5
Check: fetch_url

**Scenario**: Deleting a district used by orders is refused
**Given**: Signed in; district Hà Đông is referenced by n ≥ 1 orders (n known from the database).
**When**: Row menu "Delete" on Hà Đông, confirm. Also `DELETE /v1/admin/zones/{id}` directly.
**Then**: The page shows "Hà Đông is used by n orders and cannot be deleted." with the real n and the row remains; the API answers 409 with code `IN_USE` and the same message; the district still appears in `GET /v1/zones`.
Traces: SC-6
Check: interact_page

**Scenario**: Deleting an unused district removes it everywhere
**Given**: Signed in; a district with zero orders exists (create via Add first).
**When**: Row menu "Delete", confirm; then check admin list, checkout list, contact table; also `DELETE` on another unused one directly.
**Then**: The row disappears from admin list, checkout list and contact table; the API answers 204 with empty body; a second DELETE of the same id answers 404 `NOT_FOUND`.
Traces: SC-7
Check: interact_page

**Scenario**: Duplicate district name ignoring case and accents
**Given**: Signed in; "Hà Đông" exists.
**When**: Add a district named "ha dong" (fee 30.000) and save; also `POST` the same body directly.
**Then**: A sentence appears under "District" and the dialog stays open; nothing is added; the API answers 422 with field error on the name, code `DUPLICATE`.
Traces: SC-8
Check: interact_page

**Scenario**: Invalid fee is refused
**Given**: Signed in, Add dialog open with a valid name.
**When**: Save with fee "-5", then with fee "abc".
**Then**: Each time a sentence appears under "Delivery fee" and no district is created; API `POST` with fee -5 or "abc" answers 422 `VALIDATION_FAILED`.
Traces: SC-9
Check: interact_page

**Scenario**: Emptied district name is refused
**Given**: Signed in, Edit dialog open on an existing district.
**When**: Clear the "District" field and save.
**Then**: A sentence appears under "District"; the stored name is unchanged in `GET /v1/zones`.
Traces: SC-10
Check: interact_page

**Scenario**: District boundaries
**Given**: Signed in.
**When**: Create districts with fee 0, fee 9.999.999 (9999999), fee 10.000.000 (10000000), a name of 80 characters and a name of 81 characters (each valid otherwise, unique names).
**Then**: Fee 0 and 9999999 are saved (201); fee 10000000 is refused with 422 and a sentence under "Delivery fee"; the 80-character name is saved; the 81-character name is refused with a sentence under "District".
Traces: SC-11
Check: interact_page

**Scenario**: Zone writes without a session
**Given**: No session cookie.
**When**: `POST /v1/admin/zones`, `PATCH /v1/admin/zones/{id}`, `DELETE /v1/admin/zones/{id}` with valid bodies.
**Then**: Each answers 401 with the error envelope (code `UNAUTHENTICATED`); `GET /v1/zones` is unchanged afterwards.
Traces: SC-12
Check: fetch_url

**Scenario**: Add a new district
**Given**: Signed in.
**When**: "Add", enter name "Long Biên Test", fee 35.000, time on the road, save.
**Then**: A row appears in the admin list; the checkout district list shows "Long Biên Test — 35.000 ₫"; the API returns 201 with a generated slug id.
Traces: SC-13
Check: interact_page

**Scenario**: Undefined field on zone write is rejected
**Given**: Signed in.
**When**: `POST /v1/admin/zones` with a valid body plus an extra field `colour`; and `PATCH` with `{"foo":1}`.
**Then**: Both answer 400 with the malformed-request code; nothing is changed.
Traces: contract (POST/PATCH /v1/admin/zones)
Check: fetch_url

## Reviews

**Scenario**: Reviews page lists reviews from the API
**Given**: Signed in; reviews exist.
**When**: Open `/admin/reviews`.
**Then**: Title "Reviews"; "Add" button; search box "Search reviews"; a table with first name, stars, date, cake, size and words per row, matching `GET /v1/reviews`.
Traces: SC-14, SC-28
Check: render_url

**Scenario**: Review row menu and delete question
**Given**: Signed in, `/admin/reviews` loaded.
**When**: Open a row menu, then choose "Delete".
**Then**: The menu offers "Edit" and "Delete"; choosing Delete asks "Delete <first name>?" and the review is still listed until confirmed; Cancel keeps it.
Traces: SC-15
Check: interact_page

**Scenario**: New review shows on Our story
**Given**: Signed in; a cake exists.
**When**: Add a review (first name "Test Lan", stars 5, today's date, that cake, a size, words) and save; open `/about`.
**Then**: The review "Test Lan" is shown among the six most recent on `/about`.
Traces: SC-16
Check: interact_page

**Scenario**: New review shows on its cake page
**Given**: The review from the previous case exists.
**When**: Open that cake's page.
**Then**: Under "What people said" the review "Test Lan" with its words is shown.
Traces: SC-17
Check: render_url

**Scenario**: Older review not on Our story but on cake page
**Given**: At least six reviews are dated later than D; add a review for cake X dated D, and X has fewer than six newer reviews.
**When**: Open `/about` and X's page.
**Then**: `/about` lists only the six most recent and does not show the D review; X's page shows it under "What people said".
Traces: SC-18
Check: render_url

**Scenario**: Stars out of range
**Given**: Signed in, review dialog open with other fields valid.
**When**: Save with stars 0, then stars 6 (and `POST` the same directly).
**Then**: A sentence appears under "Stars" each time; nothing saved; API 422 `VALIDATION_FAILED`.
Traces: SC-19
Check: interact_page

**Scenario**: Blank first name
**Given**: Review dialog open, other fields valid.
**When**: Leave "First name" blank (or spaces) and save.
**Then**: A sentence under "First name"; nothing saved.
Traces: SC-20
Check: interact_page

**Scenario**: Malformed date
**Given**: Review dialog open, other fields valid.
**When**: Enter "5 June" in "Date" and save; `POST` with date "5 June" directly.
**Then**: A sentence under "Date"; nothing saved; API 422 `VALIDATION_FAILED`; a date `2026-06-05` is accepted.
Traces: SC-21
Check: interact_page

**Scenario**: Deleting a review removes it everywhere
**Given**: Signed in; the "Test Lan" review shows on `/about` and its cake page.
**When**: Delete it and confirm; check `/about`, cake page and the admin list; `DELETE` another review directly.
**Then**: It is gone from all three; the API answers 204; repeating the DELETE answers 404 `NOT_FOUND`.
Traces: SC-22
Check: interact_page

**Scenario**: Reviews do not change rating figures
**Given**: Cake X shows rating figure r and number of ratings k (`GET /v1/cakes/{id}`).
**When**: Add a review for X, then edit it, then delete it.
**Then**: After each step the cake's rating and rating count are still r and k.
Traces: SC-23
Check: fetch_url

**Scenario**: Review boundaries
**Given**: Signed in, other fields valid.
**When**: Save words of 1000 and 1001 characters; first name of 60 and 61 characters.
**Then**: 1000 words and a 60-character name are saved; 1001 words is refused with a sentence under "What they said"; a 61-character name is refused with a sentence under "First name".
Traces: SC-24
Check: interact_page

**Scenario**: Review writes without a session
**Given**: No session cookie.
**When**: `POST /v1/admin/reviews`, `PATCH /v1/admin/reviews/{id}`, `DELETE /v1/admin/reviews/{id}`.
**Then**: Each answers 401 with the error envelope; `GET /v1/reviews` is unchanged.
Traces: SC-25
Check: fetch_url

**Scenario**: Unknown cake and undefined field on review write
**Given**: Signed in.
**When**: `POST /v1/admin/reviews` with a cake id that does not exist; then a valid body plus extra field `rating`.
**Then**: The unknown cake answers 422 `VALIDATION_FAILED` with a field error on cake; the extra field answers 400 malformed-request; nothing saved.
Traces: contract (POST /v1/admin/reviews)
Check: fetch_url

## Both pages

**Scenario**: Session ends mid-use
**Given**: Signed in on `/admin/zones` with the Edit dialog open; the session is ended (cookie removed / signed out elsewhere).
**When**: Save; repeat on `/admin/reviews`.
**Then**: The save returns 401 and the browser lands on `/admin/sign-in` on each page.
Traces: SC-26
Check: interact_page

**Scenario**: Dialog keeps typed values after a field error
**Given**: Signed in, Add dialog open on `/admin/zones` and on `/admin/reviews`.
**When**: Fill all fields, with an invalid one (fee "-5"; stars 6), and save.
**Then**: The error sentence shows under the invalid field and every other typed value is still in its field.
Traces: SC-27
Check: interact_page

**Scenario**: Server failure shows a notice with a way to retry
**Given**: The database is unavailable (`set_db_available` off) while the backend runs, signed in session already held (or the store arranged to fail a save).
**When**: Save a valid district, then a valid review.
**Then**: A notice with the failure message and a retry control is shown, the dialog keeps its values; the API answers 503 `UNAVAILABLE` (a failed query otherwise 500 `INTERNAL`). After restoring the database, retry saves it.
Traces: SC-27
Check: interact_page

**Scenario**: Loading and empty states
**Given**: Signed in. For empty: all districts (unused) / all reviews removed via `set_db_state`; restored afterwards.
**When**: Open each page; observe while data is pending and after an empty result.
**Then**: While loading the table's loading state is shown; with no rows the table's empty state is shown on both pages; search with no match shows the no-match state.
Traces: SC-28
Check: render_url

## Not checked here

- Delaying a response to freeze the loading state for measurement: no instrument controls response timing (the loading case reads what is rendered).
