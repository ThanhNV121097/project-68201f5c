import { useContent } from "../editable";
import { useCollection } from "../data";
import type { Order, Product } from "../lib/shop";

/**
 * What the baker reads: each cake of the order with its size, how many, and
 * the wish to write on it, in quotes. A cake with no wish has no quotes.
 * A line is kept as "cake-id|size|wish|qty".
 */
export default function OrderLines({ order }: { order: Order }) {
  const cakes = useCollection<Product>("products", { pageSize: 100 }).items;
  const heading = useContent("pages.admin.order.cakes");
  const lines = (order.lines ?? []).map((line) => {
    const [id, size, wish, qty] = line.split("|");
    return { id, size, wish: wish ?? "", qty: qty || "1", name: cakes.find((c) => c.id === id)?.name ?? id };
  });
  return (
    <section aria-label={heading}>
      <h3 className="text-xs font-medium uppercase tracking-wider text-ink-soft">{heading}</h3>
      <ul className="mt-2 divide-y divide-line border-y border-line">
        {lines.map((l, i) => (
          <li key={`${l.id}-${i}`} className="py-3 text-sm">
            <p className="font-medium text-ink">{l.qty} × {l.name}, {l.size}</p>
            {l.wish && <p className="mt-1 text-base text-ink">“{l.wish}”</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
