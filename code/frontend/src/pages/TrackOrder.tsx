import { useEffect, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { usePageMeta } from "../seo";
import { useProblemSentence } from "../lib/lookup-sentences";
import { lookupOrder, type LookupResult } from "../lib/mock/track-an-order-by-code-and-phone";
import OrderDetails from "../components/OrderDetails";
import { Missing, Verify } from "../components/OrderProblem";

/** What the page is given when it is opened from checkout or from /track: never the address. */
interface Arrival {
  phone?: string;
  placed?: boolean;
}

/**
 * ONE ORDER, FOUND BY ITS CODE AND PHONE. The phone arrives in the navigation
 * (from checkout or from /track); a visitor who comes with the code alone is
 * asked for it first. Nothing is drawn until the lookup has answered, and
 * nothing is kept: a reload asks again.
 */
export default function TrackOrder() {
  usePageMeta("pages.order.title", "pages.order.description");
  const { code = "" } = useParams();
  const arrival = (useLocation().state ?? {}) as Arrival;
  const sentence = useProblemSentence();
  // The phone typed into the panel; `n` counts presses so the same wrong phone can be tried again.
  const [typed, setTyped] = useState({ phone: "", n: 0 });
  const phone = typed.phone || arrival.phone || "";
  const key = `${code}|${phone}|${typed.n}`;
  const [answer, setAnswer] = useState<{ key: string; result: LookupResult } | null>(null);

  useEffect(() => {
    if (!phone) return;
    let live = true;
    void lookupOrder(code, phone).then((result) => {
      if (live) setAnswer({ key, result });
    });
    return () => {
      live = false;
    };
  }, [code, phone, key]);

  const shown = code.trim().toUpperCase();
  const result = answer?.key === key ? answer.result : null;
  const ask = (digits: string) => setTyped((t) => ({ phone: digits, n: t.n + 1 }));

  if (!phone) return <Verify code={shown} problem="" busy={false} onPhone={ask} />;
  if (typed.phone && result?.kind !== "found") {
    return <Verify code={shown} problem={result ? sentence(result.kind) : ""} busy={!result} onPhone={ask} />;
  }
  if (!result) return <div className="min-h-96" aria-busy="true" />;
  if (result.kind !== "found") return <Missing line={result.kind === "not-found" ? undefined : sentence(result.kind)} />;
  return <OrderDetails order={result.order} placed={arrival.placed === true} />;
}
