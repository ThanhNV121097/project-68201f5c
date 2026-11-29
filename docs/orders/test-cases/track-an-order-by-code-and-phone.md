# Test cases — Track an order by code and phone

Module: `orders` · Requirements: ORDERS-007 to ORDERS-011 · Story: `docs/orders/stories/track-an-order-by-code-and-phone.md`

Risk level: medium-high. The lookup exposes customers' addresses and is the only public door to orders, so privacy, uniform 404 and rate-limit cases are written in depth. Display cases are one per criterion.

Fixtures (inserted in the database by Test): order A `MN-2811-0412`, phone `0987654321`, delivery to a district (Hà Đông, fee 50.000 ₫), date and slot set, status `received`, one line "Strawberry red velvet" 20 cm, wish "Happy birthday Lan", qty 2, one line with no wish, subtotal 500.000 ₫, total 550.000 ₫, customer name "Minh Anh", note "Please ring the bell". Order B: pickup, status `delivering`, fee 0. Order C: delivery, fee 0. Rate-limit cases use a fresh IP window (wait one minute between them).

## Backend lookup

**Scenario**: Lookup with right code and phone returns the order
**Given**: Order A exists.
**When**: `GET /v1/orders/lookup?code=MN-2811-0412&phone=0987654321`.
**Then**: 200; body has code `MN-2811-0412`, `status` `received`, `mode` `delivery`, receive date, slot, lines with cake id, name, size, wish, quantity, unit price, line total (wish "Happy birthday Lan" on the first line), subtotal 500000, delivery fee 50000, total 550000, `payment` `cod`.
Traces: SC-1 (ORDERS-007 AC-1)
Check: fetch_url

**Scenario**: Code is matched ignoring case and surrounding spaces
**Given**: Order A exists.
**When**: Lookup with `code=%20mn-2811-0412%20` and the right phone.
**Then**: 200 for the same order A.
Traces: SC-2 (ORDERS-007 AC-2)
Check: fetch_url

**Scenario**: Phone with +84 and spaces matches
**Given**: Order A exists.
**When**: Lookup with phone `+84 987 654 321` (URL-encoded).
**Then**: 200 for order A.
Traces: SC-3 (ORDERS-007 AC-3)
Check: fetch_url

**Scenario**: Phone with inner spaces matches
**Given**: Order A exists.
**When**: Lookup with phone `0987 654 321`.
**Then**: 200 for order A.
Traces: SC-4 (ORDERS-007 AC-4)
Check: fetch_url

**Scenario**: Last 8 digits rule — different prefix matches, fewer than 8 digits never
**Given**: Order A exists.
**When**: Lookup with phone `0387654321` (same last 8 digits "87654321"); then with phone `87654321`; then with phone `4321`.
**Then**: the first two answer 200 for order A; the third answers 404.
Traces: SC-5 (ORDERS-007 AC-14)
Check: fetch_url

**Scenario**: Right code, wrong phone
**Given**: Order A exists.
**When**: Lookup with the right code and phone `0911111111`.
**Then**: 404 with the contract's error envelope; no order data. The body is saved as body-wrong-phone.
Traces: SC-6 (ORDERS-007 AC-5)
Check: fetch_url

**Scenario**: Wrong code gives a byte-identical 404
**Given**: Order A exists; body-wrong-phone saved.
**When**: Lookup with code `MN-0101-9999` and phone `0987654321`.
**Then**: 404 whose body is byte-identical to body-wrong-phone (same bytes, same content type).
Traces: SC-7 (ORDERS-007 AC-6)
Check: fetch_url

**Scenario**: Phone "987" answers the same 404
**Given**: Order A exists.
**When**: Lookup with the right code and phone `987`.
**Then**: 404 with a body identical to body-wrong-phone.
Traces: SC-8 (ORDERS-007 AC-7)
Check: fetch_url

**Scenario**: Missing or malformed parameters answer the same 404
**Given**: Order A exists.
**When**: Lookup with no phone; with no code; with no parameters; with `phone=abcdefgh`; with a 500-character code.
**Then**: Each answers 404 with a body identical to body-wrong-phone (never 400, never 500).
Traces: SC-9 (ORDERS-007 AC-8)
Check: fetch_url

**Scenario**: A 200 body leaks nothing private
**Given**: Order A (name "Minh Anh", note "Please ring the bell") and other orders exist.
**When**: Lookup order A with the right code and phone; the raw body is searched.
**Then**: The body contains no "Minh Anh", no `0987654321` or any phone digits, no "ring the bell", no `customer`/`phone`/`note` key, and no code or data of any other order.
Traces: SC-10 (ORDERS-007 AC-9)
Check: fetch_url

**Scenario**: Delivery order body has district name and address
**Given**: Order A is delivery with a street address and district "Hà Đông".
**When**: Lookup order A.
**Then**: Body has the district name "Hà Đông" and the exact street address stored.
Traces: SC-11 (ORDERS-007 AC-10)
Check: fetch_url

**Scenario**: Pickup order body has no address
**Given**: Order B is pickup.
**When**: Lookup order B.
**Then**: 200, `mode` `pickup`, no street address and no district name in the body.
Traces: SC-12 (ORDERS-007 AC-11)
Check: fetch_url

**Scenario**: Eleventh lookup in a minute is 429
**Given**: A fresh one-minute window from one IP.
**When**: Eleven lookups are made in a row (valid or not).
**Then**: The first ten answer 200 or 404; the eleventh answers 429 with the error envelope.
Traces: SC-13 (ORDERS-007 AC-12)
Check: fetch_url

**Scenario**: Status change shows on the next lookup
**Given**: Order A looked up with status `received`.
**When**: The database row's status is set to `baking`, then the lookup is repeated.
**Then**: `status` is `baking`; the response carries no cache headers allowing reuse (`Cache-Control` has `no-store` or `no-cache`).
Traces: SC-14 (ORDERS-007 AC-13)
Check: fetch_url

**Scenario**: Public listing of orders is refused
**Given**: Orders exist; no session cookie.
**When**: `GET /v1/orders` and `GET /v1/orders/MN-2811-0412`.
**Then**: Both answer 401 with the error envelope and no order data in the body.
Traces: SC-15 (ORDERS-008 AC-1, AC-2)
Check: fetch_url

**Scenario**: Lookup has no wildcards
**Given**: Orders exist.
**When**: Lookup with `code=MN-` and `phone=0`; lookup with `code=%25`, `phone=%25%25%25%25%25%25%25%25`.
**Then**: Each answers 404 with a body identical to body-wrong-phone.
Traces: SC-16 (ORDERS-008 AC-3, AC-4)
Check: fetch_url

**Scenario**: Database refused during a lookup
**Given**: The backend is up and the database refuses connections (`set_db_available` off).
**When**: Lookup with a valid code and phone.
**Then**: 503 with the contract's UNAVAILABLE envelope, not a 404 and not an order; availability is restored afterwards.
Traces: contract (GET /v1/orders/lookup upstream failure, ORDERS-007)
Check: fetch_url

**Scenario**: Unknown query parameter on the lookup
**Given**: Order A exists.
**When**: Lookup with the right code and phone plus `&extra=1`.
**Then**: Rejected as a malformed request: the contract's error envelope; no order data returned (the story's uniform failure is the same 404 body; a 200 that ignores the field is a failure).
Traces: contract (GET /v1/orders/lookup)
Check: fetch_url

## Track page `/track`

**Scenario**: Track page heading, lead and call link
**Given**: `/track` is opened.
**When**: The page is rendered.
**Then**: The dark panel shows "Where is my cake?", "Type the order code from your confirmation and the phone number you ordered with." and a link "Or call 0901234567" whose href is `tel:0901234567`.
Traces: SC-17 (ORDERS-009 AC-1)
Check: render_url

**Scenario**: Track form labels, placeholder, button and hint
**Given**: `/track` is opened.
**When**: The form is read.
**Then**: Field "Order code" with placeholder "MN-2811-0412", field "Phone number", button "Find my order" containing an svg search icon, and the hint "The code starts with MN and is on the page you saw after ordering."
Traces: SC-18 (ORDERS-009 AC-2)
Check: render_url

**Scenario**: Four steps explainer
**Given**: `/track` is opened.
**When**: The section under the form is read.
**Then**: Heading "Every order, four steps"; four cards "1 / 4" Received, "2 / 4" Being made, "3 / 4" On its way, "4 / 4" Done, each with an icon and its sentence exactly: "We have your order and call to confirm it within the hour." / "The sponge is baked and the cake is being finished, message and all." / "Boxed cold and on its way to you, or ready on the counter." / "Delivered or collected. Happy birthday from all of us."
Traces: SC-19 (ORDERS-009 AC-3)
Check: render_url

**Scenario**: Empty form is blocked by the browser
**Given**: `/track`, both fields empty; requests to `/v1/orders/lookup` are observed.
**When**: "Find my order" is pressed.
**Then**: The URL stays `/track`, the code field reports invalid (required, `validity.valueMissing` true) and no lookup request is sent.
Traces: SC-20 (ORDERS-009 AC-4)
Check: interact_page

**Scenario**: Right code and phone open the order, phone not in the address
**Given**: Order A exists; `/track` is open.
**When**: "mn-2811-0412" and "0987654321" are typed and "Find my order" is pressed.
**Then**: The address becomes `/track/MN-2811-0412`, the order page shows the code and status, and the full address (path, query, hash) contains no `0987654321` or `987654321`.
Traces: SC-21 (ORDERS-009 AC-5, AC-6)
Check: interact_page

**Scenario**: Wrong phone and wrong code show the identical sentence
**Given**: Order A exists; `/track` is open.
**When**: Right code with phone "0911111111" is sent; then wrong code "MN-0101-9999" with phone "0987654321" is sent.
**Then**: Both times the alert (role "alert") reads exactly "We could not find an order with that code and phone number. Check both, or call us."; the URL stays `/track`; the typed values remain in the fields.
Traces: SC-22 (ORDERS-009 AC-7, AC-8)
Check: interact_page

**Scenario**: Server unreachable on the track form
**Given**: The backend is stopped (gateway answers 502); `/track` is open.
**When**: A code and phone are typed and "Find my order" is pressed.
**Then**: The alert reads "We could not reach the shop just now. Please try again, or call us."; the URL stays `/track`; the fields keep their values.
Traces: SC-23 (ORDERS-009 AC-9)
Check: interact_page

**Scenario**: Lower-case code shows in capitals
**Given**: `/track` is open.
**When**: "mn-2811-0412" is typed into "Order code".
**Then**: The field's computed `text-transform` is `uppercase` and the field shows "MN-2811-0412" in capitals.
Traces: SC-24 (ORDERS-009 AC-10)
Check: measure_styles

**Scenario**: 429 on the track form
**Given**: Ten lookups were already made from this address in the last minute.
**When**: A code and phone are typed and "Find my order" is pressed (the eleventh).
**Then**: The alert reads "Too many tries. Please wait a minute, or call us."; the URL stays `/track`.
Traces: SC-25 (ORDERS-009 AC-11)
Check: interact_page

## Order page `/track/:code`

**Scenario**: Delivery order in "baking" status
**Given**: Order A has status `baking`; the page is reached through `/track` with the right phone.
**When**: `/track/MN-2811-0412` is read.
**Then**: Dark card shows "Your cake is" over "Being made"; "Order" with `MN-2811-0412`; "Delivered on" with the date in long vi-VN form; "Between" with the slot.
Traces: SC-26 (ORDERS-010 AC-1)
Check: interact_page

**Scenario**: Pickup order in "delivering" status
**Given**: Order B (pickup) has status `delivering`; its page is opened through `/track`.
**When**: The page is read.
**Then**: The status word is "Ready to collect"; the card says "Collect on" and "Collect it from" with "12 Ngõ Huế, Hai Bà Trưng, Hà Nội".
Traces: SC-27 (ORDERS-010 AC-2)
Check: interact_page

**Scenario**: Delivery card and payment
**Given**: Order A's page is open.
**When**: The tinted card is read.
**Then**: It shows "Going to", the street address with district "Hà Đông", "Cash on delivery", "Pay in cash when the cake arrives." and the total 550.000 ₫.
Traces: SC-28 (ORDERS-010 AC-3)
Check: interact_page

**Scenario**: Step line for "baking"
**Given**: Order A has status `baking`; its page is open.
**When**: The "Order progress" step line is read.
**Then**: Steps 1 and 2 are filled, step 2's word has bold computed font-weight (≥600) while the others are lighter, steps 3 and 4 are not filled.
Traces: SC-29 (ORDERS-010 AC-4)
Check: measure_styles

**Scenario**: Cake lines, links, wish and no-wish line
**Given**: Order A's page is open (line 1 "Strawberry red velvet" 20 cm wish "Happy birthday Lan" qty 2; line 2 without a wish).
**When**: "Your cakes" is read.
**Then**: Line 1's photo links to `/cakes/strawberry-red-velvet`, shows "2 × 20 cm" and “Happy birthday Lan” in quotes; line 2 shows its "<qty> × <size>" and no quote characters.
Traces: SC-30 (ORDERS-010 AC-5, AC-6)
Check: interact_page

**Scenario**: Totals with and without a fee
**Given**: Order A (subtotal 500.000 ₫, fee 50.000 ₫) and order C (fee 0).
**When**: Each page's totals are read.
**Then**: Order A: "Cakes" 500.000 ₫, "Delivery" 50.000 ₫, "To pay on arrival" 550.000 ₫. Order C: "Delivery" shows "Free".
Traces: SC-31 (ORDERS-010 AC-7, AC-8)
Check: interact_page

**Scenario**: Thank-you pill only when just placed
**Given**: Order A exists.
**When**: The page is reached by navigation carrying the new-order flag (as checkout does, or history state `justPlaced`); then separately via `/track`.
**Then**: With the flag, "Thank you — your order is in." shows above the status card; via `/track` the pill is absent.
Traces: SC-32 (ORDERS-010 AC-9, AC-10)
Check: interact_page

**Scenario**: Code only asks for the phone, right phone shows the order
**Given**: `/track/MN-2811-0412` is opened directly with no navigation state.
**When**: The page is read; then the right phone "0987654321" is typed and "Show my order" pressed.
**Then**: First: the code, "Type the phone number this order was placed with." and "Show my order" show, no order content. Then: the order shows and the address still holds no phone.
Traces: SC-33 (ORDERS-010 AC-11, AC-12)
Check: interact_page

**Scenario**: Wrong phone or nonexistent code gives the generic sentence
**Given**: `/track/MN-2811-0412` and `/track/MN-0101-9999` opened directly.
**When**: Phone "0911111111" is submitted on the first; phone "0987654321" on the second.
**Then**: Both show exactly "We could not find an order with that code and phone number. Check both, or call us." and no text containing "not the phone" or saying the code exists.
Traces: SC-34 (ORDERS-010 AC-13, AC-14)
Check: interact_page

**Scenario**: Not-found screen after navigation
**Given**: Navigation to `/track/MN-0101-9999` carrying a phone, no order matches.
**When**: The page is read.
**Then**: "We cannot find that order", "Check the code in your confirmation, or look it up with your phone number." and a "Look up an order" link with href `/track`.
Traces: SC-35 (ORDERS-010 AC-15)
Check: interact_page

**Scenario**: Server unreachable and 429 on the order page
**Given**: With a phone carried in navigation: first the backend stopped; then (backend back) ten lookups used within the minute.
**When**: The order page is read each time.
**Then**: Unreachable: the not-found layout with "We could not reach the shop just now. Please try again, or call us." and "Look up an order"; rate limited: the same layout with "Too many tries. Please wait a minute, or call us."; no order content or stored copy in either.
Traces: SC-36 (ORDERS-010 AC-16)
Check: interact_page

**Scenario**: Blank wait while the answer is pending
**Given**: The lookup is slow or in flight right after navigation.
**When**: The page is read at once.
**Then**: Only a blank wait area is present: none of "Your cake is", "Your cakes", the code, or the not-found texts shows until the answer arrives.
Traces: SC-37 (ORDERS-010 AC-17)
Check: interact_page

**Scenario**: Call and Zalo buttons
**Given**: Order A's page is open.
**When**: The card "Something to change? Call or message us before 12:00 the day before." is read.
**Then**: The "Call us" link href is `tel:0901234567`; the Zalo button href is `https://zalo.me/0901234567`.
Traces: SC-38 (ORDERS-010 AC-18)
Check: render_url

**Scenario**: Reload shows new status; cleared storage changes nothing
**Given**: Order A's page open with status `received`.
**When**: The database status is set to `baking`; the page is reloaded (with the phone re-entered if asked); then localStorage and sessionStorage are cleared and the page reloaded again.
**Then**: After the first reload the status word is "Being made"; after clearing storage the page works the same (phone asked, then same order), and no storage key `mayngot:orders` exists.
Traces: SC-39 (ORDERS-010 AC-19, AC-20)
Check: interact_page

## Cleanup

**Scenario**: Mock order book is gone
**Given**: The built frontend served at the URL.
**When**: The served JavaScript is fetched and searched; then localStorage is seeded with `mayngot:orders` holding an order "MN-9999-0001" with phone "0912345678" and that code and phone are looked up on `/track`.
**Then**: The bundle contains no `mayngot:orders` and no `mock/orders`; the seeded lookup shows the not-found sentence. An order inserted via the API/database (order A) is found from a fresh browser context with no stored data.
Traces: SC-40 (ORDERS-011 AC-1, AC-2, AC-3)
Check: interact_page

## Not checked here

- Source-file deletion of `src/lib/mock/orders.ts` and absence of imports in source: observed only through the served bundle in the case above, not through the repository.
- Lookup p95 under 1 s for 50 requests: no timing instrument.
