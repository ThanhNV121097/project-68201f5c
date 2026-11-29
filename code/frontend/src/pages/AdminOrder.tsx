import { useParams } from "react-router-dom";
import { useContent } from "../editable";
import RecordPage from "../components/admin/RecordPage";
import { useAdminNav } from "./admin-nav";

/** One order, open: change its status, its day or its time on the tabs the schema gives it. */
export default function AdminOrder() {
  const { id } = useParams();
  const nav = useAdminNav();
  return <RecordPage collection="orders" id={id} nav={nav} backTo="/admin/orders" title={useContent("pages.admin.orders.title")} />;
}
