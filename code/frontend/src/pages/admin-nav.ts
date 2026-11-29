import { useContent } from "../editable";
import { useCollection } from "../data";
import type { NavGroup } from "../components/DashboardLayout";

/**
 * The management area's menu, once, for every page of it: the day's work
 * first (orders, with how many are waiting to be confirmed), then the cakes
 * and their kinds, then what the site says about delivery and customers.
 */
export function useAdminNav(): NavGroup[] {
  const waiting = useCollection("orders", { where: { status: "received" }, pageSize: 1 }).total;
  return [
    { items: [{ to: "/admin", label: useContent("pages.admin.nav.overview") }] },
    {
      heading: useContent("pages.admin.nav.work"),
      items: [{ to: "/admin/orders", label: useContent("pages.admin.nav.orders"), badge: waiting || undefined }],
    },
    {
      heading: useContent("pages.admin.nav.catalogue"),
      items: [
        { to: "/admin/cakes", label: useContent("pages.admin.nav.cakes") },
        { to: "/admin/kinds", label: useContent("pages.admin.nav.kinds") },
      ],
    },
    {
      heading: useContent("pages.admin.nav.site"),
      items: [
        { to: "/admin/zones", label: useContent("pages.admin.nav.zones") },
        { to: "/admin/reviews", label: useContent("pages.admin.nav.reviews") },
      ],
    },
  ];
}

/** How an order's status reads in a table: the word, with the tone of its badge. */
export const STATUS_TONE = { received: "warn", baking: "neutral", delivering: "neutral", done: "good" } as const;
