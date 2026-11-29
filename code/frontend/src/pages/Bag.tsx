import { useState } from "react";
import { Link } from "react-router-dom";
import { T, useContent } from "../editable";
import { usePageMeta } from "../seo";
import { useCollection, useRecord } from "../data";
import { addToCart, lineKey, removeFromCart, setQuantity, type CartLine } from "../lib/cart";
import { formatPrice } from "../lib/format";
import { useShownBag } from "../lib/mock/demo-bag";
import { readVariant, variantOf, type Kind, type Product, type Shop, type Zone } from "../lib/shop";
import Grid from "../components/Grid";
import Icon from "../components/Icon";
import ProductImage from "../components/ProductImage";
import QuantityStepper from "../components/QuantityStepper";
import TintCard from "../components/TintCard";
import Weights from "../components/Weights";

/**
 * THE BAG: each cake a row — its picture, its name, the size and the message
 * that goes on top (changeable here), how many and what it comes to — and at
 * the right the summary: the cakes, what delivery costs, how far it is to free
 * delivery, and the pill to check out. An empty bag shows the three cakes the
 * shop leads with, so there is always somewhere to start.
 */
export default function Bag() {
  usePageMeta("pages.bag.title", "pages.bag.description");
  const { lines, subtotal, example } = useShownBag();
  const shop = useRecord<Shop>("shop", "mayngot").item;
  const zones = useCollection<Zone>("zones", { sort: "fee", pageSize: 1 }).items;
  const lead = useCollection<Product>("products", { where: { status: "live", deal: true }, pageSize: 3 }).items;
  const kinds = useCollection<Kind>("categories", { pageSize: 12 }).items;
  const free = shop?.free_delivery_from ?? 0;
  const short = Math.max(0, free - subtotal);
  const cheapest = zones[0]?.fee;

  if (lines.length === 0) {
    return (
      <div className="pt-12">
        <h1 className="text-[length:var(--size-h1)] leading-[1.12] text-ink"><Weights k="pages.bag.empty_heading" /></h1>
        <T k="pages.bag.empty" as="p" className="mt-4 max-w-[48ch] text-sm leading-relaxed text-ink-soft" />
        <Link to="/cakes" className="mt-6 inline-flex rounded-full bg-accent px-8 py-3.5 text-sm font-medium text-accent-ink"><T k="pages.bag.browse" /></Link>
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

  return (
    <div className="pt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-[length:var(--size-h1)] leading-[1.12] text-ink"><Weights k="pages.bag.full_heading" /></h1>
        <Link to="/cakes" className="inline-flex items-center gap-2 text-sm font-medium text-ink underline-offset-4 hover:underline"><Icon name="back" size={16} /><T k="pages.bag.more" /></Link>
      </div>
      {example && <T k="pages.bag.example_note" as="p" className="mt-3 text-xs text-ink-soft" />}

      <div className="mt-10 flex flex-col gap-10 lg:flex-row lg:items-start lg:gap-12">
        <ul className="min-w-0 flex-1 divide-y divide-line border-y border-line">
          {lines.map((l) => <Line key={lineKey(l)} line={l} limit={shop?.message_limit ?? 30} />)}
        </ul>

        <aside className="rounded bg-surface p-6 lg:w-96 lg:shrink-0 lg:p-8">
          <T k="pages.bag.summary" as="h2" className="text-lg font-semibold text-ink" />
          <dl className="mt-5 flex flex-col gap-3 text-sm">
            <div className="flex items-baseline justify-between gap-4">
              <T k="pages.bag.subtotal" as="dt" className="text-ink-soft" />
              <dd data-testid="bag-total" className="font-semibold tabular-nums text-ink">{formatPrice(subtotal)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <T k="pages.bag.delivery" as="dt" className="text-ink-soft" />
              <dd className="text-right text-ink">
                {short === 0 ? <T k="pages.bag.free" /> : <><T k="cards.from" />{" "}<span className="tabular-nums">{formatPrice(cheapest)}</span></>}
              </dd>
            </div>
          </dl>
          {free > 0 && (
            <div className="mt-5 rounded-[var(--radius-sm)] bg-ground p-4">
              <span className="block h-1.5 overflow-hidden rounded-full bg-line">
                <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (subtotal / free) * 100)}%` }} />
              </span>
              <p className="mt-3 text-xs leading-relaxed text-ink">
                {short > 0 ? (<><T k="pages.bag.short_a" />{" "}<span className="font-semibold tabular-nums">{formatPrice(short)}</span>{" "}<T k="pages.bag.short_b" /></>) : <T k="pages.bag.reached" />}
              </p>
            </div>
          )}
          <p className="mt-6 flex items-baseline justify-between border-t border-line pt-5">
            <T k="pages.bag.before_delivery" className="text-sm text-ink-soft" />
            <span className="text-2xl font-bold tabular-nums text-ink">{formatPrice(subtotal)}</span>
          </p>
          <Link to="/checkout" data-testid="bag-checkout" data-magnetic=""
            className="mt-6 flex items-center justify-center gap-2 rounded-full bg-accent px-6 py-3.5 font-medium text-accent-ink hover:opacity-90">
            <T k="pages.bag.checkout" /><Icon name="arrow" size={17} />
          </Link>
          <ul className="mt-6 flex flex-col gap-2.5 text-xs text-ink-soft">
            <li className="flex items-center gap-2.5"><Icon name="cash" size={16} className="text-ink" /><T k="pages.bag.cod" /></li>
            <li className="flex items-center gap-2.5"><Icon name="hours" size={16} className="text-ink" /><T k="pages.bag.cutoff" /></li>
            <li className="flex items-center gap-2.5"><Icon name="gift" size={16} className="text-ink" /><T k="pages.bag.extras" /></li>
          </ul>
        </aside>
      </div>
    </div>
  );
}

/** One cake in the bag, with its message changeable where it is. */
function Line({ line, limit }: { line: CartLine; limit: number }) {
  const { size, message } = readVariant(line.variant);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(message);
  const remove = useContent("pages.bag.remove");
  const key = lineKey(line);
  const save = () => {
    const variant = variantOf(size, text);
    if (variant !== line.variant) {
      removeFromCart(key);
      addToCart({ id: line.id, name: line.name, price: line.price, image: line.image, variant }, line.qty);
    }
    setEditing(false);
  };
  return (
    <li data-testid={`bag-line-${line.id}`} className="flex gap-5 py-5">
      <Link to={`/cakes/${line.id}`} className="w-24 shrink-0 sm:w-28"><ProductImage src={line.image} alt={line.name} aspect="1/1" className="rounded-[var(--radius-sm)]" /></Link>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <Link to={`/cakes/${line.id}`} className="font-semibold text-ink hover:underline">{line.name}</Link>
            <p className="mt-0.5 text-sm text-ink-soft">{size}</p>
          </div>
          <p className="shrink-0 text-right font-bold tabular-nums text-ink">{formatPrice(line.price * line.qty)}</p>
        </div>
        {editing ? (
          <div className="flex flex-col gap-2 sm:flex-row">
            <input value={text} maxLength={limit} onChange={(e) => setText(e.target.value)} aria-label={line.name}
              className="min-w-0 flex-1 appearance-none rounded-[var(--radius-sm)] border border-field bg-ground px-3 py-2 text-sm text-ink" />
            <button type="button" onClick={save} className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-accent-ink"><T k="pages.bag.save_message" /></button>
          </div>
        ) : (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <Icon name="quote" size={15} className="text-ink-soft" />
            {message ? <span className="text-ink">“{message}”</span> : <T k="pages.bag.no_message" className="text-ink-soft" />}
            <button type="button" onClick={() => setEditing(true)} className="text-xs font-medium text-ink underline underline-offset-4"><T k={message ? "pages.bag.change_message" : "pages.bag.add_message"} /></button>
          </p>
        )}
        <div className="flex items-center justify-between gap-4">
          <QuantityStepper value={line.qty} onChange={(q) => setQuantity(key, q)} max={10} />
          <button type="button" onClick={() => removeFromCart(key)} aria-label={`${remove} ${line.name}`}
            className="inline-flex items-center gap-1.5 text-xs text-ink-soft hover:text-ink"><Icon name="remove" size={15} /><T k="pages.bag.remove" /></button>
        </div>
      </div>
    </li>
  );
}
