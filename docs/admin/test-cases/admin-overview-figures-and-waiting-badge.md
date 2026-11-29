# Test cases — Admin: overview figures and waiting badge

Module: `admin` · Implements ADMIN-009, ADMIN-010 · Story: `docs/admin/stories/admin-overview-figures-and-waiting-badge.md`

Risk level: medium. Read-only counts, but they steer the owner's day and the badge must be exact. The endpoint is new, so cases check what the story states (fields, status codes, headers) and not an invented contract.

Conventions: "signed in" means a valid admin session. Orders and cakes are arranged by database state. Pick-up day is `receive_date`. Tomorrow means the server's `tomorrow` (Asia/Ho_Chi_Minh).

## Overview endpoint

**Scenario**: Wanted tomorrow count
**Given**: Signed in; exactly three orders with pick-up day tomorrow, others on other days.
**When**: `GET /v1/admin/overview`, then open `/admin`.
**Then**: Response 200 with `orders.wanted_tomorrow` = 3. The "Wanted tomorrow" figure shows 3 and its note is tomorrow's date as `dd/MM/yyyy`.
Traces: SC-1 (ADMIN-009 AC-1)
Check: fetch_url

**Scenario**: Wanted tomorrow figure on the page
**Given**: Same state as above.
**When**: Open `/admin`.
**Then**: The "Wanted tomorrow" card shows 3 and the note is tomorrow's date as `dd/MM/yyyy`.
Traces: SC-1 (ADMIN-009 AC-1)
Check: render_url

**Scenario**: Being made count
**Given**: Two orders in status baking.
**When**: `GET /v1/admin/overview`; open `/admin`.
**Then**: `orders.baking` = 2; "Being made" shows 2 with the note "finish and box today".
Traces: SC-2 (ADMIN-009 AC-2)
Check: render_url

**Scenario**: Being made count in the API
**Given**: Two orders in status baking.
**When**: `GET /v1/admin/overview`.
**Then**: `orders.baking` = 2.
Traces: SC-2 (ADMIN-009 AC-2)
Check: fetch_url

**Scenario**: Waiting to confirm count
**Given**: Four orders in status received.
**When**: `GET /v1/admin/overview`; open `/admin`.
**Then**: `orders.received` = 4; "Waiting to confirm" shows 4 with the note "call each customer".
Traces: SC-3 (ADMIN-009 AC-3)
Check: render_url

**Scenario**: Cake counts exclude drafts
**Given**: 10 live cakes, 2 sold-out cakes and 3 draft cakes.
**When**: `GET /v1/admin/overview`; open `/admin`.
**Then**: `cakes.live` = 10, `cakes.sold_out` = 2, `cakes.draft` = 3. "Cakes on sale" shows 10 with the note "2 sold out, hidden"; the draft cakes appear in neither figure.
Traces: SC-4 (ADMIN-009 AC-4)
Check: fetch_url

**Scenario**: Cakes on sale figure on the page
**Given**: Same state as above.
**When**: Open `/admin`.
**Then**: "Cakes on sale" shows 10 and the note reads "2 sold out, hidden".
Traces: SC-4 (ADMIN-009 AC-4)
Check: render_url

**Scenario**: Counts are not capped at 100
**Given**: 130 received orders, of which 120 are wanted tomorrow; 105 live cakes.
**When**: `GET /v1/admin/overview`; open `/admin`.
**Then**: Response has `orders.received` 130, `orders.wanted_tomorrow` 120, `cakes.live` 105. The page shows 130, 120 and 105 (not 100).
Traces: SC-5 (ADMIN-009 AC-14)
Check: fetch_url

**Scenario**: Days follow Hà Nội time
**Given**: The server clock is 23:30 UTC on 5 June (06:30 on 6 June in Hà Nội) — arranged by the test's clock control where available.
**When**: `GET /v1/admin/overview`.
**Then**: `today` is the 6 June date and `tomorrow` the 7 June date (`YYYY-06-06`, `YYYY-06-07`). The browser's zone and clock play no part.
Traces: SC-6 (ADMIN-009 AC-11)
Check: fetch_url

**Scenario**: Response shape, header and unknown parameter
**Given**: Signed in.
**When**: `GET /v1/admin/overview` and then `GET /v1/admin/overview?x=1`.
**Then**: First: 200 whose JSON has exactly the keys `today`, `tomorrow`, `orders` (exactly `wanted_tomorrow`, `baking`, `received`) and `cakes` (exactly `live`, `sold_out`, `draft`), with header `Cache-Control: no-store`. Second: 400 with code `UNKNOWN_PARAMETER`.
Traces: SC-7 (ADMIN-009 b.4)
Check: fetch_url

**Scenario**: No session is refused first
**Given**: No session cookie (and, separately, an expired one).
**When**: `GET /v1/admin/overview`; also `GET /v1/admin/overview?x=1`; then open `/admin` in a browser with no session.
**Then**: Both requests answer 401 with code `UNAUTHENTICATED` and message "Please sign in." (the unknown parameter does not turn it into 400). The browser is redirected to the sign-in page.
Traces: SC-8 (ADMIN-009 Not permitted)
Check: fetch_url

**Scenario**: Redirect to sign-in without a session
**Given**: No session.
**When**: Open `/admin`.
**Then**: The final URL is the sign-in page and no figures are shown.
Traces: SC-8 (ADMIN-009 Not permitted)
Check: interact_page

**Scenario**: Empty shop shows zeros
**Given**: No orders and no cakes.
**When**: `GET /v1/admin/overview`; open `/admin`.
**Then**: All six counts are 0. Each of the four figures shows 0 (not a skeleton, not blank).
Traces: SC-9 (ADMIN-009 Empty)
Check: render_url

**Scenario**: Store failure on the endpoint
**Given**: A query failure is arranged (a renamed `orders` table) while signed in.
**When**: `GET /v1/admin/overview`.
**Then**: 500 with code `INTERNAL` and no counts in the body.
Traces: SC-13 (ADMIN-009 AC-13)
Check: fetch_url

## Figures and links

**Scenario**: Title, four figures and labels
**Given**: Signed in, some data.
**When**: Open `/admin`.
**Then**: The page title is "Overview"; there are exactly four figures labelled "Wanted tomorrow", "Being made", "Waiting to confirm", "Cakes on sale", each a single link with a number, a label and a note as in the story's Decisions.
Traces: SC-10 (ADMIN-009 b.1)
Check: render_url

**Scenario**: Waiting to confirm link
**Given**: Signed in on `/admin`.
**When**: Press "Waiting to confirm".
**Then**: The URL becomes `/admin/orders?status=received`.
Traces: SC-11 (ADMIN-009 AC-5)
Check: interact_page

**Scenario**: Other figure links
**Given**: Signed in; the overview reports `tomorrow` = T.
**When**: Read the `href` of "Wanted tomorrow", "Being made", "Cakes on sale"; press each in turn.
**Then**: They go to `/admin/orders?date=T`, `/admin/orders?status=baking` and `/admin/cakes`.
Traces: SC-12 (ADMIN-009 b.1)
Check: interact_page

**Scenario**: Overview request fails
**Given**: The overview request is made to fail (backend stopped or the table renamed) while the page is open at `/admin`.
**When**: Open `/admin`.
**Then**: The figures area shows one notice with the failure message and a "Try again" button; the page title and the "Today and tomorrow" panel still render. Pressing "Try again" after the failure is cleared shows the figures.
Traces: SC-13 (ADMIN-009 AC-13)
Check: interact_page

**Scenario**: Skeleton while loading
**Given**: Signed in; the overview response is slow (read the DOM early after navigation).
**When**: Open `/admin` and read the figures before the response arrives.
**Then**: Each figure shows a skeleton and no "0" text.
Traces: SC-14 (ADMIN-009 b.4)
Check: interact_page

## "Today and tomorrow" panel

**Scenario**: Panel lists only today and tomorrow
**Given**: Orders for today, tomorrow and a later day.
**When**: Open `/admin`.
**Then**: The panel "Today and tomorrow" lists only today's and tomorrow's orders, ordered by day and then time, showing the order list's columns except "Cakes". Later orders are absent.
Traces: SC-15 (ADMIN-009 AC-6)
Check: render_url

**Scenario**: Day filter
**Given**: Orders for today and tomorrow.
**When**: Choose "Today" in "Day", then "Tomorrow".
**Then**: With "Today" only today's orders are listed; with "Tomorrow" only tomorrow's.
Traces: SC-16 (ADMIN-009 AC-7)
Check: interact_page

**Scenario**: Status filter
**Given**: Orders in received, baking, delivering and done for today/tomorrow.
**When**: Open the "Status" filter; choose "Baking".
**Then**: Options are "Any status", Received, Baking, Delivering, Done. After choosing, only baking orders are listed.
Traces: SC-17 (ADMIN-009 AC-8)
Check: interact_page

**Scenario**: Search by name
**Given**: Orders for two customers with different names, one accented (e.g. "Nguyễn").
**When**: Type that customer's name (without accents) into "Order code, name or phone".
**Then**: Only that customer's orders are listed; a 3-digit-or-longer phone fragment also matches by phone digits.
Traces: SC-18 (ADMIN-009 AC-9)
Check: interact_page

**Scenario**: Clear
**Given**: No filter set on the panel.
**When**: Observe, then set a Day, a Status and a search, then press "Clear".
**Then**: "Clear" is absent with no filter; it appears once any one is set; pressing it resets Day, Status and search and shows the unfiltered rows, and "Clear" disappears.
Traces: SC-19 (ADMIN-009 b.2)
Check: interact_page

**Scenario**: Empty panel
**Given**: No orders for today or tomorrow.
**When**: Open `/admin`.
**Then**: The panel reads "No orders for today or tomorrow yet."
Traces: SC-20 (ADMIN-009 AC-10)
Check: render_url

**Scenario**: Row opens the order
**Given**: An order with code C in the panel.
**When**: Press its row.
**Then**: The URL becomes `/admin/orders/C`.
Traces: SC-21 (ADMIN-009 AC-12)
Check: interact_page

**Scenario**: 120 orders for tomorrow page through server requests
**Given**: 120 orders for tomorrow, none today.
**When**: Open `/admin` and record the requests; go through the pager.
**Then**: Every request to `/v1/admin/orders` has `limit` ≤ 100 (the panel uses 20 per page); the panel shows the true total of 120 and the pager reaches all 120 rows; the browser makes no request that loads every order.
Traces: SC-22 (ADMIN-009 AC-14)
Check: interact_page

**Scenario**: Panel request fails
**Given**: The `GET /v1/admin/orders` request fails (arranged) while the overview works.
**When**: Open `/admin`.
**Then**: The panel shows its own error notice with the failure message; the four figures still show their numbers.
Traces: SC-23 (ADMIN-009 AC-13)
Check: interact_page

**Scenario**: Panel days come from the server
**Given**: The server's today/tomorrow differ from the browser's date (arranged by server clock, or orders set against the server's days).
**When**: Open `/admin` and read the panel's request.
**Then**: The orders request carries `date_from` = overview `today` and `date_to` = overview `tomorrow`; the "Day" filter maps to the same server days.
Traces: SC-24 (ADMIN-009 b.3)
Check: interact_page

## Waiting badge

**Scenario**: Badge shows the waiting count
**Given**: Four received orders.
**When**: Open any admin page (e.g. `/admin/cakes`).
**Then**: The sidebar item "Orders" has a badge reading 4.
Traces: SC-25 (ADMIN-010 AC-1)
Check: render_url

**Scenario**: No badge at zero
**Given**: No received orders.
**When**: Open any admin page.
**Then**: There is no badge element beside "Orders" and "0" is not shown there.
Traces: SC-26 (ADMIN-010 AC-2)
Check: render_url

**Scenario**: Badge refreshes after a saved status change
**Given**: Four received orders; on an order page for one of them.
**When**: Change the status to "baking" and save.
**Then**: "Saved." appears and the badge then reads 3 with no page reload.
Traces: SC-27 (ADMIN-010 AC-3)
Check: interact_page

**Scenario**: New customer order raises the badge
**Given**: Badge reads N on an admin page; a customer then places an order through the public flow.
**When**: Navigate to or reload an admin page.
**Then**: The badge reads N+1.
Traces: SC-28 (ADMIN-010 AC-4)
Check: interact_page

**Scenario**: Badge shows large counts exactly
**Given**: 130 received orders.
**When**: Open any admin page.
**Then**: The badge text is "130" (not "99+").
Traces: SC-29 (ADMIN-010 b.1)
Check: render_url

**Scenario**: Badge hidden when the count fails
**Given**: The overview read fails (arranged) while the rest of the admin works.
**When**: Open an admin page such as `/admin/cakes`.
**Then**: No badge and no error message for it appear; the page content still renders and the sidebar links still work.
Traces: SC-30 (ADMIN-010 Upstream failure)
Check: interact_page

## Not checked here

- Live push or polling of the badge: out of scope by the story; no instrument can wait for an absent update reliably.
- Skeleton timing and animation smoothness: no instrument measures perceived load.
