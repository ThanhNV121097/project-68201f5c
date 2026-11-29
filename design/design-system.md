# Design System — Mây Ngọt

> Source of truth: the approved design in `code/frontend/src`.
> Every value below is extracted from it (`src/theme.css`, `src/index.css`, `src/components/`).
> Changing a value here without changing the approved design is a defect.
> Style rule: Tailwind utilities naming the tokens (`bg-ground`, `text-ink`, `rounded`…). No raw hex, no arbitrary-value colours, no CSS modules. `theme.css` and `index.css` are never edited by a story.

Last updated: 2026-11-29

## 1. Foundations

One mode only (`color-scheme: light`). The public site is white with one dark ganache ink; colour lives in the cards (tints). The management area (`[data-dashboard]`) is a separate fixed look, not a second mode.

### 1.1 Color

Public site (`:root`):

| Token | Value | Used for |
|---|---|---|
| `--ground` (`bg-ground`) | `#FFFFFF` | Page background |
| `--surface` (`bg-surface`) | `#F7F3F1` | Hover fill of icon buttons, inactive step circle, picture tile |
| `--ink` (`text-ink`) | `#2A1B22` | All primary text, outlines of pill buttons |
| `--ink-soft` (`text-ink-soft`) | `#66565C` | Secondary text, captions, inactive steps |
| `--accent` (`bg-accent`) | `#2A1B22` | Primary action fill, round buttons, cart count, reached step |
| `--accent-ink` (`text-accent-ink`) | `#FFFFFF` | Text/icons on accent |
| `--danger` / `--danger-ink` | `#B42318` / `#FFFFFF` | Destructive action, failed field only |
| `--wash` | 6% ink mixed into surface | Selected/hovered row or menu item |
| `--line` (`border-line`) | `rgba(42,27,34,0.12)` | Hairlines between sections, dividers |
| `--field-line` (`border-field`) | `rgba(42,27,34,0.45)` | Edge of a form field |
| `--tint-1` | `#FFE7EC` | Strawberry cream: birthday cakes card |
| `--tint-2` | `#FFF4BE` | Custard: choux card |
| `--tint-3` | `#EEE4FD` | Lilac: mousse card |
| `--tint-4` | `#FFEDDF` | Peach card |
| `--accent-soft` | `#FFE7EC` | The one band: tracking and contact panels |
| `--glass` | `rgba(255,255,255,0.72)` | Price bar across a tinted card's foot |
| `--product-ground` / `--product-ground-ink` | `#F7F3F1` / `#66565C` | Tile and caption behind a product picture |
| `--picture-ground` / `--picture-ink` | `var(--surface)` / `var(--ink-soft)` | Placeholder block where a photo is missing |

Management area (`[data-dashboard]`): ground `#F8FAFC`, surface `#FFFFFF`, ink `#0F172A`, ink-soft `#64748B`, accent `#2563EB` (ink `#FFFFFF`), line `#E2E8F0`, field-line `#CBD5E1`, danger `#DC2626`, wash `#F1F5F9`, picture-ground `#F1F5F9`. The typeface is not overridden.

#### Contrast audit

Ratios computed from WCAG relative luminance (rounded).

| Foreground | Background | Ratio | Passes |
|---|---|---|---|
| `--ink` | `--ground` | 16.4:1 | AA |
| `--ink` | `--surface` | 14.9:1 | AA |
| `--ink` | `--tint-1` | 14.0:1 | AA |
| `--ink` | `--tint-2` | 14.8:1 | AA |
| `--ink` | `--tint-3` | 13.4:1 | AA |
| `--ink` | `--tint-4` | 14.4:1 | AA |
| `--ink-soft` | `--ground` | 6.9:1 | AA |
| `--ink-soft` | `--surface` | 6.2:1 | AA |
| `--accent-ink` | `--accent` | 16.4:1 | AA |
| `--danger-ink` | `--danger` | 6.6:1 | AA |
| `--field-line` over `--ground` (UI border) | | 2.8:1 | FAIL (< 3:1, see deviations) |
| Dashboard `--ink-soft` | dashboard `--surface` | 4.8:1 | AA |
| Dashboard `--accent-ink` | dashboard `--accent` | 5.2:1 | AA |

### 1.2 Spacing

Base unit 4px; Tailwind's spacing scale is the token scale (`p-4` = `--space-4`).

| Token | Value |
|---|---|
| `--space-1` | 4px |
| `--space-2` | 8px |
| `--space-3` | 12px |
| `--space-4` | 16px |
| `--space-6` | 24px |
| `--space-8` | 32px |
| `--space-12` | 48px |
| `--space-16` | 64px |

Layout tokens: `--gutter` `clamp(20px, 5.5vw, 72px)`, `--header-h` 68px, `--dock-space` `88px + safe-area inset`.

### 1.3 Typography

- Body and headings: `Inter` (`--font-body`, `--font-display`), fallback `system-ui, sans-serif`.
- No second face and no mono. Emphasis inside a heading is a change of weight.

| Token | Size | Line height | Weight | Used for |
|---|---|---|---|---|
| `--size-h1` | `clamp(2.25rem, 3.9vw, 3.5rem)` (36–56px) | 1.04 | 300 | h1 |
| `--size-h2` | `clamp(1.625rem, 2.4vw, 2.125rem)` (26–34px) | 1.04 | 300 | h2 |
| body | 17px | 1.6 | 400 | Running text |
| `text-sm` / `text-xs` | Tailwind defaults | | 400/500 | Prices, labels, card captions |
| card name | `text-2xl` (`lg:1.75rem`) | 1.1 | 300 (heading) | TintCard name |

| Token | Value | Used for |
|---|---|---|
| `--weight-display` | 300 | h1–h3 (set in the base layer) |
| `font-medium` / `font-semibold` | 500 / 600 | Labels, prices, current nav item and current step |
| `--tracking-display` | -0.03em | h1–h3 |
| `tracking-tight` | Tailwind default | Card names, mobile menu links |
| `tracking-wider` + uppercase | Tailwind default | Field group legends (VariantPicker) |

Heading levels are used in order. Prices use `tabular-nums`.

### 1.4 Radius, border, shadow, motion

| Token | Value | Used for |
|---|---|---|
| `--radius` (`rounded`) | 24px (dashboard 6px) | Tint cards, panels, chips base radius |
| `--radius-sm` | 14px (dashboard 4px) | Product image tile |
| `--radius-pill` / `rounded-full` | 999px | Pills, round buttons, badges, count bubble |
| Border width | 1px, colour `--line` | Hairlines, outlined pill buttons use `border-ink` |
| `--shadow-sm` | `0 1px 2px rgba(27,25,23,.06)` | Resting management surfaces |
| `--shadow-md` | `0 8px 24px -12px rgba(27,25,23,.25)` | Floating layers |
| `--duration-fast` / `--duration-base` | 120ms / 220ms | Hover and panel transitions |
| `--ease-out` | `cubic-bezier(0.2,0.7,0.2,1)` | Picture zoom |

Motion level is `lively` (`html[data-motion]`): product pictures scale to 1.05 over 0.6s on card hover, a second picture crossfades in (0.35s), the TintCard arrow nudges 2px. `prefers-reduced-motion` handling lives in `src/motion`.

### 1.5 Layout and breakpoints

| Name | Min width | Container | Notes |
|---|---|---|---|
| base | 0 | `max-w-page` (1284px) with `--gutter` padding | Single column, mobile menu, ContactDock shown |
| `sm` | 640px | same | StatusLine becomes 4 columns |
| `lg` | 1024px | same | Desktop nav and account link shown, ContactDock hidden |

Z-index: base 0; floating ContactDock, cart overlay and cart panel `z-50`. No other layers.

## 2. Components

Other building blocks: the management area uses the shadcn/ui kit in `src/components/ui` and `src/components/admin` (list, record, form, settings, sign-in pages) inside `DashboardLayout`; they follow the dashboard tokens above and are not re-documented here. Icons come from one set, `Icon` (and `SocialIcon` for Zalo), at 12–24px.

### 2.1 SiteHeader

**Purpose** — the public site's top bar on every customer page.
**Anatomy** — `[Logo] [nav links, lg+] [search icon] [account link, lg+] [bag button with count] [menu toggle, below lg]`, between two hairlines (`border-y border-line`), 68px high. Below lg the nav moves into MobileMenu (links at `text-3xl font-light`).

| State | Visual change | Tokens |
|---|---|---|
| Default | Plain ink on ground, no colour | `text-ink`, `border-line` |
| Hover (icon buttons) | Round `bg-surface` fill | `bg-surface` |
| Hover (nav link) | Underline, offset 4px | |
| Current page (nav link) | Semibold | `font-semibold` |
| Bag with items | Count bubble 16px+ on the bag icon | `bg-accent`, `text-accent-ink` |

**Accessibility** — icon-only buttons carry `aria-label`; nav has `aria-label="Main"`; icon buttons are 40×40px.

### 2.2 TintCard

**Purpose** — a cake in the home and catalogue grids; the whole card is one link to the cake page (size is chosen there, so it never adds to the bag).
**Anatomy** — `[kind pill (white)] [cake name, max 2 lines]` on the kind's tint, then a 4:5 photo at the foot with a glass bar `[from price] [round dark arrow button 40px]`.
**Variants** — tint 1–4 chosen by the kind (pink birthday, lilac mousse, custard choux, peach).

| State | Visual change | Tokens |
|---|---|---|
| Default | Tinted card, photo, glass price bar | `--tint-n`, `--glass`, `rounded` |
| Hover | Photo zooms and second picture crossfades in; arrow nudges 2px right | motion `lively` |

### 2.3 ProductCard

**Purpose** — compact cake card (related rows, lists): square photo with rating pill, name left and price right, one line of taste text, and an outlined "choose" pill.

| State | Visual change | Tokens |
|---|---|---|
| Default | Photo on `rounded-sm` tile, white rating pill top-left, `text-sm` name and semibold price | `text-ink`, `text-ink-soft` |
| Hover | Name underlined; outlined pill fills with accent; photo zoom | `bg-accent`, `text-accent-ink` |

### 2.4 VariantPicker (cake size 16 / 20 / 24 cm)

**Purpose** — one choice among sizes, as a radio group of chips.
**Anatomy** — uppercase legend, row of chips min 44px wide.

| State | Visual change | Tokens |
|---|---|---|
| Default | `border-line`, ink text | |
| Hover | Border becomes ink | `border-ink` |
| Selected | Ink fill, ground text, `aria-checked` | `bg-ink`, `text-ground` |
| Unavailable | Disabled, struck through, soft text | `text-ink-soft`, `line-through` |

**Accessibility** — `role="radiogroup"` / `role="radio"`; sold-out sizes are shown, not hidden.

### 2.5 CartDrawer

**Purpose** — the bag as a panel from the right edge (Radix dialog: focus trap, Esc closes), max 448px wide, overlay `bg-black/40`.
**Anatomy** — `[title] [close]`, lines `[80px photo] [name, size, line price] [QuantityStepper] [remove]`, footer `[subtotal] [checkout link, accent fill, rounded]`.

| State | Visual change | Tokens |
|---|---|---|
| With items | List of lines with dividers; footer with total and checkout | `divide-line`, `bg-accent` |
| Empty | Centred soft message, no footer | `text-ink-soft` |

Checkout button hover is `opacity-90`. Payment is cash on delivery only.

### 2.6 StatusLine

**Purpose** — order tracking in four steps: received, baking, delivering, done (pickup orders read "ready" at step 3).
**Anatomy** — per step: 6px bar, 36px round icon, label. 2 columns, 4 from `sm`.

| State | Visual change | Tokens |
|---|---|---|
| Not reached | Grey bar, surface circle, soft label | `bg-line`, `bg-surface`, `text-ink-soft` |
| Reached | Dark bar and circle | `bg-accent`, `text-accent-ink` |
| Current | Reached plus semibold ink label, `aria-current="step"` | `font-semibold` |

### 2.7 ContactDock

**Purpose** — call and Zalo buttons always within reach below 1024px; each only shows when its number is in content.
**Anatomy** — two fixed 56px round buttons at the lower right, 16px offset: Zalo (ground fill, ring) and Call (accent fill).

| State | Visual change | Tokens |
|---|---|---|
| Default | Floating, shadow-lg, `z-50`; body gets `--dock-space` bottom padding | `bg-ground` / `bg-accent` |

**Accessibility** — each is a link (`tel:` / `zalo.me/…`) with `aria-label`.

## 3. Content and formatting

- Voice: warm, short, a neighbourhood bakery; the owner's wording is shipped as written (content in `src/content.json`, edited in the Studio).
- Prices in VND via `formatPrice`, tabular figures, "from" prefix on cards where sizes differ. Dates are for pickup/delivery at least one day ahead.
- Contact details exactly as supplied: 0901234567, hello@mayngot.vn, 12 Ngõ Huế, Hai Bà Trưng, Hà Nội, 8:00–20:00 mỗi ngày.
- Capitalisation: sentence case for buttons and headings; uppercase only for field legends.
- Empty states state what is missing in one soft line (e.g. empty bag).

## 4. Known deviations

| Where | Deviation | Why it stands | Follow-up |
|---|---|---|---|
| `--field-line` | 45% ink over white measures about 2.8:1, below the 3:1 its own comment requires | Approved as drawn | Raise the alpha to about 0.55 if the owner asks |
| Pill-shaped cards and buttons | `rounded-full` on pills, round buttons, glass bar and 24px card radius; heavy rounding (ai-defaults #3) | It is the Pastel template's look; radius is still a 3-step scale | None |
| Glass bar | Backdrop blur over photos is a decorative effect | Carries the price over any photo; ink on 72% white stays above 4.5:1 | None |
| Focus | Components set no explicit focus-visible ring; they rely on the browser default (CartDrawer and the shadcn kit via Radix) | Not drawn in the mock | Add a ring in a later story |
| Hover-only | Second product picture and card zoom show on hover only | Pure enhancement; touch users keep the first picture | None |
| Dashboard | Management area uses a blue accent and Tailwind slate neutrals | Fixed by design for every project, not the owner's brand | None |
| Loading / error | Product cards and StatusLine draw no loading or error state | Data is local until the database story lands | Design them in that story |

## 5. Change log

| Date | Change | Design PR |
|---|---|---|
| 2026-11-29 | First version, extracted from the approved design | #1 |
