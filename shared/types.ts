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

// ─── Image Occlusion Card Types ───────────────────────────────────────────────

/**
 * A single occlusion box drawn over the base image.
 * All coordinates are percentages (0–100) relative to the image dimensions.
 */
export type OcclusionBox = {
  id: string;       // unique within the card, e.g. "box-1"
  label: string;    // text shown when the box is revealed
  x: number;        // left edge, 0–100 %
  y: number;        // top edge, 0–100 %
  width: number;    // box width, 0–100 %
  height: number;   // box height, 0–100 %
};

/**
 * The full occlusion payload stored in the `occlusionData` column.
 * `imageUrl` is the CDN URL of the base image.
 */
export type OcclusionData = {
  imageUrl: string;
  boxes: OcclusionBox[];
};

/**
 * Parse the `occlusionData` column of an image-occlusion card.
 * Returns null on any parse error so callers never crash.
 */
export function parseOcclusionData(raw: string | null | undefined): OcclusionData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      typeof parsed.imageUrl !== "string" ||
      !Array.isArray(parsed.boxes)
    ) return null;
    const boxes: OcclusionBox[] = parsed.boxes.filter(
      (b: unknown): b is OcclusionBox =>
        typeof b === "object" &&
        b !== null &&
        typeof (b as OcclusionBox).id === "string" &&
        typeof (b as OcclusionBox).label === "string" &&
        typeof (b as OcclusionBox).x === "number" &&
        typeof (b as OcclusionBox).y === "number" &&
        typeof (b as OcclusionBox).width === "number" &&
        typeof (b as OcclusionBox).height === "number"
    );
    return { imageUrl: parsed.imageUrl, boxes };
  } catch {
    return null;
  }
}

/**
 * Serialize an OcclusionData object to the JSON string stored in `occlusionData`.
 */
export function occlusionDataToString(data: OcclusionData): string {
  return JSON.stringify(data);
}
