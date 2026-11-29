import { useContent } from "../editable";
import ListPage from "../components/admin/ListPage";
import type { Column } from "../components/DataTable";
import ProductImage from "../components/ProductImage";
import { Badge } from "../components/TableFilters";
import { useCollection, type Row } from "../data";
import { formatPrice } from "../lib/format";
import { cakesGateway } from "../lib/mock/admin-manage-cakes-prices-by-size-and-kinds";
import type { Kind, Product } from "../lib/shop";
import { useAdminNav } from "./admin-nav";

/**
 * Every cake, with its three prices side by side: add one, change a price,
 * or mark it sold out — which takes it off the site until it is put back on
 * sale. The form comes from src/data/schema.json.
 */
export default function AdminCakes() {
  const nav = useAdminNav();
  const kinds = useCollection<Kind>("categories", { pageSize: 50 }).items;
  const status: Record<string, string> = {
    live: useContent("pages.admin.cakes.live"),
    "sold-out": useContent("pages.admin.cakes.sold_out"),
    draft: useContent("pages.admin.cakes.draft"),
  };
  const cake = (r: Row) => r as unknown as Product;
  const price = (n?: number) => (n ? formatPrice(n) : "—");
  const columns: Column<Row>[] = [
    { key: "image", label: "", render: (r) => <span className="block w-10"><ProductImage src={cake(r).image} alt="" aspect="1/1" className="rounded-sm" /></span> },
    { key: "name", label: useContent("pages.admin.cakes.col_name"), sortable: true },
    { key: "category", label: useContent("pages.admin.cakes.col_kind"), sortable: true, render: (r) => kinds.find((k) => k.id === cake(r).category)?.name ?? "" },
    { key: "price", label: useContent("pages.admin.cakes.col_small"), sortable: true, align: "right", render: (r) => price(cake(r).price) },
    { key: "price_m", label: useContent("pages.admin.cakes.col_medium"), align: "right", render: (r) => price(cake(r).price_m) },
    { key: "price_l", label: useContent("pages.admin.cakes.col_large"), align: "right", render: (r) => price(cake(r).price_l) },
    { key: "status", label: useContent("pages.admin.cakes.col_status"), sortable: true,
      render: (r) => <Badge tone={cake(r).status === "live" ? "good" : cake(r).status === "sold-out" ? "bad" : "neutral"}>{status[cake(r).status ?? "draft"]}</Badge> },
  ];
  return (
    <ListPage
      collection="products"
      title={useContent("pages.admin.cakes.title")}
      nav={nav}
      columns={columns}
      rowHref={(r) => `/admin/cakes/${r.id}`}
      searchPlaceholder={useContent("pages.admin.cakes.search")}
      searchFields={["name", "fact", "description", "layers"]}
      gateway={cakesGateway}
      filters={[
        { key: "status", label: useContent("pages.admin.cakes.col_status"), options: [["live", status.live], ["sold-out", status["sold-out"]], ["draft", status.draft]] },
        { key: "category", label: useContent("pages.admin.cakes.col_kind"), options: kinds.map((k) => [k.id, k.name] as const) },
      ]}
    />
  );
}
