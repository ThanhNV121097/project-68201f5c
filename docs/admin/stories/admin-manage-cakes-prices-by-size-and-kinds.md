# Story — Admin: manage cakes, prices by size and kinds

Module: `admin` · Plan item 6 · Priority P1
Implements: ADMIN-011, ADMIN-012, ADMIN-013, ADMIN-014, ADMIN-015 (`docs/admin/SRS.md` §4.3)
Contracts: `docs/architecture/services.md` A5 (uploads), C1–C6 (cakes and kinds writes), P1–P4 (public reads)

## User story

As the **owner** (or an **admin**; the two roles can do the same things), I want to add and edit cakes with a price for each size, upload their photographs, put a sold-out cake out of sight and back, and keep the kinds of cake, so that the menu on the site and the prices in the cart and orders are always true without a developer.

## In scope

Backend (all behind the admin session middleware, under `/v1/admin/`):
- `POST /v1/admin/products`, `PATCH /v1/admin/products/{id}`, `DELETE /v1/admin/products/{id}` (C1–C3), with the field rules of services.md §3.7: name, kind (`category`), status `live | sold-out | draft`, `price` / `price_m` / `price_l` (a size left empty is not offered or orderable), `fact`, `description`, `deal` ("Lead with it"), `month` ("Cake of the month", only one at a time), `layers`, `allergens`, `keeps`, `rating`, `review_count`, `image`, `image_back`, `image_detail`.
- `POST`, `PATCH`, `DELETE /v1/admin/categories` (C4–C6): name, line, image, `sizes`, `serves`; deleting a kind that still has cakes is refused.
- `POST /v1/admin/uploads` (A5): JPEG, PNG or WebP, at most 5 MB, type decided from the bytes; stored in Postgres and served publicly by `GET /v1/uploads/{id}` (P4).
- Visibility: sold-out and draft cakes are absent from the public catalogue and refused by the order service; an admin session reading `/v1/products` sees every status (reads themselves belong to "Site data from the database"; this story only proves the visibility effect of the writes).

Frontend (existing pages, no new routes):
- `/admin/cakes` (AdminCakes): table with photo, Cake, Kind, Small, Medium, Large, Status; search; filters Status and Kind; sort; paging; row menu Edit / Delete; "Add" dialog.
- `/admin/cakes/:id` (AdminCake): four-tab form (Basics, Prices by size, Details, More pictures), Save, Delete.
- `/admin/kinds` (AdminKinds): table, Add, Edit, Delete.
- Replace the in-memory `saveRow` / `deleteRow` in `src/components/admin/store.ts` with API calls for products and categories; loading, field-error, failure notice and "Saved." states; photo upload control on the picture fields.

## Out of scope (and why)

- Sign-in, session and the guard: story "Owner and admin sign-in" (this story depends on it).
- Orders, districts, reviews admin: other stories. Deleting a cake that has reviews is only refused here; editing reviews is not.
- The public read API, filters, search and seeding: "Site data from the database".
- Refusing a hidden cake at order placement: implemented by "Place a cash-on-delivery order and track it" (ORDERS-004); this story only supplies the status it reads and its verification covers the end result once both have landed.
- A "quick hide" button in the list rows: the SRS (ADMIN-011 b.3) deliberately has none. Hiding or restoring a cake is the "On the counter" field set in the edit dialog or on the cake page, then saved. The plan item's "quick action" is met this way.
- Changing the id of a cake or kind after creation (ids are never rewritten); bulk edits; image cropping; reordering cakes; deleting uploaded pictures (an unreferenced upload stays until a later clean-up).
- Editing words, colours and photographs of the site itself: the Studio.

## UI scope

The management area uses the dashboard look (`[data-dashboard]`) and the shared admin kit in `src/components/admin` and `src/components/ui`; no new tokens or components outside it. States covered on each page: loading (table loading state), empty ("Nothing here yet" with "Add"), no match ("Nothing matches those filters" with "Clear filters"), server failure (notice with the reason, the typed values stay), field error (sentence under the field), saving, success ("Saved."), delete confirmation ("Delete <name>?" with Cancel), delete refusal (the sentence from the server), unknown id ("This record is not here", "Back to the list"). Photo fields show the chosen picture and the upload refusal sentence.

## Acceptance criteria

Cakes list
- SC-1 [ADMIN-011 AC-1]: With 15 cakes of mixed status, `/admin/cakes` lists all 15 with the photo column and Cake, Kind, Small, Medium, Large and Status columns, 20 a page with "<from>–<to> of <total>".
- SC-2 [ADMIN-011 AC-2]: A cake with no large price shows "—" under Large.
- SC-3 [ADMIN-011 AC-3]: Setting Status to "Sold out" lists only sold-out cakes; the badges read "On sale", "Sold out", "Draft".
- SC-4 [ADMIN-011 AC-4]: Setting Kind to "Mousse" lists only mousse cakes.
- SC-5 [ADMIN-011 AC-5]: Typing "mango" finds cakes with it in name, taste line, description or layers; "Clear filters" shows when a filter is set and restores the full list.
- SC-6 [ADMIN-011 AC-11]: Pressing the "Small" heading sorts by small price, again reverses; Cake, Kind and Status also sort.
- SC-7 [ADMIN-011 AC-9]: Pressing a row opens `/admin/cakes/<id>`.
- SC-8 [ADMIN-011 AC-10]: "Add" opens the dialog "Add to cakes" with the form.
- SC-9 [ADMIN-011 AC-8]: "Delete" in the row menu asks "Delete <name>?"; "Cancel" keeps the cake.
- SC-10 [ADMIN-011 AC-12]: When the server fails, the list shows a notice with the failure; with no cakes at all it shows "Nothing here yet" with "Add".

Hide and bring back
- SC-11 [ADMIN-011 AC-6, ADMIN-014 AC-1]: Setting a live cake to "Sold out — hidden" and saving shows "Saved.", its badge reads "Sold out", and the public `/cakes` and `/` no longer list it.
- SC-12 [ADMIN-014 AC-2]: The hidden cake's public page `/cakes/<id>` shows "That cake is not on the counter any more."; a visitor's API read of it is 404.
- SC-13 [ADMIN-014 AC-3]: A hidden cake that is already in a bag cannot be ordered: placing the order is refused naming the cake.
- SC-14 [ADMIN-011 AC-7, ADMIN-014 AC-4]: Setting it back to "On sale" and saving shows "Saved.", the badge reads "On sale", and the cake shows again on `/cakes` and can be ordered.
- SC-15 [ADMIN-012 AC-12]: A cake saved as "Draft" is absent from the public counter, the home page and its own page.
- SC-16 [ADMIN-011 failure]: When saving "On the counter" fails, a notice gives the reason and the badge is unchanged.

Cake form and prices
- SC-17 [ADMIN-012 AC-1]: `/admin/cakes/strawberry-red-velvet` shows the tabs "Basics", "Prices by size", "Details", "More pictures" with the fields, labels and hints of ADMIN-012 behaviour 1.
- SC-18 [ADMIN-012 AC-2]: Adding a cake with a name, a kind, small 280.000 and medium 380.000 creates it with two prices and no large price.
- SC-19 [ADMIN-012 AC-3]: With status "On sale", its public page shows exactly two size chips with those prices.
- SC-20 [ADMIN-012 AC-4]: Changing the small price from 280.000 to 300.000 makes the cake page, the counter card ("from") and the home card show 300.000 ₫.
- SC-21 [ADMIN-012 AC-5]: The same cake in a bag shows 300.000 ₫ when the bag is opened.
- SC-22 [ADMIN-012 AC-6]: Emptying the name and saving shows a sentence under "Name"; nothing is saved.
- SC-23 [ADMIN-012 AC-7]: Emptying the small price and saving shows a sentence under the small price.
- SC-24 [ADMIN-012 AC-8]: A small price of "abc", 0 or 100000000 is refused with a sentence under the field; 99999999 and 1 are accepted; a medium or large price outside the range is refused the same way.
- SC-25 [ADMIN-012 AC-11]: A name of 120 characters is accepted, 121 refused.
- SC-26 [ADMIN-012 AC-9]: A successful save shows "Saved."
- SC-27 [ADMIN-012 AC-10]: Saving cake B as "Cake of the month" while cake A holds it leaves only B marked.
- SC-28 [ADMIN-012 AC-16]: A name "Bánh Dâu" gets the id `banh-dau`; a second cake with the same name gets `banh-dau-2`.
- SC-29 [ADMIN-012 AC-13]: Confirming "Delete" on a cake that has orders or reviews shows "<name> is in orders or reviews and cannot be deleted. Mark it sold out instead." and the cake remains.
- SC-30 [ADMIN-012 AC-14]: Confirming "Delete" on a new cake with no orders or reviews removes it and returns to the list.
- SC-31 [ADMIN-012 AC-15]: `/admin/cakes/nope` shows "This record is not here" with "Back to the list".
- SC-32 [ADMIN-012 AC-18]: When the server cannot be reached, "Save changes" shows a notice with the failure and the typed values stay; nothing is partly saved.

Photographs
- SC-33 [ADMIN-013 AC-1, AC-6]: A 1 MB JPEG chosen as "Photograph" and saved is shown on the cake page, served from the shop's own address, and opens for a visitor who is not signed in.
- SC-34 [ADMIN-013 AC-2]: A 5 MB PNG is accepted; a WebP is accepted.
- SC-35 [ADMIN-013 AC-3, AC-4]: A file of 5 MB + 1 byte, a PDF, or a PDF renamed to `.jpg` is refused with "Use a JPEG, PNG or WebP picture of at most 5 MB." and nothing is stored.

Kinds
- SC-36 [ADMIN-015 AC-1]: With three kinds, `/admin/kinds` shows three rows with picture, name, line, sizes and serves, and does not show "Nothing here yet".
- SC-37 [ADMIN-015 AC-2]: Adding "Cupcakes" with sizes "Box of 4" (and one matching serves value) creates the kind with id `cupcakes`.
- SC-38 [ADMIN-015 AC-5]: Emptying the name shows a sentence under "Name"; nothing is saved; sizes and serves of different lengths are refused under "serves".
- SC-39 [ADMIN-015 AC-3]: Confirming "Delete" on a kind that has cakes shows "<n> cakes still use <name>. Move or delete them first." and the kind remains.
- SC-40 [ADMIN-015 AC-4, AC-6]: A kind with no cakes is deleted after confirmation; changed size labels of a kind show as the chips on the public page of one of its cakes.

Access
- SC-41 [ADMIN-012 AC-17, ADMIN-013 AC-5, ADMIN-015 AC-8]: Without a session, every POST, PATCH and DELETE on `/v1/admin/products` and `/v1/admin/categories` and every `POST /v1/admin/uploads` answers 401 and changes nothing; the public paths `/v1/products` and `/v1/categories` still answer 405 to writes.

## Dependencies

- "Site data from the database": the `products`, `categories` and `uploads` tables, the public read API and its visibility rules.
- "Owner and admin sign-in": the shared session middleware and the frontend session guard.
- "Place a cash-on-delivery order and track it": SC-13 is only provable end to end once the order service refuses hidden cakes; until then the status is stored and the public catalogue hides it.
- No external account or key is needed.

## Assumptions

- Last save wins when two admins edit the same cake (no version check).
- Price per size follows the SRS: small is required, medium and large are optional; the form labels follow the kind's own size names where the kind defines them.
- The edit dialog and the cake page are the same form; the list has no quick-hide button (SRS rule above).
- Deleting a cake with orders or reviews is refused, never cascaded, so order history stays whole.
