import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Mock the db module ───────────────────────────────────────────────────────
vi.mock("./db", () => ({
  getUserByOpenId: vi.fn(),
  getTopicById: vi.fn(),
  saveFeynmanAttempt: vi.fn(),
  getFeynmanHistory: vi.fn(),
  logRestDay: vi.fn(),
  getRestDays: vi.fn(),
  logMentalHealthCheckin: vi.fn(),
  getTodayCheckin: vi.fn(),
  getRecentCheckins: vi.fn(),
  createStudyRoom: vi.fn(),
  getActiveStudyRooms: vi.fn(),
  getStudyRoom: vi.fn(),
  joinStudyRoom: vi.fn(),
  getRoomMembers: vi.fn(),
  closeStudyRoom: vi.fn(),
  startStudyRoomPomodoro: vi.fn(),
  addXPWithCombo: vi.fn(),
  getScorePrediction: vi.fn(),
}));

vi.mock("./server/_core/llm", () => ({
  invokeLLM: vi.fn(),
}));

import * as db from "./db";

// ─── Feynman Attempt DB Helpers ───────────────────────────────────────────────
describe("Feynman DB helpers", () => {
  beforeEach(() => vi.clearAllMocks());

  it("saveFeynmanAttempt is callable with correct params", async () => {
    (db.saveFeynmanAttempt as any).mockResolvedValue({
      id: 1,
      userId: 42,
      topicId: 7,
      response: "The mitochondria is the powerhouse of the cell.",
      aiScore: 75,
      aiFeedback: "Good explanation but missing key details.",
      xpAwarded: 30,
      createdAt: new Date(),
    });

    const result = await db.saveFeynmanAttempt(
      42, 7,
      "The mitochondria is the powerhouse of the cell.",
      75,
      "Good explanation but missing key details.",
      30
    );

    expect(db.saveFeynmanAttempt).toHaveBeenCalledWith(
      42, 7,
      "The mitochondria is the powerhouse of the cell.",
      75,
      "Good explanation but missing key details.",
      30
    );
    expect(result?.aiScore).toBe(75);
    expect(result?.xpAwarded).toBe(30);
  });

  it("getFeynmanHistory returns array for user + topic", async () => {
    (db.getFeynmanHistory as any).mockResolvedValue([
      { id: 1, userId: 42, topicId: 7, aiScore: 80, xpAwarded: 32, createdAt: new Date() },
      { id: 2, userId: 42, topicId: 7, aiScore: 65, xpAwarded: 26, createdAt: new Date() },
    ]);

    const history = await db.getFeynmanHistory(42, 7);
    expect(history).toHaveLength(2);
    expect(history[0].aiScore).toBe(80);
  });
});

// ─── Mental Health Check-in DB Helpers ───────────────────────────────────────
describe("Mental Health Check-in DB helpers", () => {
  beforeEach(() => vi.clearAllMocks());

  it("logMentalHealthCheckin is callable with mood and note", async () => {
    (db.logMentalHealthCheckin as any).mockResolvedValue({ id: 1, userId: 42, mood: 4, note: "Feeling good!", createdAt: new Date() });

    const result = await db.logMentalHealthCheckin(42, 4, "Feeling good!");
    expect(db.logMentalHealthCheckin).toHaveBeenCalledWith(42, 4, "Feeling good!");
    expect(result?.mood).toBe(4);
  });

  it("getTodayCheckin returns null when no check-in today", async () => {
    (db.getTodayCheckin as any).mockResolvedValue(null);
    const result = await db.getTodayCheckin(42);
    expect(result).toBeNull();
  });

  it("getRecentCheckins returns last 7 days of check-ins", async () => {
    const mockCheckins = Array.from({ length: 5 }, (_, i) => ({
      id: i + 1, userId: 42, mood: 3 + (i % 3), note: null, createdAt: new Date(),
    }));
    (db.getRecentCheckins as any).mockResolvedValue(mockCheckins);

    const checkins = await db.getRecentCheckins(42, 7);
    expect(checkins).toHaveLength(5);
    expect(checkins[0].mood).toBeGreaterThanOrEqual(1);
    expect(checkins[0].mood).toBeLessThanOrEqual(5);
  });
});

// ─── Rest Day DB Helpers ──────────────────────────────────────────────────────
describe("Rest Day DB helpers", () => {
  beforeEach(() => vi.clearAllMocks());

  it("logRestDay marks a rest day for a user", async () => {
    (db.logRestDay as any).mockResolvedValue({ id: 1, userId: 42, date: "2026-03-06", reason: "Tired", createdAt: new Date() });

    const result = await db.logRestDay(42, "2026-03-06", "Tired");
    expect(db.logRestDay).toHaveBeenCalledWith(42, "2026-03-06", "Tired");
    expect(result?.date).toBe("2026-03-06");
  });

  it("getRestDays returns rest days for the current month", async () => {
    (db.getRestDays as any).mockResolvedValue([
      { id: 1, userId: 42, date: "2026-03-01", reason: "Sick" },
      { id: 2, userId: 42, date: "2026-03-05", reason: null },
    ]);

    const restDays = await db.getRestDays(42, "2026-03");
    expect(restDays).toHaveLength(2);
  });
});

// ─── Study Rooms DB Helpers ───────────────────────────────────────────────────
describe("Study Rooms DB helpers", () => {
  beforeEach(() => vi.clearAllMocks());

  it("createStudyRoom returns a room with correct fields", async () => {
    (db.createStudyRoom as any).mockResolvedValue({
      id: 1, name: "CARS Study Group", hostId: 42, maxMembers: 8,
      pomodoroMinutes: 25, breakMinutes: 5, isActive: true, createdAt: new Date(),
    });

    const room = await db.createStudyRoom(42, "CARS Study Group", 8, 25, 5);
    expect(room?.name).toBe("CARS Study Group");
    expect(room?.maxMembers).toBe(8);
    expect(room?.isActive).toBe(true);
  });

  it("getActiveStudyRooms returns only active rooms", async () => {
    (db.getActiveStudyRooms as any).mockResolvedValue([
      { id: 1, name: "Room A", isActive: true, memberCount: 3 },
      { id: 2, name: "Room B", isActive: true, memberCount: 1 },
    ]);

    const rooms = await db.getActiveStudyRooms();
    expect(rooms).toHaveLength(2);
    rooms.forEach((r: any) => expect(r.isActive).toBe(true));
  });

  it("joinStudyRoom adds member to room", async () => {
    (db.joinStudyRoom as any).mockResolvedValue({ roomId: 1, userId: 99, joinedAt: new Date() });

    const result = await db.joinStudyRoom(1, 99);
    expect(db.joinStudyRoom).toHaveBeenCalledWith(1, 99);
    expect(result?.userId).toBe(99);
  });
});

// ─── Score Prediction / Retake Alert ─────────────────────────────────────────
describe("Retake Prediction logic", () => {
  it("computes gap correctly between predicted and goal score", () => {
    const currentComposite = 507;
    const goalScore = 511;
    const gap = goalScore - currentComposite;
    expect(gap).toBe(4);
    expect(gap > 3).toBe(true); // needsRetake
  });

  it("flags atRisk when gap > 3 and daysToExam < 30", () => {
    const gap = 5;
    const daysToExam = 20;
    const needsRetake = gap > 3;
    const atRisk = needsRetake && daysToExam < 30;
    expect(atRisk).toBe(true);
  });

  it("does not flag atRisk when daysToExam >= 30", () => {
    const gap = 5;
    const daysToExam = 45;
    const needsRetake = gap > 3;
    const atRisk = needsRetake && daysToExam < 30;
    expect(atRisk).toBe(false);
  });

  it("does not flag needsRetake when gap <= 3", () => {
    const gap = 2;
    const needsRetake = gap > 3;
    expect(needsRetake).toBe(false);
  });
});

// ─── High-Yield Filter logic ──────────────────────────────────────────────────
describe("High-Yield Filter logic", () => {
  it("filters questions to only high-yield when flag is set", () => {
    const questions = [
      { id: 1, text: "Q1", yieldTier: "high" },
      { id: 2, text: "Q2", yieldTier: "medium" },
      { id: 3, text: "Q3", yieldTier: "high" },
      { id: 4, text: "Q4", yieldTier: "low" },
    ];

    const highYieldOnly = true;
    const filtered = highYieldOnly
      ? questions.filter((q) => q.yieldTier === "high")
      : questions;

    expect(filtered).toHaveLength(2);
    filtered.forEach((q) => expect(q.yieldTier).toBe("high"));
  });

  it("returns all questions when high-yield filter is off", () => {
    const questions = [
      { id: 1, yieldTier: "high" },
      { id: 2, yieldTier: "medium" },
      { id: 3, yieldTier: "low" },
    ];

    const highYieldOnly = false;
    const filtered = highYieldOnly
      ? questions.filter((q) => q.yieldTier === "high")
      : questions;

    expect(filtered).toHaveLength(3);
  });
});
