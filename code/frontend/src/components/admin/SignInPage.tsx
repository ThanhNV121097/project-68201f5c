/**
 * THE WAY INTO THE MANAGEMENT AREA.
 *
 * An address, a password, one button — and an answer from the server, never
 * from the page:
 *
 *   <SignInForm to="/admin" />          the form alone, wherever you put it
 *   <SignInPage title=… to="/admin" />  the whole screen, for when you do not
 *
 * A <form>, so Enter in either field signs in. What can go wrong is said
 * under the form in the shop's own words: the email or password is wrong,
 * too many tries, or the shop could not be reached. The email typed stays
 * through every one of them.
 */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Field, Input } from "./index";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { signIn, useSession, type SignInResult } from "../../lib/session";

const FAILED: Record<Exclude<SignInResult, "ok">, string> = {
  wrong: "Email or password is wrong.",
  throttled: "Too many tries. Please wait 15 minutes and try again.",
  unreachable: "We could not reach the shop just now. Please try again.",
};

/** The form alone: no card, no screen. Carries the management palette with
 *  it, so it is right wherever a design places it. */
export function SignInForm({ to = "/", note }: {
  to?: string;
  note?: React.ReactNode;
}) {
  const navigate = useNavigate();
  const session = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setFailed("");
    if (!email.trim()) {
      setError("An email address is needed");
      return;
    }
    setBusy(true);
    const result = await signIn(email, password);
    if (result === "ok") {
      navigate(to);
      return;
    }
    setFailed(FAILED[result]);
    setBusy(false);
  }

  return (
    <div data-dashboard="true" className="bg-transparent">
      <form onSubmit={submit} noValidate className="grid gap-5">
        <Field label="Email" error={error}>
          <Input type="email" autoComplete="username" placeholder="you@example.com" value={email}
            onChange={(e) => { setEmail(e.target.value); setError(""); }} />
        </Field>
        <Field label="Password">
          <Input type="password" autoComplete="current-password" value={password}
            onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Button kind="primary" type="submit" disabled={busy} aria-busy={busy} className="h-9 w-full">Sign in</Button>
      </form>
      <p role="alert" className="mt-4 text-center text-sm text-danger empty:hidden">{failed}</p>
      {note && <p className="mt-4 text-center text-sm text-ink-soft">{note}</p>}
      {session && !busy && (
        <p className="mt-4 text-center text-sm text-ink-soft">
          Signed in as {session.email}.{" "}
          <button type="button" onClick={() => navigate(to)} className="font-medium text-ink underline underline-offset-4">
            Continue
          </button>
        </p>
      )}
    </div>
  );
}

export default function SignInPage({ title, description, to = "/", note, brand }: {
  title: string;
  /** One line under the title: what this area is. */
  description?: string;
  /** Where signing in lands. The area's overview. */
  to?: string;
  /** A line under the button: who this area is for, who to ask for access. */
  note?: React.ReactNode;
  brand?: React.ReactNode;
}) {
  return (
    <div data-dashboard="true" className="flex min-h-svh flex-col items-center justify-center gap-6 bg-ground p-6 font-body md:p-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        {brand && <div className="flex items-center justify-center gap-2 font-medium text-ink">{brand}</div>}
        <Card className="shadow-xs">
          <CardHeader className="text-center">
            <CardTitle className="font-body text-xl">{title}</CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </CardHeader>
          <CardContent>
            <SignInForm to={to} note={note} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
