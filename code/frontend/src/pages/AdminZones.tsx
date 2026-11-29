import { useContent } from "../editable";
import ManagedList from "../components/admin/ManagedList";
import { zonesApi } from "../lib/mock/admin-delivery-districts-and-customer-reviews";
import { useAdminNav } from "./admin-nav";

/** The districts the shop delivers to, and what delivery costs in each. Checkout reads them. */
export default function AdminZones() {
  const nav = useAdminNav();
  return (
    <ManagedList collection="zones" title={useContent("pages.admin.zones.title")} nav={nav}
      searchPlaceholder={useContent("pages.admin.zones.search")} api={zonesApi} />
  );
}
