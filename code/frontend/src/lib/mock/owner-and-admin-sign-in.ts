/**
 * MOCK OF THE SIGN-IN API (POST /v1/admin/sign-in, POST /v1/admin/sign-out,
 * GET /v1/admin/me). Deleted when the backend lands: src/lib/session.ts then
 * calls the real endpoints with the same shapes.
 *
 * It stands in for the server's side of the conversation: one owner account,
 * a session kept apart from the page's own state (the real one is an HttpOnly
 * cookie the page cannot read), and the throttle of five failures per email.
 * Going offline in the browser makes every call fail to reach the shop.
 */

export interface AdminMe {
  email: string;
  name: string;
  role: "owner" | "admin";
}

export type SignInReply =
  | { status: 200; me: AdminMe }
  | { status: 401 | 429 };

const ACCOUNT = { email: "hello@mayngot.vn", password: "may-ngot-demo", name: "Hello", role: "owner" } as const;
const COOKIE = "mock:mn_session";
const MAX_FAILURES = 5;

const failures = new Map<string, number>();

function reachable() {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new Error("network");
  }
}

function later() {
  return new Promise<void>((done) => setTimeout(done, 250));
}

function put(value: string | null) {
  try {
    if (value === null) sessionStorage.removeItem(COOKIE);
    else sessionStorage.setItem(COOKIE, value);
  } catch {
    // Storage refused: the mock server forgets, as a browser without cookies would.
  }
}

function get(): string | null {
  try {
    return sessionStorage.getItem(COOKIE);
  } catch {
    return null;
  }
}

export async function apiSignIn(email: string, password: string): Promise<SignInReply> {
  await later();
  reachable();
  const who = email.trim().toLowerCase();
  if ((failures.get(who) ?? 0) >= MAX_FAILURES) return { status: 429 };
  if (who !== ACCOUNT.email || password !== ACCOUNT.password) {
    failures.set(who, (failures.get(who) ?? 0) + 1);
    return { status: 401 };
  }
  const me: AdminMe = { email: ACCOUNT.email, name: ACCOUNT.name, role: ACCOUNT.role };
  put(JSON.stringify(me));
  return { status: 200, me };
}

/** The signed-in person, or null when there is no valid session (a 401). */
export async function apiMe(): Promise<AdminMe | null> {
  await later();
  reachable();
  const raw = get();
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AdminMe;
  } catch {
    return null;
  }
}

export async function apiSignOut(): Promise<void> {
  put(null);
}
