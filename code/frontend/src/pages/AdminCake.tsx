import { useParams } from "react-router-dom";
import { useContent } from "../editable";
import RecordPage from "../components/admin/RecordPage";
import { useAdminNav } from "./admin-nav";

/** One cake, open: its prices by size on their own tab, its pictures on theirs. */
export default function AdminCake() {
  const { id } = useParams();
  const nav = useAdminNav();
  return <RecordPage collection="products" id={id} nav={nav} backTo="/admin/cakes" title={useContent("pages.admin.cakes.title")} />;
}
