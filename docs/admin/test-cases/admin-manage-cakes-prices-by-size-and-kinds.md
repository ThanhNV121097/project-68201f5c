# Test cases — Admin: manage cakes, prices by size and kinds

Module: `admin` · Plan item 6 · Story: `docs/admin/stories/admin-manage-cakes-prices-by-size-and-kinds.md`
Contracts: `docs/architecture/services.md` A5, C1–C6, P1–P4, §3.7 shared rules.

**Risk level: high.** The writes change prices that customers are charged and decide which cakes can be ordered; they also store uploaded files and delete records. Every criterion has a case, failures are exercised where the story names them, and the denied (no session) role is covered.

**Conventions.** "Signed in" means an owner or admin session (the two roles do the same things; the case that names the owner is repeated for the admin only in the access case). Prices are whole VND; the UI writes them with dots (280.000). Admin API errors use the envelope `{error:{code,message,details[]}}`; `error.message` of a `VALIDATION_FAILED` equals the first `details[].message`. A request body field the contract does not define, or a read-only one (`id`, `seq`, `_source`, `tint`, timestamps), is `400 MALFORMED_REQUEST` with `details[].code = UNKNOWN_FIELD`. A failed store query is `500 INTERNAL`.

## Cakes list

**Scenario**: List shows all 15 cakes, columns and paging
**Given**: Signed in; the database holds 15 cakes of mixed status (live, sold-out, draft).
**When**: Open `/admin/cakes`.
**Then**: The table has a photo column and the headings "Cake", "Kind", "Small", "Medium", "Large", "Status"; 15 rows are listed (all statuses, including hidden ones); the pager text reads "1–15 of 15". With 21 cakes in the database the first page has 20 rows and reads "1–20 of 21", and the next page reads "21–21 of 21".
Traces: SC-1 (ADMIN-011 AC-1)
Check: render_url

**Scenario**: Missing large price shows a dash
**Given**: Signed in; a cake with `price_l` null.
**When**: Open `/admin/cakes`.
**Then**: In that cake's row the Large cell reads "—"; its Small and Medium cells show formatted prices (e.g. "280.000 ₫").
Traces: SC-2 (ADMIN-011 AC-2)
Check: render_url

**Scenario**: Status filter and badge wording
**Given**: Signed in; the 15 mixed-status cakes, at least one of each status.
**When**: Open `/admin/cakes`, set the Status filter to "Sold out".
**Then**: Only sold-out cakes remain and the pager total matches their count; every Status badge reads "Sold out". With the filter cleared, the badges across the list read only "On sale", "Sold out" or "Draft".
Traces: SC-3 (ADMIN-011 AC-3)
Check: interact_page

**Scenario**: Kind filter
**Given**: Signed in; cakes of several kinds, at least one Mousse.
**When**: Set the Kind filter to "Mousse".
**Then**: Every remaining row's Kind cell reads "Mousse" and no other kind is listed; the pager total equals the mousse count.
Traces: SC-4 (ADMIN-011 AC-4)
Check: interact_page

**Scenario**: Search by "mango" and Clear filters
**Given**: Signed in; one cake with "mango" only in its taste line (`fact`), one only in its description, one only in `layers`, one only in its name, and one with none.
**When**: Type "mango" in the search box; then set Kind to any value; then press "Clear filters".
**Then**: After typing, exactly the four cakes containing "mango" are listed (case-insensitive) and the fifth is not; "Clear filters" is visible once any filter or search is set; after pressing it the search box is empty, filters are reset and all cakes are listed again, and the button is gone.
Traces: SC-5 (ADMIN-011 AC-5)
Check: interact_page

**Scenario**: No match state
**Given**: Signed in; the list is loaded.
**When**: Type "zzzzqq" in the search box.
**Then**: The table shows "Nothing matches those filters" with a "Clear filters" button; pressing it restores the list.
Traces: SC-5 (ADMIN-011 AC-5)
Check: interact_page

**Scenario**: Sorting by Small, Cake, Kind and Status
**Given**: Signed in; cakes with different small prices.
**When**: Press the "Small" heading; press it again; then press "Cake", "Kind", "Status" in turn.
**Then**: After the first press the rows are in ascending small-price order (read the Small cells); after the second, in descending order; each of Cake, Kind and Status reorders the rows by that column (first press ascending, second press reverses).
Traces: SC-6 (ADMIN-011 AC-11)
Check: interact_page

**Scenario**: Pressing a row opens the cake page
**Given**: Signed in; a cake with id `strawberry-red-velvet`.
**When**: Click its row (not the row menu).
**Then**: The location becomes `/admin/cakes/strawberry-red-velvet`.
Traces: SC-7 (ADMIN-011 AC-9)
Check: interact_page

**Scenario**: Add opens the dialog
**Given**: Signed in on `/admin/cakes`.
**When**: Press "Add".
**Then**: A dialog titled "Add to cakes" opens containing the cake form (Basics tab with the Name field); the page behind is still `/admin/cakes`.
Traces: SC-8 (ADMIN-011 AC-10)
Check: interact_page

**Scenario**: Row menu Delete asks and Cancel keeps the cake
**Given**: Signed in; a cake named "Mango Cloud" (any cake).
**When**: Open the row menu of that cake, choose "Delete", then press "Cancel".
**Then**: A confirmation reading "Delete Mango Cloud?" with a "Cancel" button appears; after Cancel the dialog closes, the row is still listed, and `GET /v1/products/<id>` as admin still returns 200.
Traces: SC-9 (ADMIN-011 AC-8)
Check: interact_page

**Scenario**: List failure notice and empty state
**Given**: (a) Signed in with the backend stopped after the page shell loaded, then the list reloaded (the gateway answers 502); (b) separately, the `products` table empty (all rows removed, restored afterwards).
**When**: Open `/admin/cakes` in each arrangement.
**Then**: (a) A notice shows the failure reason from the server or the connection and no table rows; (b) the table shows "Nothing here yet" with an "Add" button and no "Nothing matches those filters" text.
Traces: SC-10 (ADMIN-011 AC-12)
Check: render_url

## Hide and bring back

**Scenario**: Hide a live cake — list, badge, counter and home
**Given**: Signed in; a live cake "Mango Cloud" shown on `/cakes` and (if it is the lead cake or in the card set) on `/`.
**When**: Open its page `/admin/cakes/<id>`, set "On the counter" to "Sold out — hidden", press "Save changes"; then open `/admin/cakes` and, signed out, `/cakes` and `/`.
**Then**: "Saved." is shown; in the admin list its badge reads "Sold out"; the public `/cakes` and `/` no longer list "Mango Cloud".
Traces: SC-11 (ADMIN-011 AC-6, ADMIN-014 AC-1)
Check: interact_page

**Scenario**: Hidden cake page and API are not found
**Given**: The cake from the previous case is sold out; the visitor has no session.
**When**: Open `/cakes/<id>`; request `GET /v1/products/<id>` and `GET /v1/products?status=sold-out` with no cookie.
**Then**: The page shows "That cake is not on the counter any more."; the item request is `404` with `error.code = NOT_FOUND`; the list request is `200` with an empty `items` array and `total` 0 (visitors only ever see live cakes).
Traces: SC-12 (ADMIN-014 AC-2)
Check: render_url

**Scenario**: Hidden cake already in a bag cannot be ordered
**Given**: A visitor has put the live cake in the bag; an admin then sets the cake to "Sold out" (or "Draft"). (End to end once the order service has landed.)
**When**: The visitor submits `POST /v1/checkouts` with that cake in `lines` and otherwise valid fields.
**Then**: `422 VALIDATION_FAILED` with a detail `CAKE_UNAVAILABLE` on `lines[0].cake` and message "<cake name> is no longer available"; no order is stored (the order list count is unchanged).
Traces: SC-13 (ADMIN-014 AC-3)
Check: fetch_url

**Scenario**: Bring the cake back
**Given**: The cake is "Sold out"; signed in.
**When**: Open its cake page, set "On the counter" to "On sale", press "Save changes"; then open `/admin/cakes`, `/cakes` (signed out), and place an order containing it.
**Then**: "Saved." shows; the list badge reads "On sale"; `/cakes` lists the cake again; the order is accepted (`201`, status `received`).
Traces: SC-14 (ADMIN-011 AC-7, ADMIN-014 AC-4)
Check: interact_page

**Scenario**: Draft is absent everywhere public
**Given**: Signed in; a live cake.
**When**: Save it with status "Draft"; then, signed out, open `/cakes`, `/`, `/cakes/<id>`.
**Then**: It is absent from the `/cakes` list and the home page, and `/cakes/<id>` shows "That cake is not on the counter any more."; in the admin list its badge reads "Draft".
Traces: SC-15 (ADMIN-012 AC-12)
Check: render_url

**Scenario**: Saving "On the counter" fails
**Given**: Signed in on the cake page of a live cake; the backend then stopped (gateway answers 502).
**When**: Change "On the counter" to "Sold out — hidden" and press "Save changes".
**Then**: A notice with the failure reason is shown, "Saved." is not shown; after the backend is restarted and `/admin/cakes` reloaded, the cake's badge still reads "On sale" and `GET /v1/products/<id>` still returns it.
Traces: SC-16 (ADMIN-011 failure)
Check: interact_page

## Cake form and prices

**Scenario**: Cake form tabs, fields, labels and hints
**Given**: Signed in; cake `strawberry-red-velvet` exists.
**When**: Open `/admin/cakes/strawberry-red-velvet`.
**Then**: Four tabs read "Basics", "Prices by size", "Details", "More pictures"; each tab, when pressed, shows exactly the fields, labels and hint sentences listed in ADMIN-012 behaviour 1 of `docs/admin/SRS.md` word for word (read it at verification); the fields are filled with the cake's stored values and the size labels follow the kind's own size names.
Traces: SC-17 (ADMIN-012 AC-1)
Check: interact_page

**Scenario**: Add a cake with two sizes
**Given**: Signed in; kind "Mousse" exists.
**When**: Press "Add" on `/admin/cakes`, enter name "Test Mango Cake", kind "Mousse", small price 280.000, medium price 380.000, leave large empty, status "On sale", and save. Then `GET /v1/products/test-mango-cake` as admin and `POST /v1/admin/products` directly with `{"name":"API Cake","category":"<mousse id>","price":280000,"price_m":380000}`.
**Then**: The UI shows "Saved." and the list has the new row with Small "280.000 ₫", Medium "380.000 ₫", Large "—". The API create is `201` with a `Location: /v1/products/api-cake` header, a body with `price` 280000, `price_m` 380000, `price_l` null and `status` "draft" (the default).
Traces: SC-18 (ADMIN-012 AC-2)
Check: interact_page

**Scenario**: Public page shows exactly two size chips
**Given**: The "Test Mango Cake" from the previous case is "On sale".
**When**: Signed out, open `/cakes/test-mango-cake`.
**Then**: Exactly two size chips are shown, with the prices 280.000 ₫ and 380.000 ₫; no third chip exists; a checkout line with the missing size (`size` large) is refused `422` with `SIZE_UNAVAILABLE` on `lines[0].size`.
Traces: SC-19 (ADMIN-012 AC-3)
Check: render_url

**Scenario**: Price change reaches cake page, counter and home
**Given**: "Test Mango Cake" is on sale with small 280.000; it is displayed on `/` (set "Lead with it" or use a cake already on the home page).
**When**: Edit the small price to 300.000 and save; then, signed out, open `/cakes/test-mango-cake`, `/cakes`, `/`.
**Then**: The cake page small chip reads "300.000 ₫"; the counter card's "from" price reads "300.000 ₫"; the home card reads "300.000 ₫"; no page shows 280.000 ₫ for it. `GET /v1/products/test-mango-cake` returns `price` 300000 on the next request.
Traces: SC-20 (ADMIN-012 AC-4)
Check: render_url

**Scenario**: Bag shows the new price
**Given**: A visitor has "Test Mango Cake" small in the bag at 280.000; an admin then saves 300.000.
**When**: The visitor opens the bag.
**Then**: The line shows "300.000 ₫" and the total is computed from it; 280.000 is not shown.
Traces: SC-21 (ADMIN-012 AC-5)
Check: interact_page

**Scenario**: Empty name refused
**Given**: Signed in on a cake page or the Add dialog.
**When**: Clear the Name field and press "Save changes"; then `PATCH /v1/admin/products/<id>` with `{"name":"   "}`.
**Then**: A sentence appears under "Name" and "Saved." is not shown; reloading shows the old name; the API answers `422 VALIDATION_FAILED` with a detail `REQUIRED` on `name`, and `error.message` equals that detail's message.
Traces: SC-22 (ADMIN-012 AC-6)
Check: interact_page

**Scenario**: Empty small price refused
**Given**: Signed in on a cake page.
**When**: Clear the small price field and save; then `PATCH` with `{"price":null}`.
**Then**: A sentence appears under the small price field; nothing is saved (price unchanged after reload); the API answers `422 VALIDATION_FAILED` (price is not clearable).
Traces: SC-23 (ADMIN-012 AC-7)
Check: interact_page

**Scenario**: Price range boundaries
**Given**: Signed in on a cake page.
**When**: Save the small price as "abc", then 0, then 100000000, then 99999999, then 1; and the medium and large price as 0 and as 100000000 (two separate saves). Also `PATCH` `{"price":"abc"}`, `{"price":1.5}`, `{"price":0}`, `{"price":100000000}`, `{"price_m":100000000}`.
**Then**: "abc", 0 and 100000000 each show a sentence under the field and nothing is saved; 99999999 and 1 are each saved ("Saved." and the list shows them); a medium/large price of 0 or 100000000 is refused the same way. API: `"abc"` and `1.5` give `422 INVALID_FORMAT`; 0 and 100000000 give `422 OUT_OF_RANGE`; each names its field in `details[].field`.
Traces: SC-24 (ADMIN-012 AC-8)
Check: interact_page

**Scenario**: Name length limit
**Given**: Signed in; the Add dialog open with a kind and small price filled.
**When**: Save with a name of exactly 120 characters; then with a name of 121 characters; and `POST` the same two names through the API.
**Then**: 120 is accepted ("Saved.", `201`); 121 shows a sentence under "Name" and is not stored, API `422 VALIDATION_FAILED` with detail `TOO_LONG` on `name`.
Traces: SC-25 (ADMIN-012 AC-11)
Check: interact_page

**Scenario**: Successful save shows "Saved."
**Given**: Signed in on a cake page with a valid change (e.g. a new description).
**When**: Press "Save changes".
**Then**: While the request runs the button shows its saving state; then "Saved." appears and the new value is present after a reload. `PATCH` returns `200` with the full updated record; `PATCH` with `{}` returns `200` and changes nothing.
Traces: SC-26 (ADMIN-012 AC-9)
Check: interact_page

**Scenario**: Only one cake of the month
**Given**: Signed in; cake A has "Cake of the month" on; cake B has it off.
**When**: Open cake B, switch "Cake of the month" on and save.
**Then**: "Saved."; `GET /v1/products` as admin shows `month: true` on B only and `month: false` on A; no error from the save.
Traces: SC-27 (ADMIN-012 AC-10)
Check: fetch_url

**Scenario**: Generated ids follow the name
**Given**: Signed in; no cake with id `banh-dau` exists.
**When**: Create a cake named "Bánh Dâu"; create a second cake with the same name; then `POST` a body that includes `"id":"mine"`; then `POST` a cake named "!!!".
**Then**: The first has id `banh-dau`, the second `banh-dau-2`; the body with `id` is `400 MALFORMED_REQUEST` with detail `UNKNOWN_FIELD` and nothing created; the name "!!!" is `422 INVALID_FORMAT` on `name`. Renaming the first later does not change its id.
Traces: SC-28 (ADMIN-012 AC-16)
Check: fetch_url

**Scenario**: Delete refused for a cake in orders or reviews
**Given**: Signed in; a cake named "Mango Cloud" that appears in an order line or a review.
**When**: Open its cake page (or row menu), press "Delete", confirm; and `DELETE /v1/admin/products/<id>` directly.
**Then**: The page shows exactly "Mango Cloud is in orders or reviews and cannot be deleted. Mark it sold out instead."; the cake remains in the list; the API answers `409 CONFLICT` with detail `IN_USE` and that sentence in `error.message`; the order and review rows are unchanged.
Traces: SC-29 (ADMIN-012 AC-13)
Check: interact_page

**Scenario**: Delete a new cake
**Given**: Signed in; a cake just created with no orders or reviews.
**When**: Open its cake page, press "Delete", confirm; then `DELETE` the same id again.
**Then**: The location returns to `/admin/cakes`, the cake is not listed; the first API delete is `204` with no body, the second `404 NOT_FOUND`.
Traces: SC-30 (ADMIN-012 AC-14)
Check: interact_page

**Scenario**: Unknown cake id
**Given**: Signed in.
**When**: Open `/admin/cakes/nope`; `PATCH /v1/admin/products/nope` with `{}`.
**Then**: The page shows "This record is not here" with a "Back to the list" link that goes to `/admin/cakes`; the API answers `404 NOT_FOUND`.
Traces: SC-31 (ADMIN-012 AC-15)
Check: interact_page

**Scenario**: Save fails and the typed values stay
**Given**: Signed in on a cake page; the backend then stopped.
**When**: Type a new name and a new small price and press "Save changes".
**Then**: A notice with the failure is shown, no "Saved."; the fields still hold the typed name and price; after the backend restarts, `GET /v1/products/<id>` shows the old name and price (nothing partly saved). With the backend running, `PATCH` `{"name":"New","price":0}` is `422` and the name is not changed either (a save is one transaction).
Traces: SC-32 (ADMIN-012 AC-18)
Check: interact_page

## Photographs

**Scenario**: A 1 MB JPEG is stored and shown publicly
**Given**: Signed in on a cake page; a valid 1 MB JPEG file.
**When**: Choose it in the "Photograph" field, see the chosen picture preview, press "Save changes"; then, signed out, open the cake's public page and request the picture's address with no cookie. Also `POST /v1/admin/uploads` with that file as the part `file`.
**Then**: The cake page shows the picture, with an `img` source on the shop's own address (`/v1/uploads/<uuid>` or its proxied path, not an external host) that loads (natural width above 0); the picture request is `200` with `Content-Type: image/jpeg`, `Cache-Control: public, max-age=31536000, immutable` and `X-Content-Type-Options: nosniff`. The API upload answers `201` with `ref` `uploads/<uuid>`, `content_type` `image/jpeg`, `size_bytes` of the file, and a `Location` header.
Traces: SC-33 (ADMIN-013 AC-1, AC-6)
Check: interact_page

**Scenario**: 5 MB PNG and a WebP accepted
**Given**: Signed in; a PNG of exactly 5 MiB (5,242,880 bytes) and a valid WebP.
**When**: Upload each through the photograph control (and through `POST /v1/admin/uploads`).
**Then**: Both are accepted with `201`, `content_type` `image/png` and `image/webp` respectively, and each is retrievable from `GET /v1/uploads/<uuid>` with the matching `Content-Type`.
Traces: SC-34 (ADMIN-013 AC-2)
Check: interact_page

**Scenario**: Oversize and wrong-type files are refused and not stored
**Given**: Signed in; a file of 5 MiB + 1 byte (valid PNG header), a PDF, and a PDF renamed `fake.jpg`; the count of uploads known before.
**When**: Choose each in the photograph control; also `POST /v1/admin/uploads` with each; also a multipart request with no `file` part, one with an extra second part, and a non-multipart body.
**Then**: Each of the three files shows exactly "Use a JPEG, PNG or WebP picture of at most 5 MB." under the field; the API answers `422 VALIDATION_FAILED` with detail `FILE_TOO_LARGE` (oversize) or `FILE_TYPE` (PDF, renamed PDF; the type comes from the bytes, not the name) and that sentence as `error.message`; no new upload is stored. No `file` part is `422 REQUIRED`; an extra part is `400 UNKNOWN_FIELD`; non-multipart is `400 MALFORMED_REQUEST`.
Traces: SC-35 (ADMIN-013 AC-3, AC-4)
Check: interact_page

## Kinds

**Scenario**: Kinds table with three kinds
**Given**: Signed in; exactly three kinds exist.
**When**: Open `/admin/kinds`.
**Then**: Three rows are shown, each with a picture, name, line, sizes and serves; the text "Nothing here yet" is not on the page.
Traces: SC-36 (ADMIN-015 AC-1)
Check: render_url

**Scenario**: Add the kind "Cupcakes"
**Given**: Signed in; no kind `cupcakes` exists.
**When**: Press "Add", enter name "Cupcakes", one size "Box of 4" and the one matching serves value "Serves 4", save; also `POST /v1/admin/categories` with `{"name":"Cupcakes 2","sizes":["Box of 4"],"serves":["Serves 4"]}`.
**Then**: "Saved."; the kind is listed with id `cupcakes` (`GET /v1/categories` contains it); the API create is `201` with `Location: /v1/categories/cupcakes-2`, a server-assigned `tint`, and the sizes and serves as sent. A body with `tint` or `id` is `400 UNKNOWN_FIELD`.
Traces: SC-37 (ADMIN-015 AC-2)
Check: interact_page

**Scenario**: Kind validation — empty name, mismatched serves
**Given**: Signed in; the Add or Edit kind form open.
**When**: Empty the name and save; then set two sizes and one serves value and save; also `POST` `{"name":"X","sizes":["a","b"],"serves":["1"]}`, a name of 81 characters, and four sizes.
**Then**: The empty name shows a sentence under "Name" and nothing is saved; the length mismatch shows a sentence under "serves" and nothing is saved; the API gives `422 VALIDATION_FAILED` with `REQUIRED` on `name`, `INVALID_FORMAT` on `serves`, `TOO_LONG` on `name` for 81, and a rule failure on `sizes` for four labels.
Traces: SC-38 (ADMIN-015 AC-5)
Check: interact_page

**Scenario**: Delete refused for a kind that has cakes
**Given**: Signed in; kind "Mousse" with 3 cakes.
**When**: Press "Delete" on its row and confirm; also `DELETE /v1/admin/categories/<id>`.
**Then**: The page shows exactly "3 cakes still use Mousse. Move or delete them first." and the kind remains listed; the API answers `409 CONFLICT` with detail `IN_USE` and that sentence in `error.message`; nothing changes.
Traces: SC-39 (ADMIN-015 AC-3)
Check: interact_page

**Scenario**: Delete an unused kind; size labels reach the public page
**Given**: Signed in; a kind with no cakes (e.g. a new one); another kind with a cake on sale.
**When**: Confirm "Delete" on the unused kind; then change the other kind's first size label to "Mini 12 cm", save, and open the public page of one of its cakes.
**Then**: The unused kind disappears from the table (API `204`, then `404` on a repeat); the cake's size chip carries the label "Mini 12 cm".
Traces: SC-40 (ADMIN-015 AC-4, AC-6)
Check: interact_page

## Access

**Scenario**: No session — every write answers 401, public paths stay read-only
**Given**: No cookie (or an expired one).
**When**: Send `POST /v1/admin/products`, `PATCH` and `DELETE /v1/admin/products/<existing id>`, `POST`, `PATCH`, `DELETE` on `/v1/admin/categories[/<id>]`, and `POST /v1/admin/uploads` (valid image and an invalid body each); then `POST`, `PATCH`, `DELETE` on `/v1/products[/<id>]` and `/v1/categories[/<id>]`.
**Then**: Every admin request answers `401` with `error.code = UNAUTHENTICATED` and message "Please sign in." before any body is evaluated (even an undefined-field body is 401, not 400); nothing is created, changed or deleted (prices and counts unchanged on a following signed-in read; no new upload); every public write answers `405` (in the error envelope, with an `Allow` header). Signed in as an **admin** (not the owner), the same create, change, delete and upload requests succeed as for the owner.
Traces: SC-41 (ADMIN-012 AC-17, ADMIN-013 AC-5, ADMIN-015 AC-8)
Check: fetch_url

## Contract cases

**Scenario**: Unknown or read-only field in a cake or kind write is rejected
**Given**: Signed in.
**When**: `PATCH /v1/admin/products/<id>` with `{"colour":"red"}`, with `{"seq":3}`, and `POST /v1/admin/products` with a valid body plus `"_source":"x"`; `PATCH /v1/admin/categories/<id>` with `{"tint":4}`; a body that is not JSON, a JSON array, and a body with content type `text/plain`.
**Then**: Each answers `400 MALFORMED_REQUEST` (detail `UNKNOWN_FIELD` naming the field for the first five); nothing is changed.
Traces: contract (C1, C2, C5 — §3.7 writable fields)
Check: fetch_url

**Scenario**: Field rules and references of cake writes
**Given**: Signed in.
**When**: `POST /v1/admin/products` with a non-existent `category`; `status` "hidden"; `layers` of 13 entries; `rating` 5.5; `description` of 4001 characters; `image` "uploads/00000000-0000-0000-0000-000000000000" and `image` "javascript:x"; then `PATCH` `{"price_l":null}` and `{"price_m":""}` on a cake with those prices.
**Then**: The creates answer `422 VALIDATION_FAILED` with `UNKNOWN_REF` on `category`, `NOT_ONE_OF` on `status`, a limit failure on `layers`, `OUT_OF_RANGE` on `rating`, `TOO_LONG` on `description`, `UNKNOWN_REF` on the unknown upload, `INVALID_FORMAT` on the bad path; several refusals in one body are all listed in `details`; the two patches answer `200` and the large and medium prices become null, so the sizes are no longer offered.
Traces: contract (C1, C2 — cake field table)
Check: fetch_url

**Scenario**: Store failure on a cake write is 500 INTERNAL
**Given**: Signed in; the `products` table renamed so the write query fails (restored afterwards).
**When**: `PATCH /v1/admin/products/<id>` with `{"fact":"x"}`.
**Then**: `500` with `error.code = INTERNAL`, a generic message and no SQL text; not 503.
Traces: contract (§3.7 errors)
Check: fetch_url

## Not checked here

- The browser's reaction to an upload that is cut off mid-transfer: no instrument can interrupt a transfer part way.
- A slow save longer than 10 s (route timeout): no instrument can delay a request.
- A database refusing connections during a write (503): the case adds nothing beyond the 500 case above and the admin pages' notice is already read in the backend-stopped cases.

## Coverage check (SC-n → cases)

SC-1…SC-10: Cakes list section, one case each (SC-5 has two). SC-11…SC-16: Hide and bring back. SC-17…SC-32: Cake form and prices, one case each. SC-33…SC-35: Photographs. SC-36…SC-40: Kinds. SC-41: Access. Contract cases add the unknown-field rejection (400), the field rules (422) and the store failure (500).
