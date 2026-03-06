/**
 * Tests for the four new features added in this session:
 * 1. Feynman leaderboard tRPC procedure
 * 2. SRS + exam countdown notification helpers (checkStatus + checkAndSend)
 * 3. LLM auto-tagger for question difficulty (admin-only, FORBIDDEN for non-admin)
 */
import { describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function makeCtx(overrides: Partial<AuthenticatedUser> = {}): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-open-id",
    email: "test@example.com",
    name: "Test User",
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
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

function makePublicCtx(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

// ─── Feynman Leaderboard ──────────────────────────────────────────────────────
describe("gamification.feynmanLeaderboard", () => {
  it("is accessible without authentication (public procedure)", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    const result = await caller.gamification.feynmanLeaderboard();
    expect(Array.isArray(result)).toBe(true);
  });

  it("is also accessible when authenticated", async () => {
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.gamification.feynmanLeaderboard();
    expect(Array.isArray(result)).toBe(true);
  });
});

// ─── Notifications – checkStatus ─────────────────────────────────────────────
describe("notifications.checkStatus", () => {
  it("returns default values when user is not found in DB (no DB in test env)", async () => {
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.notifications.checkStatus();
    expect(result).toMatchObject({ dueCount: 0, daysLeft: null, examDate: null });
  });

  it("requires authentication (protected procedure)", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    await expect(caller.notifications.checkStatus()).rejects.toThrow();
  });
});

// ─── Notifications – checkAndSend ────────────────────────────────────────────
describe("notifications.checkAndSend", () => {
  it("returns default values when user is not found in DB", async () => {
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.notifications.checkAndSend();
    expect(result).toMatchObject({ srs: false, exam: false });
    expect(typeof result.dueCount).toBe("number");
  });

  it("requires authentication (protected procedure)", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    await expect(caller.notifications.checkAndSend()).rejects.toThrow();
  });
});

// ─── LLM Auto-Tag Difficulty ──────────────────────────────────────────────────
describe("adminQuestions.autoTagDifficulty", () => {
  it("throws FORBIDDEN for non-admin users", async () => {
    const caller = appRouter.createCaller(makeCtx({ role: "user" }));
    await expect(caller.adminQuestions.autoTagDifficulty({})).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("requires authentication (protected procedure)", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    await expect(caller.adminQuestions.autoTagDifficulty({})).rejects.toThrow();
  });

  it("accepts an optional topicId filter without validation error", async () => {
    const caller = appRouter.createCaller(makeCtx({ role: "admin" }));
    // getUserByOpenId returns null in test env → FORBIDDEN, not a validation error
    await expect(caller.adminQuestions.autoTagDifficulty({ topicId: 1 })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});

// ─── Feynman Master Badge ─────────────────────────────────────────────────────
describe("checkFeynmanMasterBadge", () => {
  it("returns false when db is unavailable (no connection in test env)", async () => {
    const { checkFeynmanMasterBadge } = await import("./db");
    const result = await checkFeynmanMasterBadge(99999);
    expect(result).toBe(false);
  });
  it("feynman.submit procedure requires authentication", async () => {
    const { appRouter } = await import("./routers");
    const makePublicCtx = () => ({ user: null as any });
    const caller = appRouter.createCaller(makePublicCtx());
    await expect(caller.feynman.submit({ topicId: 1, response: "test explanation here" })).rejects.toThrow();
  });
  it("feynman.history procedure requires authentication", async () => {
    const { appRouter } = await import("./routers");
    const makePublicCtx = () => ({ user: null as any });
    const caller = appRouter.createCaller(makePublicCtx());
    await expect(caller.feynman.history({ topicId: 1 })).rejects.toThrow();
  });
});

// ─── Study Calendar ───────────────────────────────────────────────────────────
describe("calendar.events", () => {
  it("requires authentication (protected procedure)", async () => {
    const { appRouter } = await import("./routers");
    const makePublicCtx = () => ({ user: null as any });
    const caller = appRouter.createCaller(makePublicCtx());
    await expect(caller.calendar.events({ year: 2026, month: 3 })).rejects.toThrow();
  });
  it("rejects invalid month values", async () => {
    const { appRouter } = await import("./routers");
    const makeCtx = (role = "user") => ({ user: { openId: "test-openid", role } as any });
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.calendar.events({ year: 2026, month: 13 })).rejects.toThrow();
    await expect(caller.calendar.events({ year: 2026, month: 0 })).rejects.toThrow();
  });
  it("returns empty events when user not found in DB (no DB in test env)", async () => {
    const { appRouter } = await import("./routers");
    const makeCtx = (role = "user") => ({ user: { openId: "test-openid", role } as any });
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.calendar.events({ year: 2026, month: 3 });
    expect(result).toMatchObject({ events: [], examDate: null, srsCountByDate: {} });
  });
});
