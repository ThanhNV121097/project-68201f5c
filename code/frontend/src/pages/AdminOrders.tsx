import { Link, useLocation } from "react-router-dom";
import { useContent } from "../editable";
import DashboardLayout from "../components/DashboardLayout";
import DataTable, { type Column } from "../components/DataTable";
import TableFilters, { Badge, FilterSelect, SearchBox } from "../components/TableFilters";
import { Button, Empty, Notice } from "../components/admin";
import { useCollection, type Row } from "../data";
import { formatDate, formatPrice } from "../lib/format";
import { useTableQuery } from "../lib/table";
import type { Order } from "../lib/shop";
import { STATUS_TONE, useAdminNav } from "./admin-nav";

const order = (r: Row) => r as unknown as Order;

/**
 * Every order, read by the day it is wanted: filter by that day, by status
 * and by delivery or pickup, search by code, name or phone, and open one to
 * change its status. Orders are made by customers at the checkout, so there
 * is no Add here. Filters, search, order and page live in the address.
 */
export default function AdminOrders() {
  const nav = useAdminNav();
  const t = useTableQuery({ size: 20 });
  const { search } = useLocation();
  const title = useContent("pages.admin.orders.title");
  // Three digits or more may be a phone number; fewer only mean a code or a name.
  const fields = t.q.replace(/\D/g, "").length >= 3 ? ["code", "customer", "phone"] : ["code", "customer"];
  const { items, total, pages, page, loading, error } = useCollection<Row>("orders", {
    page: t.page, pageSize: t.size, sort: t.sort || "date", q: t.q, search: fields,
    where: { date: t.get("date"), status: t.get("status"), mode: t.get("mode") },
  });
  const all = useCollection<Order>("orders", { sort: "date", pageSize: 500 }).items;
  const days = [...new Set(all.map((o) => o.date))].sort().map((d) => [d, formatDate(d, "medium")] as const);
  const words: Record<string, string> = {
    received: useContent("track.steps.received"),
    baking: useContent("track.steps.baking"),
    delivering: useContent("track.steps.delivering"),
    ready: useContent("track.steps.ready"),
    done: useContent("track.steps.done"),
    delivery: useContent("pages.admin.orders.delivery"),
    pickup: useContent("pages.admin.orders.pickup"),
  };
  const statusWord = (o: Order) => words[o.mode === "pickup" && o.status === "delivering" ? "ready" : o.status];
  // The list's own address rides along, so the breadcrumb of an order comes back to it.
  const open = (code: string) => `/admin/orders/${code}${search ? `?from=${encodeURIComponent(search.slice(1))}` : ""}`;
  const columns: Column<Row>[] = [
    {
      key: "code", label: useContent("pages.admin.orders.col_code"), sortable: true,
      render: (r) => <Link to={open(r.id)} className="font-medium hover:underline">{order(r).code}</Link>,
    },
    { key: "date", label: useContent("pages.admin.orders.col_day"), sortable: true, render: (r) => formatDate(order(r).date, "medium") },
    { key: "slot", label: useContent("pages.admin.orders.col_time"), sortable: true },
    { key: "customer", label: useContent("pages.admin.orders.col_customer") },
    { key: "items", label: useContent("pages.admin.orders.col_cakes"), secondary: true, render: (r) => (order(r).items ?? []).join("; ") },
    { key: "mode", label: useContent("pages.admin.orders.col_how"), render: (r) => words[order(r).mode] },
    { key: "total", label: useContent("pages.admin.orders.col_total"), sortable: true, align: "right", render: (r) => formatPrice(order(r).total) },
    { key: "status", label: useContent("pages.admin.orders.col_status"), sortable: true, render: (r) => <Badge tone={STATUS_TONE[order(r).status]}>{statusWord(order(r))}</Badge> },
  ];
  const statusOptions = [["received", words.received], ["baking", words.baking], ["delivering", words.delivering], ["done", words.done]] as const;
  const clearLabel = useContent("pages.admin.orders.clear");
  const noMatch = useContent("pages.admin.orders.nomatch_title");
  const noMatchNote = useContent("pages.admin.orders.nomatch_note");
  const none = useContent("pages.admin.orders.empty_title");
  const failed = useContent("pages.admin.orders.load_failed");
  const retry = useContent("pages.admin.orders.retry");

  return (
    <DashboardLayout title={title} nav={nav}>
      {error && (
        <Notice tone="alert">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{failed} {error.message}</span>
            <Button onClick={() => window.location.reload()}>{retry}</Button>
          </div>
        </Notice>
      )}
      <TableFilters onClear={t.filtering ? t.clear : undefined}>
        <SearchBox value={t.q} onChange={t.setQ} placeholder={useContent("pages.admin.orders.search")} />
        <FilterSelect label={useContent("pages.admin.orders.col_day")} value={t.get("date")} onChange={(v) => t.set("date", v)} options={days} />
        <FilterSelect label={useContent("pages.admin.orders.col_status")} value={t.get("status")} onChange={(v) => t.set("status", v)} options={statusOptions} />
        <FilterSelect label={useContent("pages.admin.orders.col_how")} value={t.get("mode")} onChange={(v) => t.set("mode", v)} options={[["delivery", words.delivery], ["pickup", words.pickup]]} />
      </TableFilters>
      <DataTable<Row>
        columns={columns}
        rows={items}
        rowKey={(r) => r.id}
        total={total}
        page={page}
        pages={pages}
        size={t.size}
        sort={t.sort || "date"}
        onSort={t.toggleSort}
        onPage={t.setPage}
        onSize={t.setSize}
        loading={loading}
        caption={title}
        empty={
          <Empty
            title={t.filtering ? noMatch : none}
            note={t.filtering ? noMatchNote : undefined}
            action={t.filtering ? <Button onClick={t.clear}>{clearLabel}</Button> : undefined}
          />
        }
      />
    </DashboardLayout>
  );
}
