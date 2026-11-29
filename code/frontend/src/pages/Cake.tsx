import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { T, useContent } from "../editable";
import { usePageMeta } from "../seo";
import { useCollection, useRecord } from "../data";
import { addToCart } from "../lib/cart";
import { formatDate, formatPrice } from "../lib/format";
import { earliestDay, picturesOf, sizesOf, variantOf, type Kind, type Product, type Review, type Shop, type SizeKey, type SizeOption } from "../lib/shop";
import Grid from "../components/Grid";
import Icon from "../components/Icon";
import ProductImage from "../components/ProductImage";
import { Picture } from "../picture";
import ProductTabs from "../components/ProductTabs";
import QuantityStepper from "../components/QuantityStepper";
import Rating from "../components/Rating";
import RelatedRow from "../components/RelatedRow";
import ReviewCard from "../components/ReviewCard";
import SpecList from "../components/SpecList";
import TintCard, { tintOf } from "../components/TintCard";
import Weights from "../components/Weights";

/**
 * ONE CAKE. The photograph large at the left; at the right the cake's own
 * tinted card — the kind in its pill, the name, the rating, the price set
 * large for the size chosen, the sizes as chips that say whom each serves,
 * the message for the top with its letters counting down, how many, and the
 * dark pill. Under them: what is inside, top to bottom, beside the facts; the
 * longer answers on tabs; what customers said; and more of the same kind.
 */
export default function Cake() {
  usePageMeta("pages.cake.title", "pages.cake.description");
  const { id } = useParams();
  const { item, loading } = useRecord<Product>("products", id);
  const kind = useRecord<Kind>("categories", item?.category).item ?? undefined;
  const shop = useRecord<Shop>("shop", "mayngot").item ?? undefined;
  const reviews = useCollection<Review>("reviews", { where: { cake: id }, sort: "-date", pageSize: 6 }).items;
  if (!item) return loading ? <div className="min-h-[60vh]" /> : <Missing />;
  const sizes = sizesOf(item, kind);
  return (
    <div className="pt-8">
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-1.5 text-sm text-ink-soft">
        <Link to="/cakes" className="hover:text-ink"><T k="pages.cakes.crumb" /></Link>
        {kind && (<><Icon name="next" size={14} /><Link to={`/cakes?category=${kind.id}`} className="hover:text-ink">{kind.name}</Link></>)}
      </nav>

      <section className="flex flex-col gap-6 lg:flex-row lg:items-stretch lg:gap-8">
        <CakePhoto item={item} kind={kind} />
        <BuyPanel item={item} kind={kind} shop={shop} sizes={sizes} />
      </section>

      <Inside item={item} sizes={sizes} shop={shop} />

      {reviews.length > 0 && (
        <section id="reviews" className="pb-24">
          <div className="mb-10 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <h2 className="text-[length:var(--size-h2)] leading-tight text-ink"><Weights k="pages.cake.said" /></h2>
            <RatingLine rating={item.rating} count={item.review_count} />
          </div>
          <Grid max={3} phone={1} count={reviews.length}>
            {reviews.map((r) => <ReviewCard key={r.id} review={r} />)}
          </Grid>
        </section>
      )}

      <RelatedRow<Product> collection="products" exclude={item.id} where={{ category: item.category, status: "live" }} max={3}
        title={<h2 className="mb-8 text-[length:var(--size-h2)] leading-tight text-ink"><span className="font-light"><T k="pages.cake.more" /></span>{" "}<span className="font-bold">{kind?.name}</span></h2>}>
        {(p) => <TintCard product={p} kind={kind} testid="related" evenName />}
      </RelatedRow>
    </div>
  );
}

/**
 * The cake's photograph, as tall as the card beside it: on a phone a 4:5
 * frame, from 1024px the whole column, with the cake's other pictures as
 * small squares at its foot to switch between.
 */
function CakePhoto({ item, kind }: { item: Product; kind?: Kind }) {
  const pictures = picturesOf(item);
  const [at, setAt] = useState(0);
  const label = useContent("pages.cake.picture");
  const shown = pictures[at] ?? pictures[0];
  return (
    <div data-record={`products:${item.id}`} className={`relative overflow-hidden rounded lg:w-6/12 ${tintOf(kind)}`}>
      <div className="lg:hidden"><ProductImage src={shown} alt={item.name} aspect="4/5" eager className="rounded-none" /></div>
      <Picture src={shown ?? ""} alt={item.name} loading="eager" className="absolute inset-0 hidden h-full w-full object-cover lg:block" />
      {pictures.length > 1 && (
        <div className="absolute bottom-4 left-4 flex gap-2">
          {pictures.map((p, i) => (
            <button key={p} type="button" onClick={() => setAt(i)} aria-label={`${label} ${i + 1}`} aria-pressed={i === at}
              className={`block w-14 overflow-hidden rounded-[var(--radius-sm)] ring-2 ${i === at ? "ring-[var(--ink)]" : "ring-[var(--ground)]"}`}>
              <ProductImage src={p} alt="" aspect="1/1" className="rounded-none" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Missing() {
  return (
    <div className="flex flex-col items-start gap-6 py-24">
      <T k="pages.cake.missing" as="h1" className="text-[length:var(--size-h1)] text-ink" />
      <Link to="/cakes" className="rounded-full bg-accent px-6 py-3 text-sm font-medium text-accent-ink"><T k="pages.cake.back" /></Link>
    </div>
  );
}

function RatingLine({ rating, count }: { rating?: number; count?: number }) {
  if (!rating) return null;
  return (
    <a href="#reviews" className="inline-flex items-center gap-2 text-sm text-ink">
      <Rating value={rating} size={15} />
      <span className="font-semibold tabular-nums">{rating}</span>
      <span className="text-ink-soft"><span className="tabular-nums">{count}</span>{" "}<T k="pages.cake.ratings" /></span>
    </a>
  );
}

/** The cake's own tinted card: what it is, what it costs in the size chosen, and the way to the bag. */
function BuyPanel({ item, kind, shop, sizes }: { item: Product; kind?: Kind; shop?: Shop; sizes: SizeOption[] }) {
  const [sizeKey, setSizeKey] = useState<SizeKey>("s");
  const [message, setMessage] = useState("");
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const placeholder = useContent("pages.cake.message_placeholder");
  const size = sizes.find((s) => s.key === sizeKey) ?? sizes[0];
  const limit = shop?.message_limit ?? 30;
  const live = item.status === "live";
  const buy = () => {
    addToCart({ id: item.id, name: item.name, price: size.price, image: item.image, variant: variantOf(size.label, message) }, qty);
    setAdded(true);
  };
  const word = !live ? "pages.cake.sold_out" : added ? "pages.cake.added" : "pages.cake.add";
  return (
    <div className={`flex flex-col gap-5 rounded p-6 lg:w-6/12 lg:p-8 ${tintOf(kind)}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {kind && <span className="rounded-full bg-ground px-3 py-1 text-xs text-ink">{kind.name}</span>}
        <RatingLine rating={item.rating} count={item.review_count} />
      </div>
      {/* The record itself: its name and what it is made of. The rest of the
          card is the choosing — size, message, how many — not the cake's words. */}
      <div data-record={`products:${item.id}`}>
        <h1 data-testid="product-name" className="text-[length:var(--size-h2)] font-bold leading-[1.1] text-ink">{item.name}</h1>
        {item.fact && <p className="mt-2 text-sm text-ink-soft">{item.fact}</p>}
      </div>
      {size && (
        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span data-testid="product-price" className="text-4xl font-bold tabular-nums tracking-tight text-ink">{formatPrice(size.price)}</span>
          <span className="text-sm text-ink-soft">{[size.label, size.serves].filter(Boolean).join(" · ")}</span>
        </p>
      )}
      <SizeChips sizes={sizes} chosen={size?.key} onChoose={setSizeKey} />
      <div>
        <label htmlFor="cake-message" className="mb-2 flex items-baseline justify-between text-xs uppercase tracking-wider text-ink-soft">
          <T k="pages.cake.message" />
          <span className="normal-case tracking-normal tabular-nums">{limit - message.length}{" "}<T k="pages.cake.letters_left" /></span>
        </label>
        <input id="cake-message" value={message} maxLength={limit} placeholder={placeholder} onChange={(e) => setMessage(e.target.value)}
          className="w-full appearance-none rounded-[var(--radius-sm)] border border-field bg-ground px-4 py-3 text-ink" />
        <T k="pages.cake.message_hint" as="p" className="mt-2 text-xs text-ink-soft" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <QuantityStepper value={qty} onChange={setQty} max={10} className="bg-ground" />
        <button type="button" onClick={buy} disabled={!live || !size} data-testid="product-add" data-magnetic=""
          className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-accent px-7 py-3.5 font-medium text-accent-ink hover:opacity-90 disabled:opacity-50">
          <Icon name={added ? "check" : "bag"} size={18} /><T k={word} />
        </button>
      </div>
      {added && (
        <Link to="/bag" data-testid="go-to-bag" className="-mt-2 inline-flex items-center gap-2 self-start text-sm font-medium text-ink underline underline-offset-4">
          <T k="pages.cake.view_bag" /><Icon name="arrow" size={15} />
        </Link>
      )}
      <ul className="flex flex-col gap-2.5 border-t border-line pt-4 text-sm text-ink">
        <li className="flex items-start gap-3"><Icon name="date" size={18} className="mt-0.5" />
          <span><T k="pages.cake.earliest" />{" "}<span className="font-semibold">{formatDate(earliestDay(shop?.cutoff), "long")}</span></span></li>
        <li className="flex items-start gap-3"><Icon name="shipping" size={18} className="mt-0.5" /><T k="pages.cake.delivery" /></li>
        <li className="flex items-start gap-3"><Icon name="cash" size={18} className="mt-0.5" /><T k="pages.cake.cod" /></li>
      </ul>
    </div>
  );
}

/** The sizes as three chips, each saying how many it serves. A radio group. */
function SizeChips({ sizes, chosen, onChoose }: { sizes: SizeOption[]; chosen?: SizeKey; onChoose: (k: SizeKey) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-xs uppercase tracking-wider text-ink-soft"><T k="pages.cake.size" /></legend>
      <div role="radiogroup" className="grid grid-cols-3 gap-2">
        {sizes.map((s) => {
          const on = s.key === chosen;
          return (
            <button key={s.key} type="button" role="radio" aria-checked={on} data-testid={`size-${s.key}`} onClick={() => onChoose(s.key)}
              className={`flex flex-col items-start rounded-[var(--radius-sm)] border px-3 py-2.5 text-left transition-colors ${on ? "border-ink bg-accent text-accent-ink" : "border-line bg-ground text-ink hover:border-ink"}`}>
              <span className="text-sm font-semibold">{s.label}</span>
              <span className={`text-xs ${on ? "text-accent-ink" : "text-ink-soft"}`}>{s.serves}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** What is inside, top to bottom, beside the facts and the longer answers. */
function Inside({ item, sizes, shop }: { item: Product; sizes: SizeOption[]; shop?: Shop }) {
  const letters = useContent("pages.cake.letters");
  const dayBefore = useContent("pages.cake.day_before");
  const layers = item.layers ?? [];
  return (
    <section className="grid gap-12 py-24 lg:grid-cols-12 lg:gap-8">
      <div className="lg:col-span-5">
        <h2 className="text-[length:var(--size-h2)] leading-tight text-ink"><Weights k="pages.cake.inside" /></h2>
        {layers.length > 0 && (
          <ol className="mt-8 border-t border-line">
            {layers.map((l, i) => (
              <li key={l} className="flex items-baseline gap-5 border-b border-line py-4">
                <span className="w-6 shrink-0 text-right text-sm tabular-nums text-ink-soft">{i + 1}</span>
                <span className="text-base text-ink">{l}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
      <div className="lg:col-span-6 lg:col-start-7">
        <SpecList items={[
          [<T key="s" k="pages.cake.spec_sizes" />, sizes.map((s) => `${s.label} — ${formatPrice(s.price)}`).join(" · ")],
          [<T key="v" k="pages.cake.spec_serves" />, sizes.map((s) => `${s.label}: ${s.serves}`).join(" · ")],
          [<T key="a" k="pages.cake.spec_contains" />, item.allergens],
          [<T key="k" k="pages.cake.spec_keeps" />, item.keeps],
          [<T key="m" k="pages.cake.spec_message" />, shop ? `${shop.message_limit} ${letters}` : undefined],
          [<T key="o" k="pages.cake.spec_order" />, shop ? `${shop.cutoff} ${dayBefore}` : undefined],
        ]} />
        <ProductTabs className="mt-10" tabs={[
          { label: <T k="pages.cake.tab_about" />, content: item.description },
          { label: <T k="pages.cake.tab_delivery" />, content: <T k="pages.cake.delivery_text" as="p" /> },
          { label: <T k="pages.cake.tab_change" />, content: shop ? <div className="flex flex-col gap-3"><p>{shop.change_rule}</p><p>{shop.no_show_rule}</p></div> : undefined },
        ]} />
      </div>
    </section>
  );
}
