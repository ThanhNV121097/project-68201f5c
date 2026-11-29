import { useContent } from "../editable";
import ListPage from "../components/admin/ListPage";
import { useAdminNav } from "./admin-nav";

/** The districts the shop delivers to, and what delivery costs in each. Checkout reads them. */
export default function AdminZones() {
  const nav = useAdminNav();
  return <ListPage collection="zones" title={useContent("pages.admin.zones.title")} nav={nav} searchPlaceholder={useContent("pages.admin.zones.search")} />;
}
