import { useContent } from "../editable";
import ManagedList from "../components/admin/ManagedList";
import { text } from "../components/admin/fields";
import { reviewsApi } from "../lib/mock/admin-delivery-districts-and-customer-reviews";
import { useAdminNav } from "./admin-nav";

/** The table leaves long text out, and the words are what a review is. */
const WORDS = [{
  key: "text",
  label: "What they said",
  secondary: true,
  render: (row: { [k: string]: unknown }) => <span className="block max-w-xs truncate">{text(row.text)}</span>,
}];

/** What customers have said, as shown on the home page, the story page and each cake. */
export default function AdminReviews() {
  const nav = useAdminNav();
  return (
    <ManagedList collection="reviews" title={useContent("pages.admin.reviews.title")} nav={nav}
      searchPlaceholder={useContent("pages.admin.reviews.search")} api={reviewsApi} extraColumns={WORDS} />
  );
}
