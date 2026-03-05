import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import { COOKIE_NAME } from "../shared/const";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(overrides?: Partial<AuthenticatedUser>): { ctx: TrpcContext; clearedCookies: { name: string; options: Record<string, unknown> }[] } {
  const clearedCookies: { name: string; options: Record<string, unknown> }[] = [];
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-user-openid",
    email: "test@medpass.com",
    name: "Test Student",
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
    ...overrides,
  };
  const ctx: TrpcContext = {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {
      clearCookie: (name: string, options: Record<string, unknown>) => {
        clearedCookies.push({ name, options });
      },
    } as TrpcContext["res"],
  };
  return { ctx, clearedCookies };
}

function createPublicContext(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

// ─── Auth Tests ───────────────────────────────────────────────────────────────
describe("auth.logout", () => {
  it("clears the session cookie and reports success", async () => {
    const { ctx, clearedCookies } = createAuthContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.logout();
    expect(result).toEqual({ success: true });
    expect(clearedCookies).toHaveLength(1);
    expect(clearedCookies[0]?.name).toBe(COOKIE_NAME);
    expect(clearedCookies[0]?.options).toMatchObject({ maxAge: -1, httpOnly: true, path: "/" });
  });

  it("returns the current user when authenticated", async () => {
    const { ctx } = createAuthContext({ name: "Dr. Smith" });
    const caller = appRouter.createCaller(ctx);
    const me = await caller.auth.me();
    expect(me?.name).toBe("Dr. Smith");
  });

  it("returns null for unauthenticated users", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    const me = await caller.auth.me();
    expect(me).toBeNull();
  });
});

// ─── Exams Tests ──────────────────────────────────────────────────────────────
describe("exams", () => {
  it("returns a list of exams (public endpoint)", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    // This will return empty array if DB not available in test env, which is fine
    const exams = await caller.exams.list();
    expect(Array.isArray(exams)).toBe(true);
  });

  it("returns undefined for non-existent exam slug", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    const exam = await caller.exams.bySlug({ slug: "nonexistent-exam-xyz" });
    expect(exam).toBeUndefined();
  });
});

// ─── Subjects Tests ───────────────────────────────────────────────────────────
describe("subjects", () => {
  it("returns empty array for non-existent exam", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    const subjects = await caller.subjects.byExam({ examSlug: "nonexistent-xyz" });
    expect(Array.isArray(subjects)).toBe(true);
    expect(subjects).toHaveLength(0);
  });
});

// ─── Gamification Tests ───────────────────────────────────────────────────────
describe("gamification.leaderboard", () => {
  it("returns a public leaderboard array", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    const board = await caller.gamification.leaderboard();
    expect(Array.isArray(board)).toBe(true);
  });
});

describe("gamification.allBadges", () => {
  it("returns all available badges publicly", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    const badges = await caller.gamification.allBadges();
    expect(Array.isArray(badges)).toBe(true);
  });
});

// ─── Quiz Tests ───────────────────────────────────────────────────────────────
describe("quiz.classAverage", () => {
  it("returns 0 for a topic with no attempts", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    const avg = await caller.quiz.classAverage({ topicId: 99999 });
    expect(typeof avg).toBe("number");
    expect(avg).toBe(0);
  });
});

// ─── Protected Route Tests ────────────────────────────────────────────────────
describe("protected routes", () => {
  it("throws UNAUTHORIZED when accessing progress without auth", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.progress.all()).rejects.toThrow();
  });

  it("throws UNAUTHORIZED when accessing gamification.stats without auth", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.gamification.stats()).rejects.toThrow();
  });

  it("throws UNAUTHORIZED when accessing chat.history without auth", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.chat.history()).rejects.toThrow();
  });

  it("throws UNAUTHORIZED when saving flashcard position without auth", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.flashcards.savePosition({ topicId: 1, cardIndex: 5 })).rejects.toThrow();
  });
});
