import { useContent } from "../editable";
import ListPage from "../components/admin/ListPage";
import { useAdminNav } from "./admin-nav";

/** What customers have said, as shown on the home page, the story page and each cake. */
export default function AdminReviews() {
  const nav = useAdminNav();
  return <ListPage collection="reviews" title={useContent("pages.admin.reviews.title")} nav={nav} searchPlaceholder={useContent("pages.admin.reviews.search")} />;
}
