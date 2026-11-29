import { useEffect, useSyncExternalStore } from "react";
import { apiMe, apiSignIn, apiSignOut, type AdminMe } from "./mock/owner-and-admin-sign-in";

/**
 * Who is signed in to the management area, as the SERVER says.
 *
 * The session is an HttpOnly cookie the browser keeps and this page cannot
 * read, so the only way to know who is signed in is to ask (`me`). Nothing
 * the browser stores opens an admin page: a value written into localStorage
 * is not a session.
 *
 *   useSession()       the person signed in, or null. Null while the first
 *                      answer is still on its way, too: use useSessionState
 *                      where that difference matters (the guard).
 *   useSessionState()  { status: "checking" | "in" | "out", session }
 *   signIn(email, password)  asks the server; resolves with how it went.
 *   signOut()          ends the session on the server and here.
 *   sessionEnded()     for the admin API client: any 401 means the session is
 *                      gone, so the guard sends the visitor to sign-in.
 */

export interface Session {
  email: string;
  name: string;
  /** "owner" or "admin". */
  role?: string;
}

export type SessionState =
  | { status: "checking"; session: null }
  | { status: "in"; session: Session }
  | { status: "out"; session: null };

/** How a sign-in attempt ended. */
export type SignInResult = "ok" | "wrong" | "throttled" | "unreachable";

const CHECKING: SessionState = { status: "checking", session: null };
const OUT: SessionState = { status: "out", session: null };

let state: SessionState = CHECKING;
let asked = false;

const listeners = new Set<() => void>();

function set(next: SessionState) {
  state = next;
  listeners.forEach((l) => l());
}

function signedIn(me: AdminMe): SessionState {
  return { status: "in", session: { email: me.email, name: me.name, role: me.role } };
}

/** The first "who am I": once per page load; a server that cannot be reached counts as signed out. */
function ask() {
  if (asked) return;
  asked = true;
  apiMe().then(
    (me) => set(me ? signedIn(me) : OUT),
    () => set(OUT),
  );
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

export function useSessionState(): SessionState {
  useEffect(ask, []);
  return useSyncExternalStore(subscribe, () => state, () => CHECKING);
}

/** The person signed in, or null. */
export function useSession(): Session | null {
  return useSessionState().session;
}

/** Signs in with what was typed; the server decides. */
export async function signIn(email: string, password: string): Promise<SignInResult> {
  try {
    const reply = await apiSignIn(email, password);
    if (reply.status === 200) {
      asked = true;
      set(signedIn(reply.me));
      return "ok";
    }
    return reply.status === 429 ? "throttled" : "wrong";
  } catch {
    return "unreachable";
  }
}

/** Signs out: the page closes at once, whether or not the server was reached. */
export async function signOut(): Promise<void> {
  set(OUT);
  try {
    await apiSignOut();
  } catch {
    // The cookie lives on the server's side; the page is signed out either way.
  }
}

/** The server answered 401 to an admin call: the session is over. */
export function sessionEnded(): void {
  set(OUT);
}

/**
 * The role the visitor acts as, lowercased, or "" when nobody is signed in.
 */
export function useRole(): string {
  return useSession()?.role ?? "";
}

/**
 * Whether the visitor may enter an area open to `roles`.
 *
 * An empty list is open to anyone signed in. Nobody signed in is never
 * allowed.
 */
export function allowed(session: Session | null, roles?: readonly string[]): boolean {
  if (!session) return false;
  if (!roles || roles.length === 0) return true;
  const role = session.role ?? "";
  return roles.some((r) => r.trim().toLowerCase() === role);
}
