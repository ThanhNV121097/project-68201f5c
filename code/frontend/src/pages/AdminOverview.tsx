import { useContent } from "../editable";
import OverviewPage from "../components/admin/OverviewPage";
import DataTable, { type Column } from "../components/DataTable";
import TableFilters, { Badge, FilterSelect, SearchBox } from "../components/TableFilters";
import { useTableQuery } from "../lib/table";
import { useCollection } from "../data";
import { formatDate, formatPrice } from "../lib/format";
import { digitsOf, isoDay, type Order, type Product } from "../lib/shop";
import { STATUS_TONE, useAdminNav } from "./admin-nav";

/**
 * The first screen of the shop's own side, for the person signing in at
 * eight: how many cakes are wanted tomorrow, what is being made, what is
 * waiting to be confirmed, what is on the counter — each opening its list —
 * and today's and tomorrow's orders in the order they leave.
 */
export default function AdminOverview() {
  const nav = useAdminNav();
  const now = new Date();
  const today = isoDay(now);
  const tomorrow = isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const orders = useCollection<Order>("orders", { sort: "date", pageSize: 500 }).items;
  const cakes = useCollection<Product>("products", { pageSize: 500 }).items;
  const t = useTableQuery();
  const day = t.get("day");
  const status = t.get("status");
  // The search finds an order by its code, the customer's name or the phone
  // they gave, among the days the list is showing.
  const text = t.q.toLowerCase();
  const dialled = digitsOf(t.q);
  const soon = orders
    .filter((o) => (day ? o.date === day : o.date === today || o.date === tomorrow))
    .filter((o) => !status || o.status === status)
    .filter((o) => !text || o.code.toLowerCase().includes(text) || o.customer.toLowerCase().includes(text)
      || (dialled.length >= 3 && digitsOf(o.phone).includes(dialled)))
    .sort((a, b) => `${a.date}${a.slot}`.localeCompare(`${b.date}${b.slot}`));
  const words: Record<string, string> = {
    received: useContent("track.steps.received"),
    baking: useContent("track.steps.baking"),
    delivering: useContent("track.steps.delivering"),
    done: useContent("track.steps.done"),
    delivery: useContent("pages.admin.orders.delivery"),
    pickup: useContent("pages.admin.orders.pickup"),
  };
  const columns: Column<Order>[] = [
    { key: "code", label: useContent("pages.admin.orders.col_code") },
    { key: "date", label: useContent("pages.admin.orders.col_day"), render: (o) => formatDate(o.date, "medium") },
    { key: "slot", label: useContent("pages.admin.orders.col_time") },
    { key: "customer", label: useContent("pages.admin.orders.col_customer") },
    { key: "mode", label: useContent("pages.admin.orders.col_how"), render: (o) => words[o.mode] },
    { key: "total", label: useContent("pages.admin.orders.col_total"), align: "right", render: (o) => formatPrice(o.total) },
    { key: "status", label: useContent("pages.admin.orders.col_status"), render: (o) => <Badge tone={STATUS_TONE[o.status]}>{words[o.status]}</Badge> },
  ];
  const live = cakes.filter((c) => c.status === "live").length;
  const sold = cakes.filter((c) => c.status === "sold-out").length;
  return (
    <OverviewPage
      title={useContent("pages.admin.overview.title")}
      nav={nav}
      stats={[
        { label: useContent("pages.admin.overview.tomorrow"), value: orders.filter((o) => o.date === tomorrow).length, icon: "date", to: `/admin/orders?date=${tomorrow}`,
          note: formatDate(tomorrow, "medium") },
        { label: useContent("pages.admin.overview.baking"), value: orders.filter((o) => o.status === "baking").length, icon: "food", to: "/admin/orders?status=baking",
          note: useContent("pages.admin.overview.baking_note") },
        { label: useContent("pages.admin.overview.waiting"), value: orders.filter((o) => o.status === "received").length, icon: "notify", to: "/admin/orders?status=received",
          note: useContent("pages.admin.overview.waiting_note") },
        { label: useContent("pages.admin.overview.on_sale"), value: live, icon: "tag", to: "/admin/cakes",
          note: `${sold} ${useContent("pages.admin.overview.sold_out")}` },
      ]}
      panels={[{
        title: useContent("pages.admin.overview.soon"),
        content: (
          <>
          <TableFilters onClear={t.filtering ? t.clear : undefined}>
            <SearchBox value={t.q} onChange={t.setQ} placeholder={useContent("pages.admin.overview.search")} />
            <FilterSelect label={useContent("pages.admin.overview.day")} value={day} onChange={(v) => t.set("day", v)}
              options={[[today, useContent("pages.admin.overview.today")], [tomorrow, useContent("pages.admin.overview.tomorrow_short")]]} />
            <FilterSelect label={useContent("pages.admin.orders.col_status")} value={status} onChange={(v) => t.set("status", v)}
              anyLabel={useContent("pages.admin.overview.any_status")}
              options={[["received", words.received], ["baking", words.baking], ["delivering", words.delivering], ["done", words.done]]} />
          </TableFilters>
          <DataTable<Order> columns={columns} rows={soon} rowKey={(o) => o.id} total={soon.length} page={1} pages={1} size={Math.max(soon.length, 20)}
            onPage={() => undefined} href={(o) => `/admin/orders/${o.id}`} export={false}
            empty={<p className="text-sm text-ink-soft">{useContent("pages.admin.overview.soon_none")}</p>} />
          </>
        ),
      }]}
    />
  );
}
