import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { T, useContent } from "../editable";
import { usePageMeta } from "../seo";
import { orderByCode, phoneMatches } from "../lib/mock/orders";
import { digitsOf, STATUSES } from "../lib/shop";
import { digits } from "../components/ContactDock";
import Icon, { type IconName } from "../components/Icon";
import Weights from "../components/Weights";

const ICONS: IconName[] = ["done", "food", "shipping", "gift"];

/**
 * WHERE IS MY CAKE: one pink band with the question as its heading and the two
 * things that find an order — its code and the phone it was placed with — and
 * under it the four steps every order passes through, each with its mark.
 */
export default function Track() {
  usePageMeta("pages.track.title", "pages.track.description");
  const navigate = useNavigate();
  const [problem, setProblem] = useState("");
  const notFound = useContent("pages.track.not_found");
  const phone = useContent("contact.phone");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const code = String(data.get("code") ?? "").trim();
    const tel = String(data.get("phone") ?? "").trim();
    const order = orderByCode(code);
    if (!order || !phoneMatches(order, tel)) return setProblem(notFound);
    navigate(`/track/${order.code}?phone=${digitsOf(tel)}`);
  }
  const input = "w-full appearance-none rounded-full border border-field bg-ground px-5 py-3.5 text-ink";
  return (
    <div className="pt-10">
      <section className="grid gap-10 rounded bg-[var(--accent-soft)] p-6 sm:p-10 lg:grid-cols-12 lg:gap-12 lg:p-14">
        <div className="lg:col-span-6">
          <h1 className="text-[length:var(--size-h1)] leading-[1.12] text-ink"><Weights k="pages.track.heading" /></h1>
          <T k="pages.track.lead" as="p" className="mt-5 max-w-[46ch] text-sm leading-relaxed text-ink" />
          {phone && (
            <a href={`tel:${digits(phone)}`} className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-ink underline underline-offset-4">
              <Icon name="phone" size={16} /><T k="pages.track.call" />{" "}{phone}
            </a>
          )}
        </div>
        <form onSubmit={submit} className="flex flex-col gap-4 lg:col-span-6">
          <label className="flex flex-col gap-2 text-sm">
            <T k="pages.track.code" className="text-ink" />
            <input id="track-code" name="code" required autoComplete="off" placeholder={useContent("pages.track.code_example")} className={`${input} uppercase tracking-wider`} />
          </label>
          <label className="flex flex-col gap-2 text-sm">
            <T k="pages.track.phone" className="text-ink" />
            <input id="track-phone" name="phone" type="tel" required autoComplete="tel" className={input} />
          </label>
          {problem && <p role="alert" className="flex items-start gap-2 text-sm font-medium text-danger"><Icon name="alert" size={16} className="mt-0.5" />{problem}</p>}
          <button type="submit" data-testid="track-submit" data-magnetic=""
            className="mt-2 inline-flex items-center justify-center gap-2 self-start rounded-full bg-accent px-8 py-3.5 font-medium text-accent-ink hover:opacity-90">
            <Icon name="search" size={17} /><T k="pages.track.submit" />
          </button>
          <T k="pages.track.where_code" as="p" className="text-xs text-ink-soft" />
        </form>
      </section>

      <section className="pb-24 pt-12">
        <h2 className="text-[length:var(--size-h2)] leading-tight text-ink"><Weights k="pages.track.steps_heading" /></h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STATUSES.map((s, i) => (
            <li key={s} className="flex flex-col gap-3 rounded bg-surface p-6">
              <span className="flex items-center justify-between">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-ground text-ink"><Icon name={ICONS[i]} size={19} /></span>
                <span className="text-sm tabular-nums text-ink-soft">{i + 1} / {STATUSES.length}</span>
              </span>
              <T k={`track.steps.${s}`} as="p" className="mt-2 font-semibold text-ink" />
              <T k={`pages.track.explain.${s}`} as="p" className="text-sm leading-relaxed text-ink-soft" />
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
