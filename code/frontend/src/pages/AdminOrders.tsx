import { useContent } from "../editable";
import ListPage from "../components/admin/ListPage";
import type { Column } from "../components/DataTable";
import { Badge } from "../components/TableFilters";
import { useCollection, type Row } from "../data";
import { formatDate, formatPrice } from "../lib/format";
import type { Order } from "../lib/shop";
import { STATUS_TONE, useAdminNav } from "./admin-nav";

/**
 * Every order, read by the day it is wanted: filter by that day, by status
 * and by delivery or pickup; open one to change its status. Orders are made by
 * customers at the checkout, so there is no Add here.
 */
export default function AdminOrders() {
  const nav = useAdminNav();
  const all = useCollection<Order>("orders", { sort: "date", pageSize: 500 }).items;
  const days = [...new Set(all.map((o) => o.date))].sort().map((d) => [d, formatDate(d, "medium")] as const);
  const words: Record<string, string> = {
    received: useContent("track.steps.received"),
    baking: useContent("track.steps.baking"),
    delivering: useContent("track.steps.delivering"),
    done: useContent("track.steps.done"),
    delivery: useContent("pages.admin.orders.delivery"),
    pickup: useContent("pages.admin.orders.pickup"),
  };
  const order = (r: Row) => r as unknown as Order;
  const columns: Column<Row>[] = [
    { key: "code", label: useContent("pages.admin.orders.col_code"), sortable: true },
    { key: "date", label: useContent("pages.admin.orders.col_day"), sortable: true, render: (r) => formatDate(order(r).date, "medium") },
    { key: "slot", label: useContent("pages.admin.orders.col_time"), sortable: true },
    { key: "customer", label: useContent("pages.admin.orders.col_customer") },
    { key: "items", label: useContent("pages.admin.orders.col_cakes"), secondary: true, render: (r) => (order(r).items ?? []).join("; ") },
    { key: "mode", label: useContent("pages.admin.orders.col_how"), render: (r) => words[order(r).mode] },
    { key: "total", label: useContent("pages.admin.orders.col_total"), sortable: true, align: "right", render: (r) => formatPrice(order(r).total) },
    { key: "status", label: useContent("pages.admin.orders.col_status"), sortable: true, render: (r) => <Badge tone={STATUS_TONE[order(r).status]}>{words[order(r).status]}</Badge> },
  ];
  return (
    <ListPage
      collection="orders"
      title={useContent("pages.admin.orders.title")}
      nav={nav}
      add={false}
      columns={columns}
      rowHref={(r) => `/admin/orders/${r.id}`}
      searchPlaceholder={useContent("pages.admin.orders.search")}
      filters={[
        { key: "date", label: useContent("pages.admin.orders.col_day"), options: days },
        { key: "status", label: useContent("pages.admin.orders.col_status"), options: [["received", words.received], ["baking", words.baking], ["delivering", words.delivering], ["done", words.done]] },
        { key: "mode", label: useContent("pages.admin.orders.col_how"), options: [["delivery", words.delivery], ["pickup", words.pickup]] },
      ]}
    />
  );
}
