import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { T, useContent } from "../editable";
import { usePageMeta } from "../seo";
import { useCollection, useRecord } from "../data";
import { clearCart } from "../lib/cart";
import { formatDate, formatPrice } from "../lib/format";
import { OrderRefused, submitOrder } from "../lib/mock/place-a-cash-on-delivery-order-and-track-it";
import { useShownBag } from "../lib/mock/demo-bag";
import { digitsOf, earliestDay, readVariant, type Shop, type Zone } from "../lib/shop";
import { sendEnquiry } from "../site";
import EmptyBag from "../components/EmptyBag";
import Icon from "../components/Icon";
import ProductImage from "../components/ProductImage";
import Select from "../components/Select";
import Weights from "../components/Weights";

type Mode = "delivery" | "pickup";

/**
 * CHECKING OUT, in the order a cake is decided: how it reaches you, which day
 * and hour, where, and who to call — at the left; and at the right the cakes
 * with their messages, what delivery adds and the total, with cash on
 * delivery marked as the way to pay and what happens next said before the
 * button. Placing the order opens its own page, with the code to track it.
 */
export default function Checkout() {
  usePageMeta("pages.checkout.title", "pages.checkout.description");
  const navigate = useNavigate();
  const { lines, subtotal } = useShownBag();
  const shop = useRecord<Shop>("shop", "mayngot").item;
  const zones = useCollection<Zone>("zones", { pageSize: 50 }).items;
  const earliest = earliestDay(shop?.cutoff);
  const [mode, setMode] = useState<Mode>("delivery");
  const [date, setDate] = useState(earliest);
  const [slot, setSlot] = useState("");
  const [district, setDistrict] = useState("");
  const [problem, setProblem] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const sending = useRef(false);
  const shopAddress = useContent("contact.address");
  const timeLabel = useContent("pages.checkout.time");
  const districtLabel = useContent("pages.checkout.district");
  const chooseDistrict = useContent("pages.checkout.choose_district");
  const payLabel = useContent("pages.checkout.pay");
  const msg = {
    name: useContent("pages.checkout.need_name"),
    phone: useContent("pages.checkout.need_phone"),
    where: useContent("pages.checkout.need_where"),
    day: useContent("pages.checkout.need_day"),
    full: useContent("pages.checkout.full"),
    failed: useContent("pages.checkout.failed"),
  };
  const zone = zones.find((z) => z.id === district);
  const free = shop?.free_delivery_from ?? 0;
  const fee = mode === "pickup" || !zone ? 0 : free > 0 && subtotal >= free ? 0 : zone.fee;
  const total = subtotal + fee;
  const slots = (shop?.slots ?? []).map((s) => ({ value: s, label: s }));
  const districts = zones.map((z) => ({ value: z.id, label: `${z.name} — ${formatPrice(z.fee)}` }));

  /** What is wrong with the answers, in the order the form asks them; "" when nothing is. */
  function mistake(name: string, phone: string, address: string): string {
    if (!name) return msg.name;
    if (digitsOf(phone).length < 9) return msg.phone;
    if (!date || date < earliest) return msg.day;
    if (mode === "delivery" && (!zone || !address)) return msg.where;
    return "";
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending.current) return;
    const data = new FormData(e.currentTarget);
    const value = (k: string) => String(data.get(k) ?? "").trim();
    const name = value("name");
    const phone = value("phone");
    const wrong = mistake(name, phone, value("address"));
    setProblem(wrong);
    if (wrong) return;
    sending.current = true;
    setSubmitting(true);
    try {
      const order = await submitOrder({
        lines, mode, date, slot: slot || shop?.slots[0] || "", customer: name, phone,
        district: mode === "delivery" ? district : "", address: mode === "delivery" ? value("address") : "",
        note: value("note"), delivery_fee: fee, dayLimit: shop?.daily_limit ?? 0, fullSentence: msg.full,
      });
      // A copy to the owner's inbox, where the contact form's messages arrive.
      // Its failure never touches the order.
      void sendEnquiry({
        name, reply_to: phone, website: value("website"),
        message: [order.code, ...order.items].join("\n"),
        details: { day: formatDate(order.date, "long"), time: order.slot, how: mode, address: order.address, total: formatPrice(order.total) },
      }).catch(() => undefined);
      clearCart();
      // The phone and the "just placed" flag travel in the navigation, not in the address.
      navigate(`/track/${order.code}`, { state: { phone: digitsOf(phone), placed: true } });
    } catch (err) {
      setProblem(err instanceof OrderRefused ? err.message : msg.failed);
      sending.current = false;
      setSubmitting(false);
    }
  }

  if (lines.length === 0) return <EmptyBag heading="pages.bag.empty_heading" />;

  const input = "w-full appearance-none rounded-[var(--radius-sm)] border border-field bg-ground px-4 py-3 text-ink";
  return (
    <div className="pt-12">
      <h1 className="text-[length:var(--size-h1)] leading-[1.12] text-ink"><Weights k="pages.checkout.heading" /></h1>
      <T k="pages.checkout.lead" as="p" className="mt-4 max-w-[60ch] text-sm leading-relaxed text-ink-soft" />

      <form onSubmit={submit} noValidate className="mt-10 flex flex-col gap-10 lg:flex-row lg:items-start lg:gap-12">
        <div className="flex min-w-0 flex-1 flex-col gap-10">
          <Step n={1} k="pages.checkout.step_how">
            <div role="radiogroup" className="grid gap-3 sm:grid-cols-2">
              <ModeCard on={mode === "delivery"} onClick={() => setMode("delivery")} testid="mode-delivery" icon="shipping" words="delivery" />
              <ModeCard on={mode === "pickup"} onClick={() => setMode("pickup")} testid="mode-pickup" icon="store" words="pickup" extra={shopAddress} />
            </div>
          </Step>

          <Step n={2} k="pages.checkout.step_when">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-2 text-sm">
                <T k="pages.checkout.day" className="text-ink-soft" />
                <input id="order-date" type="date" name="date" value={date} min={earliest} onChange={(e) => setDate(e.target.value)} className={input} />
              </label>
              <label className="flex flex-col gap-2 text-sm">
                <T k="pages.checkout.time" className="text-ink-soft" />
                <Select id="order-slot" value={slot || shop?.slots[0] || ""} onChange={setSlot} options={slots} aria-label={timeLabel} />
              </label>
            </div>
            <p className="mt-3 flex items-center gap-2 text-xs text-ink-soft">
              <Icon name="info" size={15} />
              <T k="pages.checkout.earliest" />{" "}<span className="font-semibold text-ink">{formatDate(earliest, "long")}</span>
            </p>
          </Step>

          {mode === "delivery" && (
            <Step n={3} k="pages.checkout.step_where">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-2 text-sm">
                  <T k="pages.checkout.district" className="text-ink-soft" />
                  <Select id="order-district" value={district} onChange={setDistrict} options={districts}
                    placeholder={chooseDistrict} aria-label={districtLabel} />
                </label>
                <label className="flex flex-col gap-2 text-sm">
                  <T k="pages.checkout.address" className="text-ink-soft" />
                  <input id="order-address" name="address" autoComplete="street-address" className={input} />
                </label>
              </div>
            </Step>
          )}

          <Step n={mode === "delivery" ? 4 : 3} k="pages.checkout.step_who">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-2 text-sm">
                <T k="pages.checkout.name" className="text-ink-soft" />
                <input id="order-name" name="name" autoComplete="name" required className={input} />
              </label>
              <label className="flex flex-col gap-2 text-sm">
                <T k="pages.checkout.phone" className="text-ink-soft" />
                <input id="order-phone" name="phone" type="tel" autoComplete="tel" required className={input} />
              </label>
              <label className="flex flex-col gap-2 text-sm sm:col-span-2">
                <T k="pages.checkout.note" className="text-ink-soft" />
                <textarea id="order-note" name="note" rows={3} className={input} />
              </label>
            </div>
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-px w-px opacity-0" />
          </Step>
        </div>

        <aside className="flex flex-col gap-6 rounded bg-surface p-6 lg:w-[26rem] lg:shrink-0 lg:p-8">
          <T k="pages.checkout.summary" as="h2" className="text-lg font-semibold text-ink" />
          <ul className="flex flex-col gap-4">
            {lines.map((l) => {
              const v = readVariant(l.variant);
              return (
                <li key={`${l.id}-${l.variant ?? ""}`} data-record={`products:${l.id}`} className="flex gap-4">
                  <span className="w-16 shrink-0"><ProductImage src={l.image} alt={l.name} aspect="1/1" className="rounded-[var(--radius-sm)]" /></span>
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block font-semibold text-ink">{l.name}</span>
                    <span className="block text-ink-soft">{v.size}{v.message ? ` · “${v.message}”` : ""}</span>
                    <span className="block tabular-nums text-ink-soft">{l.qty} × {formatPrice(l.price)}</span>
                  </span>
                  <span className="shrink-0 text-right text-sm font-semibold tabular-nums text-ink">{formatPrice(l.price * l.qty)}</span>
                </li>
              );
            })}
          </ul>
          <dl className="flex flex-col gap-2.5 border-t border-line pt-5 text-sm">
            <div className="flex justify-between gap-4"><T k="pages.bag.subtotal" as="dt" className="text-ink-soft" /><dd className="tabular-nums text-ink">{formatPrice(subtotal)}</dd></div>
            <div className="flex justify-between gap-4">
              <T k="pages.bag.delivery" as="dt" className="text-ink-soft" />
              <dd data-testid="delivery-fee" className="text-right tabular-nums text-ink">
                {mode === "pickup" ? <T k="pages.checkout.pickup_free" /> : !zone ? <T k="pages.checkout.choose_district" /> : fee === 0 ? <T k="pages.bag.free" /> : formatPrice(fee)}
              </dd>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-line pt-4">
              <T k="pages.checkout.total" as="dt" className="font-semibold text-ink" />
              <dd data-testid="order-total" className="text-3xl font-bold tabular-nums tracking-tight text-ink">{formatPrice(total)}</dd>
            </div>
          </dl>

          <div role="radiogroup" aria-label={payLabel}>
            <T k="pages.checkout.pay" as="p" className="mb-2 text-xs uppercase tracking-wider text-ink-soft" />
            <div role="radio" aria-checked="true" className="flex items-start gap-3 rounded-[var(--radius-sm)] border border-ink bg-ground p-4">
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border border-ink"><span className="h-2.5 w-2.5 rounded-full bg-accent" /></span>
              <span className="text-sm">
                <span className="flex items-center gap-2 font-semibold text-ink"><Icon name="cash" size={16} /><T k="pages.checkout.cod" /></span>
                <T k="pages.checkout.cod_line" as="span" className="mt-1 block text-ink-soft" />
              </span>
            </div>
          </div>

          <div className="rounded-[var(--radius-sm)] bg-[var(--accent-soft)] p-4 text-sm">
            <T k="pages.checkout.next" as="p" className="font-semibold text-ink" />
            <T k="pages.checkout.next_line" as="p" className="mt-1 leading-relaxed text-ink" />
          </div>

          {problem && <p role="alert" className="flex items-start gap-2 text-sm font-medium text-danger"><Icon name="alert" size={16} className="mt-0.5" />{problem}</p>}
          <button type="submit" data-testid="place-order" data-magnetic="" disabled={submitting} aria-busy={submitting}
            className="flex items-center justify-center gap-2 rounded-full bg-accent px-6 py-4 font-medium text-accent-ink hover:opacity-90 disabled:opacity-60">
            <T k="pages.checkout.place" /><Icon name="arrow" size={17} />
          </button>
        </aside>
      </form>
    </div>
  );
}

function Step({ n, k, children }: { n: number; k: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-5 flex items-center gap-3 text-lg font-semibold text-ink">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-accent text-sm tabular-nums text-accent-ink">{n}</span>
        <T k={k} />
      </legend>
      {children}
    </fieldset>
  );
}

function ModeCard({ on, onClick, testid, icon, words, extra }: {
  on: boolean; onClick: () => void; testid: string; icon: "shipping" | "store";
  /** Which pair of words in pages.checkout: delivery / delivery_line, or pickup / pickup_line. */
  words: "delivery" | "pickup"; extra?: string;
}) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} data-testid={testid}
      className={`flex items-start gap-4 rounded p-5 text-left transition-colors ${on ? "border-2 border-ink bg-[var(--tint-1)]" : "border-2 border-line bg-ground hover:border-ink"}`}>
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${on ? "bg-accent text-accent-ink" : "bg-surface text-ink"}`}><Icon name={icon} size={20} /></span>
      <span>
        <T k={`pages.checkout.${words}`} className="block font-semibold text-ink" />
        <T k={`pages.checkout.${words}_line`} className="mt-1 block text-sm leading-snug text-ink-soft" />
        {extra && <span className="mt-1 block text-sm text-ink">{extra}</span>}
      </span>
    </button>
  );
}
