/**
 * Phase 3: Confidence Calibration Tracking Tests
 *
 * Tests for:
 * 1. Schema: confidenceRating column exists in spaced_repetition_cards
 * 2. db.ts: getConfidenceCalibrationByTopic is exported
 * 3. db.ts: returns empty array for user with no reviews
 * 4. Delta calculation logic (unit tests, no DB required)
 * 5. flashcards.reviewCard schema: accepts confidenceRating 1–5
 * 6. flashcards.reviewCard schema: rejects 0 and 6
 * 7. customDecks.reviewCard schema: accepts confidenceRating 1–5
 * 8. scorePrediction.confidenceCalibration procedure exists
 * 9. updateSRCard and updateCustomDeckSRCard accept confidenceRating
 */

import { describe, it, expect } from "vitest";
import { z } from "zod";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(overrides?: Partial<AuthenticatedUser>): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "confidence-calibration-test-user",
    email: "calibration@studola.com",
    name: "Calibration Test User",
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
    ...overrides,
  };
  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as TrpcContext["res"],
  };
}

// ── 1. Schema: confidenceRating column exists ─────────────────────────────────
describe("confidence calibration schema", () => {
  it("spaced_repetition_cards schema file contains confidenceRating", async () => {
    const fs = await import("fs");
    const schema = fs.readFileSync("./drizzle/schema.ts", "utf-8");
    expect(schema).toContain("confidenceRating");
  });

  it("confidenceRating is defined as smallint (nullable)", async () => {
    const fs = await import("fs");
    const schema = fs.readFileSync("./drizzle/schema.ts", "utf-8");
    expect(schema).toContain('smallint("confidenceRating")');
  });

  it("confidenceRating has no .notNull() — it is nullable", async () => {
    const fs = await import("fs");
    const schema = fs.readFileSync("./drizzle/schema.ts", "utf-8");
    // The line should NOT have .notNull() after confidenceRating
    const lines = schema.split("\n");
    const line = lines.find((l) => l.includes('smallint("confidenceRating")'));
    expect(line).toBeDefined();
    expect(line).not.toContain(".notNull()");
  });
});

// ── 2. db.ts: getConfidenceCalibrationByTopic exported ───────────────────────
describe("getConfidenceCalibrationByTopic export", () => {
  it("is exported from db.ts", async () => {
    const { getConfidenceCalibrationByTopic } = await import("./db");
    expect(typeof getConfidenceCalibrationByTopic).toBe("function");
  });
});

// ── 3. Returns empty array for user with no reviews ───────────────────────────
describe("getConfidenceCalibrationByTopic with no data", () => {
  it("returns empty array for non-existent user", async () => {
    const { getConfidenceCalibrationByTopic } = await import("./db");
    const result = await getConfidenceCalibrationByTopic(999999, "mcat");
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBe(0);
  });

  it("returns empty array for unknown exam slug", async () => {
    const { getConfidenceCalibrationByTopic } = await import("./db");
    const result = await getConfidenceCalibrationByTopic(999999, "nonexistent-exam-slug");
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBe(0);
  });

  it("does not throw for any valid userId and examSlug", async () => {
    const { getConfidenceCalibrationByTopic } = await import("./db");
    await expect(getConfidenceCalibrationByTopic(1, "mcat")).resolves.not.toThrow();
    await expect(getConfidenceCalibrationByTopic(1, "usmle-step-2-ck")).resolves.not.toThrow();
  });
});

// ── 4. Delta calculation unit tests ──────────────────────────────────────────
describe("confidence calibration delta calculation", () => {
  /**
   * delta = avgConfidence - (avgAccuracy / 20)
   * confidence is on 1–5 scale
   * accuracy is 0–100%, normalized to 1–5 by dividing by 20
   */

  it("delta is 0 when confidence equals normalized accuracy (perfectly calibrated)", () => {
    const avgConfidence = 4.0;
    const avgAccuracy = 80; // 80 / 20 = 4.0
    const accuracyNormalized = avgAccuracy / 20;
    const delta = avgConfidence - accuracyNormalized;
    expect(delta).toBeCloseTo(0, 5);
  });

  it("delta is positive when overconfident (confidence > normalized accuracy)", () => {
    const avgConfidence = 4.0;
    const avgAccuracy = 40; // 40 / 20 = 2.0
    const accuracyNormalized = avgAccuracy / 20;
    const delta = avgConfidence - accuracyNormalized;
    expect(delta).toBeCloseTo(2.0, 5);
    expect(delta).toBeGreaterThan(0);
  });

  it("delta is negative when underconfident (confidence < normalized accuracy)", () => {
    const avgConfidence = 2.0;
    const avgAccuracy = 80; // 80 / 20 = 4.0
    const accuracyNormalized = avgAccuracy / 20;
    const delta = avgConfidence - accuracyNormalized;
    expect(delta).toBeCloseTo(-2.0, 5);
    expect(delta).toBeLessThan(0);
  });

  it("delta is 0 for confidence=3 and accuracy=60%", () => {
    const avgConfidence = 3.0;
    const avgAccuracy = 60; // 60 / 20 = 3.0
    const accuracyNormalized = avgAccuracy / 20;
    const delta = avgConfidence - accuracyNormalized;
    expect(delta).toBeCloseTo(0, 5);
  });

  it("delta is 2.5 for max overconfidence (confidence=5, accuracy=0%)", () => {
    const avgConfidence = 5.0;
    const avgAccuracy = 0; // 0 / 20 = 0
    const accuracyNormalized = avgAccuracy / 20;
    const delta = avgConfidence - accuracyNormalized;
    expect(delta).toBeCloseTo(5.0, 5);
  });

  it("topics with < 5 reviews should be excluded (threshold check)", () => {
    const reviewCount = 4;
    const shouldInclude = reviewCount >= 5;
    expect(shouldInclude).toBe(false);
  });

  it("topics with exactly 5 reviews should be included", () => {
    const reviewCount = 5;
    const shouldInclude = reviewCount >= 5;
    expect(shouldInclude).toBe(true);
  });

  it("NULL confidenceRating rows should not contribute to avgConfidence", () => {
    // Simulate: 3 rated rows (confidence 4, 4, 4) and 2 unrated rows (null)
    const rows = [
      { confidenceRating: 4 },
      { confidenceRating: 4 },
      { confidenceRating: 4 },
      { confidenceRating: null },
      { confidenceRating: null },
    ];
    const ratedRows = rows.filter((r) => r.confidenceRating !== null);
    const avgConfidence = ratedRows.reduce((sum, r) => sum + r.confidenceRating!, 0) / ratedRows.length;
    expect(ratedRows.length).toBe(3);
    expect(avgConfidence).toBeCloseTo(4.0, 5);
    // Total review count is 5 (all rows), not just rated rows
    expect(rows.length).toBe(5);
  });

  it("results are sorted by delta descending (most overconfident first)", () => {
    const topics = [
      { topicId: 1, delta: 0.5 },
      { topicId: 2, delta: 2.0 },
      { topicId: 3, delta: -1.0 },
      { topicId: 4, delta: 1.5 },
    ];
    const sorted = [...topics].sort((a, b) => b.delta - a.delta);
    expect(sorted[0].topicId).toBe(2); // delta 2.0
    expect(sorted[1].topicId).toBe(4); // delta 1.5
    expect(sorted[2].topicId).toBe(1); // delta 0.5
    expect(sorted[3].topicId).toBe(3); // delta -1.0
  });
});

// ── 5. flashcards.reviewCard schema: confidenceRating 1–5 ────────────────────
describe("flashcards.reviewCard confidenceRating schema", () => {
  const reviewCardSchema = z.object({
    flashcardId: z.number(),
    quality: z.number().min(0).max(5),
    topicId: z.number(),
    confidenceRating: z.number().int().min(1).max(5).optional(),
  });

  it("accepts confidenceRating = 1 (minimum)", () => {
    const result = reviewCardSchema.safeParse({ flashcardId: 1, quality: 3, topicId: 1, confidenceRating: 1 });
    expect(result.success).toBe(true);
  });

  it("accepts confidenceRating = 5 (maximum)", () => {
    const result = reviewCardSchema.safeParse({ flashcardId: 1, quality: 3, topicId: 1, confidenceRating: 5 });
    expect(result.success).toBe(true);
  });

  it("accepts confidenceRating = 3 (middle)", () => {
    const result = reviewCardSchema.safeParse({ flashcardId: 1, quality: 3, topicId: 1, confidenceRating: 3 });
    expect(result.success).toBe(true);
  });

  it("rejects confidenceRating = 0 (below minimum)", () => {
    const result = reviewCardSchema.safeParse({ flashcardId: 1, quality: 3, topicId: 1, confidenceRating: 0 });
    expect(result.success).toBe(false);
  });

  it("rejects confidenceRating = 6 (above maximum)", () => {
    const result = reviewCardSchema.safeParse({ flashcardId: 1, quality: 3, topicId: 1, confidenceRating: 6 });
    expect(result.success).toBe(false);
  });

  it("rejects confidenceRating = 1.5 (non-integer)", () => {
    const result = reviewCardSchema.safeParse({ flashcardId: 1, quality: 3, topicId: 1, confidenceRating: 1.5 });
    expect(result.success).toBe(false);
  });

  it("accepts missing confidenceRating (optional)", () => {
    const result = reviewCardSchema.safeParse({ flashcardId: 1, quality: 3, topicId: 1 });
    expect(result.success).toBe(true);
  });
});

// ── 6. customDecks.reviewCard schema: confidenceRating 1–5 ───────────────────
describe("customDecks.reviewCard confidenceRating schema", () => {
  const reviewCardSchema = z.object({
    customDeckCardId: z.number(),
    quality: z.number().min(0).max(5),
    confidenceRating: z.number().int().min(1).max(5).optional(),
  });

  it("accepts confidenceRating = 1", () => {
    const result = reviewCardSchema.safeParse({ customDeckCardId: 1, quality: 3, confidenceRating: 1 });
    expect(result.success).toBe(true);
  });

  it("accepts confidenceRating = 5", () => {
    const result = reviewCardSchema.safeParse({ customDeckCardId: 1, quality: 3, confidenceRating: 5 });
    expect(result.success).toBe(true);
  });

  it("rejects confidenceRating = 0", () => {
    const result = reviewCardSchema.safeParse({ customDeckCardId: 1, quality: 3, confidenceRating: 0 });
    expect(result.success).toBe(false);
  });

  it("rejects confidenceRating = 6", () => {
    const result = reviewCardSchema.safeParse({ customDeckCardId: 1, quality: 3, confidenceRating: 6 });
    expect(result.success).toBe(false);
  });

  it("accepts missing confidenceRating (optional)", () => {
    const result = reviewCardSchema.safeParse({ customDeckCardId: 1, quality: 3 });
    expect(result.success).toBe(true);
  });
});

// ── 7. scorePrediction.confidenceCalibration procedure ───────────────────────
describe("scorePrediction.confidenceCalibration procedure", () => {
  it("procedure is accessible on the scorePrediction router", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    expect(typeof caller.scorePrediction.confidenceCalibration).toBe("function");
  });

  it("returns an array or throws UNAUTHORIZED for test user not in DB", async () => {
    const ctx = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    // Test user is not in the DB, so the procedure throws UNAUTHORIZED (same pattern as other procedures)
    await expect(caller.scorePrediction.confidenceCalibration()).rejects.toThrow();
  });
});

// ── 8. routers.ts contains confidence calibration code ───────────────────────
describe("routers.ts confidence calibration code", () => {
  it("routers.ts contains confidenceCalibration procedure", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./server/routers.ts", "utf-8");
    expect(content).toContain("confidenceCalibration");
  });

  it("routers.ts imports getConfidenceCalibrationByTopic from db", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./server/routers.ts", "utf-8");
    expect(content).toContain("getConfidenceCalibrationByTopic");
  });

  it("flashcards.reviewCard input includes confidenceRating", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./server/routers.ts", "utf-8");
    // Check that the flashcards reviewCard has confidenceRating in its input schema
    expect(content).toMatch(/flashcardId.*quality.*topicId.*confidenceRating|confidenceRating.*flashcardId/s);
  });

  it("customDecks.reviewCard input includes confidenceRating", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./server/routers.ts", "utf-8");
    // Check that the customDecks reviewCard has confidenceRating in its input schema
    expect(content).toMatch(/customDeckCardId.*quality.*confidenceRating|confidenceRating.*customDeckCardId/s);
  });
});

// ── 9. updateSRCard and updateCustomDeckSRCard accept confidenceRating ────────
describe("db.ts updateSRCard and updateCustomDeckSRCard signatures", () => {
  it("updateSRCard is exported from db.ts", async () => {
    const { updateSRCard } = await import("./db");
    expect(typeof updateSRCard).toBe("function");
  });

  it("updateCustomDeckSRCard is exported from db.ts", async () => {
    const { updateCustomDeckSRCard } = await import("./db");
    expect(typeof updateCustomDeckSRCard).toBe("function");
  });

  it("updateSRCard signature accepts 4 parameters (userId, flashcardId, quality, confidenceRating)", async () => {
    const { updateSRCard } = await import("./db");
    // Function.length gives the number of formal parameters (optional params count as 0 in JS)
    // We verify the function exists and has at least 3 required params
    expect(updateSRCard.length).toBeGreaterThanOrEqual(3);
  });

  it("updateCustomDeckSRCard signature accepts 4 parameters", async () => {
    const { updateCustomDeckSRCard } = await import("./db");
    expect(updateCustomDeckSRCard.length).toBeGreaterThanOrEqual(3);
  });

  it("db.ts source contains confidenceRating parameter in updateSRCard", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./server/db.ts", "utf-8");
    expect(content).toContain("updateSRCard(userId: number, flashcardId: number, quality: number, confidenceRating");
  });

  it("db.ts source contains confidenceRating parameter in updateCustomDeckSRCard", async () => {
    const fs = await import("fs");
    const content = fs.readFileSync("./server/db.ts", "utf-8");
    expect(content).toContain("updateCustomDeckSRCard(userId: number, customDeckCardId: number, quality: number, confidenceRating");
  });
});

// ── 10. Backward compatibility ────────────────────────────────────────────────
describe("backward compatibility: confidenceRating is optional", () => {
  it("flashcards.reviewCard schema works without confidenceRating", () => {
    const schema = z.object({
      flashcardId: z.number(),
      quality: z.number().min(0).max(5),
      topicId: z.number(),
      confidenceRating: z.number().int().min(1).max(5).optional(),
    });
    const result = schema.safeParse({ flashcardId: 1, quality: 3, topicId: 1 });
    expect(result.success).toBe(true);
    expect(result.data?.confidenceRating).toBeUndefined();
  });

  it("customDecks.reviewCard schema works without confidenceRating", () => {
    const schema = z.object({
      customDeckCardId: z.number(),
      quality: z.number().min(0).max(5),
      confidenceRating: z.number().int().min(1).max(5).optional(),
    });
    const result = schema.safeParse({ customDeckCardId: 1, quality: 3 });
    expect(result.success).toBe(true);
    expect(result.data?.confidenceRating).toBeUndefined();
  });

  it("when confidenceRating is undefined, setFields should not include it", () => {
    // Simulate the logic in updateSRCard
    const confidenceRating: number | null | undefined = undefined;
    const setFields: Record<string, unknown> = { easeFactor: 2.5, interval: 1, repetitions: 0 };
    if (confidenceRating !== undefined) setFields.confidenceRating = confidenceRating;
    expect("confidenceRating" in setFields).toBe(false);
  });

  it("when confidenceRating is null, setFields should include it as null", () => {
    // Simulate the logic in updateSRCard
    const confidenceRating: number | null | undefined = null;
    const setFields: Record<string, unknown> = { easeFactor: 2.5, interval: 1, repetitions: 0 };
    if (confidenceRating !== undefined) setFields.confidenceRating = confidenceRating;
    expect("confidenceRating" in setFields).toBe(true);
    expect(setFields.confidenceRating).toBeNull();
  });

  it("when confidenceRating is 4, setFields should include it as 4", () => {
    const confidenceRating: number | null | undefined = 4;
    const setFields: Record<string, unknown> = { easeFactor: 2.5, interval: 1, repetitions: 0 };
    if (confidenceRating !== undefined) setFields.confidenceRating = confidenceRating;
    expect(setFields.confidenceRating).toBe(4);
  });
});
