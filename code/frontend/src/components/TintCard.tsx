import { Link } from "react-router-dom";
import { T } from "../editable";
import Icon from "./Icon";
import ProductImage from "./ProductImage";
import { formatPrice } from "../lib/format";
import type { Kind, Product } from "../lib/shop";

// Written out whole so Tailwind finds every class in the source.
export const TINTS = ["bg-[var(--tint-1)]", "bg-[var(--tint-2)]", "bg-[var(--tint-3)]", "bg-[var(--tint-4)]"] as const;

/** The tint a kind's cards stand on: pink for birthday cakes, lilac for mousse, custard for choux. */
export function tintOf(kind?: Kind): string {
  return TINTS[(kind?.tint ?? 0) % TINTS.length];
}

/**
 * THE TINTED CARD: a tall rounded card filled with its kind's pale tint, the
 * kind in a small white pill at the top left and the cake's name large on the
 * tint; the photograph stands in the card's lower right, to its edges; and
 * across its foot a bar of glass with the price at the left and a round dark
 * button at the right.
 *
 * The whole card is one link to the cake, because a cake cannot go in the bag
 * before its size is chosen — the round button says "go on", not "add".
 */
export default function TintCard({ product, kind, testid = "tint", eager = false, second = true }: {
  product: Product;
  kind?: Kind;
  /** The prefix of the link's data-testid: tint- on the home page, card- in the catalogue. */
  testid?: string;
  eager?: boolean;
  /** Whether the cake's second picture takes the first's place under the pointer. */
  second?: boolean;
}) {
  return (
    <article data-record={`products:${product.id}`} data-tilt=""
      className={`group relative aspect-[4/5] overflow-hidden rounded ${tintOf(kind)}`}>
      <Link to={`/cakes/${product.id}`} data-testid={`${testid}-${product.id}`} className="absolute inset-0 block">
        <span className="absolute bottom-0 right-0 block w-[64%] overflow-hidden rounded-tl-[var(--radius)]">
          <ProductImage src={product.image} hover={second ? product.image_back : undefined} alt={product.name} aspect="4/5" eager={eager} className="rounded-none" />
        </span>
        <span className="relative flex flex-col items-start gap-3 p-5 lg:p-6">
          {kind && <span className="rounded-full bg-ground px-3 py-1 text-xs text-ink">{kind.name}</span>}
          <span className="max-w-[13ch] text-2xl leading-[1.1] tracking-tight text-ink lg:text-[1.75rem]">{product.name}</span>
        </span>
        <span className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-3 rounded-full bg-[var(--glass)] py-1.5 pl-5 pr-1.5 backdrop-blur-md">
          <span className="text-sm text-ink">
            <T k="cards.from" />{" "}<span className="font-semibold tabular-nums">{formatPrice(product.price)}</span>
          </span>
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-accent-ink transition-transform duration-300 group-hover:translate-x-0.5">
            <Icon name="arrow" size={17} />
          </span>
        </span>
      </Link>
    </article>
  );
}
