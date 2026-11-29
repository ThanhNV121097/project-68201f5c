# SRS — The site as designed

Module: `site`
Design: [View the approved design](http://localhost:9402)
Design system: `design/design-system.md`

> Covers only the plan item "The site as designed" — the customer-facing pages and parts that need no backend of their own. The pages that place and track orders belong to `orders`; the management area to `admin`; where records come from to `data`.

## 1. Purpose

The public face of Mây Ngọt, a cake shop at 12 Ngõ Huế, Hà Nội: people see today's cakes with their prices by size, filter and search them, choose a size and the wish to write on the cake, keep a bag, learn who bakes, and reach the shop by phone, Zalo, a message form or the map. Without it there is no shop window.

## 2. Actors

| Actor | Who they are | What they may do in this module |
|---|---|---|
| Visitor | Anyone, never signed in (customers have no account) | Everything on the public pages: browse, search, filter, fill the bag, call, message, send the message form |

## 3. Scope

**In scope** — by plan title:

- The site as designed

**Out of scope**

- Placing an order on `/checkout` — module `orders` ("Place a cash-on-delivery order and track it").
- `/track` and `/track/:code` — module `orders` ("Track an order by code and phone").
- `/admin/*` pages and sign-in — module `admin`.
- Reading records from the database — module `data`; the pages already call `useCollection` / `useRecord` and do not change.
- Online card payment — deliberately not built; payment is cash on delivery only.
- A 404 page for unknown addresses — the design has none.
- Customer accounts — deliberately not built; only the owner and admins sign in.

## 4. Functional requirements

### 4.1 The site as designed

**Requirement SITE-001 — Header and main navigation**

*As a* visitor, *I want* the shop's mark, links, search and bag on every page, *so that* I can move around and always see what I have chosen.

Behaviour:

1. Every public page shows the header between two hairlines: the cloud mark and the name "Mây Ngọt" (links to `/`), the main links "Home", "Cakes", "Our story", "Track an order", "Contact" (from `nav.links`), a search icon, an account link "Sign in" with an icon, the bag button, and below 1024px a menu toggle.
2. From 1024px the links and the "Sign in" link are in the bar; below 1024px they are in the mobile menu (links as large light text, "Sign in" at its foot) opened by the toggle (labels "Open menu" / "Close menu"); choosing a link closes it; Esc closes it.
3. The link of the current page is semibold. "Sign in" goes to `/admin`.
4. The search icon (label "Search the cakes") goes to `/cakes#search`.
5. The bag button (label "Your bag") opens the bag drawer (SITE-003) and shows a round count of cakes in the bag when it is above zero, none when zero.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | Any public page at 1280px | It is opened | The mark, five links, search icon, "Sign in" and bag button show; no menu toggle |
| AC-2 | The page `/cakes` | It is opened | The "Cakes" link is semibold and "Home" is not |
| AC-3 | 390px wide | The page is opened | The five links are hidden and the menu toggle shows |
| AC-4 | 390px wide | The toggle is pressed | The mobile menu shows the five links and "Sign in"; pressing Esc closes it |
| AC-5 | The mobile menu is open | "Contact" is pressed | The page is `/contact` and the menu is closed |
| AC-6 | Any page | The search icon is pressed | The address is `/cakes#search` |
| AC-7 | The bag is empty | The header is read | No count bubble |
| AC-8 | Two cakes (quantity 1 and 2) in the bag | The header is read | The bubble shows the cakes' count in the bag |
| AC-9 | Any page | "Sign in" is pressed | The address is `/admin` |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| — | — | Not applicable: the header is static content with no failure state in the design |

**Requirement SITE-002 — Footer**

*As a* visitor, *I want* the shop's details at the foot of every page, *so that* I can find the address, hours and phone anywhere.

Behaviour:

1. The footer shows the mark with the line "Mây Ngọt bakes birthday cakes, mousse and choux to order in a small kitchen in Ngõ Huế, Hà Nội." and a round Zalo link (label "Message us on Zalo") to `https://zalo.me/0901234567`.
2. A "Cakes" list links each kind to `/cakes?category=<kind id>`.
3. A "Help" list links "Track an order" (`/track`), "Our story", "Contact", and "Shop sign-in" (`/admin`).
4. "Visit or call" lists, exactly: 12 Ngõ Huế, Hai Bà Trưng, Hà Nội; 8:00–20:00 mỗi ngày; 0901234567 as a `tel:` link; hello@mayngot.vn as a `mailto:` link. A line whose value is empty is not shown.
5. Photo credits show small at the very foot.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | Any public page | The footer is read | It shows the line, the "Cakes", "Help" and "Visit or call" headings |
| AC-2 | Three kinds exist | The "Cakes" list is read | Three links, each `/cakes?category=<id>` |
| AC-3 | The footer | "Shop sign-in" is pressed | The address is `/admin` |
| AC-4 | The footer | The contact lines are read | They are the address, hours, phone and email above, exactly |
| AC-5 | The footer | The phone and email are read | `href` is `tel:0901234567` and `mailto:hello@mayngot.vn` |
| AC-6 | The footer | The Zalo link is read | `href` is `https://zalo.me/0901234567` and it has the label "Message us on Zalo" |
| AC-7 | `contact.hours` is empty in content | The footer is read | No hours line |
| AC-8 | The footer | Its foot is read | The photo credits line shows |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| — | — | Not applicable: static content with no failure state in the design |

**Requirement SITE-003 — Bag drawer**

*As a* visitor, *I want* the bag as a panel over the page, *so that* I see what I chose without leaving it.

Behaviour:

1. The panel opens from the right edge over a dark overlay with the title "Your bag" and a close button (label "Close"); Esc, the overlay and the close button close it; focus stays inside while open.
2. Each line shows the photo, the name, the size and the wish in quotes after the size when one was written, the line price, a quantity stepper (1–10) and a remove button (label "Remove <name>").
3. With lines, the foot shows "Cakes" with the subtotal and a "Check out" link to `/checkout` that closes the panel.
4. With no lines it shows "Nothing in your bag yet. Choose a cake, its size and its message, and it waits here." and no foot.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | The bag has one cake | The bag button is pressed | The panel shows the title "Your bag" and the line with its name, size, wish and price |
| AC-2 | The panel is open | Esc is pressed | It closes |
| AC-3 | A line with quantity 1 | The stepper is raised to 3 | The line price and subtotal show three times the unit price |
| AC-4 | A line | "Remove <name>" is pressed | The line is gone and the header count falls |
| AC-5 | Lines in the bag | "Check out" is pressed | The panel closes and the address is `/checkout` |
| AC-6 | The bag is empty | The panel is opened | The empty sentence shows and there is no "Check out" |
| AC-7 | A line at quantity 10 | The stepper is raised | It stays 10 |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Boundary | Quantity at 1 or 10 | The stepper does not go below 1 or above 10 |

**Requirement SITE-004 — Call and Zalo dock**

*As a* visitor on a phone, *I want* call and Zalo buttons always within reach, *so that* I can ask the shop in one tap.

Behaviour:

1. Below 1024px two round buttons are fixed at the lower right, 16px in: Zalo (label "Message us on Zalo", opens `https://zalo.me/0901234567` in a new tab) and Call (label "Call us", `tel:0901234567`). From 1024px they are not shown.
2. Each shows only when its number is in the content. The page's bottom padding leaves the footer's last line and submit buttons clear of the buttons.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | 390px wide, any public page | The page is read | A Call button with `tel:0901234567` and a Zalo button with `https://zalo.me/0901234567` are fixed at the lower right |
| AC-2 | 1280px wide | The page is read | Neither button shows |
| AC-3 | `contact.zalo` is empty | The page is read | Only the Call button shows |
| AC-4 | Both numbers empty | The page is read | No dock |
| AC-5 | 390px wide, scrolled to the foot | The footer's last line is read | It is not covered by the dock |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| — | — | Not applicable: two links; the call and the chat open outside the site |

**Requirement SITE-005 — Home page**

*As a* visitor, *I want* an opening page that shows the shop and its best cakes, *so that* I can start choosing at once.

Behaviour:

1. **Hero** (dark panel): the label "Cake shop · Ngõ Huế, Hà Nội"; the three-line heading "Birthday cakes / Baked. To order / For your day" with the pill "Choose a cake" (to `/cakes`) on the last line; the line "Order by 18:00 and your cake is ready from 9:00 tomorrow."; up to three round cake photos and the count "<cakes baked>+" with "cakes baked in Ngõ Huế"; a photograph filling the right half (alt "A chocolate birthday cake with its candles lit").
2. **Led cakes**: up to three tinted cards of the cakes marked "Lead with it" that are on sale, in the kind's tint order; each card is one link to the cake page and shows the kind pill, the name, a photo, and a bar "from <small price>" with a round arrow.
3. **Where the fruit comes from**: each origin as a mark with its place and what comes from there; pressing it opens `/cakes?q=<its search word>`.
4. **Cake of the month**: the cake marked "Cake of the month" with a tile "Inside, top to bottom" listing its layers, its photo, "Cake of the month" heading, name, description, the button "See this cake" and "from <price>". Nothing shows when no cake is marked.
5. **Before you order**: heading "Before you order", the line "Three things people ask us most, each one click away.", three rows each with title, line and arrow — "Track your order" (`/track`), "Delivery and pickup" (`/contact`), "Who bakes your cake" (`/about`) — and a photograph.
6. **Promises**: three centred items on the peach tint — "Cash when it arrives", "Order by 18:00", "Your message, free" — each with its line.
7. **The counter**: heading "More from the counter", the line "The rest of what we are taking orders for, each with its price for the smallest size.", chips "All cakes" and one per kind (to `/cakes?category=<id>`), up to eight compact cards (rating pill, name, price, one taste line, "choose" pill) of live cakes that are neither led nor of the month, and "See every cake (<number of live cakes>)".
8. **Reviews**: heading "What people say", three review cards, and when ratings exist the line "<average> from <count> ratings" with stars that links to `/about#reviews`. The average is the cakes' ratings weighted by their rating counts, to one decimal; the count is the sum of the cakes' counts.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | `/` | It is opened | The hero label, the three heading lines and the proof line show |
| AC-2 | `/` | The pill "Choose a cake" is pressed | The address is `/cakes` and the count of cakes shows |
| AC-3 | The shop's `cakes_baked` is 9400 | The hero proof is read | It reads "9400+" and "cakes baked in Ngõ Huế" (and shows a stored change of the figure) |
| AC-4 | Three live cakes with "Lead with it" | The page is read | Three tinted cards, each with kind pill, name, "from" price |
| AC-5 | A led card | It is pressed | The address is `/cakes/<id>` |
| AC-6 | A cake with "Lead with it" turned off | The page is read | It is not among the led cards |
| AC-7 | An origin with search word `da-lat` | Its mark is pressed | The address is `/cakes?q=da-lat` |
| AC-8 | A cake marked "Cake of the month" | The page is read | Its name, description, layers, "See this cake" and its small price show; the button goes to `/cakes/<id>` |
| AC-9 | No cake is marked | The page is read | The section is absent |
| AC-10 | `/` | The "Before you order" rows are read | Three rows with the titles above and the links `/track`, `/contact`, `/about` |
| AC-11 | `/` | The promises are read | The three titles "Cash when it arrives", "Order by 18:00", "Your message, free" show with their lines |
| AC-12 | Live cakes that are not led and not of the month | The counter is read | At most eight compact cards, none a led or month cake, each with name and price |
| AC-13 | Three kinds | The chips are read | "All cakes" plus three chips, each to `/cakes?category=<id>` |
| AC-14 | 20 live cakes | The link under the counter is read | It reads "See every cake (20)" and goes to `/cakes` |
| AC-15 | Cakes rated 5.0 ×10 and 4.0 ×30 | The reviews line is read | "4.3 from 40 ratings", linking to `/about#reviews` |
| AC-16 | Reviews r01, r13, r25 exist | The reviews are read | Those three cards show under "What people say" |
| AC-17 | No cake has a rating | The reviews heading is read | The rating line is absent |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Absent data | A section's records are absent (no origins, no month cake, no reviews, no led cakes) | That section is not drawn; the rest of the page is unchanged |

**Requirement SITE-006 — The counter: search and filters**

*As a* visitor, *I want* to narrow the cakes by kind, price, size and a word, *so that* I can find "mousse under 400.000 ₫".

Behaviour:

1. The page shows the breadcrumb (home icon, "Cakes", and the kind when one is chosen), a dark band with the heading "Our counter. Today" (the kind's name when one is chosen), the count of cakes with "cakes", a line ("The cakes we are taking orders for, each in two or three sizes. Prices are for the smallest size." or the chosen kind's line), a search box (placeholder "Search: strawberry, mango…") and an order select.
2. The chip band offers: "All"; one chip per kind (with its tint dot); the price bands "Under 300.000 ₫", "300.000–400.000 ₫", "Over 400.000 ₫" (by the smallest size's price: up to 299999; 300000–400000; 400001 and over); and "Serves 12 or more" (cakes made in the large size). A pressed chip is dark; pressing it again clears it.
3. The order select offers "Our order" (default), "Price, low to high", "Price, high to low", "Best rated".
4. Only cakes on sale are listed. Every choice (kind, price band, large, order, word, page) lives in the address, so a copied link shows the same list.
5. When a word is typed the line "Cakes with “<word>”" shows. The search ignores case and accents and looks in name, the one-line taste, description and layers.
6. The cakes are tinted cards three to a row (one on a phone), twelve to a page, with "Previous" / "<page> / <pages>" / "Next" when there is more than one page; "Previous" is disabled on page 1 and "Next" on the last.
7. With no match the panel "No cake matches that." with the line "Try fewer filters or another word — every cake is listed with what goes into it." and the button "Show every cake" shows; the button clears every choice.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | `/cakes` | It is opened | The heading, a count equal to the number of live cakes with "cakes", the search box and the order select show |
| AC-2 | `/cakes` | The chip "Mousse" is pressed | The address has `category=mousse`, the heading becomes "Mousse", the breadcrumb ends in "Mousse", and only mousse cakes show |
| AC-3 | "Mousse" is chosen | It is pressed again | The filter clears |
| AC-4 | `/cakes` | "Under 300.000 ₫" is pressed | Every card's "from" price is under 300.000 ₫ |
| AC-5 | `/cakes` | "300.000–400.000 ₫" is pressed | Every card's price is between 300.000 ₫ and 400.000 ₫ inclusive |
| AC-6 | `/cakes` | "Over 400.000 ₫" is pressed | Every card's price is above 400.000 ₫ |
| AC-7 | `/cakes` | "Serves 12 or more" is pressed | Only cakes with a large size show |
| AC-8 | `/cakes` | "strawberry" is typed | Only cakes containing it in name, taste line, description or a layer show, and "Cakes with “strawberry”" shows |
| AC-9 | A cake whose name has "Mứt" | "mut" is typed | It is found |
| AC-10 | `/cakes` | "Price, low to high" is chosen | The "from" prices never decrease down the list |
| AC-11 | `/cakes` | "Price, high to low" is chosen | They never increase |
| AC-12 | `/cakes` | "Best rated" is chosen | Higher ratings come first |
| AC-13 | Mousse and "Under 400.000" chosen | The address is copied and opened in a new tab | The same filters and cakes show |
| AC-14 | More than 12 cakes | `/cakes` is opened | Twelve cards, "1 / n", "Previous" disabled; "Next" shows page 2 |
| AC-15 | The last page | It is opened | "Next" is disabled |
| AC-16 | A word matching nothing | It is typed | "No cake matches that." and its line show, no cards |
| AC-17 | The empty panel | "Show every cake" is pressed | The word and every chip clear and all cakes show |
| AC-18 | A sold-out or draft cake exists | `/cakes` is read | It is not listed |
| AC-19 | `/cakes#search` | It is opened from the header icon | The page shows with the search box on it |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Empty result | No cake matches | The "No cake matches that." panel (AC-16) |
| Boundary | A price of exactly 300000 or 400000 | In the "300.000–400.000 ₫" band only |

**Requirement SITE-007 — One cake: size, price, wish, add to bag**

*As a* visitor, *I want* to choose a size, write the wish for the top and add the cake to my bag, *so that* the order carries exactly what I want.

Behaviour:

1. The page shows the breadcrumb ("Cakes", then its kind), a large photo with small round pictures to switch between the cake's pictures when there is more than one, and the cake's tinted card at the right.
2. The card shows: the kind pill; the rating line (stars, number, "<count> ratings", linking to `#reviews`) when rated; the name; the one-line taste; the price in large type for the chosen size with "<size> · <serves>"; the size chips ("Size"), each showing the size and whom it serves, only for sizes that have a price (small 16 cm, medium 20 cm, large 24 cm; for choux boxes of 6, 12, 20); small is chosen first.
3. "Message on the cake" is a text box with the placeholder "Happy birthday Lan" that accepts at most the shop's `message_limit` letters (30) and counts "<n> letters left"; under it the hint "Piped in chocolate on top, free. Leave it empty for no message."
4. A quantity stepper (1–10) and the button "Add to bag". After pressing, the button reads "Added — add another" with a check, the bag count rises by the quantity, and a link "View your bag" to `/bag` shows. Adding the same cake, size and wish again raises that line's quantity; a different size or wish is another line.
5. A cake that is not on sale shows the disabled button "Sold out this week".
6. Three lines under the button: "Earliest day:" with the first day an order can be received (tomorrow before the shop's cut-off, 18:00; the day after tomorrow after it), "Delivered in the inner districts, or collected at 12 Ngõ Huế", "Pay in cash when it arrives".
7. Below: "What is inside" with the layers numbered top to bottom; a facts list (Sizes with prices, Serves, Contains, Keeps, Message "30 letters free", Order by "18:00 the day before"); tabs "About this cake", "Delivery and pickup", "Changing an order" (the shop's change rule and no-show rule); the reviews of this cake under "What people said"; and up to three more cakes of the same kind.
8. An unknown cake shows "That cake is not on the counter any more." with the button "See today's cakes".

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | A cake with three prices | Its page is opened | Three size chips show, the small is chosen and the large price shows for the small size |
| AC-2 | The same | The medium chip is pressed | The big price changes to the medium price and the line reads the size and whom it serves |
| AC-3 | A cake with no `price_l` | Its page is opened | Only two chips show |
| AC-4 | The message box | 31 letters are typed with limit 30 | Only 30 are kept and "0 letters left" shows |
| AC-5 | The message box | "Happy birthday Lan" is typed | "12 letters left" shows |
| AC-6 | The page | The hint is read | "Piped in chocolate on top, free. Leave it empty for no message." |
| AC-7 | Size medium, wish "Happy birthday Lan", quantity 2 | "Add to bag" is pressed | The bag holds that cake with that size, wish and quantity 2; the button reads "Added — add another" and "View your bag" shows |
| AC-8 | The same line is added again | "Add to bag" is pressed | One line with a quantity raised, not two lines |
| AC-9 | The same cake, another wish | "Add to bag" is pressed | A second line |
| AC-10 | The quantity stepper | It is raised past 10 | It stays 10 |
| AC-11 | A cake with status sold-out | Its page is opened (as an admin) | The button reads "Sold out this week" and is disabled |
| AC-12 | Before 18:00 on 10 June | The earliest-day line is read | It names 11 June |
| AC-13 | After 18:00 on 10 June | The earliest-day line is read | It names 12 June |
| AC-14 | A cake with layers | The "What is inside" list is read | Numbered 1…n in order |
| AC-15 | A cake | The facts are read | Sizes, Serves, Contains, Keeps, Message, Order by rows show with the cake's and the shop's values |
| AC-16 | The three tabs | Each is pressed | "About this cake" shows the description, "Delivery and pickup" the delivery text, "Changing an order" the two shop rules |
| AC-17 | A cake with reviews | The page is read | "What people said" shows its reviews and the rating line |
| AC-18 | A cake with no reviews | The page is read | The reviews section is absent |
| AC-19 | A cake with a second picture | The page is read | Round picture buttons show; pressing the second shows it large |
| AC-20 | `/cakes/nope` | It is opened | "That cake is not on the counter any more." and "See today's cakes" (to `/cakes`) |
| AC-21 | A cake with kind mousse | The foot is read | Up to three other live mousse cakes under "More Mousse" |
| AC-22 | The rating line | It is pressed | The page scrolls to the reviews |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Not found | Unknown cake id | The not-found screen (AC-20) |
| Boundary | Message at the limit | Accepted; one more letter is not typed |
| Loading | The record has not arrived | A blank wait area, no content flash |

**Requirement SITE-008 — The bag page**

*As a* visitor, *I want* to review my cakes, change a wish and see delivery, *so that* I check out knowing what I will pay before delivery.

Behaviour:

1. The page shows the heading "Your bag" and the link "Keep choosing" (to `/cakes`). Each line has a photo and name (links to the cake), the size, the line price, the wish in quotes or "No message", the link "Add a message" / "Change", a quantity stepper (1–10) and "Remove".
2. "Change" opens a text box limited to the shop's `message_limit` and a "Save" button; saving changes the line's wish (a line with the same cake, size and new wish stays one line).
3. The summary ("Summary") shows "Cakes" (subtotal), "Delivery" ("Free" when the subtotal is at least the shop's free-delivery figure 700.000 ₫, otherwise "from <the cheapest district's fee>"), a progress bar with "Add <amount> more for free delivery." or "Delivery is free for this order.", "Before delivery" with the subtotal, the pill "Check out" (to `/checkout`) and three lines: "Cash on delivery — nothing to pay now", "Order by 18:00 for tomorrow", "Candles, a knife and plates come free".
4. An empty bag shows the heading "Your bag is empty", the sentence "Nothing in your bag yet. Choose a cake, its size and its message, and it waits here.", the pill "Choose a cake" and up to three led cakes as cards.
5. The bag is kept on the visitor's browser between visits.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | Two lines in the bag | `/bag` is opened | Two lines with photo, name, size, price, wish and stepper, and the subtotal is the sum of line prices |
| AC-2 | A line with no wish | The line is read | "No message" and "Add a message" show |
| AC-3 | A line with a wish | "Change" is pressed, a new wish typed, "Save" pressed | The line shows the new wish in quotes |
| AC-4 | Change box | 31 letters typed with limit 30 | Only 30 are kept |
| AC-5 | Subtotal 500.000 ₫, free from 700.000 ₫ | The summary is read | "Delivery" shows "from <fee>" and "Add 200.000 ₫ more for free delivery." |
| AC-6 | Subtotal 700.000 ₫ | The summary is read | "Delivery" shows "Free" and "Delivery is free for this order." |
| AC-7 | The summary | The three reassurance lines are read | The three sentences above |
| AC-8 | Lines | "Check out" is pressed | The address is `/checkout` |
| AC-9 | A line | "Remove" is pressed | It is gone |
| AC-10 | An empty bag | `/bag` is opened | "Your bag is empty", the sentence, "Choose a cake" and the led cards show |
| AC-11 | A bag with lines | The page is reloaded | The same lines show |
| AC-12 | Lines | "Keep choosing" is pressed | The address is `/cakes` |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Empty | No lines | The empty-bag screen (AC-10) |
| Boundary | Quantity 1 or 10 | Stepper stops there |

**Requirement SITE-009 — Our story: who is behind it and what customers say**

*As a* visitor, *I want* to read the shop's story, meet the team and see what customers say, *so that* I trust the shop before I order.

Behaviour:

1. The opening shows the label "Since 2019 · Ngõ Huế, Hà Nội", the heading "A small kitchen / In Ngõ Huế", the two story paragraphs, three figures — "<cakes baked>+" with "cakes baked", the year opened with "the year we opened", and the shop's rating with "average from <count>" — and a tall photograph on a tinted card. The rating is the cakes' ratings weighted by their counts, to one decimal; the count is the sum of the cakes' counts.
2. "How a cake is made": four numbered cards, each in its own tint, with when and what ("The day before", "That night", "The morning", "Your time slot").
3. "Four of us, one kitchen": one card per team member with name, role and one line.
4. "What customers say" (anchor `#reviews`): the six most recent reviews by date, each with first name, stars, date, the cake's name, the size bought and the words; and when ratings exist the stars line "<average> <count> ratings".
5. "Questions before you order" (anchor `#questions`): a photo and each question as a closed row with a plus that opens to show its answer.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | `/about` | It is opened | The label, the heading and both story paragraphs show |
| AC-2 | The shop's `cakes_baked` 9400 and `founded` 2019 | The figures are read | "9400+ cakes baked" and "2019 the year we opened" |
| AC-3 | Cakes rated 5.0 ×10 and 4.0 ×30 | The rating figure is read | "4.3" with "average from 40" |
| AC-4 | The page | The steps are read | Four numbered cards "The day before", "That night", "The morning", "Your time slot" with their sentences |
| AC-5 | Four team records | The team is read | Four cards with name, role and line |
| AC-6 | Ten reviews with different dates | "What customers say" is read | The six with the latest dates, newest first |
| AC-7 | A review | It is read | First name, stars, date, cake name, size and words show |
| AC-8 | `/about#reviews` | It is opened | The page scrolls to the reviews |
| AC-9 | FAQ records | The questions are read | Each question is a closed row; pressing one shows its answer and rotates its plus |
| AC-10 | No team records | The page is read | The team section is absent |
| AC-11 | No reviews | The page is read | The reviews section is absent |
| AC-12 | No questions | The page is read | The questions section is absent |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Absent data | A list is empty | Its section is not drawn (AC-10–12) |

**Requirement SITE-010 — Contact page: reach the shop, the map, the hours, the districts**

*As a* visitor, *I want* the phone, Zalo, email, address, hours, a map and the delivery fees, *so that* I can call, message or visit.

Behaviour:

1. A dark panel with the heading "Call, message or visit" and the line "Ask about a cake, a size or a delivery. We answer the phone and Zalo during opening hours."
2. A list with a mark for each of: Phone 0901234567 (`tel:0901234567`), Zalo 0901234567 (`https://zalo.me/0901234567`, new tab), Email hello@mayngot.vn (`mailto:`), Shop address 12 Ngõ Huế, Hai Bà Trưng, Hà Nội, Open "8:00–20:00 mỗi ngày". A row whose value is empty is not shown. Phone, Zalo and Email rows carry an outward arrow.
3. The pink panel "Write to us" with the line "Your name, a phone or email, and your question. We reply the same day." and the message form (SITE-011).
4. The map: an embedded Google map of the shop name and address, with a pin placeholder behind it, and under it a bar with the shop name, the address and the button "Open in Google Maps" (new tab, to a Google Maps search of the name and address). The address and the button show even when the map is slow or fails to load.
5. "Where we deliver": the line "Fees by district, paid with the cake. Delivery is free for orders from 700.000 ₫", and a table (labelled "Delivery fee by district") of every district with its road time and fee, cheapest fee first.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | `/contact` | It is opened | The heading "Call, message or visit" and its lead line show |
| AC-2 | The page | The five rows are read | Exactly: Phone 0901234567, Zalo 0901234567, Email hello@mayngot.vn, Shop 12 Ngõ Huế, Hai Bà Trưng, Hà Nội, Open 8:00–20:00 mỗi ngày |
| AC-3 | The page | The phone row is pressed | The link is `tel:0901234567` |
| AC-4 | The page | The Zalo row is read | `href` is `https://zalo.me/0901234567` and opens in a new tab |
| AC-5 | The page | The email row is read | `href` is `mailto:hello@mayngot.vn` |
| AC-6 | `contact.zalo` empty | The page is read | No Zalo row |
| AC-7 | The page | The map is read | An embedded map whose query contains "Mây Ngọt" and the address |
| AC-8 | The map fails to load | The bar is read | The name, the address and "Open in Google Maps" still show |
| AC-9 | The page | "Open in Google Maps" is read | It opens a Google Maps search of the name and address in a new tab |
| AC-10 | Twelve districts | The table is read | Twelve rows (district, road time, fee), fees never decreasing; Hai Bà Trưng 15.000 ₫ first, Hà Đông 50.000 ₫ last |
| AC-11 | `free_delivery_from` 700000 | The line above the table is read | It ends "700.000 ₫" |
| AC-12 | The page | "Write to us" and its line are read | Heading and sentence show above the form |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Upstream failure | The map cannot load | The bar under it keeps the address and the link (AC-8) |
| Absent data | A contact value is empty | Its row is not shown (AC-6) |

**Requirement SITE-011 — Message form**

*As a* visitor, *I want* to send the shop a message from the site, *so that* I can ask without phoning.

Behaviour:

1. The form has "Your name" (required), "Phone or email" (required), "Your question" (a text area) and the button "Send message"; a hidden field named `website` that people never see.
2. On send the button reads "Sending…" and is disabled; the message reaches the owner in Agent Team with the name, the reply contact, the message, the hidden field's value and the page path.
3. On success the form is replaced by "Thank you — we have your message and will reply today."
4. On failure the error sentence the service gave (or "The message could not be sent. Please try again, or call us.") shows as an alert above the button and the typed text stays.
5. When the site is not connected to Agent Team, the line "This form is not connected yet — please call or message us on Zalo instead." shows above the button.

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | `/contact` | The form is read | Labels "Your name", "Phone or email", "Your question" and the button "Send message" |
| AC-2 | Name and phone empty | "Send message" is pressed | The browser blocks the send; nothing is posted |
| AC-3 | Name "Lan", phone "0912345678", message "Hello" | "Send message" is pressed | One request carries `name` "Lan", `reply_to` "0912345678", `message` "Hello", `page` "/contact" |
| AC-4 | The send is pending | The button is read | "Sending…" and disabled |
| AC-5 | The service accepts | The send finishes | "Thank you — we have your message and will reply today." replaces the form |
| AC-6 | The service answers an error with a sentence | The send finishes | That sentence shows as an alert and the typed text remains |
| AC-7 | The service is unreachable | The send finishes | "The message could not be sent. Please try again, or call us." shows |
| AC-8 | The hidden field | The page is read | It is off-screen, not tabbable and hidden from assistive technology |
| AC-9 | The site has no Agent Team key | The form is read | "This form is not connected yet — please call or message us on Zalo instead." shows |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| Invalid input | Name or contact empty | Blocked by the browser, no request (AC-2) |
| Upstream failure | Service unreachable or refuses | Alert with a sentence, no loss of text (AC-6, AC-7) |
| Bot | The hidden field is filled | The value is sent with the message so the service can refuse it |

**Requirement SITE-012 — Page titles and descriptions**

*As a* visitor arriving from a search result, *I want* each page to have its own title and description, *so that* I see what it is before I open it.

Behaviour:

1. Each public page sets its browser title and its meta description from its own words (`pages.<page>.title`, `pages.<page>.description`), e.g. Home "Birthday cakes, mousse and choux in Hà Nội".

**Acceptance criteria**

| # | Given | When | Then |
|---|---|---|---|
| AC-1 | `/` | It is opened | The title contains "Birthday cakes, mousse and choux in Hà Nội" |
| AC-2 | `/contact` | It is opened | The title contains "Contact" and the description names "12 Ngõ Huế" |
| AC-3 | `/cakes`, `/about`, `/bag` | Each is opened | Each has a title and description different from Home's |

**Failure, boundary and permission behaviour**

| Case | Condition | Expected behaviour |
|---|---|---|
| — | — | Not applicable: static text |

## 5. Screens

| Screen | Section in the design | Functions it serves | States that must exist |
|---|---|---|---|
| Header, mobile menu | Header between two hairlines | SITE-001 | default (menu closed), menu open (below 1024px) |
| Bag drawer | Panel from the right | SITE-003 | with items, empty |
| Footer | Foot of every page | SITE-002 | default |
| Dock | Two round buttons, below 1024px | SITE-004 | default |
| Home `/` | Hero, led cards, fruit origins, cake of the month, before you order, promises, counter, reviews | SITE-005 | default |
| Cakes `/cakes` | The counter | SITE-006 | default, empty ("No cake matches that.") |
| Cake `/cakes/:id` | One cake | SITE-007 | default, added ("Added — add another"), sold out, loading (blank wait area), not found |
| Bag `/bag` | The bag | SITE-008 | with items, line being edited, empty |
| Our story `/about` | Story, steps, team, reviews, questions | SITE-009 | default, question open |
| Contact `/contact` | Contact list, form, map, districts | SITE-010, SITE-011 | default; form: idle, sending, sent, failed |

## 6. Non-functional requirements

| Area | Requirement |
|---|---|
| Responsive | Layout follows the design's breakpoints: single column and mobile menu below 640px, StatusLine four columns from 640px, desktop nav and no dock from 1024px |
| Accessibility | Icon-only buttons carry a label; size chips and bag-line choices are radio groups; the bag drawer traps focus and closes on Esc; text contrast is as in the design system's audit (≥ 4.5:1 for text). Known deviation recorded in the design system: field borders are about 2.8:1 and no explicit focus ring is drawn |
| Localisation | Words are the owner's, as in `content.json` (English, with the owner's Vietnamese hours line); prices are in VND with a dot as thousands separator and "₫" (e.g. 15.000 ₫); dates are formatted for `vi-VN` |
| Motion | The "lively" motion level; reduced-motion visitors get no motion |
| Privacy | The message form sends only what the visitor types and the page path; the bag is stored on the visitor's own browser |

## 7. Dependencies and assumptions

- **Depends on:** `data` for every record the pages show; Agent Team's site service for the message form (key and address in `site.json`); Google Maps for the embedded map; `zalo.me` for the chat link.
- **Assumption:** "Earliest day" follows the shop's cut-off 18:00 in Hà Nội's time zone (UTC+7).
- **Assumption:** the shop's rating on Home and Our story counts only the cakes the API serves (live cakes).
- **Assumption:** Home's three review cards are the reviews r01, r13 and r25, as the approved design picked them.

| Open question | Proposed default | Who decides |
|---|---|---|
| The design draws no 404 page for unknown addresses | None built | Stakeholder |

## 8. Traceability

| Plan item | Requirement ids | Test cases |
|---|---|---|
| The site as designed | SITE-001, SITE-002, SITE-003, SITE-004, SITE-005, SITE-006, SITE-007, SITE-008, SITE-009, SITE-010, SITE-011, SITE-012 | `test-cases/the-site-as-designed.md` |
