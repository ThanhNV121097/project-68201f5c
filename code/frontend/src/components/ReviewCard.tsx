import Rating from "./Rating";
import { formatDate } from "../lib/format";
import type { Review } from "../lib/shop";

/**
 * WHAT A CUSTOMER SAID: their first name and the cake and size they bought
 * at the top, the stars at the right, the words, and the date at the foot.
 * A white card with a hairline, as the template's review row has them.
 */
export default function ReviewCard({ review, cake }: { review: Review; cake?: string }) {
  return (
    <figure data-record={`reviews:${review.id}`} className="flex h-full flex-col gap-4 rounded border border-line bg-ground p-6">
      <div className="flex items-start justify-between gap-4">
        <figcaption className="min-w-0">
          <span className="block text-sm font-semibold text-ink">{review.name}</span>
          {(cake || review.size) && (
            <span className="mt-0.5 block text-xs text-ink-soft">{[cake, review.size].filter(Boolean).join(" · ")}</span>
          )}
        </figcaption>
        <Rating value={review.rating} size={14} className="shrink-0" />
      </div>
      <blockquote className="text-sm leading-relaxed text-ink">{review.text}</blockquote>
      <p className="mt-auto text-xs tabular-nums text-ink-soft">{formatDate(review.date, "medium")}</p>
    </figure>
  );
}
