# Test cases — Place a cash-on-delivery order and track it

Module: `orders` · Requirements ORDERS-001 to ORDERS-006 · Story `docs/orders/stories/place-a-cash-on-delivery-order-and-track-it.md` (SC-1 to SC-42)

Risk level: high (writes customer data, prices and capacity under concurrency, public endpoint with abuse limits). Boundaries are covered; each SC has one case, a second only for a second observable outcome.

Conventions: `POST /v1/orders` is called with `fetch_url` or the page's own form. "Earliest day" is the shop's rule (tomorrow before 18:00 Hà Nội, else the day after tomorrow). Stored rows are read in the database until the admin stories merge, or through the lookup. The request body has only the fields the contract defines; any undefined field is rejected with 400. Orders left behind by a case are removed afterwards.

## Wish per cake

**Scenario**: Summary line shows photo, name, size, wish, quantity and totals
**Given**: Bag holds "Strawberry red velvet", 20 cm, wish "Happy birthday Lan", quantity 1
**When**: `/checkout` is opened
**Then**: "Your order" has a line with the cake photo, the name, the text "20 cm · “Happy birthday Lan”", "1 × <price>" and the line total
Traces: SC-1 (ORDERS-001 AC-1)
Check: render_url

**Scenario**: A line without a wish shows the size only
**Given**: Bag holds a cake line, 20 cm, empty wish
**When**: `/checkout` is opened
**Then**: The line shows "20 cm" with no quote characters “ or ”
Traces: SC-2 (ORDERS-001 AC-2)
Check: render_url

**Scenario**: Two lines of the same cake keep their own wishes
**Given**: A valid delivery order body with two lines of the same cake and size, wishes "Chúc mừng sinh nhật Lan" and "Happy birthday Minh"
**When**: POST /v1/orders
**Then**: 201; the stored order has two lines for that cake, one with exactly each wish, quantity and size as sent
Traces: SC-3 (ORDERS-001 AC-3, AC-7)
Check: fetch_url

**Scenario**: Wish of exactly 30 characters is accepted
**Given**: A valid order with a 30-character ASCII wish
**When**: POST /v1/orders
**Then**: 201 and the stored wish equals the sent one
Traces: SC-4 (ORDERS-001 AC-4)
Check: fetch_url

**Scenario**: Wish of 30 Vietnamese characters with diacritics is accepted
**Given**: A valid order with the wish "Ắằẳẵặ Ếềểễệ Ốồổỗộ Ứừửữự Ưỡ Ổ" adjusted to exactly 30 characters (more than 30 bytes)
**When**: POST /v1/orders
**Then**: 201; stored wish identical
Traces: SC-4 (ORDERS-001 AC-6)
Check: fetch_url

**Scenario**: Wish of 31 characters is refused naming the limit
**Given**: A valid order body with a 31-character wish; order count noted
**When**: POST /v1/orders directly
**Then**: 4xx (400/422) whose message names the limit 30; order count unchanged
Traces: SC-5 (ORDERS-001 AC-5)
Check: fetch_url

**Scenario**: Checkout shows the wish-limit sentence and keeps the bag
**Given**: Bag line with a 31-character wish (set in the bag's storage), all fields valid
**When**: "Place order" is pressed
**Then**: The alert line shows the server's sentence naming 30; the bag still holds the line; the page is still `/checkout`
Traces: SC-5 (ORDERS-001 invalid input)
Check: interact_page

## Day and time

**Scenario**: Earliest-day line and date field minimum follow the cut-off
**Given**: `/checkout` opened; the shop clock is before 18:00 Hà Nội (or, in a second run, after 18:00)
**When**: The step "Which day and time" is read
**Then**: "The earliest day for a new order is" names tomorrow (day after tomorrow from 18:00) and the Day field's `min` equals that date in YYYY-MM-DD
Traces: SC-6 (ORDERS-002 AC-1, AC-2)
Check: interact_page

**Scenario**: Time list has the five shop slots, first chosen
**Given**: `/checkout`
**When**: The Time list is read
**Then**: Options are exactly 09:00–11:00, 11:00–13:00, 14:00–16:00, 16:00–18:00, 18:00–20:00 and 09:00–11:00 is selected
Traces: SC-7 (ORDERS-002 AC-3)
Check: interact_page

**Scenario**: Order dated today or earlier is refused
**Given**: A valid order body dated today (and a second dated yesterday); order count noted
**When**: POST /v1/orders
**Then**: Each refused 4xx with a message about the earliest day; count unchanged
Traces: SC-8 (ORDERS-002 AC-4)
Check: fetch_url

**Scenario**: Order dated the earliest day is accepted
**Given**: A valid order dated the earliest day, day under the limit
**When**: POST /v1/orders
**Then**: 201 with a code
Traces: SC-9 (ORDERS-002 AC-5)
Check: fetch_url

**Scenario**: 38 taken plus 2 cakes fills the day exactly
**Given**: Orders for a future day D hold 38 cakes in total (mixed statuses)
**When**: An order of 2 cakes for D is placed
**Then**: 201 (40 of 40)
Traces: SC-10 (ORDERS-002 AC-6)
Check: fetch_url

**Scenario**: Full day refuses and the checkout shows the sentence
**Given**: Orders for day D hold 40 cakes; checkout filled validly with D
**When**: "Place order" is pressed (and a direct POST for D with one cake)
**Then**: Direct POST refused 4xx, nothing stored; the alert line reads "That day is full. Please choose another day or call us." and the bag is kept
Traces: SC-11 (ORDERS-002 AC-7)
Check: interact_page

**Scenario**: Concurrent orders for the last place
**Given**: 39 cakes taken for day D
**When**: Two one-cake orders for D are sent at the same moment
**Then**: Exactly one 201, the other refused with the full-day sentence; the day's total is 40; no partial order (no lines without an order)
Traces: SC-12 (ORDERS-002 AC-8)
Check: fetch_url

**Scenario**: Slot outside the shop's slots is refused
**Given**: A valid order with slot "07:00–08:00"
**When**: POST /v1/orders
**Then**: 4xx; nothing stored
Traces: SC-13 (ORDERS-002 AC-9)
Check: fetch_url

**Scenario**: Empty day field blocks sending
**Given**: Checkout otherwise valid; the Day field cleared
**When**: "Place order" is pressed
**Then**: Alert reads "Choose a day from the earliest one shown."; no POST /v1/orders is made
Traces: SC-14 (ORDERS-002 AC-10)
Check: interact_page

**Scenario**: Stale page refused by the server's clock
**Given**: A request dated the day the cut-off rule has just excluded (e.g. tomorrow when the shop time is after 18:00)
**When**: POST /v1/orders
**Then**: 4xx with the earliest-day message; nothing stored. If the clock cannot be controlled, the same rule is read with the boundary date of the current time
Traces: SC-15 (ORDERS-002 stale page)
Check: fetch_url

## Delivery or pickup

**Scenario**: Default is delivery with four steps
**Given**: `/checkout` with a cake in the bag
**When**: Opened
**Then**: "Deliver it" is the checked radio; steps are numbered 1 to 4; "Where to deliver" is shown
Traces: SC-16 (ORDERS-003 AC-1)
Check: interact_page

**Scenario**: Collect it hides delivery step and shows the shop address
**Given**: `/checkout`
**When**: "Collect it" is pressed
**Then**: "Where to deliver" is gone; steps numbered 1 to 3; the card shows "12 Ngõ Huế, Hai Bà Trưng, Hà Nội"
Traces: SC-17 (ORDERS-003 AC-2)
Check: interact_page

**Scenario**: District list entries
**Given**: `/checkout`, delivery
**When**: The District list is read
**Then**: One option per district as "<name> — <fee>", matching the shop's districts and fees (GET /v1/districts)
Traces: SC-18 (ORDERS-003 AC-7)
Check: interact_page

**Scenario**: Delivery without district, or with blank address, is blocked
**Given**: Checkout valid except (a) no district, then (b) a district with a blank address
**When**: "Place order" is pressed each time
**Then**: Both show "Choose the district and write the street address."; no POST is sent
Traces: SC-19 (ORDERS-003 AC-3, AC-4)
Check: interact_page

**Scenario**: Direct delivery order without a district is refused
**Given**: Delivery body with no district
**When**: POST /v1/orders
**Then**: 4xx; nothing stored
Traces: SC-20 (ORDERS-003 AC-5)
Check: fetch_url

**Scenario**: Address boundary 200 / 201
**Given**: Delivery bodies with address of 200 and of 201 characters
**When**: POST /v1/orders
**Then**: 200 → 201 Created; 201 chars → 4xx, nothing stored
Traces: SC-20 (ORDERS-003 boundary)
Check: fetch_url

**Scenario**: Pickup order needs no district or address
**Given**: Pickup body with no district or address
**When**: POST /v1/orders
**Then**: 201; stored delivery fee 0, no address, total equals subtotal
Traces: SC-21 (ORDERS-003 AC-6)
Check: fetch_url

## Server pricing

**Scenario**: Client prices and totals are rejected as undefined fields, server prices apply
**Given**: A valid order for a 400.000 ₫ cake. Body A sends only contract fields. Body B adds `unit_price: 1` on the line and `total: 1` at top level
**When**: Each is POSTed
**Then**: A → 201 with stored unit price 400.000 ₫ and the server's total; B → 400 with the malformed-request code, nothing stored
Traces: SC-22 (ORDERS-004 AC-1, AC-6)
Check: fetch_url

**Scenario**: Delivery fee added below the free-delivery figure
**Given**: Subtotal 500.000 ₫, delivery to Hà Đông (fee 50.000 ₫)
**When**: Order placed
**Then**: Stored delivery fee 50.000 ₫, total 550.000 ₫
Traces: SC-23 (ORDERS-004 AC-2)
Check: fetch_url

**Scenario**: Free-delivery boundary 700.000 / 699.999
**Given**: One delivery order whose server subtotal is exactly 700.000 ₫ and one at 699.999 ₫ (arranged by changing a size price in the database and restoring it afterwards)
**When**: Both placed to Hà Đông
**Then**: First fee 0, total 700.000 ₫; second charged the district's fee
Traces: SC-24 (ORDERS-004 AC-3, AC-4)
Check: fetch_url

**Scenario**: Pickup has fee 0 even under the free-delivery figure
**Given**: Pickup order, subtotal 500.000 ₫
**When**: Placed
**Then**: Delivery fee 0, total 500.000 ₫
Traces: SC-25 (ORDERS-004 AC-5)
Check: fetch_url

**Scenario**: Sold-out or draft cake refuses the whole order
**Given**: Two-line order where one cake is sold out (second run: draft); count noted; bag holds both lines
**When**: Placed directly, then from the checkout
**Then**: 4xx with "<name> is no longer available"; nothing stored, including the available line; the checkout alert shows it and the bag still holds both lines
Traces: SC-26 (ORDERS-004 AC-7)
Check: interact_page

**Scenario**: Size with no price is refused
**Given**: A cake with no large price
**When**: Order with size large POSTed
**Then**: 4xx; nothing stored
Traces: SC-27 (ORDERS-004 AC-8)
Check: fetch_url

**Scenario**: No lines, quantity 0, quantity 11 are refused; 1 and 10 accepted
**Given**: Bodies with an empty `lines`, qty 0, qty 11, and valid qty 10 on a day with room
**When**: Each POSTed
**Then**: First three 4xx, nothing stored; qty 10 → 201
Traces: SC-28 (ORDERS-004 AC-9)
Check: fetch_url

**Scenario**: Earlier order keeps its prices after a change
**Given**: A stored order with fee 50.000 ₫ and total T; then the district's fee and the cake's price are changed in the database
**When**: The order is read by the lookup (or the row)
**Then**: Fee, unit prices and total equal the original values; the change is then restored
Traces: SC-29 (ORDERS-004 AC-10)
Check: fetch_url

**Scenario**: Summary arithmetic on the checkout
**Given**: `/checkout`, one cake line under 700.000 ₫
**When**: Delivery with no district is read; then a district is chosen; then "Collect it"; then (second bag) a subtotal of at least 700.000 ₫ with a district
**Then**: "Delivery" reads "Choose a district", then the district's fee with "Total" = subtotal + fee, then "Free", then "Free"; "Cakes" shows the subtotal
Traces: SC-30 (ORDERS-004 AC-11, AC-12, AC-13)
Check: interact_page

**Scenario**: Payment is always cod
**Given**: Order bodies: one without `payment`; one with `payment: "card"`
**When**: POSTed
**Then**: First → 201 and stored `payment` "cod"; second → 400 (undefined/invalid field) or stored "cod"; never "card"; no order stores any other value
Traces: SC-31 (ORDERS-004 AC-14, AC-15)
Check: fetch_url

## Who it is for and placing

**Scenario**: Checkout page content
**Given**: `/checkout` with a cake
**When**: Rendered
**Then**: Heading "When and where"; lead "Tell us how the cake reaches you and who to call. You pay in cash when it arrives."; step legends "Which day and time", "How it reaches you", "Where to deliver", "Who it is for"; heading "Your order"; "Payment" with "Cash on delivery" chosen and "Pay the driver when the cake arrives, or at the counter when you collect it."; "What happens next"; button "Place order"
Traces: SC-32 (ORDERS-005 AC-1)
Check: render_url

**Scenario**: Name and phone validation in the page
**Given**: Checkout otherwise valid
**When**: "Place order" pressed with a blank name; then with name and phone "12345"
**Then**: "Please write the name we should ask for."; then "Please give a phone number we can call."; no POST either time
Traces: SC-33 (ORDERS-005 AC-2, AC-3)
Check: interact_page

**Scenario**: Name, phone and note boundaries on the server
**Given**: Bodies with name 100/101 chars, phone 9 digits / 8 digits / 15 digits / 16 digits, note 500/501 chars
**When**: POSTed
**Then**: 100, 9, 15 digits, 500 → 201; 101, 8, 16, 501 → 4xx, nothing stored
Traces: SC-33 (ORDERS-005 boundary)
Check: fetch_url

**Scenario**: Valid order navigates to the tracking page without exposing the phone
**Given**: Bag with a cake and wish; day, delivery, name "Minh Anh", phone "0912345678"
**When**: "Place order" pressed
**Then**: URL path becomes `/track/MN-DDMM-NNNN`; the URL (query and hash) contains no "0912345678"; the bag is empty
Traces: SC-34 (ORDERS-005 AC-4, AC-5)
Check: interact_page

**Scenario**: Stored row holds everything
**Given**: The order of the previous case with note "Please ring the bell"
**When**: The database row is read (and the lookup)
**Then**: name "Minh Anh", phone "0912345678", note "Please ring the bell", payment "cod", status "received", the lines with wishes, date and slot as chosen
Traces: SC-35 (ORDERS-005 AC-6, AC-14)
Check: fetch_url

**Scenario**: Phone with spaces is accepted and found by lookup
**Given**: Order posted with phone "090 123 4567"
**When**: POST, then lookup with the code and "0901234567"
**Then**: 201; lookup 200 (if the lookup story is not merged, the stored digits are read from the row)
Traces: SC-35 (ORDERS-005 AC-15)
Check: fetch_url

**Scenario**: Owner's inbox copy carries the order
**Given**: A placed order
**When**: The owner's Agent Team inbox is read (or the sendEnquiry call is observed)
**Then**: A message with the code, cake lines, day, time, how, address and total
Traces: SC-36 (ORDERS-005 AC-7)
Check: fetch_url

**Scenario**: Failed inbox copy does not affect the order
**Given**: The site-service call is made to fail (service key unset or endpoint unreachable)
**When**: An order is placed from the checkout
**Then**: The order is stored; the customer reaches `/track/<code>` with no error shown
Traces: SC-36 (ORDERS-005 AC-8)
Check: interact_page

**Scenario**: Filled honeypot is refused
**Given**: A valid body with `website: "http://spam.example"`; count noted
**When**: POST /v1/orders
**Then**: 400; count unchanged. With `website: ""` the same body → 201
Traces: SC-37 (ORDERS-005 AC-9)
Check: fetch_url

**Scenario**: Sixth order in ten minutes is limited
**Given**: Five valid orders accepted from one address (fresh window)
**When**: A sixth is sent, and the same through the checkout form
**Then**: 429 with the message envelope; nothing stored; the checkout alert shows the server's sentence, bag kept
Traces: SC-38 (ORDERS-005 AC-10)
Check: interact_page

**Scenario**: Server unreachable keeps the bag and answers
**Given**: Checkout filled, backend stopped (gateway 502)
**When**: "Place order" pressed
**Then**: Alert reads "The order could not be placed. Please try again, or call us."; the bag and every typed field still hold their values; the page stays `/checkout`
Traces: SC-39 (ORDERS-005 AC-11)
Check: interact_page

**Scenario**: Double press makes one order
**Given**: Checkout valid
**When**: "Place order" is pressed twice in quick succession
**Then**: Button is disabled while sending; exactly one new order row exists
Traces: SC-39 (ORDERS-005 AC-12)
Check: interact_page

**Scenario**: Empty bag shows the empty screen
**Given**: Empty bag
**When**: `/checkout` opened
**Then**: Heading "Your bag is empty" and button "Choose a cake" show; no "Place order" button and no form
Traces: SC-40 (ORDERS-005 AC-13)
Check: render_url

## Code and first status

**Scenario**: Code format and first status
**Given**: An order placed on the shop's current day (Hà Nội time)
**When**: The response/row is read
**Then**: `code` matches `^MN-DDMM-\d{4}$` with DDMM today's day and month in Hà Nội time; status "received"
Traces: SC-41 (ORDERS-006 AC-1, AC-4)
Check: fetch_url

**Scenario**: Codes are unique
**Given**: Many orders in one day (as many as the 5/10-minute limit and day capacity allow via distinct windows, or rows inserted to reach 200 codes), and two orders sent at the same moment
**When**: Codes are compared
**Then**: All differ; the simultaneous pair differ
Traces: SC-42 (ORDERS-006 AC-2, AC-3)
Check: fetch_url

**Scenario**: Client code and status are rejected
**Given**: A valid body with `code: "MN-0101-0001"` and `status: "done"`
**When**: POST /v1/orders
**Then**: 400 malformed-request (undefined fields); and the valid body without them stores a server code and "received"
Traces: SC-42 (ORDERS-006 AC-5)
Check: fetch_url

## Not checked here

- Order dated after the cut-off with a controlled browser clock: the browser clock cannot be set; SC-6 is read at the current time and SC-15 through the server's rule.
- Two orders at exactly the same instant beyond the concurrent request pair: timing cannot be forced further.
- Owner's-inbox failure by an external outage: arranged only by making the call fail as in SC-36.

## Coverage

SC-1 … SC-42 each appear in a `Traces:` line above.
