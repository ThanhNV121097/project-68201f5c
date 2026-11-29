# Story — Admin: overview figures and waiting badge

Module: `admin` · Implements: ADMIN-009 (Overview), ADMIN-010 (waiting badge) · Traces: `GET /v1/admin/overview` (services A1), `GET /v1/admin/orders` (A2)

## User story

As the **owner** (or an admin), I want the day's counts on the first screen and the number of orders waiting beside "Orders" in the menu, so that I see at once what needs doing and notice new orders on every admin page.

## In scope

- `GET /v1/admin/overview`: server counts `orders.wanted_tomorrow`, `orders.baking`, `orders.received`, `cakes.live`, `cakes.sold_out`, `cakes.draft`, plus `today` and `tomorrow` as Asia/Ho_Chi_Minh days. Never capped at 100. `Cache-Control: no-store`. Any query parameter is 400 `UNKNOWN_PARAMETER`. 401 `UNAUTHENTICATED` without a session, before anything else.
- `/admin` page titled "Overview": four figures with links — "Wanted tomorrow", "Being made", "Waiting to confirm", "Cakes on sale".
- Panel "Today and tomorrow": rows from `GET /v1/admin/orders` using `date_from`/`date_to` (today..tomorrow from the overview response), `status`, `q`, `page`, `limit` ≤ 100; search, "Day" filter, "Status" filter, "Clear".
- Sidebar badge beside "Orders" on every admin page, from `orders.received`; refreshed when an admin page opens and after a saved order status change.
- Loading, empty and error states for the figures, the panel and the badge.

## Out of scope

- The orders list, order page and the status-change endpoint themselves (story "Admin: orders by pick-up day and status changes", which this story depends on); this story only calls them.
- The cakes list/pages behind the "Cakes on sale" link (story "Admin: manage cakes, prices by size and kinds").
- Sign-in, session and guard (story "Owner and admin sign-in"); only the 401 behaviour of the new endpoint is proven here.
- Live push or polling of the badge: it refreshes on page open and after a saved status change only.
- Sound or browser notifications; email to the owner.
- New database tables or indexes: counts use the existing `idx_orders_status_receive_date`.

## UI scope

Screens: `/admin` (Overview) and the shared admin sidebar (badge beside "Orders"). Uses the management-area kit and `DashboardLayout` (dashboard tokens, `design/design-system.md` §1.1 and §2 intro); no new tokens. Figures are four cards in a row on wide screens, stacked on narrow ones; each is one link with a large tabular number, a label and a note. States: figures loading (skeleton), loaded, zero, error notice; panel loading, rows, empty, error; badge hidden, shown, hidden on failure.

## Decisions (assumptions)

- Figure notes: "Wanted tomorrow" shows tomorrow's date (from the server's `tomorrow`, format `dd/MM/yyyy`); "Being made" shows "finish and box today"; "Waiting to confirm" shows "call each customer"; "Cakes on sale" shows "<n> sold out, hidden".
- A badge count above 99 is shown as the exact number (no "99+"), because ADMIN-010 requires exactness.
- The "Day" filter offers "Today" and "Tomorrow" only, mapped to `date` for the chosen day; when unset the panel uses `date_from=today&date_to=tomorrow`. The panel pages at 20 rows with a pager (limit never above 100).
- If the overview fails, the figures show one error notice with the failure message and a "Try again" button; the panel is independent and has its own notice.
- The badge reads the same overview endpoint and keeps no copy of the figures page's state; a failed read hides the badge silently and the page still works.

## Acceptance criteria

### Overview endpoint

SC-1 [ADMIN-009 AC-1]: With three orders whose pick-up day is tomorrow, `GET /v1/admin/overview` returns `orders.wanted_tomorrow` 3 and `/admin` shows "Wanted tomorrow" 3 with tomorrow's date as its note.
SC-2 [ADMIN-009 AC-2]: With two orders in status baking, the response has `orders.baking` 2 and "Being made" shows 2.
SC-3 [ADMIN-009 AC-3]: With four orders in status received, the response has `orders.received` 4 and "Waiting to confirm" shows 4.
SC-4 [ADMIN-009 AC-4]: With 10 live and 2 sold-out cakes, the response has `cakes.live` 10, `cakes.sold_out` 2, and "Cakes on sale" shows 10 with the note "2 sold out, hidden". Draft cakes are counted in neither figure.
SC-5 [ADMIN-009 AC-14]: With 130 received orders (120 wanted tomorrow) and 105 live cakes, the response returns 130, 120 and 105 — none capped at 100 — and the page shows those numbers.
SC-6 [ADMIN-009 AC-11]: At 23:30 UTC on 5 June the response has `today` "…-06-06" and `tomorrow` "…-06-07" (Hà Nội days); the browser's clock and zone play no part.
SC-7 [ADMIN-009 b.4]: The response contains exactly `today`, `tomorrow`, `orders{wanted_tomorrow,baking,received}` and `cakes{live,sold_out,draft}`, sends `Cache-Control: no-store`, and any query parameter returns 400 `UNKNOWN_PARAMETER`.
SC-8 [ADMIN-009 Not permitted]: Without a valid session the endpoint answers 401 `UNAUTHENTICATED` ("Please sign in.") and nothing is read; opening `/admin` without a session redirects to sign-in.
SC-9 [ADMIN-009 Empty]: With no orders and no cakes every figure shows 0 and the endpoint returns zeros.

### Figures and links

SC-10 [ADMIN-009 b.1]: `/admin` has the title "Overview" and exactly four figures labelled "Wanted tomorrow", "Being made", "Waiting to confirm", "Cakes on sale", with notes as in Decisions.
SC-11 [ADMIN-009 AC-5]: Pressing "Waiting to confirm" goes to `/admin/orders?status=received`.
SC-12 [ADMIN-009 b.1]: "Wanted tomorrow" links to `/admin/orders?date=<tomorrow>`; "Being made" to `/admin/orders?status=baking`; "Cakes on sale" to `/admin/cakes`.
SC-13 [ADMIN-009 AC-13]: When the overview request fails, the figures area shows a notice with the failure and a "Try again" button; the rest of the page still renders.
SC-14 [ADMIN-009 b.4]: While the overview loads the figures show a skeleton, never a 0.

### "Today and tomorrow" panel

SC-15 [ADMIN-009 AC-6]: With orders for today, tomorrow and later, the panel lists only today's and tomorrow's, ordered by day then time, with the list's columns except "Cakes".
SC-16 [ADMIN-009 AC-7]: Choosing "Today" in the "Day" filter shows only today's orders; "Tomorrow" only tomorrow's.
SC-17 [ADMIN-009 AC-8]: Choosing a status in "Status" (options "Any status", Received, Baking, Delivering, Done) shows only orders in that status.
SC-18 [ADMIN-009 AC-9]: Typing a customer's name (search "Order code, name or phone") shows the matching orders, using the server's `q` matching (code, name ignoring accents, phone digits at 3+ digits).
SC-19 [ADMIN-009 b.2]: "Clear" appears only while a filter or search is set and resets all three.
SC-20 [ADMIN-009 AC-10]: With no orders for today or tomorrow the panel reads "No orders for today or tomorrow yet."
SC-21 [ADMIN-009 AC-12]: Pressing a row opens `/admin/orders/<code>`.
SC-22 [ADMIN-009 AC-14]: With 120 orders for tomorrow the panel is filled by server requests of at most 100 rows each, shows the true total and pages through all of them; the browser never loads all orders to count or filter.
SC-23 [ADMIN-009 AC-13]: When the panel's request fails it shows its own error notice with the failure, while the figures remain.
SC-24 [ADMIN-009 b.3]: "Today" and "tomorrow" in the panel come from the overview response's `today`/`tomorrow`, not the browser's date.

### Waiting badge

SC-25 [ADMIN-010 AC-1]: With four received orders, opening any admin page shows the number 4 as a badge beside "Orders" in the sidebar.
SC-26 [ADMIN-010 AC-2]: With no received orders there is no badge (not "0").
SC-27 [ADMIN-010 AC-3]: With four waiting, moving one to "baking" and saving shows "Saved." and the badge then reads 3 without a page reload.
SC-28 [ADMIN-010 AC-4]: After a customer places an order, opening or navigating to an admin page shows the badge one higher.
SC-29 [ADMIN-010 b.1]: With 130 received orders the badge shows 130 exactly.
SC-30 [ADMIN-010 Upstream failure]: When the count cannot be read the badge is hidden, no error is shown for it, and the page still works.

## Dependencies

- Depends on 'Admin: orders by pick-up day and status changes' (A2 `GET /v1/admin/orders` with `date_from`/`date_to`/`status`/`q`, the order pages, and the saved status change that triggers a badge refresh).
- Depends on 'Owner and admin sign-in' (session middleware, `DashboardLayout` guard, sidebar).
- Reads the `orders` and `products` tables from 'Site data from the database'.
- No external account or key.
