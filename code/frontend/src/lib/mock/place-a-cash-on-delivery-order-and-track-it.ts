import { collections } from "../../data";
import type { CartLine } from "../cart";
import { placeOrder, type NewOrder } from "./orders";
import type { Order } from "../shop";

/**
 * THE CHECKOUT'S ONE LINE TO THE ORDER BOOK. The backend story replaces this
 * file with POST /v1/orders: the server prices the order, judges the day and
 * the wishes, and answers with the order and its code, or with a sentence to
 * show (OrderRefused). The page reads nothing else about orders.
 */
export class OrderRefused extends Error {}

export interface OrderRequest extends NewOrder {
  /** shop.daily_limit: the most cakes one day takes. */
  dayLimit: number;
  /** The sentence a full day is refused with. */
  fullSentence: string;
}

function cakesOn(date: string): number {
  const rows = (collections().orders ?? []) as unknown as Order[];
  const qty = (lines: readonly string[]) =>
    lines.reduce((n, l) => n + (Number(l.split("|")[3]) || 1), 0);
  return rows.filter((o) => o.date === date).reduce((n, o) => n + qty(o.lines ?? []), 0);
}

export async function submitOrder(req: OrderRequest): Promise<Order> {
  const taken = cakesOn(req.date);
  const asked = req.lines.reduce((n: number, l: CartLine) => n + l.qty, 0);
  if (req.dayLimit > 0 && taken + asked > req.dayLimit) throw new OrderRefused(req.fullSentence);
  return placeOrder(req);
}
