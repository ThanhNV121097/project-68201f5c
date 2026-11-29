# Story — Admin: orders by pick-up day and status changes

Module: `admin`. Implements ADMIN-006, ADMIN-007, ADMIN-008 (SRS `docs/admin/SRS.md` §4.2). ADMIN-009 (overview) and ADMIN-010 (waiting badge) are split into the item "Admin: overview figures and waiting badge", which depends on this one.

## User story

As the **owner** (or an **admin**), I want to pick a day, see that day's orders, open one, read the wish on each cake and move its status, so that I know what to bake and deliver and the customer sees where their cake is.

## Decisions made here (binding on later stages)

- **The SRS wins over the plan item's wording.** The item said "an order cannot jump backwards without an explicit action" and used `/orders/:id` with `PATCH .../status`. The SRS (ADMIN-008) says any of the four statuses may be set at any time, forward or back, with no separate move-back action, and addresses an order by its **code**: `PATCH /v1/admin/orders/{code}` with `{"status": ...}`, `GET /v1/admin/orders/{code}`. The frontend route `/admin/orders/:id` carries the code.
- The third step is labelled "On its way" for delivery and "Ready to collect" for pickup; both store `delivering`.
- The time of the last status change is stored on every real change; setting the same status again changes nothing. Last write wins; no 409.
- Builds on "Owner and admin sign-in" (session middleware under `/v1/admin/`), "Site data from the database" (orders table) and "Place a cash-on-delivery order and track it" (the rows and the code). The customer lookup page is "Track an order by code and phone"; this story only guarantees it reads the stored status.

## In scope

- Backend (`internal/admin`, orders part): `GET /v1/admin/orders` (filters `date`, `status`, `mode`, `q`; `sort`, `page`, `limit` ≤ 100; `total`; distinct receive days with orders), `GET /v1/admin/orders/{code}`, `PATCH /v1/admin/orders/{code}`, and the column holding the time of the last status change.
- Frontend: `/admin/orders` (AdminOrders) and `/admin/orders/:id` (AdminOrder) reading the real API, with loading, empty, not-found and error states.

## Out of scope

- Sign-in, session, guard (sign-in story); the 401 redirect is used, not built here.
- Overview figures, the "Today and tomorrow" panel and the sidebar waiting badge (ADMIN-009, ADMIN-010: the split item).
- Placing orders and the customer's lookup page (other stories).
- Editing any order field other than status; deleting or creating orders; payment states (COD only).
- Notifying the customer by SMS or email on a status change.
- Cakes, kinds, districts and reviews management.

## UI scope

Existing pages in the management look (`[data-dashboard]`, shadcn kit): AdminOrders (search, Day/Status/How filters, sortable table, paging, "Clear filters") and AdminOrder (breadcrumb, "This order" panel, four-step status line, cake lines with wishes, Basics/Delivery/Money tabs, Status field with "Saved." notice). States: loading, "Nothing here yet", "Nothing matches those filters", "This record is not here", server failure notice. Days use Asia/Ho_Chi_Minh.

## Acceptance criteria

### Orders list

- SC-1 [ADMIN-006 AC-1]: With orders on three days, `/admin/orders` lists rows by receive day then time slot, with the headings Order, Day, Time, Customer, Cakes, How, Total, Status.
- SC-2 [ADMIN-006 AC-2]: Choosing a day in "Day" shows only that day's orders and the address carries `date=`.
- SC-3 [ADMIN-006 AC-3]: Status "Being made" shows only `baking` orders.
- SC-4 [ADMIN-006 AC-4]: "How" = "Pickup" shows only pickup orders; "Delivery" only delivery orders.
- SC-5 [ADMIN-006 AC-5]: With a day and a status set, "Clear filters" shows all orders again.
- SC-6 [ADMIN-006 AC-6]: Typing "minh" finds the order of "Minh Anh" (case- and accent-insensitive).
- SC-7 [ADMIN-006 AC-7]: Typing "345" finds the order with phone 0912345678; typing "34" matches code and name only.
- SC-8 [ADMIN-006 AC-8]: Typing "0412" finds MN-2811-0412.
- SC-9 [ADMIN-006 AC-9]: With 45 orders, 20 rows show with "1–20 of 45" and page numbers.
- SC-10 [ADMIN-006 AC-10]: Pressing a row opens `/admin/orders/<code>`.
- SC-11 [ADMIN-006 AC-11]: A combination with no match shows "Nothing matches those filters", "Clear a filter to see more." and "Clear filters".
- SC-12 [ADMIN-006 AC-12]: With no orders at all the list shows "Nothing here yet".
- SC-13 [ADMIN-006 AC-13]: While loading the table shows its loading state.
- SC-14 [ADMIN-006 AC-14]: When the server fails a notice with the failure message and a way to try again shows.
- SC-15 [ADMIN-006 AC-15]: The list has no Add button.
- SC-16 [ADMIN-006 AC-16]: Badges read "Received", "Being made", "On its way" (pickup: "Ready to collect") and "Done" by status.
- SC-17 [ADMIN-006 AC-17]: Pressing "Total" sorts by total, again reverses; Order, Day, Time and Status sort likewise.
- SC-18 [ADMIN-006 AC-18]: With 250 orders over six days, the last page shows "241–250 of 250" with ten rows and "Day" lists all six days (distinct days from the server).
- SC-19 [ADMIN-006 AC-4]: Filters, search, sort and page live in the address, so `/admin/orders?date=2026-12-05&status=baking` opens already filtered; `limit` above 100 is capped at 100; an unknown `status`, `mode` or an invalid `date` answers 422.
- SC-20 [ADMIN-006 AC-1]: `GET /v1/admin/orders` without a session answers 401 with no data.

### One order

- SC-21 [ADMIN-007 AC-1]: An order with two lines opens "This order" with "<day> · <slot> · <total>", the status line, and two lines each with cake name, size, quantity and wish.
- SC-22 [ADMIN-007 AC-2]: A wish "Happy birthday Lan" shows in quotes; a line with no wish shows no empty quotes.
- SC-23 [ADMIN-007 AC-3]: The Delivery tab of a delivery order shows district, street address and the customer's note.
- SC-24 [ADMIN-007 AC-4]: The Money tab shows cakes subtotal, delivery fee, total, "Cash on delivery" and the placed time in Hà Nội time.
- SC-25 [ADMIN-007 AC-5]: The customer's name and phone show.
- SC-26 [ADMIN-007 AC-6]: A pickup order's third step reads "Ready to collect"; a delivery order's reads "On its way".
- SC-27 [ADMIN-007 AC-7]: The page has no Delete control and no editable field except Status.
- SC-28 [ADMIN-007 AC-8]: `/admin/orders/nope` shows "This record is not here", "It may have been deleted since the link was made." and "Back to the list"; the API answers 404.
- SC-29 [ADMIN-007 AC-9]: The breadcrumb "Orders" returns to `/admin/orders` with the earlier filters kept.
- SC-30 [ADMIN-007 AC-1]: `GET /v1/admin/orders/{code}` answers 401 without a session; with one it returns the full order (customer, phone, address, district, note, lines with size and wish, totals, payment `cod`, placed time, status change time).

### Status change

- SC-31 [ADMIN-008 AC-1]: Setting `received` → `baking` from the Status field shows "Saved." and two steps fill.
- SC-32 [ADMIN-008 AC-2, AC-3]: `baking` → `delivering` → `done` are each accepted; the line reads "On its way" (delivery) or "Ready to collect" (pickup), then "Done".
- SC-33 [ADMIN-008 AC-4]: `received` → `done` directly answers 200, no 409.
- SC-34 [ADMIN-008 AC-5, AC-6]: Setting back (`baking` → `received`, `done` → `baking`) answers 200 with the new status.
- SC-35 [ADMIN-008 AC-7]: Setting the status it already has answers 200 and the change time is not moved.
- SC-36 [ADMIN-008 AC-8]: A `done` order's Status field still offers all four values.
- SC-37 [ADMIN-008 AC-9]: After a real change, reading the order returns the time of the change.
- SC-38 [ADMIN-008 AC-10]: After the owner sets `baking`, the customer's lookup with code and phone shows "baking" on its next load.
- SC-39 [ADMIN-008 AC-11, AC-12, AC-13]: `PATCH /v1/admin/orders/{code}` answers 401 without a session, 404 for an unknown code, 422 for "shipped", and leaves the order unchanged.
- SC-40 [ADMIN-008 AC-14]: Two overlapping changes both answer 200; the stored status and change time are those of the write applied last.
- SC-41 [ADMIN-008 failure]: A failed or refused save shows a notice with the reason and the Status field returns to the stored value.

## Dependencies

- "Owner and admin sign-in": session middleware for `/v1/admin/*`, 401 redirect.
- "Site data from the database": `orders` table and seed (`SEED_DEMO_ORDERS`).
- "Place a cash-on-delivery order and track it": real orders and codes.
- "Track an order by code and phone" reads the status written here.
- No external account or key.
