# SRS — Admin

Module: `admin`
Design: [View the approved design](http://localhost:9402)
Design system: `design/design-system.md`

> Covers four plan items: "Owner and admin sign-in", "Admin: orders by pick-up day and status changes", "Admin: manage cakes, prices by size and kinds", "Admin: delivery districts and customer reviews". The management area has its own look (`[data-dashboard]`: slate neutrals and a blue accent), fixed by the design system.

## 1. Purpose

The owner's side of Mây Ngọt: sign in, see the day's orders and move each through its status, keep the menu (cakes, prices by size, kinds, photos, what is sold out), and keep the delivery districts and customer reviews. Without it the shop cannot take or fill an order, or change a price, without a developer.

## 2. Actors

| Actor | Who they are | What they may do in this module |
|---|---|---|
| Visitor | Anyone not signed in, including every customer | Open the sign-in page; nothing else. Every other page and endpoint of this module refuses them |
| Owner | The account seeded at first start (role `owner`) | Everything in this module |
| Admin | A staff account (role `admin`) | Everything in this module; the two roles differ only in the name shown |

## 3. Scope

**In scope** — by plan title:

- Owner and admin sign-in
- Admin: orders by pick-up day and status changes
- Admin: manage cakes, prices by size and kinds
- Admin: delivery districts and customer reviews

**Out of scope**

- Customer accounts — deliberately not built; customers never sign in.
- Creating further admin accounts, changing a password, "forgot password" — not built; the only account is the one seeded at first start (see §7).
- Placing orders and the customer's lookup — module `orders`.
- Editing the site's words, colours and photographs — the owner does that in the Studio, not here.
- Editing the shop's rules (cut-off, daily limit, message limit, free-delivery figure, slots) and the team and FAQ lists — not in the menu of the approved design.
- Deleting an order — not offered; orders are never deleted.
- Creating or editing an order by hand — orders are made by customers at checkout.
- Reading records for the public site — module `data`.

## 4. Functional requirements

### 4.1 Owner and admin sign-in

**Requirement ADMIN-001 — Accounts, and the first owner**

*As the* owner, *I want* my account to exist from the first start, *so that* I can sign in without anyone registering me.

Behaviour:

1. Accounts hold an email, a password, a name and a role (`owner` or `admin`). A password is stored only as a salted slow hash, never in plain text.
2. On first start, when no account exists, the owner account is created from the secrets `ADMIN_EMAIL` and `ADMIN_PASSWORD` (name from the email's first part). A later start with accounts present creates nothing and changes no password.
3. There is no endpoint or page to register, to list accounts, or to change a password.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | An empty accounts table and both secrets set | The service starts | One account with that email, role `owner`, and a password that is not the plain text |
| AC-2 | One account exists | The service restarts with a different `ADMIN_PASSWORD` | The account count is 1 and the old password still signs in |
| AC-3 | A visitor | Calls any path that would create an account (for example `POST /v1/accounts` or `/v1/register`) | 404; no account is created, because no such endpoint exists |
| AC-4 | The accounts table | It is read | No column holds the plain password |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Missing secret | No account and a secret is not set | The service does not create an account and logs that sign-in is unavailable; the site's public pages still work |

**Data touched**

| Field | Type | Required | Rule |
|---|---|---|---|
| email | text | yes | Unique, compared ignoring case |
| password | hash | yes | Never returned |
| name | text | yes | |
| role | owner / admin | yes | |

**Requirement ADMIN-002 — Sign in, session, sign out**

*As the* owner, *I want* to sign in with my email and password and out again, *so that* only I can open the area.

Behaviour:

1. Sign-in takes an email and a password. When they match an account the service starts a session and answers who signed in (email, name, role) and sets a cookie that is HttpOnly, SameSite=Lax, Secure on https, and valid for 7 days. A session is not extended by use.
2. A wrong email or wrong password both answer 401 with the same sentence, "Email or password is wrong."; the answer never says which.
3. After 5 failed attempts within 15 minutes for the same email, or 20 from the same IP address, further attempts — even with the right password — answer 429 with a `Retry-After` until the 15 minutes pass.
4. Sign-out ends the session at once: the cookie is cleared and the session no longer opens anything.
5. "Who am I" answers the signed-in person, or 401 when there is no valid session.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | The seeded owner | Sign-in with the right email and password | 200 with email, name and role; a cookie that is HttpOnly and SameSite, with a 7-day expiry |
| AC-2 | The same | Sign-in with the right email, wrong password | 401 "Email or password is wrong." |
| AC-3 | The same | Sign-in with an unknown email | 401 with a body identical to AC-2's |
| AC-4 | The same | The email in capitals | 200 |
| AC-5 | Five wrong attempts for one email | A sixth with the right password | 429 with `Retry-After`; no session |
| AC-6 | The lock | 15 minutes pass | The right password signs in |
| AC-7 | A session | "Who am I" is asked | 200 with that person |
| AC-8 | No cookie | "Who am I" is asked | 401 |
| AC-9 | A session | Sign-out, then "Who am I" with the old cookie | 401 |
| AC-10 | A session 7 days and 1 minute old | "Who am I" is asked | 401 |
| AC-11 | Over https | The cookie is read | It carries Secure |
| AC-12 | A body with an empty password | Sign-in | 401 (not 500) |
| AC-13 | 20 failed attempts from one IP address within 15 minutes, spread over different emails so that no email has reached 5 | A 21st attempt from that address, with a right email and password | 429 with `Retry-After`; no session |
| AC-14 | The same IP lock | 15 minutes pass | The right password signs in |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Invalid input | Missing or empty fields | 401 as for a wrong password |
| Throttled | Over the failure limits | 429 (AC-5) |
| Boundary | Fifth failure / sixth attempt | Fifth answers 401; sixth 429 |
| Upstream failure | Database down | 5xx generic; no session started |

**Requirement ADMIN-003 — Every write and every private read needs a session**

*As the* owner, *I want* every change and every private read to need my sign-in, *so that* nobody else can change the shop or read customers.

Behaviour:

1. Every endpoint that creates, changes or deletes a record (cakes, kinds, districts, reviews, order status, photo upload) and every private read (orders list and order, the admin order desk, the overview, hidden cakes) answers 401 without a valid session. A shared check applies it, so a new endpoint cannot skip it.
2. The check accepts the session cookie only; a browser from another site cannot make a change with the owner's cookie (SameSite).
3. Every write and every private read of this module lives under the path prefix `/v1/admin/` (for example `POST /v1/admin/products`, `PATCH /v1/admin/orders/<code>`, `GET /v1/admin/orders`, `GET /v1/admin/overview`). The public read API of module `data` (`/v1/<collection>`) stays read-only for everybody: it answers 405 to a write at its own paths, signed in or not (DATA-007).

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | No session | `POST`, `PUT`, `DELETE` on each admin endpoint | Each answers 401 and changes nothing |
| AC-2 | No session | `GET` of the admin orders list, an order, the overview | 401 and no data |
| AC-3 | A session | The same calls | Not 401 |
| AC-4 | A signed-out cookie | Any admin call | 401 |
| AC-5 | A session | `GET /v1/products` | Includes sold-out and draft cakes |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Not permitted | No or ended session | 401 (AC-1, AC-4) |

**Requirement ADMIN-004 — The sign-in page**

*As the* owner, *I want* a sign-in page, *so that* I can open my area.

Behaviour:

1. `/admin/sign-in` shows the logo, the heading "Welcome back", the line "Sign in to see today's orders and change the cakes.", three check-marked points ("Orders by the day they are wanted, and their status", "Every cake with its price for each size", "Mark a cake sold out and it leaves the site"), the form with "Email" (placeholder "you@example.com"), "Password" and the button "Sign in", the line "Only the owner and the shop's staff have an account.", and from 1024px a photograph on a pink tint beside it.
2. Pressing Enter in either field sends the form. On success the browser goes to `/admin`.
3. A blank email shows "An email address is needed" under the email field and nothing is sent.
4. Wrong credentials show "Email or password is wrong." under the form; a locked account shows "Too many tries. Please wait 15 minutes and try again."; a server that cannot be reached shows "We could not reach the shop just now. Please try again."
5. A visitor who already has a session sees "Signed in as <email>." with the link "Continue" to `/admin`.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | `/admin/sign-in` | It is opened | The logo, heading, line, three points, the form, the note and (at 1280px) the photograph show |
| AC-2 | The page | The password field is read | It is a password field (characters hidden) |
| AC-3 | The right email and password | Enter is pressed in the password field | The address becomes `/admin` |
| AC-4 | A blank email | "Sign in" is pressed | "An email address is needed" shows; nothing is sent |
| AC-5 | A wrong password | "Sign in" is pressed | "Email or password is wrong." shows and the page stays |
| AC-6 | The account is locked | "Sign in" is pressed | "Too many tries. Please wait 15 minutes and try again." shows |
| AC-7 | The server is unreachable | "Sign in" is pressed | "We could not reach the shop just now. Please try again." shows |
| AC-8 | Any email, no password, in the old mock | Sign-in is tried | Refused (no mock acceptance remains) |
| AC-9 | A signed-in visitor | `/admin/sign-in` is opened | "Signed in as <email>." and "Continue" show; "Continue" goes to `/admin` |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Invalid input | Blank email | Field error (AC-4) |
| Wrong credentials / throttled / offline | See behaviour 4 | Sentence under the form; the typed email stays |

**Requirement ADMIN-005 — The guard, the session hook and the shell**

*As the* owner, *I want* every `/admin` page to open only when I am signed in and to be able to sign out, *so that* the area is closed to everyone else.

Behaviour:

1. The pages keep reading the session through `useSession`, `signIn` and `signOut`; no page changes. The session comes from the server (who am I), never from what the browser stored; a stored value alone opens nothing.
2. An unauthenticated visit to `/admin`, `/admin/orders`, `/admin/orders/:id`, `/admin/cakes`, `/admin/cakes/:id`, `/admin/kinds`, `/admin/zones` or `/admin/reviews` goes to `/admin/sign-in`. While the server is being asked, the page shows nothing and does not redirect.
3. When any admin call answers 401 (the session ended), the session is cleared and the visitor goes to `/admin/sign-in`.
4. The shell shows the shop's name at the top of the left menu; the groups "Overview" (single link), "Today's work" (Orders, with the waiting badge), "The counter" (Cakes, Kinds), "On the site" (Delivery districts, Reviews); the current place is lit; a button that folds the menu; the page title in a bar; and at the foot of the menu the signed-in name, the role and a button labelled "Sign out".
5. "Sign out" ends the session and goes to `/admin/sign-in`; going back in the browser does not reopen an admin page.
6. The public header's "Sign in" link and the footer's "Shop sign-in" go to `/admin`.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | No session | Each of the eight `/admin…` addresses is opened | Each lands on `/admin/sign-in` |
| AC-2 | A value `{"email":"x@y.z"}` written into the browser's storage under the old session key | `/admin` is opened | The visitor is sent to sign-in |
| AC-3 | The server is slow | `/admin` is opened | The page is empty until the answer; no flash of the dashboard |
| AC-4 | The seeded owner signs in | `/admin` is read | Overview shows; the shell shows the shop's name, the four groups, the name and role at the foot |
| AC-5 | On `/admin/orders` | The menu is read | "Orders" is lit |
| AC-6 | On `/admin/orders/MN-2811-0412` | The menu is read | "Orders" is lit |
| AC-7 | Signed in | "Sign out" is pressed | The address is `/admin/sign-in`; browser back does not show an admin page |
| AC-8 | Signed in, the session is ended on the server | A list is opened | The visitor is sent to `/admin/sign-in` |
| AC-9 | Signed out | An admin API call is made | 401 |
| AC-10 | The menu button | It is pressed | The menu folds and opens |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Not permitted | No session | Redirect to sign-in (AC-1) |
| Expired session | 401 mid-use | Clear and redirect (AC-8) |
| Upstream failure | The "who am I" call cannot reach the server | The visitor is sent to sign-in with its offline sentence available (ADMIN-004 behaviour 4) |

### 4.2 Admin: orders by pick-up day and status changes

**Requirement ADMIN-006 — The orders list for a day**

*As the* owner, *I want* the list of orders for the day they are wanted, *so that* I know what to bake and deliver.

Behaviour:

1. `/admin/orders` has the title "Orders", no Add button, a search box ("Search by code, name or phone"), and the filters "Day" (the days that have orders, in medium form), "Status" ("Received", "Being made", "On its way", "Done") and "How" ("Delivery", "Pickup"); a "Clear filters" action shows when a filter is set.
2. The table has columns "Order", "Day", "Time", "Customer", "Cakes" (the cake lines, secondary), "How", "Total" (right) and "Status" (a badge: "Received" warn, "Done" good, others neutral); "Order", "Day", "Time", "Total" and "Status" sort on click.
3. The default order is by receive day then time slot; 20 rows a page, with "<from>–<to> of <total>" and page numbers.
4. The search finds an order by part of the code or the customer's name, or by at least 3 digits of the phone. Every filter, the search, the sort and the page live in the address, so `/admin/orders?date=2026-12-05&status=baking` is a link. Opening a row goes to `/admin/orders/<code>`.
5. With no match the panel "Nothing matches those filters" with "Clear a filter to see more." and "Clear filters"; with no orders at all "Nothing here yet"; while loading, the table's loading state; when the server fails, a notice with the failure and the way to try again.
6. The server does the filtering, searching, sorting and paging (`GET /v1/admin/orders?date=&status=&mode=&q=&sort=&page=&limit=`, at most 100 rows a request, `total` counting every match). The page never loads all orders to filter them in the browser, so the list is right with any number of orders. The values of the "Day" filter come from the server as the distinct receive days that have orders, not from the rows of one page.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | Orders on three days | `/admin/orders` is opened | Rows ordered by day then time, with the eight column headings |
| AC-2 | The same | "Day" is set to one day | Only that day's orders, and the address has `date=` |
| AC-3 | The same | "Status" is "Being made" | Only orders with that status |
| AC-4 | The same | "How" is "Pickup" | Only pickup orders |
| AC-5 | A day and a status set | "Clear filters" is pressed | All orders show |
| AC-6 | An order of customer "Minh Anh" | "minh" is typed | It is found |
| AC-7 | An order with phone 0912345678 | "345" is typed | It is found; "34" finds by code or name only |
| AC-8 | An order MN-2811-0412 | "0412" is typed | It is found |
| AC-9 | 45 orders | The list is opened | 20 rows, "1–20 of 45", page numbers |
| AC-10 | A row | It is pressed | The address is `/admin/orders/<code>` |
| AC-11 | A filter combination with no match | The list is read | "Nothing matches those filters", "Clear a filter to see more." and "Clear filters" |
| AC-12 | No orders at all | The list is read | "Nothing here yet" |
| AC-13 | The list is loading | It is read | The table's loading state |
| AC-14 | The server fails | The list is read | A notice with the failure message |
| AC-15 | The order list | The "Add" button is looked for | There is none |
| AC-16 | An order with status "received" | Its row is read | The badge reads "Received" |
| AC-17 | "Total" heading pressed | It is read | Rows sort by total; pressed again, reverse |
| AC-18 | 250 orders over six days | The list is opened and page 13 (the last) is pressed | "241–250 of 250"; ten rows; the "Day" filter lists all six days, not only those on the page |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Not permitted | No session | 401 and redirect (ADMIN-005) |
| Empty | No match | AC-11, AC-12 |
| Upstream failure | The server fails | Notice (AC-14) |
| Boundary | Fewer than 3 digits typed | Matched against code and name only |

**Data touched** — reads the order fields: code, date, slot, customer, phone, address, district, note, cake lines, mode, subtotal, delivery fee, total, payment, status, placed time, last status change time.

**Requirement ADMIN-007 — One order, in full**

*As the* baker, *I want* everything about an order on one page, *so that* I can make and deliver it right — above all the wish on each cake.

Behaviour:

1. `/admin/orders/<code>` shows the breadcrumb "Orders" › the code, a summary panel "This order" with "<day in long form> · <slot> · <total>", the four-step status line (third step "Ready to collect" for pickup), and each cake line with name, size, quantity and the wish written on it.
2. Below, the order's fields on tabs: Basics (code, day, time, how, status), Delivery (district, address, customer note), Money (cakes, delivery, total, payment "Cash on delivery", placed time), and the customer's name and phone. Apart from the status (ADMIN-008) they cannot be edited; there is no Delete.
3. An unknown code shows "This record is not here" with "It may have been deleted since the link was made." and "Back to the list".

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | An order with two lines | Its page is opened | "This order", the day/slot/total line, the status line and two lines, each with name, size, quantity and wish |
| AC-2 | A line with wish "Happy birthday Lan" | The line is read | The wish shows in quotes |
| AC-3 | A delivery order | The Delivery tab is read | District, street address and the customer's note |
| AC-4 | The Money tab | It is read | Cakes subtotal, delivery fee, total, "Cash on delivery", the placed time |
| AC-5 | The customer's details | The page is read | The name and the phone show |
| AC-6 | A pickup order | The status line is read | The third step reads "Ready to collect" |
| AC-7 | The page | The delete control is looked for | There is none |
| AC-8 | `/admin/orders/nope` | It is opened | "This record is not here", its line, "Back to the list" |
| AC-9 | The breadcrumb "Orders" | It is pressed | The address is `/admin/orders` and the earlier filters are kept |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Not found | Unknown code | AC-8 |
| Not permitted | No session | 401 and redirect |
| Loading / failure | Slow or failing server | The page shows its blank wait area, then the notice of ADMIN-006 behaviour 5 |

**Requirement ADMIN-008 — Change an order's status**

*As the* owner, *I want* to move an order along, *so that* the customer sees where their cake is.

Behaviour:

1. The order page offers the status as a field of its form ("Status"), as the other record pages do. The four values are: received, baking (shown "Being made"), delivering (shown "On its way", or "Ready to collect" for a pickup order) and done.
2. The server accepts a change of an order's status to **any** of the four valid values, forward or back, in one request, with no step order and no separate "move back" action: `PATCH /v1/admin/orders/<code>` with `status` set to the new value. The owner may correct a slip (for example "done" pressed by mistake) in the same way. The change is stored with the time it was made. A value that is not one of the four is refused with 422 and the order is unchanged. Setting the status it already has is accepted and changes nothing (the change time is not moved).
3. Concurrency: last write wins. When two admins change the same order at nearly the same moment, both requests are accepted, the stored status is the one written last, and each admin sees the stored status on the next load of the page.
4. A saved change shows the notice "Saved." and the status line updates; a refused or failed change shows a notice with the reason and leaves the status as it was.
5. The customer's lookup (module `orders`) shows the new status on its next load.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | An order "received" | Its status is set to "baking" from the form and saved | Status "baking"; "Saved."; the status line has two steps filled |
| AC-2 | "baking", a delivery order | Its status is set to "delivering", then to "done" | Each request is accepted; the status line reads "On its way", then "Done" |
| AC-3 | "baking", a pickup order | Its status is set to "delivering" | Accepted; the third step reads "Ready to collect" |
| AC-4 | "received" | Its status is set directly to "done" | 200; status "done"; no 409 |
| AC-5 | "baking" | Its status is set back to "received" | 200; status "received" |
| AC-6 | "done" | Its status is set to "baking" | 200; status "baking" |
| AC-7 | "baking" | Its status is set to "baking" again | 200; status unchanged and the change time is not moved |
| AC-8 | "done" | The form is read | The Status field still offers all four values |
| AC-9 | A change | The order is read | It carries the time of the change |
| AC-10 | The owner moved the order to "baking" | The customer looks it up with code and phone | The lookup shows "baking" |
| AC-11 | No session | A status change is sent | 401 |
| AC-12 | An unknown order | A status change is sent | 404 |
| AC-13 | A status "shipped" | It is sent | 422 |
| AC-14 | An order "received"; one admin sets "baking" and another sets "delivering" in two requests that overlap | Both are sent | Both answer 200; the stored status is the value of the request the server applied last; a later read shows that one and the change time of that write |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Invalid input | Unknown status | 422 (AC-13) |
| Conflict | Two admins at once | Last write wins; no 409 (AC-14) |
| Not permitted | No session | 401 (AC-11) |
| Upstream failure | Server down | A notice; the status unchanged |

**Data touched**

| Field | Type | Required | Rule |
|---|---|---|---|
| status | received / baking / delivering / done | yes | Any of the four may be set at any time; anything else is 422 |
| status changed at | timestamp | yes | Set at every change |

**Requirement ADMIN-009 — Overview: the first screen**

*As the* owner, *I want* the day's counts on opening, *so that* I see at once what is waiting.

Behaviour:

1. `/admin` has the title "Overview" and four figures, each opening its list: "Wanted tomorrow" (orders whose day is tomorrow, with tomorrow's date as its note) → `/admin/orders?date=<tomorrow>`; "Being made" (status baking, "finish and box today") → `/admin/orders?status=baking`; "Waiting to confirm" (status received, "call each customer") → `/admin/orders?status=received`; "Cakes on sale" (live cakes, with "<n> sold out, hidden") → `/admin/cakes`.
2. Under them the panel "Today and tomorrow" lists the orders of today and tomorrow (same columns as the list except "Cakes"), ordered by day then time, with a search ("Order code, name or phone"), a "Day" filter ("Today", "Tomorrow") and a "Status" filter ("Any status", then the four statuses), and "Clear" when a filter is set. With none: "No orders for today or tomorrow yet." Opening a row goes to the order.
3. "Today" and "tomorrow" are the days in Hà Nội's time zone (UTC+7), not the browser's.
4. The three order figures and the panel's rows are computed by the server (`GET /v1/admin/overview` for the figures; `GET /v1/admin/orders?date=&status=` for the panel's rows, at most 100 a request), never by loading all orders into the browser and counting there. The figure for "Cakes on sale" and its "sold out, hidden" note are likewise server counts of the cakes by status. The figures stay right with more than 100 orders or more than 100 cakes.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | Three orders for tomorrow | `/admin` is opened | "Wanted tomorrow" shows 3 with tomorrow's date |
| AC-2 | Two "baking" orders | The figure is read | "Being made" shows 2 |
| AC-3 | Four "received" orders | The figure is read | "Waiting to confirm" shows 4 |
| AC-4 | 10 live and 2 sold-out cakes | The figure is read | "Cakes on sale" 10 and "2 sold out, hidden" |
| AC-5 | The figure "Waiting to confirm" | It is pressed | The address is `/admin/orders?status=received` |
| AC-6 | Orders for today, tomorrow and later | The panel is read | Only today's and tomorrow's, by day then time |
| AC-7 | The panel | "Today" is chosen | Only today's |
| AC-8 | The panel | "Received" is chosen | Only received orders |
| AC-9 | The panel | A customer's name is typed | Orders matching it |
| AC-10 | No orders for today or tomorrow | The panel is read | "No orders for today or tomorrow yet." |
| AC-11 | 23:30 UTC on 5 June (06:30 on 6 June in Hà Nội) | "Today" is read | It is 6 June |
| AC-12 | A row | It is pressed | `/admin/orders/<code>` opens |
| AC-13 | The server fails | `/admin` is read | A notice with the failure |
| AC-14 | 130 "received" orders, 120 of them wanted tomorrow, and 105 live cakes | `/admin` is opened | "Waiting to confirm" shows 130, "Wanted tomorrow" shows 120 and "Cakes on sale" shows 105 (none is capped at 100); the panel lists tomorrow's orders over several pages of at most 100 |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Empty | No orders | Figures show 0 and AC-10 |
| Not permitted | No session | Redirect to sign-in |
| Upstream failure | Server down | AC-13 |

**Requirement ADMIN-010 — The waiting badge in the menu**

*As the* owner, *I want* the number of orders waiting beside "Orders" in the menu, *so that* I notice new orders on every page.

Behaviour:

1. The count of orders with status "received" shows as a badge beside "Orders" on every admin page, and no badge when it is 0. It is the server's count (the `received` figure of `GET /v1/admin/overview`), read each time an admin page opens or an order's status is saved, and is exact above 100 orders.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | Four "received" orders | Any admin page is opened | The badge shows 4 |
| AC-2 | None | The menu is read | No badge |
| AC-3 | Four waiting | One is moved to "baking" and the list is shown | The badge shows 3 |
| AC-4 | A customer places an order | An admin page is opened | The badge is one higher |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Upstream failure | The count cannot be read | No badge; the page still works |

### 4.3 Admin: manage cakes, prices by size and kinds

**Requirement ADMIN-011 — The cakes list**

*As the* owner, *I want* every cake with its three prices and status in one table, *so that* I can find one and hide it quickly.

Behaviour:

1. `/admin/cakes` has the title "Cakes", an "Add" button, a search box ("Search cakes", searching name, taste line, description and layers), the filters "Status" ("On sale", "Sold out", "Draft") and "Kind" (each kind), and "Clear filters" when set.
2. The table has a small photo column and "Cake", "Kind", "Small", "Medium", "Large" (a dash when the size is not made), "Status" (badge: "On sale" good, "Sold out" bad, "Draft" neutral); "Cake", "Kind", "Small" and "Status" sort; 20 a page with "<from>–<to> of <total>".
3. Each row opens `/admin/cakes/<id>`. Its row menu offers "Edit" (a dialog with the form), and "Delete" (behind the question "Delete <name>?"). The list has no quick "Mark sold out" action: the owner hides a cake, or puts it back, by setting the "On the counter" field in the edit dialog or on the cake's page (ADMIN-012) and saving, which shows "Saved.".
4. All three statuses are listed here, including the ones hidden from the public. The empty states are those of ADMIN-006 behaviour 5 ("Nothing here yet" with "Add").

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | 15 cakes | `/admin/cakes` is opened | All 15 are listed whatever their status, with the columns above |
| AC-2 | A cake with no large price | Its row is read | "Large" shows "—" |
| AC-3 | The page | "Status" is "Sold out" | Only sold-out cakes |
| AC-4 | The page | "Kind" is "Mousse" | Only mousse cakes |
| AC-5 | The page | "mango" is typed | Cakes with it in name, taste line, description or layers |
| AC-6 | A cake on sale | "On the counter" is set to "Sold out — hidden" in its edit dialog and saved | "Saved."; its badge reads "Sold out"; the public `/cakes` no longer lists it |
| AC-7 | A sold-out cake | "On the counter" is set to "On sale" and saved | "Saved."; its badge reads "On sale"; the public `/cakes` lists it again |
| AC-8 | A row | "Delete" is pressed | The question "Delete <name>?" shows; "Cancel" keeps the cake |
| AC-9 | A row | It is pressed | `/admin/cakes/<id>` opens |
| AC-10 | "Add" | It is pressed | A dialog "Add to cakes" with the form opens |
| AC-11 | A sort on "Small" | The heading is pressed | Rows sort by the small price |
| AC-12 | The server fails | The page is read | A notice with the failure |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Not permitted | No session | 401 and redirect |
| Upstream failure | Saving the "On the counter" field fails | A notice with the reason; the badge unchanged |
| Conflict | Two admins change the same cake | The last save wins; each sees the other's change after reloading |

**Requirement ADMIN-012 — Add and edit a cake**

*As the* owner, *I want* a form for a cake with its prices by size, *so that* I keep the menu true.

Behaviour:

1. `/admin/cakes/<id>` and the add dialog show the form in four tabs from the schema. **Basics:** "Photograph", "Name" (required), "Kind" (required, chosen from the kinds), "On the counter" (On sale, Sold out — hidden, Draft; hint "Sold out and Draft are hidden from the site."), "One line under the name", "Lead with it", "Cake of the month", "Description". **Prices by size:** "Price — small (16 cm, or box of 6)" (required), "Price — medium (20 cm, or box of 12)", "Price — large (24 cm, or box of 20)" (hint "Leave empty when this cake is not made in this size."). **Details:** "What is inside, top to bottom", "Contains", "How to keep it", "Rating", "Number of ratings". **More pictures:** "A second picture", "A detail".
2. Saving checks on the server: name 1–120 characters; kind exists; the small price is a whole number of VND from 1 to 99.999.999; the medium and large prices, when given, the same; status one of the three. A size left empty is not offered to customers and not orderable.
3. Saving shows "Saved." and the change is on the site at once: the cake page, the counter, and the home page show the new name and prices. A refused field shows its sentence under the field and nothing is saved; other failures show a notice.
4. Only one cake is "Cake of the month": setting it on one clears it from the others.
5. A cake is created with an id made from its name (lower case, no accents, hyphens); a name that would make an id already taken gets a numeric suffix.
6. "Delete" on the page asks "Delete <name>?"; deleting a cake that has orders or reviews is refused with "<name> is in orders or reviews and cannot be deleted. Mark it sold out instead." A cake with neither is removed and the page goes back to the list.
7. An unknown id shows "This record is not here", "It may have been deleted since the link was made." and "Back to the list".

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | `/admin/cakes/strawberry-red-velvet` | It is opened | The four tabs "Basics", "Prices by size", "Details", "More pictures" with the fields and hints above |
| AC-2 | The add dialog | A name, a kind and a small price 280.000 and a medium price 380.000 are saved | The cake exists with two prices and no large price |
| AC-3 | The new cake, status "On sale" | The public `/cakes/<id>` is opened | Two size chips show with those prices |
| AC-4 | A cake's small price changed from 280.000 to 300.000 | The public page is read | The cake page, the counter card ("from") and the home card show 300.000 ₫ |
| AC-5 | The same cake is in a bag | The bag is opened | The line shows 300.000 ₫ (the current price) |
| AC-6 | The name emptied | "Save changes" is pressed | A sentence under "Name"; nothing saved |
| AC-7 | The small price emptied | "Save changes" is pressed | A sentence under the small price |
| AC-8 | Small price "abc", or 0, or 100000000 | It is saved | A sentence under the field |
| AC-9 | A saved cake | The notice is read | "Saved." |
| AC-10 | Cake A is of the month | Cake B is saved as of the month | Only B is marked |
| AC-11 | "Name" with 120 / 121 characters | It is saved | Accepted / refused |
| AC-12 | Status "Draft" | It is saved | The cake is absent from the public counter, home and its own page |
| AC-13 | A cake with orders | "Delete" is confirmed | The refusal sentence shows; the cake remains |
| AC-14 | A new cake with no orders or reviews | "Delete" is confirmed | It is gone and the list shows |
| AC-15 | `/admin/cakes/nope` | It is opened | "This record is not here" with "Back to the list" |
| AC-16 | A name "Bánh Dâu" | It is saved | The id is `banh-dau` |
| AC-17 | No session | A write is sent | 401 |
| AC-18 | The server cannot be reached | "Save changes" is pressed | A notice with the failure; the typed values stay |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Invalid input | See behaviour 2 | Field sentence, nothing saved |
| Not found | Unknown id | AC-15 |
| Not permitted | No session | 401 |
| Conflict | Two admins save the same cake | The last save wins |
| Upstream failure | Server down | AC-18; no partial write |

**Data touched** — the cake fields of `schema.json`: image, name, category, status, price, price_m, price_l, fact, deal, month, description, layers, allergens, keeps, rating, review_count, image_back, image_detail.

**Requirement ADMIN-013 — Photographs**

*As the* owner, *I want* to upload a cake's photographs, *so that* the site shows them.

Behaviour:

1. Each of "Photograph", "A second picture" and "A detail" takes an uploaded image of type JPEG, PNG or WebP, at most 5 MB. The picture is stored by the shop and served from the shop's own address; the form shows it.
2. A file of another type or over 5 MB is refused with a sentence naming the limit ("Use a JPEG, PNG or WebP picture of at most 5 MB."); nothing is stored.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | A 1 MB JPEG | It is chosen as "Photograph" and the cake saved | The cake page shows that picture |
| AC-2 | A 5 MB PNG | It is chosen | Accepted |
| AC-3 | A file of 5 MB + 1 byte | It is chosen | "Use a JPEG, PNG or WebP picture of at most 5 MB." |
| AC-4 | A PDF | It is chosen | The same sentence |
| AC-5 | No session | An upload is sent | 401 |
| AC-6 | A picture stored | Its address is opened by a visitor | The picture is served |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Invalid input | Wrong type or size | AC-3, AC-4 |
| Not permitted | No session | 401 |

**Requirement ADMIN-014 — Hidden cakes cannot be seen or bought**

*As the* owner, *I want* a sold-out or draft cake to vanish from the shop and not be orderable, *so that* no customer orders what I cannot bake.

Behaviour:

1. A cake whose status is "Sold out" or "Draft" is absent from the public counter, the home page, "More" rows, the cake's own page (which shows "That cake is not on the counter any more.") and cannot be put in a placed order: the order service refuses it (module `orders` ORDERS-004).
2. A cake put back on sale returns at once.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | A cake is hidden (sold out) | The public `/cakes` and `/` are read | It is on neither |
| AC-2 | The same | `/cakes/<id>` is opened | "That cake is not on the counter any more." |
| AC-3 | The same, already in a bag | The order is placed | Refused naming the cake |
| AC-4 | The same | It is put back on sale | It shows again on `/cakes` and can be ordered |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Not permitted | A visitor asks for the hidden cake | 404 (module `data`) |

**Requirement ADMIN-015 — Kinds**

*As the* owner, *I want* to keep the kinds of cake with the names of their sizes, *so that* a mousse is "16 cm" and choux are "Box of 6".

Behaviour:

1. `/admin/kinds` has the title "Kinds", "Add", a search box ("Search kinds"), and a table of the schema's fields (picture, name, one line, sizes, serves) with page numbers; the row menu offers "Edit" and "Delete".
2. The form has "Picture", "Name" (required), "One line about it", "Sizes, small to large" and "How many each size serves" (lists). A new kind's id is made from its name.
3. Deleting a kind that still has cakes is refused with "<n> cakes still use <name>. Move or delete them first." and the kind stays. A kind with no cakes is deleted after "Delete <name>?" is confirmed.
4. Saving shows the changed names on the site (cake chips, cake page size labels, footer list).

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | Three kinds | `/admin/kinds` is opened | Three rows with their sizes and serves |
| AC-2 | The page | "Add" is pressed and "Cupcakes" with sizes "Box of 4" saved | The kind exists with id `cupcakes` |
| AC-3 | A kind with cakes | "Delete" is confirmed | The refusal sentence with the count shows; the kind remains |
| AC-4 | A kind with no cakes | "Delete" is confirmed | It is removed |
| AC-5 | The name emptied | It is saved | A sentence under "Name"; nothing saved |
| AC-6 | A kind's size labels changed | The cake page of one of its cakes is read | The chips show the new labels |
| AC-7 | The page | "Nothing here yet" | Not shown while kinds exist |
| AC-8 | No session | A write is sent | 401 |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Conflict | A kind with cakes | Refused (AC-3) |
| Invalid input | Blank name | AC-5 |
| Not permitted | No session | 401 |

### 4.4 Admin: delivery districts and customer reviews

**Requirement ADMIN-016 — Delivery districts**

*As the* owner, *I want* to keep the districts, fees and road times, *so that* checkout charges what I set.

Behaviour:

1. `/admin/zones` has the title "Delivery districts", "Add", a search box ("Search districts") and a table with "District", "Delivery fee" and "Time on the road"; the row menu offers "Edit" and "Delete".
2. The form has "District" (required, 1–80 characters, unique ignoring case and accents), "Delivery fee" (a whole number of VND from 0 to 9.999.999) and "Time on the road".
3. A change of a fee applies to orders placed afterwards; orders already placed keep their fee. The checkout list and the contact page table show the saved value.
4. Deleting a district that existing orders use is refused with "<name> is used by <n> orders and cannot be deleted."; an unused district is deleted after confirmation.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | Twelve districts | `/admin/zones` is opened | Twelve rows with the three columns |
| AC-2 | Hà Đông at 50.000 | The fee is saved as 55.000 | The checkout list shows "Hà Đông — 55.000 ₫" and the contact table 55.000 ₫ |
| AC-3 | An order for Hà Đông placed before the change | It is read | Its fee is still 50.000 |
| AC-4 | A new order for Hà Đông placed after the change | It is read | Its fee is 55.000 |
| AC-5 | A district used by orders | "Delete" is confirmed | The refusal sentence with the count; the district remains |
| AC-6 | A district no order uses | "Delete" is confirmed | It is removed from every list |
| AC-7 | A name that exists | It is saved as a new district | A sentence under "District"; nothing saved |
| AC-8 | A negative or non-numeric fee | It is saved | A sentence under "Delivery fee" |
| AC-9 | The name emptied | It is saved | A sentence under "District" |
| AC-10 | No session | A write is sent | 401 |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Conflict | District in use | Refused (AC-5) |
| Invalid input | Blank, duplicate, bad fee | AC-7–9 |
| Not permitted | No session | 401 |
| Boundary | Fee 0 / 9.999.999 / 10.000.000 | Accepted / accepted / refused |

**Requirement ADMIN-017 — Customer reviews**

*As the* owner, *I want* to keep the reviews the site shows, *so that* customers see real words.

Behaviour:

1. `/admin/reviews` has the title "Reviews", "Add", a search box ("Search reviews") and a table of the schema's fields (first name, stars, date, cake, size, words); the row menu offers "Edit" and "Delete" (after "Delete <name>?").
2. The form has "First name" (required, 1–60 characters), "Stars" (a whole number 1 to 5), "Date" (`YYYY-MM-DD`), "Cake" (chosen from the cakes), "Size bought" and "What they said" (up to 1000 characters).
3. A saved review shows on the cake's own page (its six most recent), on "Our story" (the six most recent of all) and, if it is one of the three the home page picked, on the home page. Saving a review does not change a cake's own rating figures, which are set on the cake.
4. Deleting removes it everywhere.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | Reviews exist | `/admin/reviews` is opened | A table with first name, stars, date, cake, size, words |
| AC-2 | A new review with today's date for a cake | It is saved | `/about` shows it among the six most recent |
| AC-3 | The same | That cake's page is opened | It shows under "What people said" |
| AC-4 | A review dated before the six most recent | It is saved | It is not on `/about`; it is on the cake's page if among that cake's six latest |
| AC-5 | Stars 0 or 6 | It is saved | A sentence under "Stars" |
| AC-6 | A blank first name | It is saved | A sentence under "First name" |
| AC-7 | A date "5 June" | It is saved | A sentence under "Date" |
| AC-8 | A review | "Delete" is confirmed | It is gone from `/about` |
| AC-9 | A review saved | The cake's rating figure is read | Unchanged |
| AC-10 | No session | A write is sent | 401 |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Invalid input | Blank name, bad stars, bad date | AC-5–7 |
| Not permitted | No session | 401 |
| Boundary | Words 1000 / 1001 characters | Accepted / refused |

## 5. Screens

Every management page is drawn inside the shell of ADMIN-005. Lists draw: default, loading (the table's loading state), empty. Record pages draw: default, saved notice, record not found.

| Screen | Section in the design | Functions it serves | States that must exist |
|---|---|---|---|
| Sign in `/admin/sign-in` | Logo, heading, points, form, photograph | ADMIN-002, ADMIN-004 | default, field error, signed-in ("Signed in as … Continue"); wrong-credentials, throttled and unreachable sentences are specified by the plan story and shown under the form (see §7) |
| Overview `/admin` | Four figures and "Today and tomorrow" panel | ADMIN-009, ADMIN-010 | default, panel empty |
| Orders `/admin/orders` | List page | ADMIN-006 | default, loading, empty ("Nothing here yet"), no match ("Nothing matches those filters") |
| Order `/admin/orders/:id` | Record page with "This order" panel | ADMIN-007, ADMIN-008 | default, saved notice, record not found |
| Cakes `/admin/cakes` | List page with row menu | ADMIN-011 | default, loading, empty, no match, add dialog, delete question |
| Cake `/admin/cakes/:id` | Record page with four tabs | ADMIN-012, ADMIN-013 | default, saved notice, field errors, delete question, record not found |
| Kinds `/admin/kinds` | List page | ADMIN-015 | default, loading, empty, add/edit dialog, delete question |
| Delivery districts `/admin/zones` | List page | ADMIN-016 | default, loading, empty, add/edit dialog, delete question |
| Reviews `/admin/reviews` | List page | ADMIN-017 | default, loading, empty, add/edit dialog, delete question |

## 6. Non-functional requirements

| Area | Requirement |
|---|---|
| Security | Session cookie HttpOnly, SameSite=Lax, 7-day life; 5 failed sign-ins per email or 20 per IP in 15 minutes lock sign-in for the rest of the 15 minutes; the answer for an unknown email and a wrong password is byte-identical |
| Security | Passwords are stored only as a salted slow hash; no endpoint returns a hash |
| Privacy | Customer name, phone, address and note are visible only to signed-in accounts |
| Performance | The orders list for one day (up to 100 orders) answers within 500 ms at p95, 50 sequential requests with the seeded data |
| Storage | Photographs: JPEG, PNG or WebP, at most 5 MB each |
| Localisation | Management words are as in `content.json` and the management components (English); money in VND with a dot as thousands separator; days in Hà Nội's time zone |
| Accessibility | The sign-out button has the label "Sign out"; the menu is a navigation named "Sections"; the current page is marked `aria-current`; fields have labels |
| Responsive | The menu is a sheet from the left on a phone and folds with one button |

## 7. Dependencies and assumptions

- **Depends on:** `data` (the collections, the visibility rules, the hooks); `orders` (orders, the codes and the lookup that shows the status); secrets `ADMIN_EMAIL` and `ADMIN_PASSWORD` supplied by the owner in the console.
- **Assumption (accepted for the owner):** there is exactly one account, the seeded owner; there is no way to add staff accounts or reset a password in this build. A forgotten password needs a developer to change the stored value.
- **Assumption (accepted for the owner):** owner and admin can do the same things; the role is only shown.
- **Assumption (accepted for the owner):** a pickup order passes through the third status shown as "Ready to collect" (the design's status line); the plan text says the third step is delivery only, the design wins. The status may be set to any of the four values at any time (forward or back); the team chose this over a forced step order so a slip can be corrected from the same field, and the owner may ask for one-step-at-a-time later.
- **Assumption (accepted for the owner):** a cake in orders or reviews cannot be deleted, only hidden, so history stays whole; deleting a kind or a district that is in use is refused.
- **Assumption (accepted for the owner):** only one cake can be "Cake of the month".
- **Assumption (accepted for the owner):** limits not set by the owner — 7-day session, 5 failures per 15 minutes for one email and 20 per 15 minutes for one IP address, 5 MB photos, field lengths — are the team's choice.
- **Assumption:** the bag shows each cake's current price: lines are priced from the cake's record when shown, so an edited price reaches the bag, the drawer and the checkout summary; the order total is always the server's (module `orders`).
- **Assumption:** new management sentences needed because the design has none: "Email or password is wrong.", "Too many tries. Please wait 15 minutes and try again.", "We could not reach the shop just now. Please try again.", "Use a JPEG, PNG or WebP picture of at most 5 MB.", and the deletion refusals above.
- **Assumption:** the management lists' failure is a notice using the management area's existing notice style; the design draws none.

| Open question | Proposed default | Who decides |
|---|---|---|
| The approved design draws no error screen for the management pages or the sign-in's failed states | A notice for the failure on lists and record pages; sentences under the sign-in form | Stakeholder |
| Does the owner want to add staff accounts or change the password from the site? | Not in this build | Stakeholder |

## 8. Traceability

| Plan item | Requirement ids | Test cases |
|---|---|---|
| Owner and admin sign-in | ADMIN-001, ADMIN-002, ADMIN-003, ADMIN-004, ADMIN-005 | `test-cases/owner-and-admin-sign-in.md` |
| Admin: orders by pick-up day and status changes | ADMIN-006, ADMIN-007, ADMIN-008, ADMIN-009, ADMIN-010 | `test-cases/admin-orders-by-pick-up-day-and-status-changes.md` |
| Admin: manage cakes, prices by size and kinds | ADMIN-011, ADMIN-012, ADMIN-013, ADMIN-014, ADMIN-015 | `test-cases/admin-manage-cakes-prices-by-size-and-kinds.md` |
| Admin: delivery districts and customer reviews | ADMIN-016, ADMIN-017 | `test-cases/admin-delivery-districts-and-customer-reviews.md` |
