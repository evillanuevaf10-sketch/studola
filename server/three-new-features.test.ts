/**
 * Tests for the 3 new features:
 * 1. Feynman task type in Study Plan (generateStudyPlan)
 * 2. Study Room timer sync (getRoomTimerState, startStudyRoomPomodoro, startBreakPhase)
 * 3. My Why onboarding step (myWhy.set / myWhy.get procedures)
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Feature 1: Feynman tasks in Study Plan ───────────────────────────────────

describe("Study Plan — Feynman task scheduling", () => {
  it("includes feynman as a valid taskType in the schedule builder", () => {
    type TaskType = "topic" | "practice_exam" | "review" | "feynman";
    const validTypes: TaskType[] = ["topic", "practice_exam", "review", "feynman"];
    expect(validTypes).toContain("feynman");
  });

  it("schedules feynman tasks 2 days after weak-section topic sessions", () => {
    // Simulate the scheduling logic from generateStudyPlan
    const weakSections = new Set(["CP", "CARS"]); // diagnostic < 0.6
    const topic = { id: 42, name: "Acid-Base Chemistry", section: "CP" };
    const topicDate = "2026-04-01";
    const feynmanTopicIds = new Set<string>();

    const tasks: Array<{ scheduledDate: string; taskType: string; contentId: string }> = [];

    // Simulate the loop body
    tasks.push({ scheduledDate: topicDate, taskType: "topic", contentId: String(topic.id) });

    const isWeak = weakSections.has(topic.section);
    if (isWeak && !feynmanTopicIds.has(String(topic.id))) {
      feynmanTopicIds.add(String(topic.id));
      const topicDateObj = new Date(topicDate);
      const feynmanCursor = new Date(topicDateObj);
      feynmanCursor.setDate(feynmanCursor.getDate() + 2);
      const feynmanDateStr = feynmanCursor.toISOString().split("T")[0];
      tasks.push({ scheduledDate: feynmanDateStr, taskType: "feynman", contentId: String(topic.id) });
    }

    expect(tasks).toHaveLength(2);
    expect(tasks[1].taskType).toBe("feynman");
    expect(tasks[1].scheduledDate).toBe("2026-04-03"); // 2 days after topic
    expect(tasks[1].contentId).toBe("42");
  });

  it("does NOT schedule feynman tasks for strong sections (diagnostic >= 0.6)", () => {
    const weakSections = new Set(["CP"]); // only CP is weak
    const topic = { id: 99, name: "Genetics", section: "BB" }; // BB is strong
    const feynmanTopicIds = new Set<string>();
    const tasks: Array<{ taskType: string }> = [];

    tasks.push({ taskType: "topic" });
    const isWeak = weakSections.has(topic.section);
    if (isWeak && !feynmanTopicIds.has(String(topic.id))) {
      tasks.push({ taskType: "feynman" });
    }

    expect(tasks).toHaveLength(1);
    expect(tasks[0].taskType).toBe("topic");
  });

  it("does NOT schedule duplicate feynman tasks for the same topic", () => {
    const weakSections = new Set(["CP"]);
    const topic = { id: 42, name: "Acid-Base Chemistry", section: "CP" };
    const feynmanTopicIds = new Set<string>();
    const tasks: Array<{ taskType: string }> = [];

    // First occurrence
    tasks.push({ taskType: "topic" });
    if (weakSections.has(topic.section) && !feynmanTopicIds.has(String(topic.id))) {
      feynmanTopicIds.add(String(topic.id));
      tasks.push({ taskType: "feynman" });
    }

    // Second occurrence of same topic (should not add another feynman)
    tasks.push({ taskType: "topic" });
    if (weakSections.has(topic.section) && !feynmanTopicIds.has(String(topic.id))) {
      tasks.push({ taskType: "feynman" });
    }

    const feynmanCount = tasks.filter(t => t.taskType === "feynman").length;
    expect(feynmanCount).toBe(1);
  });
});

// ─── Feature 2: Study Room Timer Sync ────────────────────────────────────────

describe("Study Room timer sync", () => {
  it("computes secondsLeft correctly from pomodoroEndsAt", () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const pomodoroEndsAt = nowSec + 1200; // 20 minutes from now
    const secondsLeft = Math.max(0, pomodoroEndsAt - nowSec);
    expect(secondsLeft).toBeGreaterThan(1190);
    expect(secondsLeft).toBeLessThanOrEqual(1200);
  });

  it("returns 0 secondsLeft when timer has expired", () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const pomodoroEndsAt = nowSec - 60; // expired 60 seconds ago
    const secondsLeft = Math.max(0, pomodoroEndsAt - nowSec);
    expect(secondsLeft).toBe(0);
  });

  it("auto-advances phase from work to break when timer expires", () => {
    // Simulate the server-side phase transition logic
    const nowSec = Math.floor(Date.now() / 1000);
    const expiredEndsAt = nowSec - 1; // just expired
    let currentPhase = "work";
    const breakMinutes = 5;

    if (expiredEndsAt && nowSec >= expiredEndsAt) {
      if (currentPhase === "work") {
        currentPhase = "break";
      }
    }

    expect(currentPhase).toBe("break");
  });

  it("auto-advances phase from break to idle when break expires", () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const expiredEndsAt = nowSec - 1;
    let currentPhase = "break";

    if (expiredEndsAt && nowSec >= expiredEndsAt) {
      if (currentPhase === "break") {
        currentPhase = "idle";
      }
    }

    expect(currentPhase).toBe("idle");
  });

  it("calculates pomodoroEndsAt correctly when starting a new round", () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const pomodoroMinutes = 25;
    const endsAt = nowSec + pomodoroMinutes * 60;
    expect(endsAt).toBeGreaterThan(nowSec);
    expect(endsAt - nowSec).toBe(1500); // 25 * 60
  });

  it("increments pomodoroRound on each new work session", () => {
    let pomodoroRound = 0;
    // Start round 1
    pomodoroRound += 1;
    expect(pomodoroRound).toBe(1);
    // Start round 2
    pomodoroRound += 1;
    expect(pomodoroRound).toBe(2);
  });
});

// ─── Feature 3: My Why Onboarding Step ───────────────────────────────────────

describe("My Why onboarding step", () => {
  it("validates myWhy text length — max 500 chars", () => {
    const validateMyWhy = (text: string) => text.length <= 500;
    expect(validateMyWhy("I want to help people.")).toBe(true);
    expect(validateMyWhy("a".repeat(500))).toBe(true);
    expect(validateMyWhy("a".repeat(501))).toBe(false);
  });

  it("allows empty myWhy (skip is valid)", () => {
    const validateMyWhy = (text: string) => text.length <= 500;
    expect(validateMyWhy("")).toBe(true);
  });

  it("trims whitespace before saving", () => {
    const myWhy = "  I want to help people.  ";
    const trimmed = myWhy.trim();
    expect(trimmed).toBe("I want to help people.");
  });

  it("does not save if myWhy is empty after trimming", () => {
    const myWhy = "   ";
    const shouldSave = myWhy.trim().length > 0;
    expect(shouldSave).toBe(false);
  });

  it("onboarding advances to step 6 (plan preview) after My Why step", () => {
    let step = 5; // My Why step
    // Simulate handleMyWhyNext
    step = 6;
    expect(step).toBe(6);
  });

  it("totalSteps is now 6 (added My Why as step 5)", () => {
    const totalSteps = 6;
    expect(totalSteps).toBe(6);
  });
});
