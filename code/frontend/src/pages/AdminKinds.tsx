import { useContent } from "../editable";
import ListPage from "../components/admin/ListPage";
import type { Column } from "../components/DataTable";
import ProductImage from "../components/ProductImage";
import { type Row } from "../data";
import type { Kind } from "../lib/shop";
import { kindsGateway } from "../lib/mock/admin-manage-cakes-prices-by-size-and-kinds";
import { useAdminNav } from "./admin-nav";

const kind = (r: Row) => r as unknown as Kind;
const list = (items?: string[]) => (items && items.length > 0 ? items.join(" · ") : "—");

/** The kinds of cake, each with the names of its three sizes and whom they serve. */
export default function AdminKinds() {
  const nav = useAdminNav();
  const columns: Column<Row>[] = [
    { key: "image", label: "", render: (r) => <span className="block w-10"><ProductImage src={kind(r).image} alt="" aspect="1/1" className="rounded-sm" /></span> },
    { key: "name", label: "Name", sortable: true },
    { key: "line", label: "One line", render: (r) => <span className="block max-w-[40ch] truncate">{kind(r).line ?? "—"}</span> },
    { key: "sizes", label: "Sizes", render: (r) => list(kind(r).sizes) },
    { key: "serves", label: "Serves", secondary: true, render: (r) => list(kind(r).serves) },
  ];
  return (
    <ListPage collection="categories" title={useContent("pages.admin.kinds.title")} nav={nav} columns={columns}
      searchPlaceholder={useContent("pages.admin.kinds.search")} gateway={kindsGateway} />
  );
}
