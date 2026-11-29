import { useCallback, useEffect, useRef, useState } from "react";
import { fetchOrders, fetchOverview, type OrderPage, type OrderQuery, type Overview } from "./mock/admin-overview";

export type { OrderPage, Overview };

/** What a request is doing: asked, answered, or refused with a reason. */
export type Load<T> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: T };

function useLoad<T>(load: () => Promise<T>, key: string, initial?: T): [Load<T>, () => void] {
  const [state, setState] = useState<Load<T>>(initial ? { status: "ready", data: initial } : { status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const skip = useRef(Boolean(initial));
  const run = useRef(load);
  useEffect(() => {
    run.current = load;
  });
  useEffect(() => {
    if (skip.current) {
      skip.current = false;
      return undefined;
    }
    let live = true;
    setState({ status: "loading" });
    run.current().then(
      (data) => { if (live) setState({ status: "ready", data }); },
      (e: unknown) => { if (live) setState({ status: "error", message: e instanceof Error ? e.message : "" }); },
    );
    return () => {
      live = false;
    };
  }, [key, attempt]);
  return [state, useCallback(() => setAttempt((n) => n + 1), [])];
}

/** The four figures and the two days, read from the server each time the page opens. */
export function useOverview(initial?: Overview): [Load<Overview>, () => void] {
  return useLoad(fetchOverview, "overview", initial);
}

/** One page of the "Today and tomorrow" orders, filtered by the server. */
export function useOrderRows(query: OrderQuery | null): [Load<OrderPage>, () => void] {
  const key = JSON.stringify(query);
  return useLoad(() => (query ? fetchOrders(query) : new Promise<OrderPage>(() => undefined)), key);
}
