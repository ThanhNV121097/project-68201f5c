import { type ReactNode } from "react";
import { useContent } from "../editable";
import { Sections } from "./admin";
import { useCollection } from "../data";
import { formatDate, formatDateTime, formatPrice } from "../lib/format";
import type { Order, Zone } from "../lib/shop";

const useT = (k: string) => useContent(`pages.admin.order.${k}`);
const useCol = (k: string) => useContent(`pages.admin.orders.${k}`);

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
  const how = useContent(order.mode === "pickup" ? "pages.admin.orders.pickup" : "pages.admin.orders.delivery");
  const district = zones.find((z) => z.id === order.district)?.name ?? order.district;
  const note = [useT("note"), order.note] as const;
  const pickupNote = useT("pickup_note");
  const districtLabel = useT("district");
  const addressLabel = useT("address");
  const delivery = order.mode === "delivery"
    ? <Facts rows={[[districtLabel, district], [addressLabel, order.address], note]} />
    : (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-ink-soft">{pickupNote}</p>
        <Facts rows={[note]} />
      </div>
    );
  return (
    <Sections
      tabs={[
        {
          label: useT("tab_basics"),
          content: (
            <Facts rows={[
              [useCol("col_customer"), order.customer], [useT("phone"), order.phone],
              [useCol("col_day"), formatDate(order.date, "long")], [useCol("col_time"), order.slot],
              [useCol("col_how"), how],
            ]} />
          ),
        },
        { label: useT("tab_delivery"), content: delivery },
        {
          label: useT("tab_money"),
          content: (
            <Facts rows={[
              [useT("subtotal"), formatPrice(order.subtotal)], [useT("fee"), formatPrice(order.delivery_fee)],
              [useT("total"), formatPrice(order.total)], [useT("payment"), useT("cod")],
              [useT("placed"), formatDateTime(order.placed, "medium")],
            ]} />
          ),
        },
      ]}
    />
  );
}
