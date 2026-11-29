import { useContent } from "../editable";
import ListPage from "../components/admin/ListPage";
import { useAdminNav } from "./admin-nav";

/** The kinds of cake, each with the names of its three sizes and whom they serve. */
export default function AdminKinds() {
  const nav = useAdminNav();
  return <ListPage collection="categories" title={useContent("pages.admin.kinds.title")} nav={nav} searchPlaceholder={useContent("pages.admin.kinds.search")} />;
}
