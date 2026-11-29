import { useContent } from "../editable";

export type ProblemKind = "not-found" | "unreachable" | "rate-limited";

/**
 * The sentence a failed lookup shows, on /track and on an order page asking
 * for its phone. A wrong code and a wrong phone share the first, so a page
 * never says which of the two was wrong.
 */
export function useProblemSentence(): (kind: ProblemKind) => string {
  const sentences: Record<ProblemKind, string> = {
    "not-found": useContent("pages.track.not_found"),
    unreachable: useContent("pages.track.unreachable"),
    "rate-limited": useContent("pages.track.rate_limited"),
  };
  return (kind) => sentences[kind];
}
