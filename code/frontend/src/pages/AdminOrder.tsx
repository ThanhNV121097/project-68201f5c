import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import { useContent } from "../editable";
import DashboardLayout from "../components/DashboardLayout";
import OrderLines from "../components/OrderLines";
import OrderStatusField from "../components/OrderStatusField";
import OrderTabs from "../components/OrderTabs";
import StatusLine from "../components/StatusLine";
import { Breadcrumb, Button, Empty, PageHeader, Panel } from "../components/admin";
import { useRecord } from "../data";
import { formatDate, formatPrice } from "../lib/format";
import type { OrderRecord } from "../lib/mock/admin-orders-by-pick-up-day-and-status-changes";
import { useAdminNav } from "./admin-nav";

/**
 * One order, open: where it stands and what is on each cake at the top, the
 * rest of it on three read-only tabs. The status is the one thing that can be
 * changed here; an order is never deleted or edited otherwise.
 */
export default function AdminOrder() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const nav = useAdminNav();
  const { item: order, loading } = useRecord<OrderRecord>("orders", id);
  const title = useContent("pages.admin.orders.title");
  const summary = useContent("pages.admin.order.summary");
  // The filters the list was opened with, kept for the way back.
  const from = params.get("from");
  const back = from ? `/admin/orders?${from}` : "/admin/orders";
  const notFound = useContent("pages.admin.order.not_found_title");
  const notFoundNote = useContent("pages.admin.order.not_found_note");
  const toList = useContent("pages.admin.order.back");
  const loadingWord = useContent("pages.admin.order.loading");

  return (
    <DashboardLayout title={title} nav={nav}>
      <Breadcrumb trail={[{ label: title, to: back }, { label: order?.code ?? id ?? "" }]} />
      {loading && <p className="text-sm text-ink-soft" role="status">{loadingWord}</p>}
      {!loading && !order && (
        <Empty title={notFound} note={notFoundNote} action={<Button onClick={() => navigate(back)}>{toList}</Button>} />
      )}
      {!loading && order && (
        <>
          <PageHeader title={order.code} />
          <Panel title={summary} description={`${formatDate(order.date, "long")} · ${order.slot} · ${formatPrice(order.total)}`}>
            <div className="flex flex-col gap-6">
              <StatusLine status={order.status} pickup={order.mode === "pickup"} />
              <OrderLines order={order} />
              <OrderStatusField order={order} />
            </div>
          </Panel>
          <Panel><OrderTabs order={order} /></Panel>
        </>
      )}
    </DashboardLayout>
  );
}
