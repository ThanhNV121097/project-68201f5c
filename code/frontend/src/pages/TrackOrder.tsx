import { useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { T, useContent } from "../editable";
import { usePageMeta } from "../seo";
import { useCollection, useRecord } from "../data";
import { useDemo } from "../lib/demo";
import { formatDate, formatPrice } from "../lib/format";
import { orderByCode, phoneMatches } from "../lib/mock/orders";
import { digitsOf, type Order, type Product, type Zone } from "../lib/shop";
import { digits } from "../components/ContactDock";
import Icon from "../components/Icon";
import ProductImage from "../components/ProductImage";
import SocialIcon from "../components/SocialIcon";
import StatusLine from "../components/StatusLine";

/** Where the cake is going, or where to collect it, and what is paid on arrival — on its tint. */
function DeliveryCard({ order, where }: { order: Order; where: string }) {
  const pickup = order.mode === "pickup";
  return (
    <div className={`flex flex-col justify-between rounded p-6 lg:col-span-5 lg:p-8 ${pickup ? "bg-[var(--tint-2)]" : "bg-[var(--tint-3)]"}`}>
      <p className="flex items-center gap-2 text-sm font-semibold text-ink"><Icon name={pickup ? "store" : "address"} size={17} /><T k={pickup ? "pages.order.collect_from" : "pages.order.going_to"} /></p>
      <p className="mt-2 text-base text-ink">{where}</p>
      <div className="mt-6 flex items-end justify-between gap-4 border-t border-line pt-5">
        <p className="text-sm text-ink"><span className="flex items-center gap-2 font-semibold"><Icon name="cash" size={17} /><T k="pages.checkout.cod" /></span><T k="pages.order.pay_line" as="span" className="mt-1 block" /></p>
        <p className="shrink-0 text-right text-3xl font-bold tabular-nums tracking-tight text-ink">{formatPrice(order.total)}</p>
      </div>
    </div>
  );
}

function Missing() {
  return (
    <div className="pt-12">
      <T k="pages.order.missing" as="h1" className="text-[length:var(--size-h1)] leading-[1.12] text-ink" />
      <T k="pages.order.missing_line" as="p" className="mt-4 max-w-[52ch] text-sm text-ink-soft" />
      <Link to="/track" className="mt-6 inline-flex rounded-full bg-accent px-8 py-3.5 text-sm font-medium text-accent-ink"><T k="pages.order.try_again" /></Link>
    </div>
  );
}

/** An order opened by its code alone asks for its phone number first. */
function Verify({ order, onPhone }: { order: Order; onPhone: (digits: string) => void }) {
  const wrongPhone = useContent("pages.order.wrong_phone");
  const phoneLabel = useContent("pages.track.phone");
  const [problem, setProblem] = useState("");
  const verify = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const given = String(new FormData(e.currentTarget).get("phone") ?? "");
    if (!phoneMatches(order, given)) return setProblem(wrongPhone);
    onPhone(digitsOf(given));
  };
  return (
    <div className="pt-12">
      <section className="max-w-xl rounded bg-[var(--accent-soft)] p-8 lg:p-10">
        <p className="text-sm tabular-nums tracking-wider text-ink-soft">{order.code}</p>
        <T k="pages.order.verify" as="h1" className="mt-3 text-[length:var(--size-h2)] font-bold leading-tight text-ink" />
        <form onSubmit={verify} className="mt-6 flex flex-col gap-3 sm:flex-row">
          <input id="verify-phone" name="phone" type="tel" required aria-label={phoneLabel}
            className="min-w-0 flex-1 appearance-none rounded-full border border-field bg-ground px-5 py-3 text-ink" />
          <button type="submit" className="rounded-full bg-accent px-7 py-3 font-medium text-accent-ink"><T k="pages.order.show" /></button>
        </form>
        {problem && <p role="alert" className="mt-3 text-sm font-medium text-danger">{problem}</p>}
      </section>
    </div>
  );
}

/**
 * ONE ORDER, AFTER IT IS PLACED. The answer first and largest — where the cake
 * is now, as a heading that changes weight — then the four steps with the
 * current one filled, then the cakes with their messages, where they are
 * going and what is paid on arrival, and the two ways to ask about it.
 *
 * An order opens with the phone number it was placed with. A visitor who
 * comes with the code alone is asked for it first.
 */
export default function TrackOrder() {
  usePageMeta("pages.order.title", "pages.order.description");
  const { code } = useParams();
  const [params, setParams] = useSearchParams();
  const demo = useDemo();
  const record = useRecord<Order>("orders", code?.toUpperCase()).item;
  const order = record ?? orderByCode(code);
  const products = useCollection<Product>("products", { pageSize: 100 }).items;
  const zones = useCollection<Zone>("zones", { pageSize: 50 }).items;
  const phone = useContent("contact.phone");
  const zalo = useContent("contact.zalo");
  const shopAddress = useContent("contact.address");
  const zaloLabel = useContent("contact.dock.zalo");
  const fresh = params.get("new") === "1";
  const tel = params.get("phone") ?? "";

  if (!order) return <Missing />;
  if (!demo && !phoneMatches(order, tel)) return <Verify order={order} onPhone={(p) => setParams({ phone: p })} />;

  const pickup = order.mode === "pickup";
  const word = pickup && order.status === "delivering" ? "ready" : order.status;
  const zone = zones.find((z) => z.id === order.district);
  const cakes = (order.lines ?? []).map((l) => {
    const [id, size, message, qty] = l.split("|");
    return { id, size, message, qty: Number(qty) || 1, cake: products.find((p) => p.id === id) };
  });
  return (
    <div className="pt-12">
      {fresh && (
        <p className="mb-6 inline-flex items-center gap-2 rounded-full bg-[var(--accent-soft)] px-4 py-2 text-sm font-medium text-ink">
          <Icon name="check" size={16} /><T k="pages.order.thanks" />
        </p>
      )}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* The answer on ganache: where the cake is now, and for when. */}
        <div className="rounded bg-accent p-6 text-accent-ink lg:col-span-7 lg:p-10">
          <h1 data-testid="order-status" className="text-[length:var(--size-h1)] leading-[1.12] text-accent-ink">
            <T k="pages.order.your_cake" className="block font-light" />
            <T k={`track.steps.${word}`} className="block font-bold" />
          </h1>
          <dl className="mt-8 grid grid-cols-3 gap-6 border-t border-accent-ink/20 pt-6 text-sm">
            <div><T k="pages.order.code" as="dt" className="text-accent-ink/70" /><dd className="mt-1 font-semibold tabular-nums tracking-wider text-accent-ink">{order.code}</dd></div>
            <div><T k={pickup ? "pages.order.collect_on" : "pages.order.deliver_on"} as="dt" className="text-accent-ink/70" /><dd className="mt-1 font-semibold text-accent-ink">{formatDate(order.date, "long")}</dd></div>
            <div><T k="pages.order.between" as="dt" className="text-accent-ink/70" /><dd className="mt-1 font-semibold tabular-nums text-accent-ink">{order.slot}</dd></div>
          </dl>
        </div>
        <DeliveryCard order={order} where={pickup ? shopAddress : [order.address, zone?.name].filter(Boolean).join(", ")} />
      </div>

      <div className="mt-10 rounded bg-surface p-6 lg:p-8">
        <StatusLine status={order.status} pickup={pickup} />
      </div>

      <section className="grid gap-10 py-16 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-7">
          <T k="pages.order.cakes" as="h2" className="text-lg font-semibold text-ink" />
          <ul className="mt-5 divide-y divide-line border-y border-line">
            {cakes.map((c) => (
              <li key={`${c.id}-${c.size}-${c.message}`} data-record={`products:${c.id}`} className="flex gap-5 py-5">
                <Link to={`/cakes/${c.id}`} className="w-24 shrink-0"><ProductImage src={c.cake?.image} alt={c.cake?.name ?? c.id} aspect="1/1" className="rounded-[var(--radius-sm)]" /></Link>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-semibold text-ink">{c.cake?.name ?? c.id}</p>
                  <p className="mt-0.5 text-ink-soft"><span className="tabular-nums">{c.qty} ×</span>{" "}{c.size}</p>
                  {c.message && <p className="mt-2 flex items-center gap-2 text-ink"><Icon name="quote" size={14} className="text-ink-soft" />“{c.message}”</p>}
                </div>
              </li>
            ))}
          </ul>
          <dl className="mt-5 flex flex-col gap-2 text-sm">
            <div className="flex justify-between"><T k="pages.bag.subtotal" as="dt" className="text-ink-soft" /><dd className="tabular-nums text-ink">{formatPrice(order.subtotal)}</dd></div>
            <div className="flex justify-between"><T k="pages.bag.delivery" as="dt" className="text-ink-soft" /><dd className="tabular-nums text-ink">{order.delivery_fee ? formatPrice(order.delivery_fee) : <T k="pages.bag.free" />}</dd></div>
            <div className="flex items-baseline justify-between border-t border-line pt-3"><T k="pages.order.to_pay" as="dt" className="font-semibold text-ink" /><dd className="text-2xl font-bold tabular-nums text-ink">{formatPrice(order.total)}</dd></div>
          </dl>
        </div>

        <div className="flex flex-col gap-4 lg:col-span-5">
          <div className="rounded border border-line p-6">
            <T k="pages.order.ask" as="p" className="text-sm font-semibold text-ink" />
            <T k="pages.order.ask_line" as="p" className="mt-1 text-sm text-ink-soft" />
            <div className="mt-4 flex flex-wrap gap-2">
              {phone && <a href={`tel:${digits(phone)}`} className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-accent-ink"><Icon name="phone" size={16} /><T k="contact.dock.call" /></a>}
              {zalo && <a href={`https://zalo.me/${digits(zalo)}`} target="_blank" rel="noreferrer" aria-label={zaloLabel} className="grid h-11 w-11 place-items-center rounded-full border border-ink text-ink"><SocialIcon network="zalo" size={20} /></a>}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
