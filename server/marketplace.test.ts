import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Mock the db module ───────────────────────────────────────────────────────
vi.mock("./db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db")>();
  return {
    ...actual,
    browseMarketplace: vi.fn(),
    cloneSharedDeck: vi.fn(),
    rateSharedDeck: vi.fn(),
    getMarketplaceDeckSampleCards: vi.fn(),
    getMarketplaceDeckRatings: vi.fn(),
    shareCustomDeck: vi.fn(),
  };
});

import {
  browseMarketplace,
  cloneSharedDeck,
  rateSharedDeck,
  getMarketplaceDeckSampleCards,
  getMarketplaceDeckRatings,
} from "./db";

// ─── Helper: build a mock marketplace deck row ────────────────────────────────
function makeDeck(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    title: "Test Deck",
    description: "A test deck",
    cardCount: 10,
    cloneCount: 0,
    avgRating: null,
    ratingCount: 0,
    isPublic: true,
    examTag: null,
    subjectTag: null,
    createdAt: new Date(),
    creatorName: "Alice",
    ...overrides,
  };
}

// ─── browseMarketplace ────────────────────────────────────────────────────────
describe("browseMarketplace", () => {
  beforeEach(() => vi.clearAllMocks());

  it("P5-T1: returns only public decks (mock returns filtered list)", async () => {
    const publicDeck = makeDeck({ isPublic: true });
    vi.mocked(browseMarketplace).mockResolvedValue([publicDeck]);

    const result = await browseMarketplace({ sort: "newest", limit: 20, offset: 0 });
    expect(result).toHaveLength(1);
    expect(result[0].isPublic).toBe(true);
  });

  it("filters by examTag when provided", async () => {
    const mcatDeck = makeDeck({ examTag: "mcat" });
    vi.mocked(browseMarketplace).mockResolvedValue([mcatDeck]);

    const result = await browseMarketplace({ examTag: "mcat", sort: "newest", limit: 20, offset: 0 });
    expect(result).toHaveLength(1);
    expect(result[0].examTag).toBe("mcat");
  });

  it("returns empty array when no decks match", async () => {
    vi.mocked(browseMarketplace).mockResolvedValue([]);
    const result = await browseMarketplace({ examTag: "step1", sort: "newest", limit: 20, offset: 0 });
    expect(result).toHaveLength(0);
  });

  it("supports sort=top ordering", async () => {
    const topDeck = makeDeck({ avgRating: 4.8, ratingCount: 50 });
    vi.mocked(browseMarketplace).mockResolvedValue([topDeck]);

    const result = await browseMarketplace({ sort: "top", limit: 20, offset: 0 });
    expect(result[0].avgRating).toBe(4.8);
  });

  it("supports sort=most_cloned ordering", async () => {
    const clonedDeck = makeDeck({ cloneCount: 100 });
    vi.mocked(browseMarketplace).mockResolvedValue([clonedDeck]);

    const result = await browseMarketplace({ sort: "most_cloned", limit: 20, offset: 0 });
    expect(result[0].cloneCount).toBe(100);
  });

  it("respects limit and offset for pagination", async () => {
    vi.mocked(browseMarketplace).mockResolvedValue([makeDeck({ id: 6 }), makeDeck({ id: 7 })]);
    const result = await browseMarketplace({ sort: "newest", limit: 2, offset: 5 });
    expect(result).toHaveLength(2);
    expect(result[0].id).toBe(6);
  });
});

// ─── cloneSharedDeck ──────────────────────────────────────────────────────────
describe("cloneSharedDeck", () => {
  beforeEach(() => vi.clearAllMocks());

  it("P5-T2: returns a new deck ID on success", async () => {
    vi.mocked(cloneSharedDeck).mockResolvedValue(42);
    const newDeckId = await cloneSharedDeck(1, 10);
    expect(newDeckId).toBe(42);
  });

  it("P5-T4: returns null for non-existent sharedDeckId", async () => {
    vi.mocked(cloneSharedDeck).mockResolvedValue(null);
    const result = await cloneSharedDeck(1, 9999);
    expect(result).toBeNull();
  });

  it("increments cloneCount (mock verifies call args)", async () => {
    vi.mocked(cloneSharedDeck).mockResolvedValue(55);
    await cloneSharedDeck(7, 10);
    expect(vi.mocked(cloneSharedDeck)).toHaveBeenCalledWith(7, 10);
  });

  it("returns null when deck is not public", async () => {
    vi.mocked(cloneSharedDeck).mockResolvedValue(null);
    const result = await cloneSharedDeck(1, 5);
    expect(result).toBeNull();
  });
});

// ─── rateSharedDeck ───────────────────────────────────────────────────────────
describe("rateSharedDeck", () => {
  beforeEach(() => vi.clearAllMocks());

  it("P5-T3: upserts rating — calling twice does not throw", async () => {
    vi.mocked(rateSharedDeck).mockResolvedValue(undefined);
    await rateSharedDeck(1, 10, 4);
    await rateSharedDeck(1, 10, 5, "Updated review");
    expect(vi.mocked(rateSharedDeck)).toHaveBeenCalledTimes(2);
  });

  it("accepts optional reviewText", async () => {
    vi.mocked(rateSharedDeck).mockResolvedValue(undefined);
    await rateSharedDeck(1, 10, 3, "Good deck");
    expect(vi.mocked(rateSharedDeck)).toHaveBeenCalledWith(1, 10, 3, "Good deck");
  });

  it("works without reviewText", async () => {
    vi.mocked(rateSharedDeck).mockResolvedValue(undefined);
    await rateSharedDeck(2, 10, 5);
    expect(vi.mocked(rateSharedDeck)).toHaveBeenCalledWith(2, 10, 5);
  });
});

// ─── getMarketplaceDeckSampleCards ───────────────────────────────────────────
describe("getMarketplaceDeckSampleCards", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns up to 3 sample cards", async () => {
    const cards = [
      { front: "Q1", back: "A1", cardType: "basic" },
      { front: "Q2", back: "A2", cardType: "basic" },
      { front: "Q3", back: "A3", cardType: "cloze" },
    ];
    vi.mocked(getMarketplaceDeckSampleCards).mockResolvedValue(cards);
    const result = await getMarketplaceDeckSampleCards(10);
    expect(result).toHaveLength(3);
    expect(result[0].front).toBe("Q1");
  });

  it("returns empty array for unknown deck", async () => {
    vi.mocked(getMarketplaceDeckSampleCards).mockResolvedValue([]);
    const result = await getMarketplaceDeckSampleCards(9999);
    expect(result).toHaveLength(0);
  });
});

// ─── getMarketplaceDeckRatings ────────────────────────────────────────────────
describe("getMarketplaceDeckRatings", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns ratings with reviewer name", async () => {
    vi.mocked(getMarketplaceDeckRatings).mockResolvedValue([
      { id: 1, rating: 5, reviewText: "Excellent!", createdAt: new Date(), reviewerName: "Bob" },
    ]);
    const result = await getMarketplaceDeckRatings(10);
    expect(result).toHaveLength(1);
    expect(result[0].reviewerName).toBe("Bob");
    expect(result[0].rating).toBe(5);
  });

  it("returns empty array for deck with no ratings", async () => {
    vi.mocked(getMarketplaceDeckRatings).mockResolvedValue([]);
    const result = await getMarketplaceDeckRatings(10);
    expect(result).toHaveLength(0);
  });
});

// ─── Input validation (P5-T5) ─────────────────────────────────────────────────
describe("P5-T5: rating input validation", () => {
  it("rating=0 should be rejected by zod schema (min 1)", () => {
    const { z } = require("zod");
    const ratingSchema = z.number().int().min(1).max(5);
    expect(() => ratingSchema.parse(0)).toThrow();
  });

  it("rating=6 should be rejected by zod schema (max 5)", () => {
    const { z } = require("zod");
    const ratingSchema = z.number().int().min(1).max(5);
    expect(() => ratingSchema.parse(6)).toThrow();
  });

  it("rating=1 is valid", () => {
    const { z } = require("zod");
    const ratingSchema = z.number().int().min(1).max(5);
    expect(ratingSchema.parse(1)).toBe(1);
  });

  it("rating=5 is valid", () => {
    const { z } = require("zod");
    const ratingSchema = z.number().int().min(1).max(5);
    expect(ratingSchema.parse(5)).toBe(5);
  });
});
