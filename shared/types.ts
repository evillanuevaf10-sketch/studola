/**
 * Unified type exports
 * Import shared types from this single entry point.
 */

export type * from "../drizzle/schema";
export * from "./_core/errors";

// ─── Matching Card Types ──────────────────────────────────────────────────────

/** A single term-definition pair for a matching card. */
export type MatchingPair = {
  term: string;
  definition: string;
};

/**
 * Parse the `back` field of a matching card into an array of MatchingPair.
 * The back field stores JSON: [{"term":"...","definition":"..."},...]
 * Returns [] on any parse error so callers never crash.
 */
export function parseMatchingPairs(back: string): MatchingPair[] {
  try {
    const parsed = JSON.parse(back);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is MatchingPair =>
        typeof p === "object" &&
        p !== null &&
        typeof p.term === "string" &&
        typeof p.definition === "string" &&
        p.term.trim().length > 0 &&
        p.definition.trim().length > 0
    );
  } catch {
    return [];
  }
}

/**
 * Serialize an array of MatchingPair to the JSON string stored in `back`.
 */
export function matchingPairsToString(pairs: MatchingPair[]): string {
  return JSON.stringify(pairs);
}
