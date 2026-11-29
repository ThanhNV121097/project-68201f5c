import { useParams } from "react-router-dom";
import { useContent } from "../editable";
import RecordPage from "../components/admin/RecordPage";
import { cakesGateway } from "../lib/mock/admin-manage-cakes-prices-by-size-and-kinds";
import { useAdminNav } from "./admin-nav";

/** One cake, open: its prices by size on their own tab, its pictures on theirs. */
export default function AdminCake() {
  const { id } = useParams();
  const nav = useAdminNav();
  return <RecordPage collection="products" id={id} nav={nav} backTo="/admin/cakes" gateway={cakesGateway} title={useContent("pages.admin.cakes.title")} />;
}
