# Brief coverage

Every line of the owner's form, quoted as the brief writes it, and the requirements that meet it. No document was listed in `data/owner/`; nothing further to cover.

## WHAT IT MUST DO

| Brief line | Requirements |
|---|---|
| show what is offered — the menu, the products, the services — with prices | SITE-005, SITE-006, SITE-007 (cakes with prices by size); DATA-002–DATA-007 (served from the database); ADMIN-011, ADMIN-012 (kept current) |
| a cart and online ordering | SITE-001, SITE-003, SITE-008 (bag); ORDERS-001–ORDERS-006 (checkout and placing); ORDERS-007–ORDERS-011 (tracking) |
| an admin area where the owner manages the content and the records | ADMIN-001–ADMIN-005 (sign-in and guard); ADMIN-006–ADMIN-010 (orders); ADMIN-011–ADMIN-015 (cakes, kinds); ADMIN-016, ADMIN-017 (districts, reviews) |
| search across the site, with filters | SITE-006 (word, kind, price, size, order), SITE-001 (search icon), SITE-005 (fruit origin links); DATA-003–DATA-005; ADMIN-006, ADMIN-011 (search and filters in the owner's lists) |
| a way to call or message | SITE-004 (call and Zalo dock), SITE-002, SITE-010 (call, Zalo, email links), SITE-011 (message form) |
| the address on a map, and the opening hours | SITE-010 (map, address, "Open in Google Maps", hours), SITE-002 (footer) |
| who is behind it: the story, the team, what customers say | SITE-009 (story, team, reviews, questions), SITE-005 (reviews on Home); ADMIN-017 (reviews kept by the owner) |
| Tra cứu đơn bằng mã đơn và số điện thoại (in the owner's words) | ORDERS-007, ORDERS-008, ORDERS-009, ORDERS-010, ORDERS-011 |
| Ghi lời chúc lên bánh và chọn ngày nhận (in the owner's words) | SITE-007 (wish on the cake page), SITE-008 (wish in the bag); ORDERS-001 (wish per cake), ORDERS-002 (receive day and slot); ADMIN-007 (the baker sees the wish) |

## WHAT THE FEATURES NEED

| Brief line | Requirements |
|---|---|
| People pay by: cash on delivery. | ORDERS-004 (payment always cash on delivery), ORDERS-005 (payment block and "What happens next"), ORDERS-010 (to pay on arrival); SITE-007, SITE-008 (cash-on-delivery lines) |
| Who signs in: the owner and admins only. | ADMIN-001–ADMIN-005; DATA-007 (orders refused to visitors); SITE-001 (customers have no sign-in; "Sign in" is the shop's) |

## HOW CUSTOMERS GET IN TOUCH

| Brief line | Requirements |
|---|---|
| a phone call — a button that dials the number, always within reach on a phone | SITE-004 (dock, `tel:0901234567`), SITE-010, SITE-002, ORDERS-009 ("Or call"), ORDERS-010 ("Call us") |
| a Zalo message — a button that opens a chat with the business's Zalo | SITE-004 (dock, `https://zalo.me/0901234567`), SITE-010, SITE-002, ORDERS-010 |
| a message form on the site — name, phone or email, message; the owner reads what is sent in Agent Team | SITE-011 (form on `/contact` sending to Agent Team); ORDERS-005 (copy of each order to the same inbox — an addition beyond the brief, noted in the orders SRS §7) |

## THE OWNER'S OWN DETAILS

| Brief line | Requirements |
|---|---|
| Phone: 0901234567 · Zalo: 0901234567 · Email: hello@mayngot.vn · Address: 12 Ngõ Huế, Hai Bà Trưng, Hà Nội · Opening hours: 8:00–20:00 mỗi ngày | SITE-002 (footer, exactly), SITE-010 (contact list and map, exactly), SITE-004 |
