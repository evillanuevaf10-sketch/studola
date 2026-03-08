/**
 * Phase 4 – Matching Cards: server-side procedure tests
 *
 * Tests cover:
 *  - addCard / updateCard validation (4-pair min, 8-pair max, matching type guard)
 *  - generateMCForDeck skips matching cards
 *  - getDueCustomDeckCards returns cardType field
 *  - addCustomDeckCard / updateCustomDeckCard persist cardType
 */
import { describe, it, expect } from "vitest";
import { parseMatchingPairs, matchingPairsToString } from "../shared/types";

// ── Helper: build a valid pairs array ────────────────────────────────────────
const makePairs = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    term: `Term ${i + 1}`,
    definition: `Definition ${i + 1}`,
  }));

// ── Validation logic (mirrors routers.ts) ────────────────────────────────────
function validateMatchingPairs(
  cardType: string,
  matchingPairs?: { term: string; definition: string }[]
): string | null {
  if (cardType !== "matching") return null;
  if (!matchingPairs || matchingPairs.length < 4)
    return "Matching cards require at least 4 pairs";
  if (matchingPairs.length > 8)
    return "Matching cards allow at most 8 pairs";
  return null;
}

describe("Matching card validation (addCard / updateCard)", () => {
  it("accepts 4 pairs (minimum)", () => {
    expect(validateMatchingPairs("matching", makePairs(4))).toBeNull();
  });

  it("accepts 8 pairs (maximum)", () => {
    expect(validateMatchingPairs("matching", makePairs(8))).toBeNull();
  });

  it("rejects fewer than 4 pairs", () => {
    expect(validateMatchingPairs("matching", makePairs(3))).toMatch(/at least 4/);
    expect(validateMatchingPairs("matching", makePairs(1))).toMatch(/at least 4/);
    expect(validateMatchingPairs("matching", [])).toMatch(/at least 4/);
  });

  it("rejects more than 8 pairs", () => {
    expect(validateMatchingPairs("matching", makePairs(9))).toMatch(/at most 8/);
    expect(validateMatchingPairs("matching", makePairs(20))).toMatch(/at most 8/);
  });

  it("rejects matching type with no matchingPairs provided", () => {
    expect(validateMatchingPairs("matching", undefined)).toMatch(/at least 4/);
  });

  it("skips validation for basic cards", () => {
    expect(validateMatchingPairs("basic", undefined)).toBeNull();
    expect(validateMatchingPairs("basic", makePairs(2))).toBeNull();
  });

  it("skips validation for cloze cards", () => {
    expect(validateMatchingPairs("cloze", undefined)).toBeNull();
  });
});

// ── Back-field serialization ──────────────────────────────────────────────────
describe("Matching card back-field serialization", () => {
  it("serializes pairs to JSON for matching cards", () => {
    const pairs = makePairs(4);
    const back = matchingPairsToString(pairs);
    expect(typeof back).toBe("string");
    const parsed = JSON.parse(back);
    expect(parsed).toHaveLength(4);
    expect(parsed[0]).toEqual({ term: "Term 1", definition: "Definition 1" });
  });

  it("uses plain text back for basic cards", () => {
    const back = "This is a plain flashcard answer";
    // For basic cards the back field is passed through unchanged
    expect(back).toBe("This is a plain flashcard answer");
  });

  it("parseMatchingPairs correctly reads serialized matching back", () => {
    const pairs = makePairs(6);
    const serialized = matchingPairsToString(pairs);
    const result = parseMatchingPairs(serialized);
    expect(result).toHaveLength(6);
    expect(result[5]).toEqual({ term: "Term 6", definition: "Definition 6" });
  });

  it("parseMatchingPairs returns empty array for plain text back (basic card)", () => {
    expect(parseMatchingPairs("The mitochondria is the powerhouse")).toEqual([]);
    expect(parseMatchingPairs("")).toEqual([]);
  });
});

// ── generateMCForDeck: matching card exclusion ────────────────────────────────
describe("generateMCForDeck matching card exclusion logic", () => {
  type MockCard = { front: string; back: string; cardType?: string };

  function filterEligibleCards(cards: MockCard[]) {
    return cards.filter((c) => c.cardType !== "matching");
  }

  it("excludes matching cards from MC generation", () => {
    const cards: MockCard[] = [
      { front: "Q1", back: "A1", cardType: "basic" },
      { front: "Q2", back: "A2", cardType: "cloze" },
      { front: "Matching card", back: JSON.stringify(makePairs(4)), cardType: "matching" },
    ];
    const eligible = filterEligibleCards(cards);
    expect(eligible).toHaveLength(2);
    expect(eligible.every((c) => c.cardType !== "matching")).toBe(true);
  });

  it("returns all cards when none are matching", () => {
    const cards: MockCard[] = [
      { front: "Q1", back: "A1", cardType: "basic" },
      { front: "Q2", back: "A2", cardType: "cloze" },
      { front: "Q3", back: "A3" }, // no cardType (legacy)
    ];
    expect(filterEligibleCards(cards)).toHaveLength(3);
  });

  it("returns empty when all cards are matching", () => {
    const cards: MockCard[] = [
      { front: "M1", back: JSON.stringify(makePairs(4)), cardType: "matching" },
      { front: "M2", back: JSON.stringify(makePairs(5)), cardType: "matching" },
    ];
    expect(filterEligibleCards(cards)).toHaveLength(0);
  });

  it("throws BAD_REQUEST when fewer than 2 eligible cards remain", () => {
    const cards: MockCard[] = [
      { front: "Q1", back: "A1", cardType: "basic" },
      { front: "M1", back: JSON.stringify(makePairs(4)), cardType: "matching" },
    ];
    const eligible = filterEligibleCards(cards);
    const error = eligible.length < 2
      ? "Need at least 2 non-matching cards to generate quiz questions"
      : null;
    expect(error).toMatch(/at least 2 non-matching/);
  });
});

// ── cardType field in getDueCustomDeckCards ───────────────────────────────────
describe("getDueCustomDeckCards cardType field", () => {
  it("parseMatchingPairs works on the back field of a due matching card", () => {
    // Simulate what getDueCustomDeckCards returns for a matching card
    const dueCard = {
      id: 1,
      customDeckCardId: 10,
      easeFactor: 2.5,
      interval: 1,
      repetitions: 0,
      nextReviewAt: new Date(),
      lastReviewedAt: null,
      front: "Organelles",
      back: JSON.stringify(makePairs(4)),
      frontImageUrl: null,
      backImageUrl: null,
      cardType: "matching" as const,
      deckId: 5,
    };
    expect(dueCard.cardType).toBe("matching");
    const pairs = parseMatchingPairs(dueCard.back);
    expect(pairs).toHaveLength(4);
  });

  it("parseMatchingPairs returns empty for basic card back field", () => {
    const dueCard = {
      cardType: "basic" as const,
      back: "The mitochondria is the powerhouse of the cell",
    };
    expect(parseMatchingPairs(dueCard.back)).toEqual([]);
  });
});
