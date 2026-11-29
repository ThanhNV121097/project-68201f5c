import { Link } from "react-router-dom";
import { T, useContent, useList } from "../editable";
import { usePageMeta } from "../seo";
import { useCollection, useRecord } from "../data";
import { Picture } from "../picture";
import { SplitHeading } from "../motion";
import { formatPrice } from "../lib/format";
import { ratingOf, type Feature, type Kind, type Origin, type Product, type Review, type Shop } from "../lib/shop";
import Grid from "../components/Grid";
import Icon, { type IconName } from "../components/Icon";
import ProductCard from "../components/ProductCard";
import ProductImage from "../components/ProductImage";
import Rating from "../components/Rating";
import ReviewCard from "../components/ReviewCard";
import TintCard, { TINTS } from "../components/TintCard";
import Weights from "../components/Weights";

const FEATURE_ICONS: IconName[] = ["cash", "hours", "gift"];

/**
 * THE HOME PAGE. It opens on ganache: one dark panel with the heading over
 * three lines whose words change weight, the pill ON its last line, the rule
 * every order keeps and the proof at its foot — and a cake with its candles
 * lit filling the right half. Then three tall tinted cards, one for each kind
 * of cake: below the hero, the colour on this page is in the cards.
 *
 * Then where the fruit comes from as grey wordmarks between two hairlines,
 * the cake of the month, a quiet grey band of things to know before ordering,
 * a peach row of three promises, today's counter four to a row, and three
 * customers' words.
 */
export default function Home() {
  usePageMeta("pages.home.title", "pages.home.description");
  const kinds = useCollection<Kind>("categories", { pageSize: 12 }).items;
  const lead = useCollection<Product>("products", { where: { status: "live", deal: true }, pageSize: 6 }).items;
  // The counter under the fold shows the live cakes the cards above and the
  // cake of the month do not.
  const live = useCollection<Product>("products", { where: { status: "live" }, pageSize: 50 });
  const picks = live.items.filter((p) => !p.deal && !p.month).slice(0, 8);
  // The proof's rounds: one cake of each kind the cards do not lead with, each
  // in its own first photograph, so every round is the cake it is marked as.
  const proof = kinds.flatMap((k) => live.items.filter((p) => p.category === k.id && !p.deal && p.image).slice(0, 1)).slice(0, 3);
  // One rating for the shop: its cakes' own counts added up.
  const rated = ratingOf(useCollection<Product>("products", { pageSize: 100 }).items);
  const month = useCollection<Product>("products", { where: { status: "live", month: true }, pageSize: 1 }).items[0];
  const origins = useCollection<Origin>("origins", { pageSize: 5 }).items;
  const reviews = useCollection<Review>("reviews", { where: { id: ["r01", "r13", "r25"] }, pageSize: 3 }).items;
  const shop = useRecord<Shop>("shop", "mayngot").item;
  const features = useList<Feature>("home.features");
  const heroImage = useContent("hero.image");
  const heroAlt = useContent("hero.image_alt");
  const kindOf = (id: string) => kinds.find((k) => k.id === id);
  const nameOf = (id: string) => live.items.find((p) => p.id === id)?.name;
  // The three cards stand in the template's order: pink, butter, lilac.
  const three = [...lead].sort((a, b) => (kindOf(a.category)?.tint ?? 0) - (kindOf(b.category)?.tint ?? 0)).slice(0, 3);
  return (
    <>
      {/* THE HERO, ON GANACHE: the page's one dark surface, as tall as a
          laptop's first screen allows. Words at the left, the photograph
          filling the right half edge to edge. */}
      <section className="mb-12 mt-6 flex flex-col overflow-hidden rounded bg-accent text-accent-ink lg:h-[min(40rem,calc(100svh_-_var(--header-h)_-_4.5rem))] lg:flex-row">
        <div className="flex flex-col justify-between gap-10 p-6 sm:p-10 lg:w-1/2 lg:p-12">
          <T k="hero.label" as="p" className="text-xs uppercase tracking-[0.18em] text-accent-ink/70" />
          <div>
            <h1 className="text-[length:var(--size-h1)] leading-[1.12] text-accent-ink">
              <SplitHeading k="hero.headline.light" as="span" className="block font-light" />
              <SplitHeading k="hero.headline.bold" as="span" className="block font-bold" />
              {/* THE PILL SITS ON THE LAST LINE, beside its words. */}
              <span className="flex flex-wrap items-center gap-x-8 gap-y-4">
                <SplitHeading k="hero.headline.tail" as="span" className="font-light" />
                <Link to="/cakes" data-testid="hero-cta" data-magnetic=""
                  className="inline-flex whitespace-nowrap rounded-full bg-ground px-10 py-3.5 font-body text-sm font-medium tracking-normal text-ink hover:opacity-90">
                  <T k="hero.cta.label" />
                </Link>
              </span>
            </h1>
            <T k="hero.proof.line" as="p" className="mt-6 max-w-[36ch] text-base leading-relaxed text-accent-ink/75" />
          </div>
          {/* THE PROOF: three of the shop's cakes as overlapping rounds and how many it has baked. */}
          <div className="flex items-center gap-4 border-t border-accent-ink/20 pt-6">
            <span className="flex -space-x-3">
              {proof.map((p) => (
                <span key={p.id} data-record={`products:${p.id}`} className="block w-11 overflow-hidden rounded-full ring-2 ring-accent">
                  <ProductImage src={p.image} alt="" aspect="1/1" className="rounded-none" />
                </span>
              ))}
            </span>
            {shop && (
              <span className="text-sm leading-tight text-accent-ink/75">
                <span className="block text-lg font-bold text-accent-ink"><span className="tabular-nums" data-count="">{shop.cakes_baked}</span>+</span>
                <T k="hero.proof.count" />
              </span>
            )}
          </div>
        </div>
        {heroImage && (
          <div className="relative aspect-[4/5] sm:aspect-[4/3] lg:aspect-auto lg:w-1/2">
            <Picture src={heroImage} alt={heroAlt} loading="eager" className="absolute inset-0 h-full w-full object-cover" />
          </div>
        )}
      </section>

      {three.length > 0 && (
        <Grid max={3} phone={1} count={three.length}>
          {three.map((p, i) => <TintCard key={p.id} product={p} kind={kindOf(p.category)} eager={i < 3} second={false} />)}
        </Grid>
      )}

      {/* Where the fruit comes from, as wordmarks between two hairlines. */}
      {origins.length > 0 && (
        <nav aria-label="Where our fruit comes from" className="mt-20 grid grid-cols-2 items-center gap-x-6 gap-y-8 border-y border-line py-9 sm:grid-cols-3 lg:flex lg:justify-between">
          {origins.map((o) => (
            <Link key={o.id} to={`/cakes?q=${encodeURIComponent(o.search)}`} data-record={`origins:${o.id}`} data-testid={`mark-${o.id}`}
              className="group flex items-center gap-3 text-ink-soft hover:text-ink">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-current"><Icon name="fresh" size={18} /></span>
              <span className="leading-none">
                <span className="block text-base font-semibold tracking-[0.12em]">{o.name}</span>
                <span className="mt-1.5 block text-[0.625rem] uppercase tracking-[0.32em]">{o.what}</span>
              </span>
            </Link>
          ))}
        </nav>
      )}

      {month && (
        <section className="flex flex-col gap-12 py-24 lg:flex-row lg:items-center lg:gap-16">
          {/* The cake beside what is inside it, top to bottom, on lilac: the
              second frame is the cake's own layers, never another photograph. */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:gap-5 lg:w-7/12">
            {month.layers && month.layers.length > 0 && (
              <div data-record={`products:${month.id}`} className={`order-2 flex flex-col justify-between gap-6 rounded p-5 sm:order-1 sm:aspect-[4/5] sm:w-5/12 lg:p-6 ${TINTS[2]}`}>
                <T k="home.month.inside" as="p" className="text-xs uppercase tracking-[0.18em] text-ink-soft" />
                <ol>
                  {month.layers.map((l) => (
                    <li key={l} className="border-t border-line py-2.5 text-sm leading-snug text-ink">{l}</li>
                  ))}
                </ol>
              </div>
            )}
            <Link to={`/cakes/${month.id}`} data-testid="month-cake" data-record={`products:${month.id}`}
              className={`order-1 block overflow-hidden rounded sm:order-2 ${month.layers?.length ? "sm:w-7/12" : "sm:w-8/12"} ${TINTS[0]}`}>
              <ProductImage src={month.image} alt={month.name} aspect="4/5" className="rounded-none" />
            </Link>
          </div>
          <div className="lg:w-5/12">
            <h2 className="text-[length:var(--size-h1)] leading-[1.12] text-ink"><Weights k="home.month" /></h2>
            <p className="mt-6 text-xl font-semibold text-ink">{month.name}</p>
            <p className="mt-3 max-w-[40ch] text-sm leading-relaxed text-ink-soft">{month.description}</p>
            <div className="mt-8 flex flex-wrap items-center gap-6">
              <Link to={`/cakes/${month.id}`} className="inline-flex whitespace-nowrap rounded-full bg-accent px-8 py-3.5 text-sm font-medium text-accent-ink hover:opacity-90">
                <T k="home.month.cta" />
              </Link>
              <span className="text-sm text-ink-soft"><T k="cards.from" />{" "}<span className="text-lg font-semibold tabular-nums text-ink">{formatPrice(month.price)}</span></span>
            </div>
          </div>
        </section>
      )}

      <Before />

      {features.length > 0 && (
        <section className="pt-24">
          <div className={`flex flex-col gap-10 rounded px-6 py-12 md:flex-row md:gap-6 ${TINTS[3]}`}>
            {features.slice(0, 3).map((f, i) => (
              <div key={f.bold} className="flex flex-1 flex-col items-center text-center">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-ground text-ink"><Icon name={FEATURE_ICONS[i]} size={20} /></span>
                <T k={`home.features.${i}.bold`} as="p" className="mt-4 text-base font-semibold text-ink" />
                <T k={`home.features.${i}.light`} as="p" className="mt-1.5 max-w-[30ch] text-sm leading-relaxed text-ink-soft" />
              </div>
            ))}
          </div>
        </section>
      )}

      {picks.length > 0 && (
        <section className="py-24">
          <div className="mb-10 text-center">
            <h2 className="text-[length:var(--size-h2)] leading-tight text-ink"><Weights k="home.picks" /></h2>
            <T k="home.picks.line" as="p" className="mx-auto mt-3 max-w-[44ch] text-sm leading-relaxed text-ink-soft" />
            <nav aria-label="Kinds of cake" className="mt-6 flex flex-wrap justify-center gap-2 text-xs">
              <Link to="/cakes" data-testid="picks-all" className="rounded-full bg-accent px-4 py-2 font-medium text-accent-ink"><T k="home.picks.all" /></Link>
              {kinds.map((k) => (
                <Link key={k.id} to={`/cakes?category=${k.id}`} data-testid={`chip-${k.id}`}
                  className="rounded-full border border-ink px-4 py-2 text-ink hover:bg-accent hover:text-accent-ink">{k.name}</Link>
              ))}
            </nav>
          </div>
          <Grid max={4} count={picks.length}>{picks.map((p) => <ProductCard key={p.id} product={p} testid="pick" second={false} />)}</Grid>
          <div className="mt-10 text-center">
            <Link to="/cakes" className="inline-flex items-center gap-2 text-sm font-medium text-ink underline-offset-4 hover:underline">
              <T k="home.picks.more" /><span className="tabular-nums">({live.total})</span><Icon name="arrow" size={16} />
            </Link>
          </div>
        </section>
      )}

      {reviews.length > 0 && (
        <section className="pb-8">
          <div className="mb-10 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <h2 className="text-[length:var(--size-h2)] leading-tight text-ink"><Weights k="home.reviews" /></h2>
            {rated.count > 0 && (
              <Link to="/about#reviews" className="inline-flex items-center gap-3 text-sm text-ink-soft hover:text-ink">
                <Rating value={rated.rating} size={16} />
                <span><span className="font-semibold tabular-nums text-ink">{rated.rating}</span>{" "}<T k="home.reviews.from" />{" "}<span className="tabular-nums">{rated.count}</span>{" "}<T k="home.reviews.ratings" /></span>
                <Icon name="arrow" size={16} />
              </Link>
            )}
          </div>
          <Grid max={3} phone={1} count={reviews.length}>
            {reviews.map((r) => <ReviewCard key={r.id} review={r} cake={nameOf(r.cake)} />)}
          </Grid>
        </section>
      )}
    </>
  );
}

/**
 * Before you order: a quiet grey band — a heading and three rows at the left,
 * each a thing to know with a line about it and an arrow, a hairline between;
 * and a photograph at the right.
 */
function Before() {
  const image = useContent("home.before.image");
  const rows = useList<{ title: string; line: string; href: string }>("home.before.rows");
  return (
    <section className="flex flex-col gap-10 rounded bg-surface p-6 lg:flex-row lg:items-stretch lg:gap-14 lg:p-12">
      <div className="flex-1">
        <h2 className="text-[length:var(--size-h2)] leading-tight text-ink"><Weights k="home.before" /></h2>
        <T k="home.before.line" as="p" className="mt-3 max-w-[44ch] text-sm leading-relaxed text-ink-soft" />
        <ul className="mt-8">
          {rows.map((r, i) => (
            <li key={r.href} className="border-b border-line last:border-b-0">
              <Link to={r.href} data-testid={`before-${i}`} className="group flex items-center justify-between gap-6 py-5">
                <span>
                  <T k={`home.before.rows.${i}.title`} className="block font-medium text-ink underline-offset-4 group-hover:underline" />
                  <T k={`home.before.rows.${i}.line`} className="mt-1 block text-sm text-ink-soft" />
                </span>
                <Icon name="arrow" size={18} className="shrink-0 text-ink transition-transform group-hover:translate-x-1" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
      {image && (
        <div className="overflow-hidden rounded lg:w-5/12">
          <Picture src={image} alt="" width={900} height={1100} motion="parallax" className="aspect-[4/5] h-full w-full object-cover" />
        </div>
      )}
    </section>
  );
}
