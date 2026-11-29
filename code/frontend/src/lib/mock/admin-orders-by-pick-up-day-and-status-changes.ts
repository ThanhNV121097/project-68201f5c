import { collections, type Row } from "../../data";
import { saveRow } from "../../components/admin/store";
import type { Order, OrderStatus } from "../shop";

/**
 * THE DESIGN'S STATUS CHANGE. The backend story replaces this file with
 * PATCH /v1/admin/orders/{code} {"status": ...}: any of the four statuses to
 * any other, forward or back, and the time of the change stored with it.
 * Setting the status an order already has changes nothing.
 */
export type OrderRecord = Order & { status_changed?: string };

export function setOrderStatus(code: string, status: OrderStatus): Promise<OrderRecord> {
  return new Promise((resolve, reject) => {
    window.setTimeout(() => {
      const row = (collections().orders ?? []).find((r) => r.id === code) as unknown as OrderRecord | undefined;
      if (!row) {
        reject(new Error("This order is no longer here."));
        return;
      }
      if (row.status === status) {
        resolve(row);
        return;
      }
      const next: OrderRecord = { ...row, status, status_changed: new Date().toISOString().slice(0, 16) };
      saveRow("orders", next as unknown as Row);
      resolve(next);
    }, 150);
  });
}
