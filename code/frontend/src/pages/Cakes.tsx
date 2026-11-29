import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { T, useContent } from "../editable";
import { usePageMeta } from "../seo";
import { useCollection } from "../data";
import { useTableQuery } from "../lib/table";
import type { Kind, Product } from "../lib/shop";
import Grid from "../components/Grid";
import Icon from "../components/Icon";
import Select from "../components/Select";
import TintCard, { tintOf } from "../components/TintCard";
import Weights from "../components/Weights";

/** The three price bands a cake's smallest size falls in. */
const PRICES: Record<string, { from?: number; to?: number }> = {
  low: { to: 299999 },
  mid: { from: 300000, to: 400000 },
  high: { from: 400001 },
};

/**
 * THE COUNTER: the heading and how many cakes there are, then one band of
 * pills to narrow them — by kind, by price, by whether it comes big enough
 * for a crowd — with the search and the order at its right, and the cakes as
 * tall tinted cards, three to a row. Every choice lives in the address
 * (useTableQuery), so "mousse under 400.000 ₫" is a link somebody can send.
 */
export default function Cakes() {
  usePageMeta("pages.cakes.title", "pages.cakes.description");
  const t = useTableQuery({ size: 12 });
  const kinds = useCollection<Kind>("categories", { pageSize: 12 }).items;
  const kind = t.get("category");
  const price = t.get("price");
  const large = t.get("large") === "1";
  const order = t.get("order");
  const [text, setText] = useState(t.q);
  const { items, total, page, pages } = useCollection<Product>("products", {
    where: { status: "live", category: kind || undefined, price: PRICES[price], price_l: large ? { from: 1 } : undefined },
    q: t.q, search: ["name", "fact", "description", "layers"], sort: order || undefined, page: t.page, pageSize: t.size,
  });
  const one = kinds.find((k) => k.id === kind);
  const kindOf = (id: string) => kinds.find((k) => k.id === id);
  const clear = () => { setText(""); t.clear(); };
  const homeLabel = useContent("pages.cakes.home");
  const searchLabel = useContent("pages.cakes.search");
  const orders = [
    { value: "", label: useContent("pages.cakes.order_ours") },
    { value: "price", label: useContent("pages.cakes.order_low") },
    { value: "-price", label: useContent("pages.cakes.order_high") },
    { value: "-rating", label: useContent("pages.cakes.order_rating") },
  ];
  return (
    <div className="pt-8">
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-1.5 text-sm text-ink-soft">
        <Link to="/" className="grid h-10 w-10 place-items-center rounded-full hover:bg-surface hover:text-ink"><Icon name="home" size={16} label={homeLabel} /></Link>
        <Icon name="next" size={14} />
        <Link to="/cakes" onClick={clear} className="hover:text-ink"><T k="pages.cakes.crumb" /></Link>
        {one && (<><Icon name="next" size={14} /><span className="text-ink">{one.name}</span></>)}
      </nav>

      {/* The counter's heading on ganache: what is on it, how many, and the search. */}
      <div className="flex flex-col gap-6 rounded bg-accent p-6 text-accent-ink sm:p-8 lg:flex-row lg:items-end lg:justify-between lg:p-10">
        <div>
          <h1 className="text-[length:var(--size-h1)] leading-[1.12] text-accent-ink">
            {one ? <span className="font-bold">{one.name}</span> : <Weights k="pages.cakes.heading" />}
          </h1>
          <div className="mt-5 flex flex-wrap items-baseline gap-x-5 gap-y-2">
            <p data-testid="shop-count" className="flex shrink-0 items-baseline gap-2 text-sm text-accent-ink/75">
              <span className="text-2xl font-bold tabular-nums text-accent-ink">{total}</span><T k="pages.cakes.count" />
            </p>
            {one?.line ? <p className="max-w-[52ch] text-sm leading-relaxed text-accent-ink/75">{one.line}</p>
              : <T k="pages.cakes.line" as="p" className="max-w-[52ch] text-sm leading-relaxed text-accent-ink/75" />}
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative block sm:w-64">
            <Icon name="search" size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft" />
            <input id="search" type="search" value={text} placeholder={searchLabel} aria-label={searchLabel}
              onChange={(e) => { setText(e.target.value); t.setQ(e.target.value); }}
              className="w-full appearance-none rounded-full border border-field bg-ground py-2.5 pl-10 pr-4 text-sm text-ink" />
          </label>
          <Select value={order} onChange={(v) => t.set("order", v)} options={orders} aria-label={useContent("pages.cakes.order")} className="sm:w-52" />
        </div>
      </div>

      <div className="mt-8 border-y border-line py-5">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Narrow the cakes">
          <Chip on={!kind} onClick={() => t.set("category", "")} testid="kind-all"><T k="pages.cakes.all" /></Chip>
          {kinds.map((k) => (
            <Chip key={k.id} on={kind === k.id} onClick={() => t.set("category", kind === k.id ? "" : k.id)} testid={`kind-${k.id}`} dot={tintOf(k)}>{k.name}</Chip>
          ))}
          <span className="mx-1 hidden h-6 w-px bg-line sm:block" />
          {(["low", "mid", "high"] as const).map((b) => (
            <Chip key={b} on={price === b} onClick={() => t.set("price", price === b ? "" : b)} testid={`price-${b}`}><T k={`pages.cakes.price_${b}`} /></Chip>
          ))}
          <Chip on={large} onClick={() => t.set("large", large ? "" : "1")} testid="size-large"><Icon name="people" size={14} /><T k="pages.cakes.large" /></Chip>
        </div>
      </div>

      {t.q && (
        <p className="mt-6 text-sm text-ink-soft"><T k="pages.cakes.searching" />{" "}<span className="font-medium text-ink">“{t.q}”</span></p>
      )}

      <div className="mt-8">
        {items.length === 0 ? (
          <div className="rounded bg-[var(--accent-soft)] px-6 py-16 text-center">
            <T k="pages.cakes.empty" as="p" className="text-lg font-semibold text-ink" />
            <T k="pages.cakes.empty_line" as="p" className="mx-auto mt-2 max-w-[44ch] text-sm text-ink-soft" />
            <button type="button" onClick={clear} data-testid="shop-clear"
              className="mt-6 rounded-full bg-accent px-6 py-3 text-sm font-medium text-accent-ink">
              <T k="pages.cakes.clear" />
            </button>
          </div>
        ) : (
          <Grid max={3} phone={1} count={items.length}>
            {items.map((p, i) => <TintCard key={p.id} product={p} kind={kindOf(p.category)} testid="card" eager={i < 3} />)}
          </Grid>
        )}
        {pages > 1 && (
          <nav aria-label="Pages" className="mt-12 flex items-center justify-center gap-4 text-sm">
            <button type="button" disabled={page <= 1} onClick={() => t.setPage(page - 1)}
              className="rounded-full bg-surface px-5 py-2 font-medium text-ink disabled:text-ink-soft"><T k="pages.cakes.previous" /></button>
            <span className="tabular-nums text-ink-soft">{page} / {pages}</span>
            <button type="button" disabled={page >= pages} onClick={() => t.setPage(page + 1)}
              className="rounded-full bg-surface px-5 py-2 font-medium text-ink disabled:text-ink-soft"><T k="pages.cakes.next" /></button>
          </nav>
        )}
      </div>
    </div>
  );
}

function Chip({ on, onClick, testid, dot, children }: { on: boolean; onClick: () => void; testid: string; dot?: string; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} data-testid={testid}
      className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full border px-4 py-2 text-xs font-medium transition-colors ${on ? "border-ink bg-accent text-accent-ink" : "border-line text-ink hover:border-ink"}`}>
      {dot && <span className={`h-3 w-3 rounded-full ring-1 ring-[var(--line)] ${dot}`} />}
      {children}
    </button>
  );
}
