import { Link } from "react-router-dom";
import { T } from "../editable";
import Icon from "./Icon";
import ProductImage from "./ProductImage";
import { formatPrice } from "../lib/format";
import type { Product } from "../lib/shop";

/**
 * A CAKE IN A GRID — the small card of the template's "favourite picks": the
 * cake on a rounded tile with its rating in a white pill, the name at the
 * left and the price from at the right on one line, what it tastes of under
 * them, and an outlined pill that opens it to choose a size.
 */
export default function ProductCard({ product, testid = "card", second = true }: { product: Product; testid?: string; second?: boolean }) {
  return (
    <article data-record={`products:${product.id}`} className="relative flex h-full flex-col">
      <Link to={`/cakes/${product.id}`} data-testid={`${testid}-${product.id}`} className="group block flex-1">
        <span className="relative block">
          <ProductImage src={product.image} hover={second ? product.image_back : undefined} alt={product.name} aspect="1/1" className="rounded-[var(--radius-sm)]" />
          {product.rating ? (
            <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-ground px-2 py-0.5 text-xs font-medium tabular-nums text-ink">
              <Icon name="star" size={12} />{product.rating}
            </span>
          ) : null}
        </span>
        <span className="mt-3 flex items-baseline justify-between gap-3">
          <span className="text-sm font-medium text-ink underline-offset-4 group-hover:underline">{product.name}</span>
          <span className="shrink-0 text-sm font-semibold tabular-nums text-ink">{formatPrice(product.price)}</span>
        </span>
        {product.fact && <span className="mt-1 block text-xs leading-snug text-ink-soft">{product.fact}</span>}
      </Link>
      <Link to={`/cakes/${product.id}`} tabIndex={-1}
        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full border border-ink py-2 text-xs font-medium text-ink hover:bg-accent hover:text-accent-ink">
        <T k="cards.choose" /><Icon name="next" size={14} />
      </Link>
    </article>
  );
}
