# Story — Place a cash-on-delivery order and track it

Module: `orders` · Plan item: "Place a cash-on-delivery order and track it" · Requirements: ORDERS-001 to ORDERS-006 (SRS `docs/orders/SRS.md`)

## User story

As a **customer** (anyone on the public site, no account), I want to write the wish for each cake, choose the day and time slot, choose delivery or pickup, and place the order to pay in cash on arrival, so that the baker prepares exactly what I asked for and I get an order code.

## Scope note

This story owns the PLACING half only: `/checkout` and `POST /v1/orders`. The lookup (`GET /v1/orders/lookup`), `/track`, `/track/:code` and the deletion of `src/lib/mock/orders.ts` belong to the story "Track an order by code and phone" (ORDERS-007 to ORDERS-011), which depends on this one. This story must NOT edit `Track.tsx` or `TrackOrder.tsx`.

## In scope

- `/checkout` page wired to the API: summary with wishes, step "Which day and time", step "How it reaches you", step "Where to deliver" (delivery only), step "Who it is for", payment block, "What happens next", "Place order", empty-bag screen, alert line.
- `POST /v1/orders`: server-side validation, server-side pricing, order code `MN-DDMM-NNNN`, status `received`, payment `cod`, honeypot `website`, rate limit 5 per 10 minutes per IP, day-limit check that is safe under concurrent orders.
- Persisting order and its lines (cake, size, wish, quantity, unit price, line total) with the prices and fee at the time of placing.
- After success: bag emptied, navigation to `/track/<code>` carrying the phone and the "just placed" flag in navigation state (not in the address); copy to the owner's inbox through the existing `sendEnquiry` (failure never affects the order).

## Out of scope

- Lookup endpoint, `/track`, `/track/:code`, deleting `src/lib/mock/orders.ts` (story "Track an order by code and phone"). Until that lands, `/track/:code` still reads the design's mock; this story only navigates there.
- `GET /v1/orders` public refusal (ORDERS-008) is verified in the tracking story; the `data` story owns the 401 behaviour.
- Owner's order list, status changes, sidebar badge (module `admin`).
- Online card payment, online cancel/edit, customer accounts and history (deliberately not built).
- The cake page's wish box and the bag (module `site`).
- Email or SMS to the customer.

## UI scope

Screen `/checkout` only, in these states: default (delivery chosen, steps 1–4), pickup chosen (steps 1–3), problem shown (alert line), submitting (button disabled), empty bag. No redesign; existing components and tokens only. No new screens.

## Acceptance criteria

### Wish per cake (ORDERS-001)
- SC-1 [ORDERS-001 AC-1]: A bag line with a wish shows in the summary the photo, name, "20 cm · “<wish>”", "1 × <price>" and the line total.
- SC-2 [ORDERS-001 AC-2]: A line with no wish shows the size only, with no quotes.
- SC-3 [ORDERS-001 AC-3, AC-7]: A placed order stores per line the cake, size, exact wish and quantity; two lines of the same cake with different wishes are stored as two lines.
- SC-4 [ORDERS-001 AC-4, AC-6]: A wish of exactly 30 characters, including one of 30 Vietnamese characters with diacritics, is accepted.
- SC-5 [ORDERS-001 AC-5]: A wish of 31 characters sent directly is refused with a message naming the limit 30; no order is stored; the checkout shows that sentence and keeps the bag.

### Day and time (ORDERS-002)
- SC-6 [ORDERS-002 AC-1, AC-2]: Before 18:00 Hà Nội time the line "The earliest day for a new order is" names tomorrow and the date field cannot go earlier; from 18:00 it names the day after tomorrow.
- SC-7 [ORDERS-002 AC-3]: The "Time" list offers the five shop slots, the first chosen.
- SC-8 [ORDERS-002 AC-4]: An order dated today (or any earlier day) sent directly is refused with an earliest-day message; nothing stored.
- SC-9 [ORDERS-002 AC-5]: An order dated the earliest day is accepted.
- SC-10 [ORDERS-002 AC-6]: With 38 cakes already taken, an order of 2 cakes for that day is accepted (40 of 40).
- SC-11 [ORDERS-002 AC-7]: With 40 cakes taken, any order for that day is refused and the checkout shows "That day is full. Please choose another day or call us."
- SC-12 [ORDERS-002 AC-8]: With 39 cakes taken, two one-cake orders placed at the same moment: exactly one is accepted, the other refused with the full-day sentence and no partial order.
- SC-13 [ORDERS-002 AC-9]: A slot outside the shop's slots sent directly is refused.
- SC-14 [ORDERS-002 AC-10]: With the day field emptied, "Place order" shows "Choose a day from the earliest one shown." and sends nothing.
- SC-15 [ORDERS-002 stale page]: A checkout opened before the cut-off and submitted after it is judged by the server at the moment of placing and refused with the earliest-day message.

### Delivery or pickup (ORDERS-003)
- SC-16 [ORDERS-003 AC-1]: On opening, "Deliver it" is chosen, steps are numbered 1 to 4 and "Where to deliver" shows.
- SC-17 [ORDERS-003 AC-2]: Pressing "Collect it" removes "Where to deliver", numbers steps 1 to 3 and shows the shop address on the card.
- SC-18 [ORDERS-003 AC-7]: The district list has one entry per district as "<name> — <fee>".
- SC-19 [ORDERS-003 AC-3, AC-4]: Delivery with no district, or a district and a blank address, shows "Choose the district and write the street address." and sends nothing.
- SC-20 [ORDERS-003 AC-5]: A delivery order sent directly without a district is refused; nothing stored. An address of 200 characters is accepted, 201 refused.
- SC-21 [ORDERS-003 AC-6]: A pickup order is accepted with no district or address and delivery fee 0.

### Server pricing (ORDERS-004)
- SC-22 [ORDERS-004 AC-1, AC-6]: A client unit price of 1 and a client total of 1 are ignored; the stored unit price and totals are the server's.
- SC-23 [ORDERS-004 AC-2]: Subtotal 500.000 ₫ delivered to Hà Đông (50.000 ₫) stores fee 50.000 ₫ and total 550.000 ₫.
- SC-24 [ORDERS-004 AC-3, AC-4]: Subtotal 700.000 ₫ gives delivery fee 0; subtotal 699.999 ₫ is charged the district's fee.
- SC-25 [ORDERS-004 AC-5]: A pickup order has delivery fee 0.
- SC-26 [ORDERS-004 AC-7]: A sold-out or draft cake in the order refuses the whole order with "<name> is no longer available"; nothing stored; the bag is kept so the line can be removed.
- SC-27 [ORDERS-004 AC-8]: A size the cake is not made in (no price) is refused.
- SC-28 [ORDERS-004 AC-9]: An order with no lines, quantity 0 or quantity 11 is refused.
- SC-29 [ORDERS-004 AC-10]: After a district's fee or a cake's price changes, an earlier order keeps its stored prices, fee and total.
- SC-30 [ORDERS-004 AC-11, AC-12, AC-13]: The summary's "Delivery" shows "Choose a district" (delivery, none chosen), "Free" (pickup or at/above 700.000 ₫), else the district's fee; "Total" is the sum.
- SC-31 [ORDERS-004 AC-14, AC-15]: Every order is stored with `payment` "cod"; a client `payment` "card" is refused or ignored.

### Who it is for and placing (ORDERS-005)
- SC-32 [ORDERS-005 AC-1]: `/checkout` shows the heading "When and where" with its lead sentence, the step legends, "Your order", "Payment" with "Cash on delivery" chosen, "What happens next" and "Place order".
- SC-33 [ORDERS-005 AC-2, AC-3]: A blank name shows "Please write the name we should ask for."; a phone under 9 digits shows "Please give a phone number we can call."; nothing is sent.
- SC-34 [ORDERS-005 AC-4, AC-5]: A valid delivery order opens `/track/<code>`, the bag is empty, and the address bar holds no phone number.
- SC-35 [ORDERS-005 AC-6, AC-14, AC-15]: The stored row holds name, phone, note, lines, day, slot, `payment` "cod", status "received"; a phone typed "090 123 4567" is accepted. (Test reads the database until the admin stories merge.)
- SC-36 [ORDERS-005 AC-7, AC-8]: The owner's inbox receives a copy with code, lines, day, time, how, address and total; if the copy fails the order stands and the customer reaches the order page.
- SC-37 [ORDERS-005 AC-9]: A filled `website` field sent directly returns 400 and nothing is stored.
- SC-38 [ORDERS-005 AC-10]: The sixth order from one address within 10 minutes returns 429, nothing stored, and the alert shows the server's sentence.
- SC-39 [ORDERS-005 AC-11, AC-12]: With the server unreachable the alert reads "The order could not be placed. Please try again, or call us." and the bag and typed answers remain; a double press stores one order.
- SC-40 [ORDERS-005 AC-13]: An empty bag shows the empty-bag screen, not the form.

### Code and first status (ORDERS-006)
- SC-41 [ORDERS-006 AC-1, AC-4]: A new order's code matches `^MN-DDMM-\d{4}$` for the Hà Nội placing day and its status is "received".
- SC-42 [ORDERS-006 AC-2, AC-3, AC-5]: Codes are unique (200 orders in a day, two simultaneous orders); a client-sent code or status is ignored.

## Dependencies

- Depends on "Site data from the database": shop rules (`message_limit`, `daily_limit`, cut-off, slots, `free_delivery_from`), districts, cakes and prices, and the `orders` tables.
- Feeds "Track an order by code and phone", which depends on this story.
- Name and phone limits: name 1–100, phone 9–15 digits, note at most 500 characters. Boundaries are covered by test cases under SC-33 and SC-35.
- Owner's-inbox copy uses the existing `sendEnquiry` (Agent Team site service); no new key.

## Assumptions

- The day limit counts cakes (sum of quantities) over orders of every status; the cut-off is 18:00 Hà Nội time.
- The 40-criterion guideline is met by grouping boundaries inside criteria (42 numbered, each testable).
