# Test cases — Admin: orders by pick-up day and status changes

Module: `admin`. Story: `docs/admin/stories/admin-orders-by-pick-up-day-and-status-changes.md`. Risk: medium-high (writes order state that customers read; every route behind the session).

Common setup: signed in as the owner unless a case says otherwise; seeded orders (`SEED_DEMO_ORDERS`) or rows arranged with `set_db_state`. Days are Asia/Ho_Chi_Minh. Unknown query values and unknown body fields are rejected (422 for invalid filter values per SC-19; 400 with the contract's malformed-request code for an undefined body field).

## Orders list

**Scenario**: List order, headings and rows
**Given**: Orders exist on three different receive days with different time slots.
**When**: Signed in, open `/admin/orders`.
**Then**: The table headings read, in order, Order, Day, Time, Customer, Cakes, How, Total, Status; rows are ordered by receive day then time slot ascending.
Traces: SC-1 (ADMIN-006 AC-1)
Check: render_url

**Scenario**: Day filter
**Given**: Orders on three days.
**When**: In "Day" choose one of the days.
**Then**: Only that day's orders are listed and the address contains `date=<that day>`.
Traces: SC-2 (ADMIN-006 AC-2)
Check: interact_page

**Scenario**: Status filter Being made
**Given**: Orders in all four statuses.
**When**: In "Status" choose "Being made".
**Then**: Every row shown has the badge "Being made" (stored `baking`); the count equals the `baking` orders.
Traces: SC-3 (ADMIN-006 AC-3)
Check: interact_page

**Scenario**: How filter
**Given**: Both pickup and delivery orders.
**When**: In "How" choose "Pickup", then "Delivery".
**Then**: With Pickup only pickup orders show; with Delivery only delivery orders show.
Traces: SC-4 (ADMIN-006 AC-4)
Check: interact_page

**Scenario**: Clear filters
**Given**: A day and a status are set and fewer rows show than exist.
**When**: Press "Clear filters".
**Then**: All orders are listed again, `date=` and `status=` leave the address, and the Day and Status selects show their "all" option.
Traces: SC-5 (ADMIN-006 AC-5)
Check: interact_page

**Scenario**: Search by name, case and accent insensitive
**Given**: An order for customer "Minh Anh".
**When**: Type "minh" in search; then type "MINH ANH"; then "Minh Ánh" is not required — type "minh" only after clearing.
**Then**: The list contains the order of "Minh Anh" for "minh" and "MINH ANH"; no unrelated customer is shown.
Traces: SC-6 (ADMIN-006 AC-6)
Check: interact_page

**Scenario**: Search by phone fragment and by code/name only for short input
**Given**: An order with phone 0912345678, and another order whose code or name contains "34" but whose phone does not.
**When**: Type "345"; then type "34".
**Then**: "345" lists the order with phone 0912345678. "34" lists orders matching on code or name only and does not list the phone-only match.
Traces: SC-7 (ADMIN-006 AC-7)
Check: interact_page

**Scenario**: Search by code tail
**Given**: Order MN-2811-0412 exists.
**When**: Type "0412".
**Then**: MN-2811-0412 is in the list.
Traces: SC-8 (ADMIN-006 AC-8)
Check: interact_page

**Scenario**: Paging with 45 orders
**Given**: 45 orders.
**When**: Open `/admin/orders`; press page 2, then page 3.
**Then**: Page 1 shows 20 rows and "1–20 of 45" with page numbers; page 2 shows "21–40 of 45"; page 3 shows 5 rows "41–45 of 45".
Traces: SC-9 (ADMIN-006 AC-9)
Check: interact_page

**Scenario**: Row opens the order
**Given**: The list shows an order MN-xxxx.
**When**: Press its row.
**Then**: The address becomes `/admin/orders/<that code>`.
Traces: SC-10 (ADMIN-006 AC-10)
Check: interact_page

**Scenario**: No match state
**Given**: Orders exist.
**When**: Search for "zzzzqq".
**Then**: The page shows "Nothing matches those filters", "Clear a filter to see more." and a "Clear filters" button.
Traces: SC-11 (ADMIN-006 AC-11)
Check: interact_page

**Scenario**: Empty state
**Given**: The orders table is empty (arranged with `set_db_state`; restore afterwards).
**When**: Open `/admin/orders`.
**Then**: The page shows "Nothing here yet" and no table rows.
Traces: SC-12 (ADMIN-006 AC-12)
Check: render_url

**Scenario**: Loading state
**Given**: The page is opened and the API response has not arrived.
**When**: Open `/admin/orders` and read the DOM at the first paint.
**Then**: The table region shows its loading state (skeleton rows or loading indicator), not "Nothing here yet".
Traces: SC-13 (ADMIN-006 AC-13)
Check: interact_page

**Scenario**: Server failure notice with retry
**Given**: The backend is stopped so the gateway answers 502.
**When**: Open `/admin/orders`; start the backend again and press the retry control.
**Then**: While down a notice with the failure message and a try-again button shows (no table, no "Nothing here yet"); after retry the rows appear.
Traces: SC-14 (ADMIN-006 AC-14)
Check: interact_page

**Scenario**: No Add button on the list
**Given**: Signed in, orders exist.
**When**: Open `/admin/orders` and read all buttons and links.
**Then**: No control labelled Add, New or Create order exists.
Traces: SC-15 (ADMIN-006 AC-15)
Check: render_url

**Scenario**: Status badge labels
**Given**: One pickup and one delivery order in each of received, baking, delivering, done.
**When**: Open `/admin/orders`.
**Then**: Badges read "Received", "Being made", "On its way" (delivery) / "Ready to collect" (pickup) and "Done" respectively.
Traces: SC-16 (ADMIN-006 AC-16)
Check: render_url

**Scenario**: Sorting columns
**Given**: Orders with differing totals, days, times and statuses.
**When**: Press "Total"; press it again; then press Order, Day, Time and Status in turn.
**Then**: First press orders rows by total ascending (address carries `sort=` for total), second reverses to descending; each other header sorts its column likewise and reverses on a second press.
Traces: SC-17 (ADMIN-006 AC-17)
Check: interact_page

**Scenario**: 250 orders over six days, last page and day list
**Given**: 250 orders spread over six receive days.
**When**: Open `/admin/orders?page=13` (limit 20); then open the "Day" select.
**Then**: Footer reads "241–250 of 250" with ten rows; "Day" lists exactly the six days with orders (distinct days from the server, not only those on the current page).
Traces: SC-18 (ADMIN-006 AC-18)
Check: interact_page

**Scenario**: Filters live in the address and are validated
**Given**: Orders on 2026-12-05 in several statuses.
**When**: Open `/admin/orders?date=2026-12-05&status=baking`; then GET `/v1/admin/orders?limit=500`; then GET with `status=shipped`, with `mode=drone`, and with `date=2026-13-45`.
**Then**: The page opens already filtered (Day = 5 Dec, Status = Being made, only matching rows). `limit=500` answers 200 with at most 100 items and the response limit 100. The three invalid requests each answer 422 with the contract's error envelope.
Traces: SC-19 (ADMIN-006 AC-4)
Check: fetch_url

**Scenario**: List API requires a session
**Given**: No session cookie.
**When**: GET `/v1/admin/orders`.
**Then**: 401 with the error envelope and no order data in the body.
Traces: SC-20 (ADMIN-006 AC-1)
Check: fetch_url

## One order

**Scenario**: Order with two lines
**Given**: An order with two lines (different cakes, sizes, quantities, one wish each).
**When**: Open `/admin/orders/<code>`.
**Then**: The "This order" panel shows "<day> · <slot> · <total>", the four-step status line, and two lines each showing cake name, size, quantity and wish.
Traces: SC-21 (ADMIN-007 AC-1)
Check: render_url

**Scenario**: Wish in quotes, no empty quotes
**Given**: An order with one line wish "Happy birthday Lan" and one line with no wish.
**When**: Open the order.
**Then**: The first line shows “Happy birthday Lan” in quotes exactly as stored (spacing kept); the second line shows no quote marks and no empty wish text.
Traces: SC-22 (ADMIN-007 AC-2)
Check: render_url

**Scenario**: Delivery tab
**Given**: A delivery order with district, street address and customer note.
**When**: Open the order and press the "Delivery" tab.
**Then**: District, street address and the note are shown with the stored values.
Traces: SC-23 (ADMIN-007 AC-3)
Check: interact_page

**Scenario**: Money tab
**Given**: A delivery order with subtotal, fee and total, placed at a known instant.
**When**: Press the "Money" tab.
**Then**: Cakes subtotal, delivery fee and total (VND) show with values adding up, "Cash on delivery" shows, and the placed time is shown in Hà Nội time (UTC+7).
Traces: SC-24 (ADMIN-007 AC-4)
Check: interact_page

**Scenario**: Customer name and phone
**Given**: An order for "Minh Anh", phone 0912345678.
**When**: Open the order (Basics tab).
**Then**: "Minh Anh" and "0912345678" are visible.
Traces: SC-25 (ADMIN-007 AC-5)
Check: render_url

**Scenario**: Third step label by mode
**Given**: One pickup and one delivery order.
**When**: Open each order.
**Then**: The pickup order's third step reads "Ready to collect"; the delivery order's reads "On its way".
Traces: SC-26 (ADMIN-007 AC-6)
Check: render_url

**Scenario**: Read-only apart from Status
**Given**: Any order open.
**When**: Read all buttons and enabled inputs/selects/textareas on the page.
**Then**: No Delete control exists; the only enabled editable field is the Status field.
Traces: SC-27 (ADMIN-007 AC-7)
Check: interact_page

**Scenario**: Unknown code
**Given**: No order with code "nope".
**When**: Open `/admin/orders/nope`; GET `/v1/admin/orders/nope` signed in.
**Then**: The page shows "This record is not here", "It may have been deleted since the link was made." and a "Back to the list" link to `/admin/orders`; the API answers 404 with the error envelope.
Traces: SC-28 (ADMIN-007 AC-8)
Check: interact_page

**Scenario**: Breadcrumb keeps filters
**Given**: Opened `/admin/orders?date=2026-12-05&status=baking`, then a row.
**When**: Press the breadcrumb "Orders".
**Then**: The address is `/admin/orders` with `date=2026-12-05&status=baking` kept and the list is still filtered.
Traces: SC-29 (ADMIN-007 AC-9)
Check: interact_page

**Scenario**: Order API shape and session
**Given**: An existing order code.
**When**: GET `/v1/admin/orders/{code}` without a session, then with one.
**Then**: 401 without. With a session 200 with customer name, phone, address, district, note, lines (cake, size, quantity, wish), subtotal, delivery fee, total, payment `cod`, placed time and status change time fields.
Traces: SC-30 (ADMIN-007 AC-1)
Check: fetch_url

## Status change

**Scenario**: Received to baking from the Status field
**Given**: A `received` order open; no steps beyond the first are filled.
**When**: Choose "Being made" in the Status field.
**Then**: "Saved." shows and two steps of the status line are filled; reloading the page keeps "Being made".
Traces: SC-31 (ADMIN-008 AC-1)
Check: interact_page

**Scenario**: Forward through the steps
**Given**: A `baking` delivery order and a `baking` pickup order.
**When**: Set each to the third step, then to "Done".
**Then**: Each save answers success; the delivery line reads "On its way", the pickup line reads "Ready to collect"; then both read "Done" with four steps filled.
Traces: SC-32 (ADMIN-008 AC-2, AC-3)
Check: interact_page

**Scenario**: Skip straight to done
**Given**: A `received` order.
**When**: PATCH `/v1/admin/orders/{code}` with `{"status":"done"}` signed in.
**Then**: 200 with status `done`; no 409.
Traces: SC-33 (ADMIN-008 AC-4)
Check: fetch_url

**Scenario**: Move back
**Given**: A `baking` order and a `done` order.
**When**: PATCH the first to `received` and the second to `baking`.
**Then**: Both answer 200 and the body and a following GET show the new status.
Traces: SC-34 (ADMIN-008 AC-5, AC-6)
Check: fetch_url

**Scenario**: Same status again
**Given**: A `baking` order whose status change time T is read by GET.
**When**: PATCH `{"status":"baking"}`, then GET.
**Then**: PATCH answers 200 with status `baking`; the status change time still equals T.
Traces: SC-35 (ADMIN-008 AC-7)
Check: fetch_url

**Scenario**: Done order still editable
**Given**: A `done` order open.
**When**: Open the Status field's options.
**Then**: All four values are offered (Received, Being made, On its way / Ready to collect, Done) and enabled.
Traces: SC-36 (ADMIN-008 AC-8)
Check: interact_page

**Scenario**: Change time stored
**Given**: A `received` order with no status change time.
**When**: PATCH to `baking`, then GET the order.
**Then**: The status change time is present, is later than the placed time, and is within a minute of the request time.
Traces: SC-37 (ADMIN-008 AC-9)
Check: fetch_url

**Scenario**: Customer sees the new status
**Given**: A `received` order with known code and phone.
**When**: Owner sets `baking`; then the customer lookup page (or lookup API) is loaded with code and phone.
**Then**: The lookup shows the "baking" status (its being-made label) on that load, not "received".
Traces: SC-38 (ADMIN-008 AC-10)
Check: render_url

**Scenario**: Rejected status changes
**Given**: A `received` order with change time T.
**When**: PATCH without a session; PATCH signed in to unknown code "nope"; PATCH `{"status":"shipped"}`; PATCH `{"status":"baking","note":"x"}` (undefined field).
**Then**: 401; 404; 422; 400 with the contract's malformed-request code respectively, each with the error envelope; afterwards GET shows status `received` and change time T unchanged.
Traces: SC-39 (ADMIN-008 AC-11, AC-12, AC-13)
Check: fetch_url

**Scenario**: Overlapping changes, last write wins
**Given**: A `received` order.
**When**: Send two PATCH requests at once, `baking` and `done`.
**Then**: Both answer 200 (no 409); a following GET shows the status of whichever write applied last, consistent with a change time not earlier than the other write's response.
Traces: SC-40 (ADMIN-008 AC-14)
Check: fetch_url

**Scenario**: Failed save keeps the stored value
**Given**: An order `received` open on its page; the backend is stopped (gateway 502) before choosing a value.
**When**: Choose "Being made" in the Status field.
**Then**: A notice with the reason shows, no "Saved." appears, and the Status field returns to "Received" with the status line unchanged; after restarting and reloading the order is still `received`.
Traces: SC-41 (ADMIN-008 failure)
Check: interact_page

## Not checked here

- Exact millisecond ordering of truly simultaneous writes (SC-40): only the observable end state is checked, since no instrument controls interleaving.
