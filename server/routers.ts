import { COOKIE_NAME } from "@shared/const";
import { z } from "zod";
import { getSessionCookieOptions } from "./_core/cookies";
import { invokeLLM } from "./_core/llm";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { transcribeAudio } from "./_core/voiceTranscription";
import {
  awardBadge,
  checkAndAwardBadges,
  getAllBadges,
  getAllExams,
  getAllUserProgress,
  getExamBySlug,
  getLastStudiedTopic,
  getExamProgressSummary,
  getSubjectProgressSummary,
  getFlashcardsByTopic,
  getLeaderboard,
  getOrCreateSRCard,
  getQuizHistory,
  getQuizQuestionsByTopic,
  getSubjectBySlug,
  getSubjectsByExam,
  getTopicAverageScore,
  getTopicById,
  getTopicsBySubject,
  getUserBadges,
  getUserByOpenId,
  getUserTopicProgress,
  getChatHistory,
  saveChatMessage,
  saveAudioRecording,
  saveQuizAttempt,
  updateSRCard,
  updateUserStreak,
  updateUserXP,
  upsertTopicProgress,
  getAudioRecordingsForFlashcard,
} from "./db";
import { storagePut } from "./storage";

export const appRouter = router({
  system: systemRouter,

  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // ─── Exams ──────────────────────────────────────────────────────────────────
  exams: router({
    list: publicProcedure.query(async () => {
      return getAllExams();
    }),
    bySlug: publicProcedure.input(z.object({ slug: z.string() })).query(async ({ input }) => {
      return getExamBySlug(input.slug);
    }),
  }),

  // ─── Subjects ───────────────────────────────────────────────────────────────
  subjects: router({
    byExam: publicProcedure.input(z.object({ examSlug: z.string() })).query(async ({ input }) => {
      const exam = await getExamBySlug(input.examSlug);
      if (!exam) return [];
      return getSubjectsByExam(exam.id);
    }),
    bySlug: publicProcedure.input(z.object({ slug: z.string(), examSlug: z.string() })).query(async ({ input }) => {
      const exam = await getExamBySlug(input.examSlug);
      if (!exam) return undefined;
      return getSubjectBySlug(input.slug, exam.id);
    }),
  }),

  // ─── Topics ─────────────────────────────────────────────────────────────────
  topics: router({
    bySubject: protectedProcedure.input(z.object({ subjectSlug: z.string(), examSlug: z.string() })).query(async ({ input, ctx }) => {
      const exam = await getExamBySlug(input.examSlug);
      if (!exam) return [];
      const subject = await getSubjectBySlug(input.subjectSlug, exam.id);
      if (!subject) return [];
      const topicList = await getTopicsBySubject(subject.id);
      // Get user progress for all topics
      const progressList = await Promise.all(topicList.map((t) => getUserTopicProgress(ctx.user.id, t.id)));
      // First topic is always unlocked for new users
      return topicList.map((topic, i) => {
        let progress = progressList[i];
        if (!progress && i === 0) {
          // Auto-unlock first topic
          upsertTopicProgress(ctx.user.id, topic.id, { status: "unlocked" });
          progress = { status: "unlocked", userId: ctx.user.id, topicId: topic.id, id: 0, flashcardsCompleted: 0, quizAttempts: 0, bestScore: 0, lastScore: 0, lastCardIndex: 0, passedAt: null, createdAt: new Date(), updatedAt: new Date() };
        }
        return {
          ...topic,
          status: progress?.status || (i === 0 ? "unlocked" : "locked"),
          bestScore: progress?.bestScore || 0,
          quizAttempts: progress?.quizAttempts || 0,
          flashcardsCompleted: progress?.flashcardsCompleted || 0,
        };
      });
    }),
    byId: protectedProcedure.input(z.object({ topicId: z.number() })).query(async ({ input, ctx }) => {
      const topic = await getTopicById(input.topicId);
      if (!topic) return undefined;
      const progress = await getUserTopicProgress(ctx.user.id, input.topicId);
      return { ...topic, progress };
    }),
  }),

  // ─── Flashcards ─────────────────────────────────────────────────────────────
  flashcards: router({
    byTopic: protectedProcedure.input(z.object({ topicId: z.number() })).query(async ({ input }) => {
      return getFlashcardsByTopic(input.topicId);
    }),
    reviewCard: protectedProcedure
      .input(z.object({ flashcardId: z.number(), quality: z.number().min(0).max(5) }))
      .mutation(async ({ input, ctx }) => {
        await updateSRCard(ctx.user.id, input.flashcardId, input.quality);
        // Award XP for reviewing
        const xpGain = input.quality >= 3 ? 5 : 2;
        await updateUserXP(ctx.user.id, xpGain);
        await updateUserStreak(ctx.user.id);
        await checkAndAwardBadges(ctx.user.id);
        return { success: true, xpGain };
      }),
    markComplete: protectedProcedure
      .input(z.object({ topicId: z.number(), count: z.number() }))
      .mutation(async ({ input, ctx }) => {
        await upsertTopicProgress(ctx.user.id, input.topicId, { flashcardsCompleted: input.count, status: "in_progress" });
        return { success: true };
      }),
    savePosition: protectedProcedure
      .input(z.object({ topicId: z.number(), cardIndex: z.number().min(0) }))
      .mutation(async ({ input, ctx }) => {
        await upsertTopicProgress(ctx.user.id, input.topicId, { lastCardIndex: input.cardIndex });
        return { success: true };
      }),
  }),

  // ─── Quiz ────────────────────────────────────────────────────────────────────
  quiz: router({
    questions: protectedProcedure.input(z.object({ topicId: z.number() })).query(async ({ input }) => {
      return getQuizQuestionsByTopic(input.topicId);
    }),
    submit: protectedProcedure
      .input(
        z.object({
          topicId: z.number(),
          answers: z.array(z.object({ questionId: z.number(), selected: z.string(), correct: z.boolean() })),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const correct = input.answers.filter((a) => a.correct).length;
        const score = Math.round((correct / input.answers.length) * 100);
        const passed = score >= 80;
        await saveQuizAttempt(ctx.user.id, input.topicId, score, passed, input.answers);
        const topic = await getTopicById(input.topicId);
        // Base completion XP + per-correct-answer bonus (3 XP each)
        const perAnswerXp = correct * 3;
        const completionXp = passed ? (topic?.xpReward || 50) : Math.round((topic?.xpReward || 50) * 0.2);
        const xpGain = completionXp + perAnswerXp;
        await updateUserXP(ctx.user.id, xpGain);
        await updateUserStreak(ctx.user.id);
        const newBadges = await checkAndAwardBadges(ctx.user.id);
        return { score, passed, xpGain, correctCount: correct, perAnswerXp, completionXp, newBadges };
      }),
    history: protectedProcedure.input(z.object({ topicId: z.number() })).query(async ({ input, ctx }) => {
      return getQuizHistory(ctx.user.id, input.topicId);
    }),
    classAverage: publicProcedure.input(z.object({ topicId: z.number() })).query(async ({ input }) => {
      return getTopicAverageScore(input.topicId);
    }),
  }),

  // ─── Progress ────────────────────────────────────────────────────────────────
  progress: router({
    all: protectedProcedure.query(async ({ ctx }) => {
      return getAllUserProgress(ctx.user.id);
    }),
    forTopic: protectedProcedure.input(z.object({ topicId: z.number() })).query(async ({ input, ctx }) => {
      return getUserTopicProgress(ctx.user.id, input.topicId);
    }),
    lastStudied: protectedProcedure.query(async ({ ctx }) => {
      return getLastStudiedTopic(ctx.user.id);
    }),
    examSummary: protectedProcedure.query(async ({ ctx }) => {
      return getExamProgressSummary(ctx.user.id);
    }),
    subjectSummary: protectedProcedure.input(z.object({ examSlug: z.string() })).query(async ({ input, ctx }) => {
      return getSubjectProgressSummary(ctx.user.id, input.examSlug);
    }),
  }),

  // ─── Gamification ────────────────────────────────────────────────────────────
  gamification: router({
    leaderboard: publicProcedure.query(async () => {
      return getLeaderboard(20);
    }),
    myBadges: protectedProcedure.query(async ({ ctx }) => {
      return getUserBadges(ctx.user.id);
    }),
    allBadges: publicProcedure.query(async () => {
      return getAllBadges();
    }),
    stats: protectedProcedure.query(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      return {
        xp: user?.xp || 0,
        level: user?.level || 1,
        streakDays: user?.streakDays || 0,
        xpToNextLevel: 200 - ((user?.xp || 0) % 200),
        xpProgress: ((user?.xp || 0) % 200) / 200,
      };
    }),
  }),

  // ─── AI Chat ─────────────────────────────────────────────────────────────────
  chat: router({
    history: protectedProcedure.query(async ({ ctx }) => {
      return getChatHistory(ctx.user.id);
    }),
    send: protectedProcedure
      .input(z.object({ message: z.string().min(1).max(2000) }))
      .mutation(async ({ input, ctx }) => {
        await saveChatMessage(ctx.user.id, "user", input.message);
        const history = await getChatHistory(ctx.user.id, 20);
        const messages = history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
        const response = await invokeLLM({
          messages: [
            {
              role: "system",
              content: `You are MedPass AI, a knowledgeable and encouraging medical education assistant. You help medical students master content for USMLE Step 1, Step 2, COMLEX, and shelf exams. 
              
              Your role:
              - Answer medical questions clearly and accurately with high-yield focus
              - Use mnemonics and memory tricks when helpful
              - Break down complex concepts into digestible explanations
              - Encourage the student and celebrate their progress
              - When explaining pathophysiology, use the "mechanism → clinical presentation → diagnosis → treatment" framework
              - Keep responses concise but complete — aim for 150-300 words unless a longer explanation is truly needed
              - Use bold text for key terms and concepts
              
              Always be accurate — this is medical education content.`,
            },
            ...messages,
          ],
        });
        const rawContent = response.choices[0]?.message?.content;
        const assistantMessage = typeof rawContent === 'string' ? rawContent : "I'm sorry, I couldn't generate a response. Please try again.";
        await saveChatMessage(ctx.user.id, "assistant", assistantMessage);
        return { message: assistantMessage };
      }),
  }),

  // ─── Audio ───────────────────────────────────────────────────────────────────
  audio: router({
    upload: protectedProcedure
      .input(z.object({ flashcardId: z.number(), audioBase64: z.string(), mimeType: z.string() }))
      .mutation(async ({ input, ctx }) => {
        const buffer = Buffer.from(input.audioBase64, "base64");
        const key = `audio/${ctx.user.id}/${input.flashcardId}-${Date.now()}.webm`;
        const { url } = await storagePut(key, buffer, input.mimeType);

        let transcription: string | undefined;
        try {
          const result = await transcribeAudio({ audioUrl: url, language: "en" });
          if ('text' in result) transcription = result.text;
        } catch (e) {
          console.warn("Transcription failed:", e);
        }

        await saveAudioRecording(ctx.user.id, input.flashcardId, url, transcription);
        return { url, transcription };
      }),
    forFlashcard: protectedProcedure.input(z.object({ flashcardId: z.number() })).query(async ({ input, ctx }) => {
      return getAudioRecordingsForFlashcard(ctx.user.id, input.flashcardId);
    }),
  }),
});

export type AppRouter = typeof appRouter;
