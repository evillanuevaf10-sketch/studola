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

// ─── Practice Exams Tests ─────────────────────────────────────────────────────
describe("practiceExams.listExams", () => {
  it("returns all 15 exam metadata entries", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    const exams = await caller.practiceExams.listExams();
    expect(Array.isArray(exams)).toBe(true);
    expect(exams.length).toBe(15);
  });

  it("each exam has required fields", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    const exams = await caller.practiceExams.listExams();
    for (const exam of exams) {
      expect(exam).toHaveProperty("examId");
      expect(exam).toHaveProperty("examName");
      expect(exam).toHaveProperty("totalQuestions");
      expect(exam).toHaveProperty("totalTimeMinutes");
      expect(Array.isArray(exam.sections)).toBe(true);
      expect(exam.sections.length).toBe(4);
    }
  });
});

describe("practiceExams.getExamData", () => {
  it("returns full exam data for exam_1", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    const exam = await caller.practiceExams.getExamData({ examId: "exam_1" });
    expect(exam).toBeTruthy();
    expect(exam).toHaveProperty("sections");
    expect(Array.isArray(exam.sections)).toBe(true);
  });

  it("throws NOT_FOUND for a non-existent exam", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.practiceExams.getExamData({ examId: "exam_999" })).rejects.toThrow();
  });
});

describe("practiceExams protected routes", () => {
  it("throws UNAUTHORIZED when accessing getAttempt without auth", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.practiceExams.getAttempt({ examId: "exam_1" })).rejects.toThrow();
  });

  it("throws UNAUTHORIZED when accessing getAllAttempts without auth", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.practiceExams.getAllAttempts()).rejects.toThrow();
  });

  it("throws UNAUTHORIZED when starting an exam without auth", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.practiceExams.startExam({ examId: "exam_1", sectionTimeRemaining: [95, 90, 95, 90] })
    ).rejects.toThrow();
  });
});

// ─── Onboarding ───────────────────────────────────────────────────────────────
describe("onboarding.getDiagnosticQuestions", () => {
  it("returns diagnostic exam with 4 sections", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    const data = await caller.onboarding.getDiagnosticQuestions();
    expect(data).toHaveProperty("diagnostic_exam");
    expect(data.diagnostic_exam.sections).toHaveLength(4);
  });

  it("each section has exactly 5 questions", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    const data = await caller.onboarding.getDiagnosticQuestions();
    for (const section of data.diagnostic_exam.sections) {
      expect(section.questions).toHaveLength(5);
    }
  });

  it("each question has required fields", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    const data = await caller.onboarding.getDiagnosticQuestions();
    const firstQ = data.diagnostic_exam.sections[0].questions[0];
    expect(firstQ).toHaveProperty("question_id");
    expect(firstQ).toHaveProperty("question_text");
    expect(firstQ).toHaveProperty("choices");
    expect(firstQ).toHaveProperty("correct_answer");
    expect(firstQ).toHaveProperty("explanation");
  });
});

describe("onboarding.completeOnboarding", () => {
  it("throws UNAUTHORIZED when not logged in", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.onboarding.completeOnboarding({
        examDate: "not_scheduled",
        targetScore: 510,
        diagnosticResults: { CP: 0.6, CARS: 0.5, BB: 0.7, PS: 0.4 },
        userAvailability: { hoursPerDay: 3, days: ["Mon", "Tue", "Wed"] },
      })
    ).rejects.toThrow();
  });
});

// ─── Study Plan ───────────────────────────────────────────────────────────────
describe("studyPlan protected routes", () => {
  it("throws UNAUTHORIZED on getActivePlan without auth", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.studyPlan.getActivePlan()).rejects.toThrow();
  });

  it("throws UNAUTHORIZED on getTodayTasks without auth", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.studyPlan.getTodayTasks()).rejects.toThrow();
  });

  it("throws UNAUTHORIZED on getWeeklyView without auth", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.studyPlan.getWeeklyView({ weekOffset: 0 })).rejects.toThrow();
  });

  it("throws UNAUTHORIZED on markTaskComplete without auth", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.studyPlan.markTaskComplete({ taskId: 1 })).rejects.toThrow();
  });

  it("throws UNAUTHORIZED on moveTask without auth", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    await expect(
      caller.studyPlan.moveTask({ taskId: 1, newDate: "2026-04-01" })
    ).rejects.toThrow();
  });

  it("throws UNAUTHORIZED on regeneratePlan without auth", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.studyPlan.regeneratePlan()).rejects.toThrow();
  });

  it("throws UNAUTHORIZED on getScoreTrend without auth", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    await expect(caller.studyPlan.getScoreTrend()).rejects.toThrow();
  });
});
