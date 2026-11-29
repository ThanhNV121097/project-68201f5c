# Mây Ngọt — how the bakery sits in *Pastel*

The owner chose the template **Pastel** (`design/template.jpg`): a white page,
a heading whose words change weight mid-line with a dark pill on its last
line, a proof block at its right, and three tall cards in pink, butter and
lilac with a glass price bar across their foot. That is the look and it
stays. This file says how **Mây Ngọt**, a cake shop at 12 Ngõ Huế in Hà Nội
that bakes birthday cakes, mousse and choux to order, fills it.

## The business, in two lines each

- **Sells:** birthday cream cakes, mousse cakes and choux (bánh su kem), about
  twelve a day, each in two or three sizes. Bought by people in Hà Nội
  ordering a cake for somebody's day.
- **The one action:** choose a cake, choose its size, write the message and
  order it for a day at least one day ahead. Payment is cash on delivery.
- **Assets the owner gave:** the name, phone and Zalo 0901234567,
  hello@mayngot.vn, 12 Ngõ Huế, Hai Bà Trưng, Hà Nội, open 8:00–20:00 mỗi ngày.
  No photographs, no logo, no cake list and no prices.
- **Currency:** VND, written `450.000 ₫` (`site.locale` vi-VN).

## What I looked at, and what I took

| Site | What I took | How it is used here |
|---|---|---|
| `design/template.jpg` (the owner's choice) | Everything on the first screen: the three-line mixed-weight heading, the pill on the last line, the proof block, three tinted cards, the wordmark row between hairlines, the grey topic band with arrows, the peach feature row, the centred "favourite picks" grid and the review row | The home page, section for section |
| https://www.savor.vn/products/mousse-chanh-leo (a Hà Nội cake shop's own cake page) | A size row that names each size by its diameter, the price changing with the size, the rating with its count beside the name, free delivery over a threshold, "order now" beside "add to bag", and the same kind's other cakes listed under it | `/cakes/:id`: sizes as chips with "serves", the price that follows the chip, rating by the name, the same kind's cakes under it. Their prices (350k–650k ₫ by size) set this shop's price ladder |
| https://banhkemancake.com/banh-mousse-bma00005 (a cake shop's product page) | A size ladder where every size says how many people it serves, and the four things an order needs: phone, message on the cake, day and time, address. Order one day ahead, because cakes are made the same day | The size chips carry "serves 4–6"; checkout asks exactly those four things |
| https://dribbble.com/search/product-listing-page | Filter chips in one row above the grid, a count, sort at the right | `/cakes`: three rows of chips (kind, price, size) over the tinted-card grid |
| https://baymard.com/checkout-usability/benchmark/step-type/cart | Big shops' carts: delivery or pickup chosen early, the order summary at the right with subtotal, delivery and total, how far to free delivery | `/bag`: summary card at the right with the free-delivery line; pickup or delivery is shown before checkout |
| https://dribbble.com/search/checkout-page | Two columns, the form at the left and what is bought at the right with thumbnails; delivery and pickup as two selectable cards | `/checkout` |
| https://dribbble.com/search/order-tracking-page | "Your order has been updated" as the largest line, a step line with the current step marked, the order's items with pictures under it | `/track/:code` |
| https://dribbble.com/search/contact-page | Ways to reach the business, each with its icon, beside a form on a coloured panel; an About shot with a few numbers set large | `/contact`, `/about` |

Face: the template's grotesk is drawn in **Inter** (free, OFL), 300 for the
light runs and 700 for the bold ones; body Inter 400. There is no second face
and no colour in the type.

## What moved from the template, and why

- **Ink and pill:** navy `#191A2E` → ganache `#2A1B22`. A cake shop's darkest
  colour is chocolate, not ink; it keeps the role, the weight and the contrast.
- **Butter:** the template's lime-butter `#F6FFB0` → custard `#FFF4BE`, the
  colour of the crème pâtissière inside a choux. Choux cards carry it.
- **Pink** `#FFEBED` → strawberry cream `#FFE7EC` (birthday cakes);
  **lilac** stays near `#EEE4FD` (mousse); **peach** `#FFEDDF` holds the
  reassurance band, as in the template.
- **Surface** `#F6F6F6` → flour `#F7F3F1`, a degree warmer.
- Radius 24/14, pills, the 1280 measure, h1 56 / h2 34 at 1440 and the
  weights are the template's and are unchanged.

## Which device carries which of the bakery's things

1. **Tinted product card** — one per cake. Birthday cakes on pink, mousse on
   lilac, choux on custard butter: the tint says the kind before the pill
   does. The kind pill at the top left, the name large on the tint, the
   photograph filling the card under the name, its whole width and down to its
   foot (a 4:5 frame, the tint curling round its top corners; changed after
   review, when the walk measured the old lower-right frame at 4% of the
   first screen), and the glass bar
   with the "from" price and the dark round button (it opens the cake to
   choose its size: a cake cannot be bought without one).
2. **Mixed-weight heading** — the hero ("Birthday cakes / **Baked. To order** /
   for your day") and every section head ("Cake of / **the month**").
3. **Inline pill** — "Choose a cake", on the hero's last line.
4. **Proof block** — three cakes as overlapping rounds (one of each kind the
   cards do not lead with, each in its own first photograph), the count of cakes
   baked (a field of `shop.json`, invented and marked) and two lines on the
   order-by-18:00 rule.
5. **Partner mark row** — a bakery has suppliers, not brand partners, and no
   real company may be named. The five marks are **where the fruit and leaf
   come from**: ĐÀ LẠT strawberries, CAO LÃNH mango, SƠN LA passion fruit,
   BẾN TRE coconut, THÁI NGUYÊN matcha — set as letterspaced wordmarks, each
   a search of the cakes made with it (`src/data/origins.json`, assumed).
6. **Feature row** — peach band: cash on delivery, order by 18:00 for
   tomorrow, the message piped free.

## What the template has that this business cannot make

- **Photographs on a matching tint.** Free stock has no cake shot on flat
  pink, butter or lilac (fetch_photos measured every candidate's border).
  So the tint is built on the page: the card is the colour, the name and
  pill sit on the tint, and the photograph fills the card under them in a
  portrait frame, full width to the card's foot. Every cake photograph is a stand-in for the owner's own
  (`"_picture": "stand-in"`), and the cakes were named for what stock had.
  Stock has one photograph of each of these cakes, never a second of the
  same one, so every cake has one picture until the owner adds theirs: a
  second picture of another cake would sell three desserts as one.
- **One rating, not two.** The shop's stars and count are its cakes' own
  added up (`ratingOf` in `src/lib/shop.ts`), so the figure on `/` and
  `/about` is always the sum of what each `/cakes/:id` says.
- **Partner logos** → ingredient origins as wordmarks (above).
- **"15K++ Positive Reviews"** → the shop's own count of cakes baked, an
  invented figure in `shop.json` for the owner to confirm.

## THE PAGES NOBODY DREW

### `/cakes`
- **Who arrives:** somebody with a date in mind, deciding which cake and how much to spend.
- **First screen:** the heading "Today's / **counter**" with the count, a search box and three chip rows (kind · price · size) at the top; the first row of three tall tinted cards fills the rest.
- **The look:** mixed-weight heading; tinted product cards three to a row (two on a tablet, one on a phone), each kind on its own tint; filter chips as pills.
- **From what I looked at:** https://dribbble.com/search/product-listing-page — chips in one row above the grid, the count beside the heading. https://www.savor.vn/products/mousse-chanh-leo — cakes grouped by kind, a "from" price on each.

### `/cakes/:id`
- **Who arrives:** somebody who has picked a cake and must choose its size, write the message and add it.
- **First screen:** the cake's photograph, tall on its tint, filling the left half; at the right the kind pill, the name, rating, the price set large for the chosen size, three size chips that say how many each serves, the 30-character message field and the dark "Add to bag" pill.
- **The look:** the photograph on a tinted card with its glass bar; the dark pill; mixed-weight section heads ("What is / **inside**"); the same kind's cakes as tinted cards under it.
- **From what I looked at:** https://www.savor.vn/products/mousse-chanh-leo — size chips by diameter, the price that follows the chip, rating with count beside the name, related cakes under it. https://banhkemancake.com/banh-mousse-bma00005 — every size says how many it serves; order one day ahead.

### `/bag`
- **Who arrives:** somebody who has added a cake and wants to check sizes, messages and the total.
- **First screen:** each cake as a row with its picture on its tint, size, the message in quotes (editable), quantity and price; at the right a summary card with subtotal, delivery "from 20.000 ₫", how far to free delivery and the dark pill.
- **The look:** mixed-weight heading; tinted thumbnails; the summary as a rounded surface card with a pill; empty state shows the three tinted kind cards to start from.
- **From what I looked at:** https://baymard.com/checkout-usability/benchmark/step-type/cart — summary at the right with subtotal, delivery and total, the free-delivery line, delivery or pickup made visible before checkout.

### `/checkout`
- **Who arrives:** somebody ready to say when and where.
- **First screen:** "Delivery or pickup" as two selectable cards, the day (from tomorrow) and a time slot, then name, phone and address; at the right the cakes with their pictures and messages, delivery fee, total and "Cash on delivery" as the marked payment.
- **The look:** mixed-weight heading; the choice cards as large rounded tiles, the chosen one on the pink tint; the dark pill "Place order".
- **From what I looked at:** https://dribbble.com/search/checkout-page — form left, summary with thumbnails right; delivery and pickup as two cards. https://banhkemancake.com/banh-mousse-bma00005 — phone, message, day and time, address are what an order needs.

### `/track`
- **Who arrives:** a customer with an order code who wants to know where the cake is.
- **First screen:** a pink band with "Where is / **my cake?**", two fields (order code, phone) and the pill; beside it the four statuses explained with their icons.
- **The look:** mixed-weight heading; the accent-soft band; the four statuses as a feature row.
- **From what I looked at:** https://dribbble.com/search/order-tracking-page — the lookup is one short form, the statuses shown as a line. https://baymard.com/checkout-usability/benchmark/step-type/receipt — the order number is what a customer is asked for.

### `/track/:code`
- **Who arrives:** the customer after ordering, or later with the code.
- **First screen:** the answer first and largest — "Being / **made**" — the order code and day, then the four-step line with the current step filled; the cakes with their pictures and messages; where it is going; who to call.
- **The look:** mixed-weight heading; tinted thumbnails; the step line as pills joined by a hairline.
- **From what I looked at:** https://dribbble.com/search/order-tracking-page — status as the largest line, steps with the current one marked, items with pictures. https://baymard.com/checkout-usability/benchmark/step-type/receipt — the order code, the address and what was ordered on one page.

### `/about`
- **Who arrives:** somebody deciding whether to trust a small shop with a birthday.
- **First screen:** "A small kitchen / **In Ngõ Huế**" with the story's first lines, beside a tall photograph on a tinted card; three figures (cakes baked, years, rating) under it.
- **The look:** mixed-weight heading; tinted cards; figures set large and counted up; the review row.
- **From what I looked at:** https://dribbble.com/search/contact-page — the About shot sets a few numbers large beside the story and the people. https://www.savor.vn/products/mousse-chanh-leo — reviews with a name, a date and the size bought.

### `/contact`
- **Who arrives:** somebody who wants to call, message, find the shop or ask about delivery.
- **First screen:** "Call, message / **or visit**" with the phone, Zalo, email, address and hours each on its own icon line, beside the form on a pink panel; the map and the delivery districts with their fees under it.
- **The look:** mixed-weight heading; the form on the accent-soft panel with a dark pill; the districts as a right-aligned price list.
- **From what I looked at:** https://dribbble.com/search/contact-page — channels with icons beside a coloured form panel.

## COMMITMENTS

- The home page opens on no photograph: a three-line heading at the left whose middle line "Baked. To order" is bold between two light lines, with the dark pill "Choose a cake" sitting on the third line beside its words.
- At the heading's right, behind a short rule, three overlapping round cake photographs, a bold count of cakes baked and two lines about ordering by 18:00.
- Under the heading three tall rounded cards side by side — strawberry pink, custard butter, mousse lilac — each with a white kind pill and the cake's name large on the tint, its photograph filling the card under the name, full width to the card's foot, and a glass bar across the photograph's foot with the price left and a dark round button right.
- Five ingredient origins (ĐÀ LẠT, CAO LÃNH, SƠN LA, BẾN TRE, THÁI NGUYÊN) stand as grey letterspaced wordmarks in one row between two hairlines.
- A peach rounded band holds three reassurances side by side — cash on delivery, order by 18:00, the message piped free — each a round mark, a bold label and a line.
- On a cake's page the size is three chips that each say how many it serves, the large price changes with the chip, and the message field counts down from 30 characters.
- The order page leads with its status as a mixed-weight heading over a four-step line (Received, Being made, On its way, Done) with the current step filled dark.
- Lively motion: the hero heading's words rise, the hero pill leans to the pointer, the count counts up and the three tinted cards tilt under the pointer.
