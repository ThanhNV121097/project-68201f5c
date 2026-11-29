import { useParams } from "react-router-dom";
import { useContent } from "../editable";
import RecordPage from "../components/admin/RecordPage";
import { Panel } from "../components/admin";
import StatusLine from "../components/StatusLine";
import { useRecord } from "../data";
import { formatDate, formatPrice } from "../lib/format";
import type { Order } from "../lib/shop";
import { useAdminNav } from "./admin-nav";

/**
 * One order, open: where it stands and what is in it at the top, then its
 * fields on the tabs the schema gives them — change the status there.
 */
export default function AdminOrder() {
  const { id } = useParams();
  const nav = useAdminNav();
  const order = useRecord<Order>("orders", id).item;
  const summary = useContent("pages.admin.order.summary");
  return (
    <RecordPage collection="orders" id={id} nav={nav} backTo="/admin/orders" title={useContent("pages.admin.orders.title")}>
      {order && (
        <Panel title={summary} description={`${formatDate(order.date, "long")} · ${order.slot} · ${formatPrice(order.total)}`}>
          <StatusLine status={order.status} pickup={order.mode === "pickup"} />
          <ul className="mt-5 flex flex-col gap-1.5 text-sm text-ink">
            {(order.items ?? []).map((line) => <li key={line}>{line}</li>)}
          </ul>
        </Panel>
      )}
    </RecordPage>
  );
}
