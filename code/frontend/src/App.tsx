import { useEffect, type ReactNode } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import ContactDock from "./components/ContactDock";
import { Motion } from "./motion";
import SiteFooter from "./components/SiteFooter";
import SiteHeader from "./components/SiteHeader";
import { useSessionState } from "./lib/session";
import About from "./pages/About";
import AdminCake from "./pages/AdminCake";
import AdminCakes from "./pages/AdminCakes";
import AdminKinds from "./pages/AdminKinds";
import AdminOrder from "./pages/AdminOrder";
import AdminOrders from "./pages/AdminOrders";
import AdminOverview from "./pages/AdminOverview";
import AdminReviews from "./pages/AdminReviews";
import AdminSignIn from "./pages/AdminSignIn";
import AdminZones from "./pages/AdminZones";
import Bag from "./pages/Bag";
import Cake from "./pages/Cake";
import Cakes from "./pages/Cakes";
import Checkout from "./pages/Checkout";
import Contact from "./pages/Contact";
import Home from "./pages/Home";
import Track from "./pages/Track";
import TrackOrder from "./pages/TrackOrder";

/**
 * Two sites in one address: the bakery a customer visits, and the side the
 * owner runs it from. They do not share a shell: a customer's page sits
 * between the header and the footer, inside the page's measure; a management
 * page sits in <DashboardLayout>, which each of them brings with it.
 */
function Shell() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);
  return (
    <div className="min-h-screen bg-ground font-body text-ink">
      {/* The motion the owner chose, on every page (src/motion). */}
      <Motion />
      <SiteHeader />
      <main className="mx-auto max-w-page px-[var(--gutter)]"><Outlet /></main>
      <SiteFooter />
      <ContactDock />
    </div>
  );
}

/**
 * The management area's door, through the session the server vouches for
 * (src/lib/session.ts) and nothing else. While the server is still being
 * asked who this is, the page stays empty: no dashboard, no redirect yet.
 */
function SignedIn({ children }: { children: ReactNode }) {
  const { status } = useSessionState();
  if (status === "checking") return null;
  return status === "in" ? <>{children}</> : <Navigate to="/admin/sign-in" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route path="/" element={<Home />} />
        <Route path="/cakes" element={<Cakes />} />
        <Route path="/cakes/:id" element={<Cake />} />
        <Route path="/bag" element={<Bag />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/track" element={<Track />} />
        <Route path="/track/:code" element={<TrackOrder />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
      </Route>
      <Route path="/admin/sign-in" element={<AdminSignIn />} />
      <Route path="/admin" element={<SignedIn><AdminOverview /></SignedIn>} />
      <Route path="/admin/orders" element={<SignedIn><AdminOrders /></SignedIn>} />
      <Route path="/admin/orders/:id" element={<SignedIn><AdminOrder /></SignedIn>} />
      <Route path="/admin/cakes" element={<SignedIn><AdminCakes /></SignedIn>} />
      <Route path="/admin/cakes/:id" element={<SignedIn><AdminCake /></SignedIn>} />
      <Route path="/admin/kinds" element={<SignedIn><AdminKinds /></SignedIn>} />
      <Route path="/admin/zones" element={<SignedIn><AdminZones /></SignedIn>} />
      <Route path="/admin/reviews" element={<SignedIn><AdminReviews /></SignedIn>} />
    </Routes>
  );
}
