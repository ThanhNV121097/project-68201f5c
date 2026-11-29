import { useNavigate } from "react-router-dom";
import { signOut } from "../../lib/session";

/**
 * WHAT A WRITE TO THE ADMIN API ANSWERS, as the screens read it.
 *
 * The shape follows docs/architecture/services.md §2.3: a status, the error's
 * code, a sentence that is safe to show, and for a 422 the fields that were
 * refused, each with its own sentence. A screen shows `message` and never
 * branches on its text.
 */
export interface FieldIssue {
  field: string;
  code: string;
  message: string;
}

export interface Failure {
  status: number;
  code: string;
  message: string;
  details?: FieldIssue[];
}

export type Outcome = { ok: true } | { ok: false; error: Failure };

/** The three writes a small list has: add or change one record, delete one. */
export interface ManagedApi {
  /** With an id the record is changed, without one it is added. */
  save(values: Record<string, unknown>, id?: string): Promise<Outcome>;
  remove(id: string): Promise<Outcome>;
}

/** The first sentence for each field the server refused, by the field's key. */
export function fieldErrors(error: Failure, keys: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const d of error.details ?? []) {
    if (keys.includes(d.field) && !out[d.field]) out[d.field] = d.message;
  }
  return out;
}

/** A 401 means the session ended: sign out here and go to the sign-in page. */
export function useSignedOut(): () => void {
  const navigate = useNavigate();
  return () => {
    signOut();
    navigate("/admin/sign-in", { replace: true });
  };
}
