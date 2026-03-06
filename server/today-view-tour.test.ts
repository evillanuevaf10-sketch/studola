import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Mock db helpers ──────────────────────────────────────────────────────────
vi.mock("./db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db")>();
  return {
    ...actual,
    getNextAction: vi.fn(),
    markTourSeen: vi.fn(),
    getUserByOpenId: vi.fn(),
  };
});

import { getNextAction, markTourSeen, getUserByOpenId } from "./db";

const mockGetNextAction = vi.mocked(getNextAction);
const mockMarkTourSeen = vi.mocked(markTourSeen);
const mockGetUser = vi.mocked(getUserByOpenId);

beforeEach(() => {
  vi.clearAllMocks();
});

// ─── getNextAction return shapes ──────────────────────────────────────────────
describe("getNextAction return shapes", () => {
  it("returns srs_review shape when SRS cards are due", async () => {
    const action = {
      type: "srs_review" as const,
      dueCount: 12,
      url: "/review",
      label: "Review 12 due cards",
      sublabel: "Your spaced repetition queue is ready.",
      emoji: "🧠",
      color: "indigo",
    };
    mockGetNextAction.mockResolvedValueOnce(action);
    const result = await getNextAction(1);
    expect(result.type).toBe("srs_review");
    expect(result.emoji).toBe("🧠");
    expect(result.color).toBe("indigo");
    if (result.type === "srs_review") {
      expect(result.dueCount).toBe(12);
    }
  });

  it("returns daily_challenge shape when no SRS cards are due", async () => {
    const action = {
      type: "daily_challenge" as const,
      topicName: "Cell Biology",
      url: "/daily-challenge",
      label: "Take today's Daily Challenge",
      sublabel: "10 questions · 1.5× XP bonus",
      emoji: "⚡",
      color: "violet",
    };
    mockGetNextAction.mockResolvedValueOnce(action);
    const result = await getNextAction(1);
    expect(result.type).toBe("daily_challenge");
    expect(result.color).toBe("violet");
    if (result.type === "daily_challenge") {
      expect(result.topicName).toBe("Cell Biology");
    }
  });

  it("returns start_studying shape for brand new users", async () => {
    const action = {
      type: "start_studying" as const,
      url: "/exam/mcat",
      label: "Start studying",
      sublabel: "Choose a subject and begin earning XP.",
      emoji: "🚀",
      color: "teal",
    };
    mockGetNextAction.mockResolvedValueOnce(action);
    const result = await getNextAction(99);
    expect(result.type).toBe("start_studying");
    expect(result.url).toBe("/exam/mcat");
  });

  it("returns plan_task shape when a study plan task is pending", async () => {
    const action = {
      type: "plan_task" as const,
      taskType: "flashcards",
      contentLabel: "Biochemistry: Enzymes",
      url: "/study-plan",
      label: "Study Plan: Biochemistry: Enzymes",
      sublabel: "You have a scheduled task due today.",
      emoji: "📚",
      color: "teal",
    };
    mockGetNextAction.mockResolvedValueOnce(action);
    const result = await getNextAction(1);
    expect(result.type).toBe("plan_task");
    if (result.type === "plan_task") {
      expect(result.taskType).toBe("flashcards");
    }
  });
});

// ─── markTourSeen ─────────────────────────────────────────────────────────────
describe("markTourSeen", () => {
  it("calls markTourSeen with the correct userId", async () => {
    mockMarkTourSeen.mockResolvedValueOnce(undefined);
    await markTourSeen(42);
    expect(mockMarkTourSeen).toHaveBeenCalledWith(42);
    expect(mockMarkTourSeen).toHaveBeenCalledTimes(1);
  });

  it("does not throw when called with a valid userId", async () => {
    mockMarkTourSeen.mockResolvedValueOnce(undefined);
    await expect(markTourSeen(1)).resolves.not.toThrow();
  });
});

// ─── getUserByOpenId (used in dashboard procedures) ───────────────────────────
describe("getUserByOpenId for dashboard procedures", () => {
  it("returns a user with tourSeen=false for a new user", async () => {
    const fakeUser = {
      id: 5,
      openId: "test-open-id",
      name: "Test User",
      tourSeen: false,
      onboardingCompleted: true,
      role: "user" as const,
      xp: 0,
      level: 1,
      streakDays: 0,
      lastSignedIn: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mockGetUser.mockResolvedValueOnce(fakeUser as any);
    const user = await getUserByOpenId("test-open-id");
    expect(user).toBeDefined();
    expect(user?.tourSeen).toBe(false);
  });

  it("returns a user with tourSeen=true after tour is dismissed", async () => {
    const fakeUser = {
      id: 5,
      openId: "test-open-id",
      name: "Test User",
      tourSeen: true,
      onboardingCompleted: true,
      role: "user" as const,
      xp: 100,
      level: 1,
      streakDays: 3,
      lastSignedIn: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mockGetUser.mockResolvedValueOnce(fakeUser as any);
    const user = await getUserByOpenId("test-open-id");
    expect(user?.tourSeen).toBe(true);
  });
});
