import { collections, useCollection } from "../../data";
import { digitsOf, isoDay, type Order } from "../shop";

/**
 * MOCK FOR THE OVERVIEW AND THE WAITING BADGE. Deleted in the backend step:
 * `fetchOverview` becomes GET /v1/admin/overview and `fetchOrders` becomes
 * GET /v1/admin/orders (date_from, date_to, date, status, q, page, limit <= 100).
 * The counts and the days here are worked out from the design's own records;
 * the server counts and the server's Asia/Ho_Chi_Minh days replace them.
 */
export interface Overview {
  today: string;
  tomorrow: string;
  orders: { wanted_tomorrow: number; baking: number; received: number };
  cakes: { live: number; sold_out: number; draft: number };
}

export interface OrderQuery {
  date?: string;
  date_from?: string;
  date_to?: string;
  status?: string;
  q?: string;
  page: number;
  limit: number;
}

export interface OrderPage {
  items: Order[];
  total: number;
  page: number;
  limit: number;
}

const later = <T,>(value: () => T): Promise<T> =>
  new Promise((resolve) => window.setTimeout(() => resolve(value()), 150));

function fold(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function orders(): Order[] {
  return (collections().orders ?? []) as unknown as Order[];
}

export function fetchOverview(): Promise<Overview> {
  return later(() => {
    const now = new Date();
    const today = isoDay(now);
    const tomorrow = isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
    const all = orders();
    const cakes = (collections().products ?? []) as unknown as { status?: string }[];
    const count = (s: string) => cakes.filter((c) => c.status === s).length;
    return {
      today,
      tomorrow,
      orders: {
        wanted_tomorrow: all.filter((o) => o.date === tomorrow).length,
        baking: all.filter((o) => o.status === "baking").length,
        received: all.filter((o) => o.status === "received").length,
      },
      cakes: { live: count("live"), sold_out: count("sold-out"), draft: count("draft") },
    };
  });
}

export function fetchOrders(query: OrderQuery): Promise<OrderPage> {
  return later(() => {
    const text = fold(query.q ?? "").trim();
    const dialled = digitsOf(query.q ?? "");
    const hits = orders()
      .filter((o) => (query.date ? o.date === query.date : o.date >= (query.date_from ?? "") && o.date <= (query.date_to ?? "9999")))
      .filter((o) => !query.status || o.status === query.status)
      .filter((o) => !text || fold(o.code).includes(text) || fold(o.customer).includes(text)
        || (dialled.length >= 3 && digitsOf(o.phone).includes(dialled)))
      .sort((a, b) => `${a.date}${a.slot}`.localeCompare(`${b.date}${b.slot}`));
    const limit = Math.min(query.limit, 100);
    const last = Math.max(1, Math.ceil(hits.length / limit));
    const page = Math.min(Math.max(1, query.page), last);
    return { items: hits.slice((page - 1) * limit, page * limit), total: hits.length, page, limit };
  });
}

/**
 * Stands in for the order page telling the badge a status was saved: in the
 * design a saved status changes the records, so the received count is the
 * signal. With the API the order page calls refreshWaiting() after its PATCH.
 */
export function useSavedStatusSignal(): number {
  return useCollection("orders", { where: { status: "received" }, pageSize: 1 }).total;
}
