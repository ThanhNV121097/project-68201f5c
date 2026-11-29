import { useState } from "react";
import { useContent } from "../editable";
import Choice from "./admin/Choice";
import { Field, Notice } from "./admin";
import { setOrderStatus, type OrderRecord } from "../lib/mock/admin-orders-by-pick-up-day-and-status-changes";
import { formatDateTime } from "../lib/format";
import { STATUSES, type OrderStatus } from "../lib/shop";

/**
 * The one editable field of an order. Choosing a status saves it at once and
 * says so; a refused save says why, and the field keeps showing the status
 * the order really has, because it reads it from the record and not from what
 * was picked.
 */
export default function OrderStatusField({ order }: { order: OrderRecord }) {
  const [notice, setNotice] = useState<{ tone: "done" | "alert"; text: string } | null>(null);
  const label = useContent("pages.admin.order.status");
  const saved = useContent("pages.admin.order.saved");
  const failed = useContent("pages.admin.order.save_failed");
  const changed = useContent("pages.admin.order.changed");
  const words: Record<string, string> = {
    received: useContent("track.steps.received"),
    baking: useContent("track.steps.baking"),
    delivering: useContent(order.mode === "pickup" ? "track.steps.ready" : "track.steps.delivering"),
    done: useContent("track.steps.done"),
  };

  function change(value: string) {
    if (value === order.status) return;
    setNotice(null);
    setOrderStatus(order.id, value as OrderStatus)
      .then(() => setNotice({ tone: "done", text: saved }))
      .catch((e: unknown) => setNotice({ tone: "alert", text: `${failed} ${e instanceof Error ? e.message : ""}`.trim() }));
  }

  return (
    <div className="flex flex-col gap-3">
      <Field label={label} hint={order.status_changed ? `${changed} ${formatDateTime(order.status_changed)}` : undefined}>
        <Choice
          value={order.status}
          onChange={change}
          aria-label={label}
          options={STATUSES.map((s) => ({ value: s, label: words[s] }))}
          className="max-w-xs"
        />
      </Field>
      {notice && <Notice tone={notice.tone} onClose={() => setNotice(null)}>{notice.text}</Notice>}
    </div>
  );
}
