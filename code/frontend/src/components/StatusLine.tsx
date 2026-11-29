import { T } from "../editable";
import Icon, { type IconName } from "./Icon";
import { STATUSES, type OrderStatus } from "../lib/shop";

const ICONS: Record<OrderStatus, IconName> = { received: "done", baking: "fresh", delivering: "shipping", done: "gift" };

/**
 * WHERE THE CAKE IS: the four steps of every order — received, being made, on
 * its way, done — as one line of pills joined by a bar, the steps behind and
 * the current one filled dark, the current one's word in bold. For an order
 * collected at the shop the third step reads "Ready to collect".
 */
export default function StatusLine({ status, pickup = false }: { status: OrderStatus; pickup?: boolean }) {
  const at = STATUSES.indexOf(status);
  return (
    <ol className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4" aria-label="Order progress">
      {STATUSES.map((s, i) => {
        const reached = i <= at;
        const word = pickup && s === "delivering" ? "ready" : s;
        return (
          <li key={s} aria-current={i === at ? "step" : undefined} className="flex flex-col gap-3">
            <span className={`h-1.5 rounded-full ${reached ? "bg-accent" : "bg-line"}`} />
            <span className="flex items-center gap-2.5 text-sm">
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${reached ? "bg-accent text-accent-ink" : "bg-surface text-ink-soft"}`}>
                <Icon name={pickup && s === "delivering" ? "store" : ICONS[s]} size={16} />
              </span>
              <T k={`track.steps.${word}`} className={i === at ? "font-semibold text-ink" : "text-ink-soft"} />
            </span>
          </li>
        );
      })}
    </ol>
  );
}
