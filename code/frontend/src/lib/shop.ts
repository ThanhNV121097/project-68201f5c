/**
 * What this bakery's records are, as the pages read them. The fields are the
 * ones src/data/schema.json declares; change both together.
 */
export interface Product {
  id: string;
  name: string;
  /** The kind: birthday, mousse or choux (categories.json). */
  category: string;
  /** live, sold-out or draft. Only live cakes are on the site. */
  status?: string;
  /** Small: 16 cm, or a box of 6. Every cake has it. */
  price: number;
  /** Medium: 20 cm, or a box of 12. */
  price_m?: number;
  /** Large: 24 cm, or a box of 20. */
  price_l?: number;
  fact?: string;
  deal?: boolean;
  month?: boolean;
  description?: string;
  layers?: string[];
  allergens?: string;
  keeps?: string;
  rating?: number;
  review_count?: number;
  image?: string;
  image_back?: string;
  image_detail?: string;
}

/** A kind of cake, with the names of its three sizes and whom each serves. */
export interface Kind {
  id: string;
  name: string;
  line?: string;
  image?: string;
  sizes?: string[];
  serves?: string[];
  /** Which of the four tints its cards stand on. */
  tint?: number;
}

export interface Review {
  id: string;
  name: string;
  rating: number;
  date: string;
  cake: string;
  size?: string;
  text: string;
}

export interface Zone {
  id: string;
  name: string;
  fee: number;
  time?: string;
}

export interface Origin {
  id: string;
  name: string;
  what: string;
  search: string;
}

export interface Shop {
  id: string;
  name: string;
  founded: number;
  cakes_baked: number;
  cutoff: string;
  daily_limit: number;
  message_limit: number;
  free_delivery_from: number;
  slots: string[];
  extras: string;
  change_rule: string;
  no_show_rule: string;
}

export interface Faq {
  id: string;
  q: string;
  a: string;
}

export interface Member {
  id: string;
  name: string;
  role: string;
  line: string;
}

export type OrderStatus = "received" | "baking" | "delivering" | "done";

export interface Order {
  id: string;
  code: string;
  date: string;
  slot: string;
  status: OrderStatus;
  mode: "delivery" | "pickup";
  customer: string;
  phone: string;
  items: string[];
  /** "cake-id|size|message|qty" — what the order page draws its pictures from. */
  lines: string[];
  subtotal: number;
  delivery_fee: number;
  total: number;
  district: string;
  address: string;
  payment: string;
  placed: string;
  note: string;
}

/** One link of the header, as content.json holds it. */
export interface NavItem {
  label: string;
  href: string;
}

/** One of the three reassurances: a bold label over a line. */
export interface Feature {
  light: string;
  bold: string;
}

/**
 * The shop's rating, made of its cakes' own: the count is every cake's count
 * added up and the stars are their average weighted by those counts, so the
 * figure on the home page and Our story is always the sum of what each cake's
 * page says.
 */
export function ratingOf(cakes: readonly Product[]): { rating: number; count: number } {
  let count = 0;
  let stars = 0;
  for (const c of cakes) {
    const n = c.review_count ?? 0;
    if (n > 0 && c.rating) {
      count += n;
      stars += c.rating * n;
    }
  }
  return { rating: count ? Math.round((stars / count) * 10) / 10 : 0, count };
}

/** Every picture a cake has, the main one first. */
export function picturesOf(p: Product): string[] {
  return [p.image, p.image_back, p.image_detail].filter((s): s is string => Boolean(s));
}

export type SizeKey = "s" | "m" | "l";

export interface SizeOption {
  key: SizeKey;
  /** "20 cm" or "Box of 12", from the kind. */
  label: string;
  /** "8–10 people". */
  serves: string;
  price: number;
}

/** The sizes a cake is made in, small to large, each with its price. */
export function sizesOf(p: Product, kind?: Kind): SizeOption[] {
  const prices: [SizeKey, number | undefined][] = [["s", p.price], ["m", p.price_m], ["l", p.price_l]];
  return prices.flatMap(([key, price], i) =>
    price ? [{ key, label: kind?.sizes?.[i] ?? "", serves: kind?.serves?.[i] ?? "", price }] : []);
}

/**
 * What makes one line in the bag different from another: the size, and the
 * message piped on top. Two cakes of one kind for two birthdays are two lines.
 */
export function variantOf(size: string, message: string): string {
  const m = message.trim();
  return m ? `${size} — “${m}”` : size;
}

export function readVariant(variant?: string): { size: string; message: string } {
  const v = variant ?? "";
  const at = v.indexOf(" — “");
  if (at < 0) return { size: v, message: "" };
  return { size: v.slice(0, at), message: v.slice(at + 4).replace(/”$/, "") };
}

/** A day as a record keeps it: "2026-11-30", in the visitor's own time. */
export function isoDay(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * The first day a cake can be ready: tomorrow when the order is in before the
 * cut-off ("18:00"), the day after when it is not.
 */
export function earliestDay(cutoff = "18:00", now = new Date()): string {
  const [h, m] = cutoff.split(":").map(Number);
  const late = now.getHours() * 60 + now.getMinutes() >= (h || 18) * 60 + (m || 0);
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (late ? 2 : 1));
  return isoDay(d);
}

export const STATUSES: readonly OrderStatus[] = ["received", "baking", "delivering", "done"];

/** Only the digits of a phone number, so "090 123 4567" finds 0901234567. */
export function digitsOf(s: string): string {
  return s.replace(/\D/g, "");
}
