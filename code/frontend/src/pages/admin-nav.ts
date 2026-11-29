import { useEffect } from "react";
import { useContent } from "../editable";
import { useCollection } from "../data";
import { useDemo } from "../lib/demo";
import { signIn, useSession } from "../lib/session";
import type { NavGroup } from "../components/DashboardLayout";

/**
 * WHO IS SIGNED IN, WHILE THE DESIGN IS LOOKED AT. The Studio and the walk
 * open these pages as a stand-in visitor with a made-up name; the person who
 * works here is the shop, so in demo mode the area is shown signed in as the
 * shop itself — its name and its own address (site.name, contact.email).
 * Never on the deployed site, where demo mode is off and the owner's own
 * sign-in stands.
 */
function useShopAccount() {
  const demo = useDemo();
  const session = useSession();
  const email = useContent("contact.email");
  const name = useContent("site.name");
  const signedAs = session?.email;
  useEffect(() => {
    if (demo && signedAs && email && signedAs !== email) signIn(email, name);
  }, [demo, signedAs, email, name]);
}

/**
 * The management area's menu, once, for every page of it: the day's work
 * first (orders, with how many are waiting to be confirmed), then the cakes
 * and their kinds, then what the site says about delivery and customers.
 */
export function useAdminNav(): NavGroup[] {
  useShopAccount();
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
