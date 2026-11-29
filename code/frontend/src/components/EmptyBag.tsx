import { Link } from "react-router-dom";
import { T } from "../editable";
import { useCollection } from "../data";
import type { Kind, Product } from "../lib/shop";
import Grid from "./Grid";
import TintCard from "./TintCard";
import Weights from "./Weights";

/**
 * NOTHING IN THE BAG YET — on the bag and on the checkout alike: the heading
 * that says so, one line, the pill to the cakes, and the three cakes the shop
 * leads with as tinted cards, so the page is somewhere to start rather than
 * a dead end.
 */
export default function EmptyBag({ heading }: { heading: string }) {
  const lead = useCollection<Product>("products", { where: { status: "live", deal: true }, pageSize: 3 }).items;
  const kinds = useCollection<Kind>("categories", { pageSize: 12 }).items;
  return (
    <div className="pt-12">
      <h1 className="text-[length:var(--size-h1)] leading-[1.12] text-ink"><Weights k={heading} /></h1>
      <T k="pages.bag.empty" as="p" className="mt-4 max-w-[48ch] text-sm leading-relaxed text-ink-soft" />
      <Link to="/cakes" data-testid="empty-browse" className="mt-6 inline-flex rounded-full bg-accent px-8 py-3.5 text-sm font-medium text-accent-ink">
        <T k="pages.bag.browse" />
      </Link>
      {lead.length > 0 && (
        <div className="mt-14">
          <Grid max={3} phone={1} count={lead.length}>
            {lead.map((p) => <TintCard key={p.id} product={p} kind={kinds.find((k) => k.id === p.category)} testid="empty" />)}
          </Grid>
        </div>
      )}
    </div>
  );
}
