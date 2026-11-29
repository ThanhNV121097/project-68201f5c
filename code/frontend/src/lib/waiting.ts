import { useEffect, useSyncExternalStore } from "react";
import { fetchOverview, useSavedStatusSignal } from "./mock/admin-overview";

/**
 * THE COUNT BESIDE "Orders" IN THE MENU. It is the server's `received` figure,
 * read when an admin page opens and after a saved status change, and held
 * here so every page of the area shows the same number. A read that fails
 * leaves no number: the badge is hidden and nothing else is said.
 */
let count: number | null = null;
let latest = 0;
const listeners = new Set<() => void>();

function publish(next: number | null) {
  count = next;
  listeners.forEach((l) => l());
}

export function refreshWaiting(): void {
  latest += 1;
  const mine = latest;
  fetchOverview().then(
    (o) => { if (mine === latest) publish(o.orders.received); },
    () => { if (mine === latest) publish(null); },
  );
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** How many orders wait to be confirmed; null while unknown or unreadable. */
export function useWaiting(): number | null {
  const saved = useSavedStatusSignal();
  useEffect(() => {
    refreshWaiting();
  }, [saved]);
  return useSyncExternalStore(subscribe, () => count);
}
