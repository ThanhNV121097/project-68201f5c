# Story — Track an order by code and phone

Module: `orders` · Requirements: ORDERS-007, ORDERS-008, ORDERS-009, ORDERS-010, ORDERS-011

## User story

As a customer who has placed a cash-on-delivery order, I want to look it up with its code and my phone number, so that I can see its status and what I ordered without calling the shop.

## In scope

- Backend: `GET /v1/orders/lookup?code=&phone=` (ORDERS-007), per-IP rate limit of 10 lookups a minute, no caching, one generic 404 body for every failure to match.
- Backend: `GET /v1/orders` and `GET /v1/orders/<id>` answer 401 without an admin session; the lookup has no wildcards (ORDERS-008).
- Frontend `/track` (`Track.tsx`): code and phone form, four-steps explainer, alert line (ORDERS-009).
- Frontend `/track/:code` (`TrackOrder.tsx`): blank wait, not-found, unreachable, phone-asked, just-placed and full order states, status word, step line, cakes, totals, call/Zalo card (ORDERS-010).
- Delete `src/lib/mock/orders.ts`, every import of it and the `mayngot:orders` storage key; add `src/lib/track-an-order.ts` API client (ORDERS-011).
- Phone and the "just placed" flag travel in the router navigation state, never in the address.

## Out of scope

- Creating orders, the code and the first status: story "Place a cash-on-delivery order and track it" (ORDERS-001–006). Its Checkout navigates to `/track/<code>` carrying phone and the new-order flag; this story reads them.
- The owner's order list and status changes, sign-in: stories "Admin: orders by pick-up day and status changes" and "Owner and admin sign-in". Until they merge, Test changes status in the database.
- Cancelling or editing an order online (the shop says: call before 12:00 the day before); customer accounts and order history.
- Any local copy of orders (no storage, no offline cache).
- The admin session middleware itself (data/admin stories); here only the 401 on the public order routes is proven.

## UI scope

Screens: `/track` (default, problem shown) and `/track/:code` (loading blank, default, just placed, phone asked, not found, server unreachable / rate limited). Design components: StatusLine (design system 2.6), dark panel and `--accent-soft` pink panel, tinted card, ContactDock-style call and Zalo buttons. The design draws no loading or unreachable screen: loading is a blank area; unreachable reuses the not-found layout with the "could not reach" sentence (SRS §7 default). Tokens only, no raw colours.

## Acceptance criteria

Backend lookup
- SC-1 [ORDERS-007 AC-1]: Lookup with the right code and phone answers 200 with status, mode, date, slot, lines (cake id and name, size, wish, qty, unit price, line total), subtotal, delivery fee, total and payment `cod`.
- SC-2 [ORDERS-007 AC-2]: Code in lower case with surrounding spaces still answers 200.
- SC-3 [ORDERS-007 AC-3]: Phone "+84 987 654 321" matches an order placed with 0987654321.
- SC-4 [ORDERS-007 AC-4]: Phone "0987 654 321" matches.
- SC-5 [ORDERS-007 AC-14]: A phone with the same last 8 digits but a different prefix matches; fewer than 8 digits never matches.
- SC-6 [ORDERS-007 AC-5]: Right code with a wrong phone answers 404.
- SC-7 [ORDERS-007 AC-6]: Wrong code with the right phone answers 404 with a body byte-identical to SC-6's.
- SC-8 [ORDERS-007 AC-7]: Phone "987" answers the same 404.
- SC-9 [ORDERS-007 AC-8]: A missing phone or code or a malformed value answers the same 404 body.
- SC-10 [ORDERS-007 AC-9]: A 200 body holds no customer name, phone, note or any other order.
- SC-11 [ORDERS-007 AC-10]: A delivery order's body has the district name and street address.
- SC-12 [ORDERS-007 AC-11]: A pickup order's body has no address.
- SC-13 [ORDERS-007 AC-12]: The eleventh lookup in one minute from one IP answers 429.
- SC-14 [ORDERS-007 AC-13]: After the status is changed to "baking" in the database, the next lookup returns "baking" (response not cached).
- SC-15 [ORDERS-008 AC-1, AC-2]: `GET /v1/orders` and `GET /v1/orders/MN-2811-0412` without a session answer 401 with no order data.
- SC-16 [ORDERS-008 AC-3, AC-4]: Lookup with `code=MN-` and `phone=0`, or `code=%`, answers 404.

Track page
- SC-17 [ORDERS-009 AC-1]: `/track` shows "Where is my cake?", "Type the order code from your confirmation and the phone number you ordered with." and "Or call 0901234567" linking `tel:0901234567`.
- SC-18 [ORDERS-009 AC-2]: The form shows "Order code" (placeholder "MN-2811-0412"), "Phone number", "Find my order" with a search icon and the hint "The code starts with MN and is on the page you saw after ordering."
- SC-19 [ORDERS-009 AC-3]: "Every order, four steps" shows four cards "1 / 4" to "4 / 4" named Received, Being made, On its way, Done, each with its sentence from the SRS.
- SC-20 [ORDERS-009 AC-4]: Both fields empty: the browser blocks the send and no lookup is made.
- SC-21 [ORDERS-009 AC-5, AC-6]: Code "mn-2811-0412" and a real phone: the address becomes `/track/MN-2811-0412` and the order shows; the address holds no phone.
- SC-22 [ORDERS-009 AC-7, AC-8]: A wrong phone or a wrong code shows the identical sentence "We could not find an order with that code and phone number. Check both, or call us." on `/track` with no navigation.
- SC-23 [ORDERS-009 AC-9]: Server unreachable shows "We could not reach the shop just now. Please try again, or call us."
- SC-24 [ORDERS-009 AC-10]: A lower-case code shows in capitals as typed.
- SC-25 [ORDERS-009 AC-11]: A 429 shows "Too many tries. Please wait a minute, or call us." on `/track`; the customer stays.

Order page
- SC-26 [ORDERS-010 AC-1]: A delivery order with status "baking" shows "Your cake is" over "Being made", the code, "Delivered on" with the long date and "Between" with the slot.
- SC-27 [ORDERS-010 AC-2]: A pickup order with status "delivering" shows "Ready to collect", "Collect on" and "Collect it from" with the shop address.
- SC-28 [ORDERS-010 AC-3]: A delivery order's card shows "Going to", street address and district, "Cash on delivery", "Pay in cash when the cake arrives." and the total.
- SC-29 [ORDERS-010 AC-4]: For "baking", step line steps 1 and 2 are filled, step 2 is bold, steps 3 and 4 are not filled.
- SC-30 [ORDERS-010 AC-5, AC-6]: Each cake line has a photo linking to `/cakes/<slug>`, "<qty> × <size>" and the wish in quotes; a line without a wish shows no quotes.
- SC-31 [ORDERS-010 AC-7, AC-8]: "Delivery" shows "Free" when the fee is 0; subtotal 500.000 ₫ plus fee 50.000 ₫ shows "To pay on arrival" 550.000 ₫.
- SC-32 [ORDERS-010 AC-9, AC-10]: Arriving from checkout shows the pill "Thank you — your order is in."; opening later via `/track` does not.
- SC-33 [ORDERS-010 AC-11, AC-12]: `/track/<code>` opened without a phone shows the code, "Type the phone number this order was placed with." and "Show my order"; the right phone then shows the order.
- SC-34 [ORDERS-010 AC-13, AC-14]: A wrong phone, or a code that does not exist, shows the same generic not-found sentence as `/track`, never one that names the phone or says the code exists.
- SC-35 [ORDERS-010 AC-15]: A 404 after navigation shows "We cannot find that order", "Check the code in your confirmation, or look it up with your phone number." and "Look up an order" linking `/track`.
- SC-36 [ORDERS-010 AC-16]: Server unreachable shows the not-found layout with "We could not reach the shop just now. Please try again, or call us." and "Look up an order"; a 429 shows the same layout with "Too many tries. Please wait a minute, or call us."
- SC-37 [ORDERS-010 AC-17]: While the answer is pending a blank wait area shows and no order content.
- SC-38 [ORDERS-010 AC-18]: "Something to change? Call or message us before 12:00 the day before." has "Call us" (`tel:0901234567`) and a Zalo button (`https://zalo.me/0901234567`).
- SC-39 [ORDERS-010 AC-19, AC-20]: After the status is changed in the database, a reload shows the new status word; clearing the browser's stored data changes nothing.

Cleanup
- SC-40 [ORDERS-011 AC-1, AC-2, AC-3]: No `mock/orders` import or `mayngot:orders` key remains; an order only in browser storage is not found; an order placed through the API is found from another device.

## Dependencies

- "Site data from the database" (cakes, districts, shop settings, the `orders` table and the seed) must land first; photos and cake slugs come from it.
- "Place a cash-on-delivery order and track it" creates real orders and navigates to `/track/<code>` with phone and new-order flag. Until it merges, Test inserts orders in the database.
- Admin session middleware (sign-in story) for the 401 in SC-15; if it is not yet merged, the routes simply do not exist publicly and answer 401 by default for the collection.
- No external account or key is needed.

## Assumptions

- Loading is a blank area; unreachable reuses the not-found layout (SRS §7).
- The order page never reveals whether a code exists with another phone.
- Phone matches on last 8 digits; the lookup limit is 10 a minute per IP (SRS §7, team's choice).
