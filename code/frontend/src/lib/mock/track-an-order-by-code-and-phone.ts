import { collections } from "../../data";
import { orderByCode, phoneMatches } from "./orders";
import type { OrderStatus } from "../shop";

/**
 * THE TRACKING PAGES' ONE LINE TO THE ORDER BOOK. The backend story replaces
 * this file with GET /v1/orders/lookup?code=&phone= (services.md O2): the
 * public order view, or one generic 404, a 429 or a failure to reach the
 * server. The pages read nothing else about orders.
 *
 * Two codes stand for the failures the design cannot draw from data:
 * MN-0000-0503 is a server that cannot be reached, MN-0000-0429 a lookup
 * that is refused for too many tries.
 */
export interface OrderLine {
  /** The cake's slug: /cakes/<cake>. */
  cake: string;
  name: string;
  size_label: string;
  wish: string;
  quantity: number;
}

/** The public order view: never the customer's name, phone or note. */
export interface OrderView {
  code: string;
  status: OrderStatus;
  mode: "delivery" | "pickup";
  date: string;
  slot: string;
  lines: OrderLine[];
  subtotal: number;
  delivery_fee: number;
  total: number;
  payment: string;
  district_name?: string;
  address?: string;
}

export type LookupResult =
  | { kind: "found"; order: OrderView }
  | { kind: "not-found" }
  | { kind: "unreachable" }
  | { kind: "rate-limited" };

type Named = { id: string; name: string };

export async function lookupOrder(code: string, phone: string): Promise<LookupResult> {
  await new Promise((resolve) => setTimeout(resolve, 300));
  const want = code.trim().toUpperCase();
  if (want === "MN-0000-0503") return { kind: "unreachable" };
  if (want === "MN-0000-0429") return { kind: "rate-limited" };
  const order = orderByCode(want);
  if (!order || !phoneMatches(order, phone)) return { kind: "not-found" };
  const rows = collections();
  const cakes = (rows.products ?? []) as unknown as Named[];
  const zones = (rows.zones ?? []) as unknown as Named[];
  const delivery = order.mode === "delivery";
  return {
    kind: "found",
    order: {
      code: order.code,
      status: order.status,
      mode: order.mode,
      date: order.date,
      slot: order.slot,
      lines: (order.lines ?? []).map((l) => {
        const [cake, size, wish, qty] = l.split("|");
        return { cake, name: cakes.find((c) => c.id === cake)?.name ?? cake, size_label: size, wish, quantity: Number(qty) || 1 };
      }),
      subtotal: order.subtotal,
      delivery_fee: order.delivery_fee,
      total: order.total,
      payment: "cod",
      district_name: delivery ? zones.find((z) => z.id === order.district)?.name : undefined,
      address: delivery ? order.address : undefined,
    },
  };
}
