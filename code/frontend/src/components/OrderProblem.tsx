import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { T, useContent } from "../editable";
import { digitsOf } from "../lib/shop";

/**
 * The order page when there is nothing to show: no such order, the shop cannot
 * be reached, or too many lookups. Only the line under the heading differs.
 */
export function Missing({ line }: { line?: string }) {
  return (
    <div className="pt-12">
      <T k="pages.order.missing" as="h1" className="text-[length:var(--size-h1)] leading-[1.12] text-ink" />
      {line ? (
        <p className="mt-4 max-w-[52ch] text-sm text-ink-soft">{line}</p>
      ) : (
        <T k="pages.order.missing_line" as="p" className="mt-4 max-w-[52ch] text-sm text-ink-soft" />
      )}
      <Link to="/track" className="mt-6 inline-flex rounded-full bg-accent px-8 py-3.5 text-sm font-medium text-accent-ink"><T k="pages.order.try_again" /></Link>
    </div>
  );
}

/** An order opened by its code alone asks for its phone number first. */
export function Verify({ code, problem, busy, onPhone }: {
  code: string;
  problem: string;
  busy: boolean;
  onPhone: (digits: string) => void;
}) {
  const phoneLabel = useContent("pages.track.phone");
  const [empty, setEmpty] = useState(false);
  const verify = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const given = digitsOf(String(new FormData(e.currentTarget).get("phone") ?? ""));
    setEmpty(!given);
    if (given) onPhone(given);
  };
  return (
    <div className="pt-12">
      <section className="max-w-xl rounded bg-[var(--accent-soft)] p-8 lg:p-10">
        <p className="text-sm tabular-nums tracking-wider text-ink-soft">{code}</p>
        <T k="pages.order.verify" as="h1" className="mt-3 text-[length:var(--size-h2)] font-bold leading-tight text-ink" />
        <form onSubmit={verify} className="mt-6 flex flex-col gap-3 sm:flex-row">
          <input id="verify-phone" name="phone" type="tel" required autoComplete="tel" aria-label={phoneLabel}
            className="min-w-0 flex-1 appearance-none rounded-full border border-field bg-ground px-5 py-3 text-ink" />
          <button type="submit" disabled={busy} aria-busy={busy}
            className="rounded-full bg-accent px-7 py-3 font-medium text-accent-ink hover:opacity-90 disabled:opacity-60"><T k="pages.order.show" /></button>
        </form>
        {(problem || empty) && <p role="alert" className="mt-3 text-sm font-medium text-danger">{problem}</p>}
      </section>
    </div>
  );
}
