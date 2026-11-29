import { collections } from "../../data";
import { saveRow } from "../../components/admin/store";
import type { CartLine } from "../cart";
import { formatPrice } from "../format";
import { digitsOf, readVariant, type Order } from "../shop";

/**
 * THE DESIGN'S ORDER BOOK. Placing an order writes it into the orders
 * collection (so the management area lists it at once) and keeps a copy on
 * this browser, so the customer's order page still opens after a reload.
 * The backend story replaces this file: an order is then created by the
 * server, and its code and status come from there.
 */
const KEY = "mayngot:orders";

function kept(): Order[] {
  try {
    const raw = localStorage.getItem(KEY);
    const v = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(v) ? (v as Order[]) : [];
  } catch {
    return [];
  }
}

function keep(order: Order) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...kept().filter((o) => o.id !== order.id), order]));
  } catch {
    // Storage refused: the order still lives in this page's records.
  }
}

/** A new order's code: MN, the day and month it was placed, and a number. */
function newCode(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const n = String(Math.floor(1000 + Math.random() * 9000));
  return `MN-${pad(now.getDate())}${pad(now.getMonth() + 1)}-${n}`;
}

export interface NewOrder {
  lines: readonly CartLine[];
  mode: "delivery" | "pickup";
  date: string;
  slot: string;
  customer: string;
  phone: string;
  district: string;
  address: string;
  note: string;
  delivery_fee: number;
}

export function placeOrder(input: NewOrder): Order {
  const now = new Date();
  const code = newCode(now);
  const subtotal = input.lines.reduce((sum, l) => sum + l.price * l.qty, 0);
  const order: Order = {
    id: code,
    code,
    date: input.date,
    slot: input.slot,
    status: "received",
    mode: input.mode,
    customer: input.customer,
    phone: input.phone,
    items: input.lines.map((l) => `${l.qty} × ${l.name}, ${l.variant ?? ""} — ${formatPrice(l.price * l.qty)}`),
    lines: input.lines.map((l) => {
      const v = readVariant(l.variant);
      return [l.id, v.size, v.message, String(l.qty)].join("|");
    }),
    subtotal,
    delivery_fee: input.delivery_fee,
    total: subtotal + input.delivery_fee,
    district: input.district,
    address: input.address,
    payment: "cod",
    placed: now.toISOString().slice(0, 16),
    note: input.note,
  };
  saveRow("orders", order as unknown as Parameters<typeof saveRow>[1]);
  keep(order);
  return order;
}

/** An order by its code, from the records or from this browser. */
export function orderByCode(code: string | undefined): Order | null {
  if (!code) return null;
  const want = code.trim().toUpperCase();
  const rows = (collections().orders ?? []) as unknown as Order[];
  return rows.find((o) => o.id.toUpperCase() === want) ?? kept().find((o) => o.id.toUpperCase() === want) ?? null;
}

/** Whether a phone number is the one the order was placed with. */
export function phoneMatches(order: Order, phone: string): boolean {
  const a = digitsOf(order.phone);
  const b = digitsOf(phone);
  return b.length >= 8 && a.endsWith(b.slice(-8));
}
