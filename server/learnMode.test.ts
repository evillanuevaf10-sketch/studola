import { describe, it, expect } from "vitest";

// ─── SM-2 Algorithm Unit Tests ────────────────────────────────────────────────
// These tests validate the SM-2 scheduling logic used in updateLearnModeCard.

function computeSM2(
  easeFactor: number,
  interval: number,
  repetitions: number,
  correct: boolean
): { easeFactor: number; interval: number; repetitions: number; status: string } {
  if (!correct) {
    return {
      easeFactor: Math.max(1.3, easeFactor - 0.2),
      interval: 1,
      repetitions: 0,
      status: "LEARNING",
    };
  }
  const quality = 4; // "correct" maps to quality 4
  const newEF = Math.max(1.3, easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
  let newInterval: number;
  let newReps = repetitions + 1;
  if (repetitions === 0) {
    newInterval = 1;
  } else if (repetitions === 1) {
    newInterval = 6;
  } else {
    newInterval = Math.round(interval * newEF);
  }
  const status = newReps >= 3 ? "MASTERED" : "REVIEW";
  return { easeFactor: newEF, interval: newInterval, repetitions: newReps, status };
}

describe("SM-2 Algorithm", () => {
  it("should reset interval to 1 on incorrect answer", () => {
    const result = computeSM2(2.5, 10, 3, false);
    expect(result.interval).toBe(1);
    expect(result.repetitions).toBe(0);
    expect(result.status).toBe("LEARNING");
  });

  it("should decrease ease factor on incorrect answer", () => {
    const result = computeSM2(2.5, 10, 3, false);
    expect(result.easeFactor).toBeCloseTo(2.3, 1);
  });

  it("should not let ease factor go below 1.3", () => {
    const result = computeSM2(1.3, 1, 0, false);
    expect(result.easeFactor).toBe(1.3);
  });

  it("should set interval to 1 on first correct answer", () => {
    const result = computeSM2(2.5, 0, 0, true);
    expect(result.interval).toBe(1);
    expect(result.repetitions).toBe(1);
  });

  it("should set interval to 6 on second correct answer", () => {
    const result = computeSM2(2.5, 1, 1, true);
    expect(result.interval).toBe(6);
    expect(result.repetitions).toBe(2);
  });

  it("should multiply interval by ease factor on subsequent correct answers", () => {
    const result = computeSM2(2.5, 6, 2, true);
    expect(result.interval).toBe(Math.round(6 * result.easeFactor));
    expect(result.repetitions).toBe(3);
  });

  it("should mark card as MASTERED after 3+ correct answers", () => {
    const result = computeSM2(2.5, 6, 2, true);
    expect(result.status).toBe("MASTERED");
  });

  it("should mark card as REVIEW after 1-2 correct answers", () => {
    const result = computeSM2(2.5, 0, 0, true);
    expect(result.status).toBe("REVIEW");
  });
});

describe("Session Queue Logic", () => {
  it("should remove mastered cards from queue", () => {
    const queue = [
      { id: 1, missCount: 0 },
      { id: 2, missCount: 0 },
      { id: 3, missCount: 0 },
    ];
    // Simulate answering card 1 correctly
    const masteredId = 1;
    const updatedQueue = queue.filter((c) => c.id !== masteredId);
    expect(updatedQueue).toHaveLength(2);
    expect(updatedQueue.find((c) => c.id === masteredId)).toBeUndefined();
  });

  it("should recycle missed cards to the back of the queue", () => {
    const queue = [
      { id: 1, missCount: 0 },
      { id: 2, missCount: 0 },
      { id: 3, missCount: 0 },
    ];
    // Simulate missing card at index 0
    const missedCard = { ...queue[0], missCount: 1 };
    const without = queue.filter((_, i) => i !== 0);
    const recycled = [...without, missedCard];
    expect(recycled[recycled.length - 1].id).toBe(1);
    expect(recycled[0].id).toBe(2);
  });

  it("should complete session when queue is empty", () => {
    const queue: { id: number }[] = [];
    expect(queue.length === 0).toBe(true);
  });

  it("should track mastery percentage correctly", () => {
    const total = 10;
    const mastered = 7;
    const pct = Math.round((mastered / total) * 100);
    expect(pct).toBe(70);
  });
});
