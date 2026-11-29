import { T, useList } from "../editable";
import { usePageMeta } from "../seo";
import { useCollection, useRecord } from "../data";
import { Picture } from "../picture";
import { ratingOf, type Faq, type Member, type Product, type Review, type Shop } from "../lib/shop";
import Grid from "../components/Grid";
import Icon from "../components/Icon";
import Rating from "../components/Rating";
import ReviewCard from "../components/ReviewCard";
import { TINTS } from "../components/TintCard";
import Weights from "../components/Weights";

/**
 * OUR STORY. The heading and the story beside a tall photograph on a tinted
 * card, three figures under it; then how a cake is made, as the four steps it
 * really takes, one tint each; the four people; what customers say; and the
 * questions people ask before they order.
 */
export default function About() {
  usePageMeta("pages.about.title", "pages.about.description");
  const shop = useRecord<Shop>("shop", "mayngot").item;
  const team = useCollection<Member>("team", { pageSize: 8 }).items;
  const reviews = useCollection<Review>("reviews", { sort: "-date", pageSize: 6 }).items;
  const products = useCollection<Product>("products", { pageSize: 100 }).items;
  const faqs = useCollection<Faq>("faqs", { pageSize: 20 }).items;
  const steps = useList<{ when: string; what: string }>("pages.about.steps");
  const nameOf = (id: string) => products.find((p) => p.id === id)?.name;
  // One rating for the shop: its cakes' own counts added up.
  const rated = ratingOf(products);
  return (
    <div className="pt-10">
      <section className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
        <div className="lg:col-span-7">
          <T k="pages.about.label" as="p" className="mb-5 text-xs uppercase tracking-[0.18em] text-ink-soft" />
          <h1 className="text-[length:var(--size-h1)] leading-[1.12] text-ink"><Weights k="pages.about.heading" /></h1>
          <T k="pages.about.story_1" as="p" className="mt-6 max-w-[62ch] leading-relaxed text-ink" />
          <T k="pages.about.story_2" as="p" className="mt-4 max-w-[62ch] leading-relaxed text-ink-soft" />
          {shop && (
            <dl className="mt-10 grid grid-cols-3 gap-6 border-t border-line pt-8">
              <div>
                <dd className="text-4xl font-bold tabular-nums tracking-tight text-ink"><span data-count="">{shop.cakes_baked}</span>+</dd>
                <T k="pages.about.fig_cakes" as="dt" className="mt-1 text-sm text-ink-soft" />
              </div>
              <div>
                <dd className="text-4xl font-bold tabular-nums tracking-tight text-ink">{shop.founded}</dd>
                <T k="pages.about.fig_since" as="dt" className="mt-1 text-sm text-ink-soft" />
              </div>
              <div>
                <dd className="text-4xl font-bold tabular-nums tracking-tight text-ink">{rated.rating}</dd>
                <dt className="mt-1 text-sm text-ink-soft"><T k="pages.about.fig_rating" />{" "}<span className="tabular-nums">{rated.count}</span></dt>
              </div>
            </dl>
          )}
        </div>
        <div className={`overflow-hidden rounded lg:col-span-5 ${TINTS[2]}`}>
          <Picture src="/images/scene-hanoi-street.jpg" alt="" width={900} height={1125} loading="eager" motion="parallax" className="aspect-[4/5] h-full w-full object-cover" />
        </div>
      </section>

      {steps.length > 0 && (
        <section className="py-24">
          <h2 className="text-[length:var(--size-h2)] leading-tight text-ink"><Weights k="pages.about.made" /></h2>
          <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.when} className={`flex flex-col gap-3 rounded p-6 ${TINTS[i % TINTS.length]}`}>
                <span className="text-sm font-semibold tabular-nums text-ink">{i + 1}</span>
                <T k={`pages.about.steps.${i}.when`} as="p" className="text-lg font-bold text-ink" />
                <T k={`pages.about.steps.${i}.what`} as="p" className="text-sm leading-relaxed text-ink" />
              </li>
            ))}
          </ol>
        </section>
      )}

      {team.length > 0 && (
        <section className="pb-24">
          <h2 className="text-[length:var(--size-h2)] leading-tight text-ink"><Weights k="pages.about.team" /></h2>
          <ul className="mt-10 grid gap-px overflow-hidden rounded border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {team.map((m) => (
              <li key={m.id} data-record={`team:${m.id}`} className="flex flex-col gap-2 bg-ground p-6">
                <span className="text-xl font-bold text-ink">{m.name}</span>
                <span className="text-xs uppercase tracking-wider text-ink-soft">{m.role}</span>
                <span className="mt-2 text-sm leading-relaxed text-ink">{m.line}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {reviews.length > 0 && (
        <section id="reviews" className="pb-24">
          <div className="mb-10 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <h2 className="text-[length:var(--size-h2)] leading-tight text-ink"><Weights k="pages.about.said" /></h2>
            {rated.count > 0 && <p className="flex items-center gap-3 text-sm text-ink-soft"><Rating value={rated.rating} size={16} /><span className="font-semibold tabular-nums text-ink">{rated.rating}</span><span><span className="tabular-nums">{rated.count}</span>{" "}<T k="home.reviews.ratings" /></span></p>}
          </div>
          <Grid max={3} phone={1} count={reviews.length}>
            {reviews.map((r) => <ReviewCard key={r.id} review={r} cake={nameOf(r.cake)} />)}
          </Grid>
        </section>
      )}

      {faqs.length > 0 && (
        <section id="questions" className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <h2 className="text-[length:var(--size-h2)] leading-tight text-ink"><Weights k="pages.about.questions" /></h2>
            <div className={`mt-8 overflow-hidden rounded ${TINTS[0]}`}>
              <Picture src="/images/scene-cake-box.jpg" alt="" width={1200} height={900} className="aspect-[4/3] h-full w-full object-cover" />
            </div>
          </div>
          <div className="lg:col-span-7">
            {faqs.map((f) => (
              <details key={f.id} data-record={`faqs:${f.id}`} className="group border-b border-line py-5 first:border-t">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 font-medium text-ink">
                  {f.q}
                  <Icon name="plus" size={18} className="shrink-0 transition-transform group-open:rotate-45" />
                </summary>
                <p className="mt-3 max-w-[62ch] text-sm leading-relaxed text-ink-soft">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
