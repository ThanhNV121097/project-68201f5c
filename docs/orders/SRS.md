# SRS — Orders

Module: `orders`
Design: [View the approved design](http://localhost:9402)
Design system: `design/design-system.md`

> Covers two plan items: "Place a cash-on-delivery order and track it" (the PLACING half: pages `/checkout`, with the wish written on each cake and the day chosen) and "Track an order by code and phone" (pages `/track` and `/track/:code`). The owner's desk for these orders is in module `admin`.

## 1. Purpose

A customer chooses the cakes, writes the wish for each one, picks the day and hour to receive them, chooses delivery or pickup, and places the order to pay in cash on arrival. The shop's server prices it and issues a code; the customer then looks the order up with that code and their phone number to see its status. Without this the shop takes no orders.

## 2. Actors

| Actor | Who they are | What they may do in this module |
|---|---|---|
| Customer | Anyone on the public site; no account | Place an order; look up one order with its code and the phone it was placed with |
| Bot | Automated sender | Nothing: refused by the hidden field and rate limits |
| Admin | The owner or staff (module `admin`) | Read and work orders in `admin`; not through the customer's lookup |

## 3. Scope

**In scope** — by plan title:

- Place a cash-on-delivery order and track it (placing: wish per cake, receive day and time, delivery or pickup, server pricing, code)
- Track an order by code and phone

**Out of scope**

- The owner's list of orders, status changes and the sidebar badge — module `admin`.
- Reading the `orders` collection through the public data API — module `data` refuses it.
- Online card payment — deliberately not built; payment is always cash on delivery.
- Cancelling or editing an order online — the shop's rule is to call; the order page says "Call or message us before 12:00 the day before."
- Customer accounts and order history — deliberately not built.
- The cake page's wish box and the bag — module `site`.

## 4. Functional requirements

### 4.1 Place a cash-on-delivery order and track it

**Requirement ORDERS-001 — The wish on each cake**

*As a* customer, *I want* the wish I wrote for each cake to travel with the order, *so that* the baker writes it on the cake.

Behaviour:

1. The checkout's "Your order" summary lists each cake line with its photo, name, size, the wish in quotes when there is one, "<qty> × <unit price>" and the line total.
2. Placing the order stores, per cake line: the cake, the size, the wish and the quantity. A wish may be empty. A wish is at most the shop's `message_limit` letters (30 today).
3. The server refuses an order with a wish longer than the limit and says so with a message naming the limit. The check counts characters, so Vietnamese letters with diacritics count as one each.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | A bag line "Strawberry red velvet", 20 cm, wish "Happy birthday Lan", quantity 1 | `/checkout` is opened | The summary line shows the name, "20 cm · “Happy birthday Lan”", "1 × <price>" and the line total |
| AC-2 | A line with no wish | `/checkout` is opened | The line shows the size only, with no quotes |
| AC-3 | An order with wish "Chúc mừng sinh nhật Lan" | It is placed, then the stored order is read | The line carries exactly that wish. *Until ADMIN-002 and ADMIN-007 are merged, Test reads the stored order line in the database or through the lookup of ORDERS-007, which returns the wish; once they are, it is read as an admin too.* |
| AC-4 | A wish of exactly 30 characters | The order is placed | Accepted |
| AC-5 | A wish of 31 characters sent directly to the API | The order is placed | Refused with a message that names the limit 30; no order is stored |
| AC-6 | A wish of 30 Vietnamese characters with diacritics | The order is placed | Accepted |
| AC-7 | Two lines of the same cake with different wishes | The order is placed | Two lines, each with its own wish |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Boundary | Wish at the limit / one over | Accepted / refused naming the limit (AC-4, AC-5) |
| Invalid input | The server refuses | The checkout shows the server's sentence in its alert line; the bag is kept |

**Data touched**

| Field | Type | Required | Rule |
|---|---|---|---|
| line.cake | text | yes | An existing cake that is on sale |
| line.size | text | yes | Small, medium or large (16 / 20 / 24 cm, or box of 6 / 12 / 20); a size with no price is refused |
| line.wish | text | no | ≤ `shop.message_limit` characters |
| line.qty | whole number | yes | 1 to 10 |

**Requirement ORDERS-002 — The day and the hour**

*As a* customer, *I want* to choose the day I receive the cake and a time slot, *so that* it is ready when I need it.

Behaviour:

1. Step "Which day and time" offers "Day" (a date field that cannot go before the earliest day) and "Time" (a list of the shop's slots: 09:00–11:00, 11:00–13:00, 14:00–16:00, 16:00–18:00, 18:00–20:00; the first is chosen at first), and the line "The earliest day for a new order is <date>".
2. The earliest day is tomorrow when the order is placed before the shop's cut-off (18:00, Hà Nội time) and the day after tomorrow after it.
3. The server refuses a date earlier than the earliest day, and a date for which the cakes already taken plus this order's cakes would exceed `daily_limit` (40 cakes a day). The count is of cakes (sum of quantities) in all orders for that day, whatever their status.
4. The server refuses a slot that is not one of the shop's slots.
5. Two orders placed at the same moment cannot together exceed the day's limit: if only one fits, one is accepted and the other refused.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | `/checkout` at 10:00 on 10 June | The step is read | "The earliest day for a new order is" names 11 June and the date field cannot go before it |
| AC-2 | `/checkout` at 19:00 on 10 June | The step is read | The earliest day is 12 June |
| AC-3 | `/checkout` | The time list is opened | Five slots from the shop, the first chosen |
| AC-4 | An order dated today sent to the API | It is placed | Refused with a message about the earliest day; nothing stored |
| AC-5 | An order dated the earliest day | It is placed | Accepted |
| AC-6 | 38 cakes already taken for 12 June | An order of 2 cakes for 12 June | Accepted (40 of 40) |
| AC-7 | 40 cakes already taken for 12 June | Any order for 12 June | Refused; the checkout shows "That day is full. Please choose another day or call us." |
| AC-8 | 39 cakes taken for a day | Two one-cake orders are placed at once for that day | Exactly one is accepted |
| AC-9 | A slot "07:00–08:00" sent directly | It is placed | Refused |
| AC-10 | The day field emptied | "Place order" is pressed | "Choose a day from the earliest one shown." shows; nothing is sent |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Boundary | Date = earliest day / the day before | Accepted / refused |
| Conflict | Last place for a day taken by someone else first | The later order is refused with the "That day is full" sentence; no partial order |
| Stale page | The checkout was opened before the cut-off and submitted after it | The server applies the rule at the moment of placing and refuses with the earliest-day message |

**Data touched**

| Field | Type | Required | Rule |
|---|---|---|---|
| date | date (YYYY-MM-DD) | yes | ≥ earliest day; day not over `daily_limit` cakes |
| slot | text | yes | One of `shop.slots` |

**Requirement ORDERS-003 — Delivery or pickup**

*As a* customer, *I want* to choose delivery to my district or pickup at the shop, *so that* I get the cake the way I can.

Behaviour:

1. Step "How it reaches you" shows two cards: "Deliver it" ("Inner districts of Hà Nội, in the time you choose") and "Collect it" ("Free, from the counter at" the shop address 12 Ngõ Huế, Hai Bà Trưng, Hà Nội). One is chosen at a time; delivery is chosen first.
2. With delivery chosen, step "Where to deliver" shows "District" (the shop's districts with their fees, "<name> — <fee>") and "Street address". With pickup chosen this step is not shown.
3. The server requires, for delivery, a district that exists and a street address of 1–200 characters; for pickup it ignores any district and address.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | `/checkout` | It is opened | "Deliver it" is chosen, the steps are numbered 1 to 4 and "Where to deliver" shows |
| AC-2 | `/checkout` | "Collect it" is pressed | "Where to deliver" is gone, the steps are numbered 1 to 3 and the shop address shows on the card |
| AC-3 | Delivery, no district | "Place order" is pressed | "Choose the district and write the street address." shows; nothing is sent |
| AC-4 | Delivery, a district but a blank address | "Place order" is pressed | The same sentence shows |
| AC-5 | A delivery order without a district sent directly | It is placed | Refused; nothing stored |
| AC-6 | A pickup order | It is placed | Accepted with no district or address, the delivery fee 0 |
| AC-7 | The district list | It is opened | One entry per district as "<name> — <fee>" |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Invalid input | Missing district or address for delivery | Alert line (AC-3, AC-4); server refuses the same (AC-5) |
| Boundary | Address of 200 / 201 characters | Accepted / refused |

**Requirement ORDERS-004 — The server prices the order**

*As the* owner, *I want* the server to compute every price, *so that* no customer can change what they pay.

Behaviour:

1. For each line the server takes the unit price from the cake's current price for the chosen size; the line total is price × quantity; the subtotal is the sum. Prices sent by the browser are ignored.
2. The delivery fee is the chosen district's current fee; it is 0 for pickup, and 0 when the subtotal is at least `free_delivery_from` (700.000 ₫). The total is subtotal + delivery fee.
3. The order keeps the prices and fee it was placed at; a later change of a price or a district's fee does not change it.
4. Only cakes whose status is on sale and sizes the cake is made in can be ordered; otherwise the server refuses the whole order with a sentence naming the cake ("<name> is no longer available").
5. At least one line; at most 10 per line quantity; payment is always cash on delivery.
6. The checkout summary shows the same arithmetic: "Cakes" subtotal; "Delivery" as "Free" for pickup, "Choose a district" until one is chosen, "Free" at or above the free-delivery figure, else the fee; "Total" in large type.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | A line sent with price 1 for a 400.000 ₫ cake | The order is placed | The stored unit price is 400.000 ₫ |
| AC-2 | Subtotal 500.000 ₫, delivery to Hà Đông (50.000 ₫) | The order is placed | Delivery fee 50.000 ₫, total 550.000 ₫ |
| AC-3 | Subtotal 700.000 ₫, delivery to Hà Đông | The order is placed | Delivery fee 0, total 700.000 ₫ |
| AC-4 | Subtotal 699.999 ₫, delivery | The order is placed | The district's fee is charged |
| AC-5 | A pickup order | It is placed | Delivery fee 0 |
| AC-6 | A client total of 1 sent with the lines | The order is placed | The stored total is the server's |
| AC-7 | A cake that is sold out or draft | It is in the order | The order is refused naming the cake; nothing is stored |
| AC-8 | A cake with no large price | Size large is sent | Refused |
| AC-9 | An order with no lines, or quantity 11, or quantity 0 | It is placed | Refused |
| AC-10 | A district's fee changed after an order | The earlier order is read | Its fee and total are unchanged |
| AC-11 | `/checkout`, delivery, no district | The summary is read | "Delivery" shows "Choose a district" |
| AC-12 | `/checkout`, pickup | The summary is read | "Delivery" shows "Free" |
| AC-13 | `/checkout`, delivery, district chosen, subtotal below 700.000 ₫ | The summary is read | "Delivery" shows the district's fee and "Total" is the sum |
| AC-14 | Any order | It is read | `payment` is "cod" |
| AC-15 | `payment` "card" sent directly | The order is placed | Refused or ignored; stored as "cod" |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Boundary | Subtotal at the free-delivery figure | Free delivery (AC-3) |
| Not permitted | A cake hidden after it was added to the bag | Refused (AC-7); the bag is kept so the customer can remove the line |

**Requirement ORDERS-005 — Who it is for, payment, and placing the order**

*As a* customer, *I want* to give my name and phone and place the order, *so that* the shop can call me and I get a code.

Behaviour:

1. The page has the heading "When and where" (with its line "Tell us how the cake reaches you and who to call. You pay in cash when it arrives."), the step "Who it is for" with "Your name", "Phone number" and "Anything we should know (optional)", the payment block "Payment" with one chosen option "Cash on delivery — Pay the driver when the cake arrives, or at the counter when you collect it.", the box "What happens next — We call to confirm within the hour, between 8:00 and 20:00. Your order code opens a page that shows where the cake is.", and the button "Place order".
2. Before sending, the page checks: a name (else "Please write the name we should ask for."), a phone of at least 9 digits (else "Please give a phone number we can call."); and the day and the delivery fields (ORDERS-002, 003). The first failing check shows in an alert line above the button and nothing is sent.
3. The server requires a name of 1–100 characters, a phone of 9–15 digits, a note of at most 500 characters, and a hidden field `website` that is empty; a filled `website` is refused with a 400 and nothing stored.
4. The server limits order creation to 5 orders per 10 minutes from one IP address; above that it answers 429 with a message and stores nothing.
5. While the order is sent the button is disabled, so one press makes one order.
6. On success: the bag is emptied, the customer is taken to `/track/<code>` with the phone they gave and the fact that the order is new carried in the navigation (not in the address), and a copy goes to the owner's inbox (Agent Team) with the code, the lines, the day, time, how, address and total. If that copy fails, the order stands and the customer sees nothing wrong.
7. On any refusal or failure the bag and the typed answers stay, and the alert line shows the server's sentence, or "The order could not be placed. Please try again, or call us." when the server cannot be reached.
8. An empty bag shows the empty-bag screen (heading "Your bag is empty", the sentence, "Choose a cake", led cakes), not the form.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | `/checkout` with a cake | It is read | Heading "When and where", its lead sentence, the four step legends, the summary heading "Your order", "Payment" with "Cash on delivery" chosen, "What happens next" and the "Place order" button |
| AC-2 | A blank name | "Place order" is pressed | "Please write the name we should ask for." shows; nothing is sent |
| AC-3 | Phone "12345" | "Place order" is pressed | "Please give a phone number we can call." shows |
| AC-4 | A valid delivery order with wish, day and "Minh Anh", "0912345678" | "Place order" is pressed | The page opens `/track/<code>` and the bag is empty |
| AC-5 | The same | The address bar is read | It holds no phone number |
| AC-6 | The same | The stored order is read | name "Minh Anh", phone "0912345678", `payment` "cod", the lines, day, slot, status "received". *Until ADMIN-002 is merged there is no admin session: Test reads the stored row in the database (and the lookup shows the lines, day, slot, `payment` and status); the name and phone are checked in the row. Once it is merged, the same is read as an admin.* |
| AC-7 | The order is accepted | The owner's inbox is read | A message carries the code, the cake lines, the day, the time, how, the address and the total |
| AC-8 | The owner's-inbox copy fails | The order is placed | The order is stored and the customer reaches the order page |
| AC-9 | `website` filled | It is sent directly | 400; no order stored |
| AC-10 | Six orders from one address within 10 minutes | The sixth is placed | 429; no order stored; the alert shows the sentence |
| AC-11 | The server is unreachable | "Place order" is pressed | "The order could not be placed. Please try again, or call us." shows; the bag and the typed answers remain |
| AC-12 | Double press on "Place order" | Both presses happen | One order is stored |
| AC-13 | An empty bag | `/checkout` is opened | The empty-bag screen shows, no form |
| AC-14 | The note "Please ring the bell" | The order is placed | The stored order holds the note. *Until ADMIN-002 and ADMIN-007 are merged Test reads it in the database (the lookup never returns the note); once they are, the admin reads it on the order.* |
| AC-15 | Phone with spaces "090 123 4567" | The order is placed | Accepted; the lookup works with "0901234567" (ORDERS-007) |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Invalid input | Name, phone, day, delivery fields | Alert line, nothing sent (AC-2, AC-3, AC-10 of ORDERS-002) |
| Boundary | Name 100 / 101 characters; note 500 / 501 | Accepted / refused |
| Bot | Hidden `website` filled | 400, nothing stored (AC-9) |
| Rate limit | Over 5 per 10 minutes per IP | 429 (AC-10) |
| Upstream failure | Server or network down | Alert line, bag kept, no partial order (AC-11) |
| Duplicate | Double submit | One order (AC-12) |

**Data touched**

| Field | Type | Required | Rule |
|---|---|---|---|
| code | text | yes | Issued by the server (ORDERS-006) |
| mode | delivery / pickup | yes | |
| customer | text | yes | 1–100 characters; private |
| phone | text | yes | 9–15 digits; private |
| district | district id | delivery only | Existing district |
| address | text | delivery only | 1–200 characters; private |
| note | text | no | ≤ 500 characters; private |
| lines, subtotal, delivery_fee, total | see ORDERS-001, 004 | yes | Server-computed |
| payment | text | yes | Always `cod` |
| status | text | yes | Starts `received` |
| placed | timestamp | yes | When the server accepted it |

**Requirement ORDERS-006 — The order code and the first status**

*As a* customer, *I want* a unique code for my order, *so that* I can find it later.

Behaviour:

1. The server issues the code in the form `MN-DDMM-NNNN`: DDMM the day and month the order is placed (Hà Nội time) and NNNN four digits. Codes are unique; if a code is already taken another is issued.
2. A new order's status is "received".

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | An order placed on 28 November | The code is read | It matches `^MN-2811-\d{4}$` |
| AC-2 | 200 orders placed on one day | Their codes are compared | All different |
| AC-3 | Two orders placed at the same moment | Their codes are compared | Different |
| AC-4 | A new order | Its status is read | "received" |
| AC-5 | The client sends a code or a status | The order is placed | They are ignored; the server's are stored |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Conflict | The drawn code is taken | Another is drawn; the customer never sees an error |

### 4.2 Track an order by code and phone

**Requirement ORDERS-007 — Look up one order by code and phone**

*As a* customer, *I want* to see my order's status with its code and my phone, *so that* I know where my cake is.

Behaviour:

1. `GET /v1/orders/lookup?code=&phone=` answers one order only when both match. The code is compared ignoring case and surrounding spaces. The phone is compared on its last 8 digits, ignoring spaces, dashes, dots, brackets and a leading `+84` or `0`; fewer than 8 digits never match.
2. The answer holds: the code; the status (`received`, `baking`, `delivering` or `done`); the mode (`delivery` or `pickup`); the receive date and time slot; the cake lines (cake id and name, size, the wish, quantity, unit price, line total); the subtotal, delivery fee and total; the payment `cod`; and for delivery the district's name and the street address. It never holds the customer's name, the phone, the note, or any other order.
3. A wrong code, a wrong phone, a missing parameter or a malformed value all answer the same 404 with the same body, so the answer never says which was wrong.
4. The server limits lookups to 10 per minute from one IP address; above that it answers 429.
5. The answer is not cached: after the owner changes the status, the next lookup returns the new one.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | Order MN-2811-0412 placed with phone 0987654321 | Lookup with that code and phone | 200 with that order's status, lines, wishes, date, slot and totals |
| AC-2 | The same | The code is typed in lower case with spaces around it | 200 |
| AC-3 | The same | The phone is "+84 987 654 321" | 200 |
| AC-4 | The same | The phone is "0987 654 321" | 200 |
| AC-5 | The same | Lookup with the right code and a wrong phone | 404 |
| AC-6 | The same | Lookup with a wrong code and the right phone | 404 with a body identical to AC-5's |
| AC-7 | The same | Lookup with the phone "987" (fewer than 8 digits) | 404 |
| AC-8 | The same | Lookup with no phone | 404 identical to AC-5's |
| AC-9 | A 200 answer | Its body is read | No customer name, phone, note or other order's data |
| AC-10 | An order for delivery | The body is read | It has the district's name and the address |
| AC-11 | An order for pickup | The body is read | It has no address |
| AC-12 | Eleven lookups within one minute from one address | The eleventh is made | 429 |
| AC-13 | The order's status becomes "baking" (changed in the database until ADMIN-008 is merged, by the owner after) | The lookup is repeated | `status` is "baking" |
| AC-14 | A phone sharing the last 8 digits with the order but not equal in full (different prefix) | Lookup | 200 (the rule is the last 8 digits; an owner-reversible choice, §7) |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Not found | Wrong code or wrong phone | One generic 404 (AC-5, AC-6) |
| Rate limit | Too many lookups from one IP | 429, so codes cannot be guessed |
| Upstream failure | Database down | 5xx with a generic envelope |

**Requirement ORDERS-008 — No public listing of orders**

*As the* owner, *I want* no stranger to list orders, *so that* customers' names, phones and addresses stay private.

Behaviour:

1. `GET /v1/orders` and `GET /v1/orders/<id>` answer 401 without an admin session (module `data` DATA-007). The only public way to read an order is the lookup of ORDERS-007.
2. The lookup has no wildcard: a code or phone is matched whole.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | Orders exist | `GET /v1/orders` without a session | 401; no order data |
| AC-2 | An order exists | `GET /v1/orders/MN-2811-0412` without a session | 401 |
| AC-3 | Orders exist | Lookup with `code=MN-` and `phone=0` | 404 |
| AC-4 | Orders exist | Lookup with `code=%` | 404 |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Not permitted | Public read of the collection | 401 (AC-1, AC-2) |

**Requirement ORDERS-009 — Track page: the code and phone form**

*As a* customer, *I want* a page where I type my code and phone, *so that* I can open my order.

Behaviour:

1. `/track` shows on a dark panel the heading "Where is my cake?", the line "Type the order code from your confirmation and the phone number you ordered with.", and the link "Or call 0901234567" (`tel:0901234567`).
2. On a pink panel: "Order code" (placeholder "MN-2811-0412", shown in capitals), "Phone number", the button "Find my order" with a search icon, and the hint "The code starts with MN and is on the page you saw after ordering."
3. Both fields are required. On send the page asks the lookup (ORDERS-007). When it finds the order the customer is taken to `/track/<CODE>` with the phone carried in the navigation, not in the address. When it answers 404 the alert line "We could not find an order with that code and phone number. Check both, or call us." shows on this page and the customer stays; the same sentence shows whether the code or the phone was wrong. When the server cannot be reached, the alert line "We could not reach the shop just now. Please try again, or call us." shows.
4. Under the form the heading "Every order, four steps" and four cards numbered "1 / 4" to "4 / 4", each with an icon, its name — "Received", "Being made", "On its way", "Done" — and its sentence: "We have your order and call to confirm it within the hour." / "The sponge is baked and the cake is being finished, message and all." / "Boxed cold and on its way to you, or ready on the counter." / "Delivered or collected. Happy birthday from all of us."

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | `/track` | It is opened | The heading "Where is my cake?", its lead line, "Or call 0901234567" with `tel:0901234567` show |
| AC-2 | `/track` | The form is read | "Order code" with the placeholder "MN-2811-0412", "Phone number", "Find my order" and the hint |
| AC-3 | `/track` | The four steps are read | "Every order, four steps" and four cards "1 / 4"…"4 / 4" with the four names and sentences |
| AC-4 | Both fields empty | "Find my order" is pressed | The browser blocks the send; no lookup |
| AC-5 | Code "mn-2811-0412", phone "0987654321" of a real order | "Find my order" is pressed | The address becomes `/track/MN-2811-0412` and the order page shows |
| AC-6 | The same | The address is read | It holds no phone number |
| AC-7 | Right code, wrong phone | "Find my order" is pressed | The not-found sentence shows on `/track`, no navigation |
| AC-8 | Wrong code, right phone | "Find my order" is pressed | The identical sentence shows |
| AC-9 | The server is unreachable | "Find my order" is pressed | "We could not reach the shop just now. Please try again, or call us." shows |
| AC-10 | Code typed in lower case | It is read | It shows in capitals |
| AC-11 | The lookup answers 429 (eleven lookups within one minute from this address) | "Find my order" is pressed | The alert line "Too many tries. Please wait a minute, or call us." shows on `/track`; the customer stays and no navigation happens |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Not found | No order matches | Alert line, same for either wrong value (AC-7, AC-8) |
| Rate limit | Lookup answers 429 | The alert line shows "Too many tries. Please wait a minute, or call us." |
| Upstream failure / offline | Network or server down | AC-9 |

**Requirement ORDERS-010 — Order page: status and what was ordered**

*As a* customer, *I want* my order's status and contents on one page, *so that* I know where the cake is and what I ordered.

Behaviour:

1. `/track/<code>` asks the lookup with the code and the phone carried from checkout or from `/track`. While the answer is on its way a blank wait area shows. A 404 shows the screen "We cannot find that order" with the line "Check the code in your confirmation, or look it up with your phone number." and the button "Look up an order" (to `/track`).
2. When the page is opened with a code only (a link, a reload that lost the phone), it shows a small panel with the code, the question "Type the phone number this order was placed with.", a phone field and "Show my order". A phone that does not match shows the same sentence as `/track` ("We could not find an order with that code and phone number. Check both, or call us.") so the page never reveals whether the code exists.
3. With the order, the page shows in order: when the customer has just placed it, the pill "Thank you — your order is in."; on a dark card the heading "Your cake is" over the status word — "Received", "Being made", "On its way", "Done", and for a pickup order the third is "Ready to collect" — with "Order" and the code, "Delivered on" (or "Collect on" for pickup) and the date in long form, and "Between" with the slot.
4. Beside it a tinted card: for delivery "Going to" and the street address with the district; for pickup "Collect it from" and the shop address; "Cash on delivery" with "Pay in cash when the cake arrives." and the total in large type.
5. A four-step line shows the steps reached filled and the current one in bold ("Order progress").
6. "Your cakes": each line with a photo linking to the cake page, the name, "<qty> × <size>" and the wish in quotes; then "Cakes" subtotal, "Delivery" (the fee, or "Free" when 0) and "To pay on arrival" with the total.
7. A card "Something to change? Call or message us before 12:00 the day before." with a "Call us" button (`tel:0901234567`) and a round Zalo button (`https://zalo.me/0901234567`).
8. When the server cannot be reached the screen of point 1's not-found layout shows with the line "We could not reach the shop just now. Please try again, or call us." in its place and the button "Look up an order"; nothing is drawn from a stored copy.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | An order for delivery with status "baking" | Its page is opened with the right phone | The heading "Your cake is" over "Being made", the code, "Delivered on" with the date and "Between" with the slot |
| AC-2 | A pickup order with status "delivering" | Its page is opened | The status word is "Ready to collect" and the card says "Collect on" and "Collect it from" with the shop address |
| AC-3 | A delivery order | The card is read | "Going to", the street address and district, "Cash on delivery", "Pay in cash when the cake arrives." and the total |
| AC-4 | Status "baking" | The step line is read | Steps 1 and 2 are filled, step 2's word is bold, steps 3 and 4 are not filled |
| AC-5 | An order with a line "Strawberry red velvet", "20 cm", wish "Happy birthday Lan", quantity 2 | "Your cakes" is read | The photo links to `/cakes/strawberry-red-velvet`; "2 × 20 cm" and “Happy birthday Lan” show |
| AC-6 | A line with no wish | It is read | No quotes line |
| AC-7 | Fee 0 | The totals are read | "Delivery" shows "Free" |
| AC-8 | Subtotal 500.000 ₫, fee 50.000 ₫ | The totals are read | "To pay on arrival" shows 550.000 ₫ |
| AC-9 | Just placed at checkout | The page is read | "Thank you — your order is in." shows |
| AC-10 | Opened later by `/track` | The page is read | The thank-you pill is absent |
| AC-11 | `/track/MN-2811-0412` opened with no phone | The page is read | The code, the question "Type the phone number this order was placed with." and "Show my order" show |
| AC-12 | The same | The right phone is typed and "Show my order" pressed | The order shows |
| AC-13 | The same | A wrong phone is typed | The not-found sentence of `/track` shows, not a sentence that names the phone |
| AC-14 | The same | A code that does not exist and any phone | The same sentence as AC-13 |
| AC-15 | The lookup answers 404 after navigation | The page is read | "We cannot find that order", its line and "Look up an order" |
| AC-16 | The server is unreachable | The page is read | The sentence "We could not reach the shop just now. Please try again, or call us." and "Look up an order" show |
| AC-17 | The answer is pending | The page is read | A blank wait area, no order content |
| AC-18 | The card "Something to change?" | The buttons are read | "Call us" is `tel:0901234567`; the Zalo button is `https://zalo.me/0901234567` |
| AC-19 | The order's status is changed to "baking" | The page is reloaded | The new status word shows. *Until ADMIN-008 is merged there is no admin desk: Test changes the status in the database. Once it is, the owner changes it in `admin`.* |
| AC-20 | The order page | The browser's stored data is cleared | The page works the same (no local copy is used) |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Not found | Lookup 404 | AC-15 |
| Not permitted | Code without a matching phone | AC-13, AC-14: generic sentence |
| Rate limit | Lookup 429 | The "could not reach" layout with "Too many tries. Please wait a minute, or call us." |
| Upstream failure / offline | Server down | AC-16 |

**Requirement ORDERS-011 — The design's mock order book is gone**

*As the* team, *I want* the browser-only order book removed, *so that* no page shows an order the server does not have.

Behaviour:

1. `src/lib/mock/orders.ts` is deleted and no file imports it; `/checkout`, `/track` and `/track/:code` read and write only the API.
2. An order placed in a browser before this change is not shown.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | The change is merged | The source is searched | No `mock/orders` import and no `mayngot:orders` storage key remain |
| AC-2 | An order only in the browser's storage | Its code and phone are looked up | Not found |
| AC-3 | An order placed through the API | It is looked up on another device | Found |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| — | — | Not applicable: a deletion with no runtime failure of its own |

## 5. Screens

| Screen | Section in the design | Functions it serves | States that must exist |
|---|---|---|---|
| Check out `/checkout` | Steps 1–4 at the left, "Your order" summary at the right | ORDERS-001–006 | default (delivery chosen), pickup chosen (step "Where to deliver" absent), problem shown (alert line), empty bag |
| Track an order `/track` | Dark question panel, pink form panel, four steps | ORDERS-009 | default, problem shown (alert line) |
| Order status `/track/:code` | Status card, delivery card, step line, cakes, "Something to change?" | ORDERS-010 | default, just placed (thank-you pill), phone asked (code only), not found; loading (blank wait) and server unreachable are specified by the plan story and drawn on the not-found layout / blank (see §7) |

## 6. Non-functional requirements

| Area | Requirement |
|---|---|
| Performance | Placing an order and the lookup each answer within 1 s at p95, 50 sequential requests on the deployed host with the seeded data |
| Concurrency | Two simultaneous orders for the last free place of a day: one accepted (ORDERS-002 AC-8) |
| Security | Order creation limited to 5 per 10 minutes per IP; lookup 10 per minute per IP; the lookup's answers for a wrong code and a wrong phone are byte-identical |
| Privacy | Name, phone, address and note are stored for fulfilling the order; readable by signed-in admins only; never in the lookup answer except the delivery address of the order the caller proved |
| Localisation | Times are Hà Nội time (UTC+7); dates are `YYYY-MM-DD` in storage and long form for `vi-VN` on screen; prices in VND |
| Accessibility | Mode cards and the payment option are radio groups; the alert line has role "alert"; labels name every field |

## 7. Dependencies and assumptions

- **Depends on:** `data` (shop rules, districts, cakes, the `orders` table the seed creates); `admin` sign-in for reading orders and the status changes that the lookup shows; Agent Team's site service for the owner's copy.
- **Assumption (accepted for the owner):** the day's limit counts **cakes** (sum of quantities), not orders, because the shop's setting is "Cakes taken per day". Orders of every status count.
- **Assumption (accepted for the owner):** after the 18:00 cut-off the earliest day is the day after tomorrow, as the approved design computes it.
- **Assumption (accepted for the owner):** pickup orders pass through the same four statuses as delivery; the third is shown as "Ready to collect", as the approved design draws it. (The plan text says the third step is delivery only; the design wins.)
- **Assumption (accepted for the owner):** the order page never says that a code exists with another phone; the design's sentence "That is not the phone number this order was placed with." is replaced by the generic not-found sentence.
- **Assumption (accepted for the owner):** a phone is matched on its last 8 digits only (ORDERS-007), so that "0901234567", "+84 901 234 567" and "090 123 4567" all work. The cost: a different phone that happens to share the last 8 digits with the order's phone, together with the right code, opens the order. The code is the main secret and lookups are limited to 10 a minute per IP, so the team judged this acceptable. If the owner wants the whole number to match, it is a one-line change to the rule.
- **Addition beyond the brief (accepted for the owner):** every placed order also sends a copy to the owner's Agent Team inbox (ORDERS-005 behaviour 6). The brief names that inbox only for the message form. It is not needed for the shop to work (the order stands if the copy fails) and the owner may ask for it to be removed.
- **Assumption:** criteria that need an admin session or the admin desk (ORDERS-001 AC-3, ORDERS-005 AC-6 and AC-14, ORDERS-007 AC-13, ORDERS-010 AC-19) are verified against the stored data until ADMIN-002 / ADMIN-007 / ADMIN-008 are merged, because sign-in and the admin desk are later plan items; each criterion says what Test checks until then.
- **Assumption (accepted for the owner):** limits not set by the owner — name 100, address 200, note 500 characters, 5 orders per 10 minutes and 10 lookups per minute per IP — are the team's choice.
- **Assumption:** new customer-facing sentences are needed because the design has none: "The order could not be placed. Please try again, or call us.", "We could not reach the shop just now. Please try again, or call us.", "Too many tries. Please wait a minute, or call us.", and refusal sentences from the server in English ("<name> is no longer available", the earliest-day sentence, the wish-limit sentence).
- **Assumption:** until the tracking story merges, the pages `/track` and `/track/:code` still read the design's mock; placing an order navigates to `/track/<code>` with the phone in the navigation.

| Open question | Proposed default | Who decides |
|---|---|---|
| The design draws no loading or "server unreachable" screen for the order page; the plan story asks for loading / not-found / error / offline states | Blank wait area while loading; the not-found layout with the "could not reach" sentence when unreachable | Stakeholder |
| Should a customer be able to cancel online? | No: call before 12:00 the day before | Stakeholder |

## 8. Traceability

| Plan item | Requirement ids | Test cases |
|---|---|---|
| Place a cash-on-delivery order and track it | ORDERS-001, ORDERS-002, ORDERS-003, ORDERS-004, ORDERS-005, ORDERS-006 | `test-cases/place-a-cash-on-delivery-order-and-track-it.md` |
| Track an order by code and phone | ORDERS-007, ORDERS-008, ORDERS-009, ORDERS-010, ORDERS-011 | `test-cases/track-an-order-by-code-and-phone.md` |
