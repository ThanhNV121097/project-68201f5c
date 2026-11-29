import { type ReactNode } from "react";
import { useContent } from "../editable";
import { Sections } from "./admin";
import { useCollection } from "../data";
import { formatDate, formatDateTime, formatPrice } from "../lib/format";
import type { Order, Zone } from "../lib/shop";

function Facts({ rows }: { rows: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className="grid gap-4 text-sm sm:grid-cols-2">
      {rows.map(([name, value]) => (
        <div key={name}>
          <dt className="text-ink-soft">{name}</dt>
          <dd className="mt-0.5 font-medium text-ink">{value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Everything else about the order, read only, on the three tabs. */
export default function OrderTabs({ order }: { order: Order }) {
  const zones = useCollection<Zone>("zones", { pageSize: 100 }).items;
  const t = (k: string) => useContent(`pages.admin.order.${k}`);
  const col = (k: string) => useContent(`pages.admin.orders.${k}`);
  const how = useContent(order.mode === "pickup" ? "pages.admin.orders.pickup" : "pages.admin.orders.delivery");
  const district = zones.find((z) => z.id === order.district)?.name ?? order.district;
  const delivery = order.mode === "delivery"
    ? ([[t("district"), district], [t("address"), order.address], [t("note"), order.note]] as const)
    : ([[t("pickup_note"), ""], [t("note"), order.note]] as const);
  return (
    <Sections
      tabs={[
        {
          label: t("tab_basics"),
          content: (
            <Facts rows={[
              [col("col_customer"), order.customer], [t("phone"), order.phone],
              [col("col_day"), formatDate(order.date, "long")], [col("col_time"), order.slot],
              [col("col_how"), how],
            ]} />
          ),
        },
        { label: t("tab_delivery"), content: <Facts rows={delivery} /> },
        {
          label: t("tab_money"),
          content: (
            <Facts rows={[
              [t("subtotal"), formatPrice(order.subtotal)], [t("fee"), formatPrice(order.delivery_fee)],
              [t("total"), formatPrice(order.total)], [t("payment"), t("cod")],
              [t("placed"), formatDateTime(order.placed, "medium")],
            ]} />
          ),
        },
      ]}
    />
  );
}
