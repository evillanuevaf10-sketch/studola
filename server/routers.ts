import { COOKIE_NAME } from "@shared/const";
import { z } from "zod";
import { getSessionCookieOptions } from "./_core/cookies";
import { invokeLLM } from "./_core/llm";
import { systemRouter } from "./_core/systemRouter";
import { notifyOwner } from "./_core/notification";
import { ENV } from "./_core/env";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { TRPCError } from "@trpc/server";
import { transcribeAudio } from "./_core/voiceTranscription";
import {
  addXPWithCombo,
  awardBadge,
  checkAndAwardBadges,
  getAllBadges,
  getQuestionsForAdmin,
  updateQuestion,
  deleteQuestion,
  getAllExams,
  getAllUserProgress,
  getBossBattleAttempt,
  getDailyChallengeAttempt,
  getDailyChallengeTopic,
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
  saveBossBattleAttempt,
  saveDailyChallengeAttempt,
  saveQuizAttempt,
  updateSRCard,
  updateStreakWithFreeze,
  updateUserStreak,
  updateUserXP,
  upsertTopicProgress,
  getAudioRecordingsForFlashcard,
  getWeakTopics,
  getWeeklyLeaderboard,
  getTopicMastery,
  createBattleRoom,
  getBattleRoom,
  getBattleRoomByCode,
  joinBattleRoom,
  saveBattleAnswer,
  getBattleAnswers,
  finalizeBattle,
  getOpenBattles,
  getUserBattles,
  getUserById,
  seedDailyChallenge,
  getDailyChallengeSeeds,
  runMasteryDecay,
  getMasteryDecayLogs,
  getTodaysDailyChallengeSeed,
  getPassagesByTopic,
  getPassageWithQuestions,
  getPassageAttemptsByUser,
  getPassageCompletionMap,
  getPassageStatsForUser,
  getPassageCompletionCountForSubject,
  recordPassageAttempt,
  getDailyChallengeStreak,
  updateInstagramHandle,
  updateSocialLinks,
  getPublicProfile,
  setUsername,
  isUsernameAvailable,
  getUserByUsername,
  followUser,
  unfollowUser,
  isFollowing,
  getFollowCounts,
  getFriendsLeaderboard,
  getFriendsLeaderboardWithMutual,
  getFollowerIds,
  searchUsers,
  createStudyGroup,
  getMyGroups,
  getGroupDetail,
  isGroupMember,
  addGroupMember,
  removeGroupMember,
  getGroupMessages,
  sendGroupMessage,
  logActivity,
  getUserActivityFeed,
  getFollowSuggestions,
  generateInviteToken,
  joinByToken,
  browsePublicGroups,
  updateGroupSettings,
  pinGroupAnnouncement,
  unpinGroupAnnouncement,
  startGroupSession,
  endGroupSession,
  getActiveGroupSession,
  getGroupSessionHistory,
  getWeeklySessionCount,
  getAnnouncementReactions,
  toggleAnnouncementReaction,
  setTopicOfWeek,
  createGroupChallenge,
  getActiveGroupChallenge,
  getGroupChallengeById,
  hasUserSubmittedChallenge,
  submitGroupChallengeAnswer,
  getGroupChallengeResults,
  getQuestionsByTopic,
  getQuestionsByIds,
  addGroupXP,
  getGroupXP,
  getGroupMilestone,
  GROUP_XP_MILESTONES,
  postWeeklyRecapToAllGroups,
  upsertPassageRating,
  getPassageRatingCounts,
  getUserPassageRating,
  toggleBookmark,
  isBookmarked,
  getUserBookmarks,
  upsertFlashcardNote,
  getFlashcardNote,
  deleteFlashcardNote,
  getUserFlashcardNotes,
  toggleEndorsement,
  getEndorsementCount,
  hasEndorsed,
  incrementProfileViews,
  touchLastActive,
  isRecentlyActive,
  updateUserBio,
  updateBattleWinStreak,
  recordBossBattleScore,
  getBossBattleLeaderboard,
  getGlobalBossBattleLeaderboard,
  getGroupChallengeHistory,
  getGroupsLeaderboard,
  getWeakTopicsForDigest,
  checkTimeBasedBadges,
  checkPerfectWeekBadge,
  checkOnFireBadge,
  getLeaderboardWithActivity,
  giveKudo,
  getKudosForActivities,
  getSocialFeed,
  updateTopicSegmentScore,
  getTopicSegmentLeaderboard,
  updateSubjectMasteryCrown,
  getUserMasteryCrowns,
  rateQuestion,
  getQuestionRatingSummary,
  submitCommunityQuestion,
  getCommunityQuestions,
  voteCommunityQuestion,
  reviewCommunityQuestion,
  getMyCommunitySubmissions,
  getSpinWheelStatus,
  recordSpinWheelAttempt,
  getRandomTopicForSpin,
  getTopicPersonalBest,
  getSubjectTwoTierLeaderboard,
  generateMonthlyWrapped,
  getMonthlyWrapped,
  getDueCardsAll,
  getDueCount,
  updateEmailOptIn,
  getAllOptedInUsers,
  generateWeeklyDigestForUser,
  getStreakRecoveryStatus,
  incrementRecoveryProgress,
  getReviewHeatmap,
  savePushSubscription,
  setExamDate,
  getExamDate,
  createSharedDeck,
  getSharedDeckByToken,
  importSharedDeck,
  shareDeckToGroup,
  shareCustomDeck,
  getSharedCustomDeckByToken,
  importSharedCustomDeck,
  getPublicCustomDecks,
  getWeakAreaStats,
  getFocusZone,
  getWeakAreaDrillQuestions,
  getScorePrediction,
  saveScoreSnapshot,
  getScoreHistory,
  getTopicAccuracyForUser,
  getSectionDrillQuestions,
  getCustomDecks,
  getCustomDeckWithCards,
  createCustomDeck,
  updateCustomDeck,
  deleteCustomDeck,
  addCustomDeckCard,
  updateCustomDeckCard,
  deleteCustomDeckCard,
  getDueCustomDeckCards,
  getDueCustomDeckCount,
  updateCustomDeckSRCard,
  searchFlashcards,
  getGroupLeaderboard,
  createGroupStudyChallenge,
  getGroupStudyChallenges,
  getGroupChallengeProgress,
  createQuestion,
  createFlashcard,
  updateFlashcard,
  deleteFlashcard,
  getFlashcardsForAdmin,
  bulkImportFromCSV,
  loadExamData,
  loadAllExamMeta,
  getExamAttempt,
  getAllExamAttempts,
  startExamAttempt,
  saveExamProgress,
  completeExamAttempt,
  loadDiagnosticQuestions,
  generateStudyPlan,
  getActivePlan,
  getTodayTasks,
  markPlanTaskComplete,
  movePlanTask,
  getWeeklyPlanView,
  recalculatePlan,
  deactivatePlan,
  getPlanScoreTrend,
  pausePracticeExam,
  resumePracticeExam,
  getInProgressExams,
  getPracticeExamScoreTrend,
  getPracticeExamComparison,
  logStudySession,
  getWeeklyStudyHours,
  getXpShopItems,
  getUserXpShopPurchases,
  purchaseXpShopItem,
  equipXpShopItem,
  getEquippedItems,
  getOrCreateReferralCode,
  completeReferral,
  awardReferralXp,
  getReferralStats,
  flagContent,
  getOpenFlags,
  resolveFlag,
  checkPlanMilestones,
  adaptiveReschedulePlan,
  getTopicUrl,
  getLeaderboardSeasonEnd,
  logRestDay,
  getRestDays,
  logMentalHealthCheckin,
  getTodayCheckin,
  getRecentCheckins,
  createStudyRoom,
  getActiveStudyRooms,
  getStudyRoom,
  getRoomByInviteCode,
  joinStudyRoom,
  getRoomMembers,
  closeStudyRoom,
  startStudyRoomPomodoro,
  startBreakPhase,
  getRoomTimerState,
  saveFeynmanAttempt,
  getFeynmanHistory,
  getFeynmanLeaderboard,
  checkFeynmanMasterBadge,
  checkSrsNotification,
  markSrsNotifSent,
  checkExamAlert,
  markExamAlertSent,
  getCalendarEvents,
  getRestDaysForMonth,
  getStudySessionsForMonth,
  getStudySessionCards,
  updateStudyModeCard,
  getUserBossBattleHistory,
  getHardestPassages,
  getUserSpinWheelHistory,
  getUserFeynmanHistory,
  getUserSubjectRadar,
  updateNotifPrefs,
  addStreakFreeze,
  useStreakFreeze,
  getPublishedTemplates,
  getAllTemplates,
  getTemplateWithTasks,
  createTemplate,
  publishTemplate,
  addTemplateTask,
  cloneTemplateToUserPlan,
  getNextAction,
  markTourSeen,
  createCohort,
  getCohortByCode,
  getCohortMembers,
  joinCohort,
  leaveCohort,
  getMyCohort,
  submitBetaFeedback,
  getAllBetaFeedback,
  updateFeedbackStatus,
  createChangelogEntry,
  getChangelog,
  getUnreadChangelogCount,
  markChangelogRead,
  addTopicTaskToPlan,
  upsertUser,
  getUserByEmail,
  updatePasswordHash,
  updateTopicDescription,
  getLearnSessionBatch,
  updateLearnModeCard,
  getLearnDeckStats,
  getLearnAllDeckDueCounts,
  getDailyGoalProgress,
  setUserDailyCardGoal,
  checkDailyGoalBonusClaimed,
  markDailyGoalBonusClaimed,
  generateDeckStudyPlan,
  redistributeOverdueCards,
  getBreakStatus,
  startBreakMode,
  endBreakMode,
  getConfidenceCalibrationByTopic,
  browseMarketplace,
  cloneSharedDeck,
  rateSharedDeck,
  getMarketplaceDeckSampleCards,
  getMarketplaceDeckRatings,
  saveDeckNotes,
} from "./db";
import { storagePut } from "./storage";
import { sdk } from "./_core/sdk";
import bcrypt from "bcryptjs";
import { ONE_YEAR_MS } from "@shared/const";

// ─── Study Goal → Exam ID mapping ────────────────────────────────────────────
// MCAT exam id=1, USMLE Step 2 CK id=2
function getExamIdForStudyGoal(studyGoal?: string | null): number {
  if (studyGoal === "step2_prep" || studyGoal === "med_student_classes") return 2;
  return 1; // default: MCAT (premed_classes, mcat_prep, or unknown)
}

// ─── Study Goal → Exam slug mapping ──────────────────────────────────────────
function getExamSlugForStudyGoal(studyGoal?: string | null): string {
  if (studyGoal === "step2_prep" || studyGoal === "med_student_classes") return "usmle-step-2-ck";
  return "mcat";
}

export const appRouter = router({
  system: systemRouter,

  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
    register: publicProcedure
      .input(z.object({
        name: z.string().min(2).max(64),
        email: z.string().email().max(320),
        password: z.string().min(6).max(128),
      }))
      .mutation(async ({ input, ctx }) => {
        // Check if email already in use
        const existing = await getUserByEmail(input.email);
        if (existing) {
          throw new TRPCError({ code: "CONFLICT", message: "An account with this email already exists." });
        }
        const passwordHash = await bcrypt.hash(input.password, 12);
        // Generate a unique openId for email-based users
        const openId = `email:${input.email}`;
        await upsertUser({
          openId,
          name: input.name,
          email: input.email,
          loginMethod: "email",
          lastSignedIn: new Date(),
        });
        const user = await getUserByEmail(input.email);
        if (!user) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to create user" });
        await updatePasswordHash(user.id, passwordHash);
        const sessionToken = await sdk.createSessionToken(openId, { name: input.name, expiresInMs: ONE_YEAR_MS });
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });
        return { success: true };
      }),
    emailLogin: publicProcedure
      .input(z.object({
        email: z.string().email().max(320),
        password: z.string().min(1).max(128),
      }))
      .mutation(async ({ input, ctx }) => {
        const user = await getUserByEmail(input.email);
        if (!user || !user.passwordHash) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid email or password." });
        }
        const valid = await bcrypt.compare(input.password, user.passwordHash);
        if (!valid) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: "Invalid email or password." });
        }
        // Update last signed in
        await upsertUser({
          openId: user.openId,
          lastSignedIn: new Date(),
        });
        const sessionToken = await sdk.createSessionToken(user.openId, { name: user.name ?? "", expiresInMs: ONE_YEAR_MS });
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });
        return { success: true };
      }),
    updateInstagram: protectedProcedure
      .input(z.object({ handle: z.string().max(64).nullable() }))
      .mutation(async ({ input, ctx }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user) throw new Error("User not found");
        await updateInstagramHandle(user.id, input.handle);
        return { success: true };
      }),
    updateSocialLinks: protectedProcedure
      .input(z.object({
        twitterHandle: z.string().max(64).nullable().optional(),
        linkedinHandle: z.string().max(128).nullable().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user) throw new Error("User not found");
        await updateSocialLinks(user.id, input);
        return { success: true };
      }),
    publicProfile: publicProcedure
      .input(z.object({ userId: z.number().optional(), username: z.string().optional() }))
      .query(async ({ input, ctx }) => {
        let profile;
        if (input.username) {
          const u = await getUserByUsername(input.username);
          if (!u) throw new Error("Profile not found");
          profile = await getPublicProfile(u.id);
        } else if (input.userId) {
          profile = await getPublicProfile(input.userId);
        } else {
          throw new Error("userId or username required");
        }
        if (!profile) throw new Error("Profile not found");
        const badges = await getUserBadges(profile.id);
        // Check if current user is following this profile, and if mutual
        let isFollowingProfile = false;
        let isMutual = false;
        if (ctx.user) {
          const me = await getUserByOpenId(ctx.user.openId);
          if (me) {
            const [fwd, back] = await Promise.all([
              isFollowing(me.id, profile.id),
              isFollowing(profile.id, me.id),
            ]);
            isFollowingProfile = fwd;
            isMutual = fwd && back;
          }
        }
        const counts = await getFollowCounts(profile.id);
        return { ...profile, badges, isFollowing: isFollowingProfile, isMutual, ...counts };
      }),
    setUsername: protectedProcedure
      .input(z.object({ username: z.string().min(3).max(32).regex(/^[a-zA-Z0-9_-]+$/, "Only letters, numbers, hyphens and underscores") }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new Error("User not found");
        const available = await isUsernameAvailable(input.username, me.id);
        if (!available) throw new Error("Username already taken");
        await setUsername(me.id, input.username);
        return { success: true };
      }),
    checkUsername: publicProcedure
      .input(z.object({ username: z.string() }))
      .query(async ({ input }) => {
        const available = await isUsernameAvailable(input.username);
        return { available };
      }),
    follow: protectedProcedure
      .input(z.object({ userId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new Error("User not found");
        if (me.id === input.userId) throw new Error("Cannot follow yourself");
        await followUser(me.id, input.userId);
        // Notify owner if they are the one being followed
        const targetUser = await getUserById(input.userId);
        if (targetUser?.openId === ENV.ownerOpenId) {
          await notifyOwner({
            title: "New follower on Medola",
            content: `${me.name || "A student"} (${me.username ? "@" + me.username : me.openId}) just followed you on Medola.`,
          });
        }
        return { success: true };
      }),
    unfollow: protectedProcedure
      .input(z.object({ userId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new Error("User not found");
        await unfollowUser(me.id, input.userId);
        return { success: true };
      }),
    followCounts: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) return { following: 0, followers: 0 };
      return getFollowCounts(me.id);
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
    listAll: protectedProcedure.query(async ({ ctx }) => {
      const db = await (await import("./db")).getDb();
      if (!db) return [];
      const me = await getUserByOpenId(ctx.user.openId);
      const examId = getExamIdForStudyGoal(me?.studyGoal);
      const { topics: topicsTable, subjects: subjectsTable } = await import("../drizzle/schema");
      const { asc, eq } = await import("drizzle-orm");
      const rows = await db
        .select({ id: topicsTable.id, name: topicsTable.name, subjectId: topicsTable.subjectId, subjectName: subjectsTable.name })
        .from(topicsTable)
        .leftJoin(subjectsTable, eq(topicsTable.subjectId, subjectsTable.id))
        .where(eq(subjectsTable.examId, examId))
        .orderBy(asc(subjectsTable.name), asc(topicsTable.name));
      return rows;
    }),
    bySubject: protectedProcedure.input(z.object({ subjectSlug: z.string(), examSlug: z.string() })).query(async ({ input, ctx }) => {
      const exam = await getExamBySlug(input.examSlug);
      if (!exam) return [];
      const subject = await getSubjectBySlug(input.subjectSlug, exam.id);
      if (!subject) return [];
      const topicList = await getTopicsBySubject(subject.id);
      const progressList = await Promise.all(topicList.map((t) => getUserTopicProgress(ctx.user.id, t.id)));
      return topicList.map((topic, i) => {
        let progress = progressList[i];
        if (!progress && i === 0) {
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
      // Also fetch topicUrl for back navigation (e.g. from Feynman page)
      const rawUrl = await getTopicUrl(input.topicId);
      // topicUrl from getTopicUrl ends with /flashcards — strip that to get the topic page URL
      const topicPageUrl = rawUrl ? rawUrl.replace(/\/flashcards$/, "") : null;
      return { ...topic, progress, topicPageUrl };
    }),
    mastery: protectedProcedure.input(z.object({ topicId: z.number() })).query(async ({ input, ctx }) => {
      return getTopicMastery(ctx.user.id, input.topicId);
    }),
  }),

  // ─── Flashcards ─────────────────────────────────────────────────────────────
  flashcards: router({
    byTopic: protectedProcedure.input(z.object({ topicId: z.number(), highYieldOnly: z.boolean().optional() })).query(async ({ input }) => {
      const cards = await getFlashcardsByTopic(input.topicId);
      if (input.highYieldOnly) {
        const filtered = cards.filter((c: any) => c.yieldTier === 1);
        return filtered.length > 0 ? filtered : cards; // fallback to all if none tagged
      }
      return cards;
    }),
    reviewCard: protectedProcedure
      .input(z.object({ flashcardId: z.number(), quality: z.number().min(0).max(5), topicId: z.number(), confidenceRating: z.number().int().min(1).max(5).optional() }))
      .mutation(async ({ input, ctx }) => {
        await updateSRCard(ctx.user.id, input.flashcardId, input.quality, input.confidenceRating ?? null);
        const correct = input.quality >= 3;
        const baseXp = correct ? 10 : 2;
        const result = await addXPWithCombo(ctx.user.id, baseXp, correct);
        await updateStreakWithFreeze(ctx.user.id);
        await checkAndAwardBadges(ctx.user.id);
        // Increment recovery progress if user is in recovery window
        const recovery = await incrementRecoveryProgress(ctx.user.id);
        return {
          success: true,
          xpGain: result?.xpEarned || baseXp,
          combo: result?.combo || 0,
          multiplier: result?.multiplier || 1,
          xp: result?.xp || 0,
          level: result?.level || 1,
          streakRecovered: recovery.recovered,
        };
      }),
    markComplete: protectedProcedure
      .input(z.object({ topicId: z.number(), count: z.number() }))
      .mutation(async ({ input, ctx }) => {
        await upsertTopicProgress(ctx.user.id, input.topicId, { flashcardsCompleted: input.count, status: "in_progress" });
        return { success: true };
      }),
    search: protectedProcedure
      .input(z.object({ query: z.string().min(1).max(100) }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return searchFlashcards(me.id, input.query);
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
    questions: protectedProcedure.input(z.object({ topicId: z.number(), highYieldOnly: z.boolean().optional() })).query(async ({ input }) => {
      const questions = await getQuizQuestionsByTopic(input.topicId);
      if (input.highYieldOnly) {
        const filtered = questions.filter((q: any) => q.yieldTier === 1);
        return filtered.length > 0 ? filtered : questions; // fallback to all if none tagged
      }
      return questions;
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
        const perAnswerXp = correct * 3;
        const completionXp = passed ? (topic?.xpReward || 50) : Math.round((topic?.xpReward || 50) * 0.2);
        const baseXp = completionXp + perAnswerXp;
        const result = await addXPWithCombo(ctx.user.id, baseXp, passed);
        await updateStreakWithFreeze(ctx.user.id);
        const newBadges = await checkAndAwardBadges(ctx.user.id);
        // Save score snapshot (fire-and-forget, non-blocking)
        saveScoreSnapshot(ctx.user.id).catch(() => {});
        // Score milestone detection — check if composite crossed a threshold for the first time
        const MILESTONES = [500, 505, 510, 515, 520];
        let scoreMilestone: number | null = null;
        try {
          const examDate = await getExamDate(ctx.user.id);
          const prediction = await getScorePrediction(ctx.user.id, examDate);
          if (prediction?.hasEnoughData) {
            const history = await getScoreHistory(ctx.user.id);
            const prevComposites = history.filter(h => !h.sectionName).map(h => h.composite);
            const prevMax = prevComposites.length > 1 ? Math.max(...prevComposites.slice(0, -1)) : 0;
            const newComposite = prediction.composite;
            for (const m of MILESTONES) {
              if (newComposite >= m && prevMax < m) {
                scoreMilestone = m;
                break;
              }
            }
          }
        } catch { /* non-critical */ }
        // Weak-area drop detection
        const topicAccuracy = await getTopicAccuracyForUser(ctx.user.id, input.topicId);
        const weakAreaAlert = topicAccuracy && topicAccuracy.accuracy < 50 && topicAccuracy.totalAttempts >= 2
          ? { topicName: topicAccuracy.topicName, accuracy: topicAccuracy.accuracy }
          : null;
        return {
          score,
          passed,
          xpGain: result?.xpEarned || baseXp,
          combo: result?.combo || 0,
          multiplier: result?.multiplier || 1,
          correctCount: correct,
          perAnswerXp,
          completionXp,
          newBadges,
          weakAreaAlert,
          scoreMilestone,
        };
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
    weeklyLeaderboard: publicProcedure.query(async () => {
      return getWeeklyLeaderboard(20);
    }),
    friendsLeaderboard: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) return [];
      return getFriendsLeaderboardWithMutual(me.id);
    }),
    searchUsers: publicProcedure
      .input(z.object({ query: z.string().min(1).max(64) }))
      .query(async ({ input }) => {
        return searchUsers(input.query);
      }),
    myBadges: protectedProcedure.query(async ({ ctx }) => {
      return getUserBadges(ctx.user.id);
    }),
    allBadges: publicProcedure.query(async () => {
      return getAllBadges();
    }),
    stats: protectedProcedure.query(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      const examId = user ? getExamIdForStudyGoal(user.studyGoal) : undefined;
      const dueCount = user ? await getDueCount(user.id, examId) : 0;
      const streakRecovery = user ? await getStreakRecoveryStatus(user.id) : null;
      return {
        xp: user?.xp || 0,
        level: user?.level || 1,
        streakDays: user?.streakDays || 0,
        weeklyXp: user?.weeklyXp || 0,
        comboCount: user?.comboCount || 0,
        xpToNextLevel: 200 - ((user?.xp || 0) % 200),
        xpProgress: ((user?.xp || 0) % 200) / 200,
         dueCount,
        streakRecovery,
        lastStudiedAt: user?.lastStudiedAt ?? null,
      };
    }),
    weakTopics: protectedProcedure.query(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) return [];
      return getWeakTopics(user.id, 5);
    }),
    feynmanLeaderboard: publicProcedure.query(async () => {
      return getFeynmanLeaderboard(50);
    }),
  }),

  // ─── Daily Challenge ─────────────────────────────────────────────────────────
  dailyChallenge: router({
    today: protectedProcedure.query(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) return null;
      const examId = getExamIdForStudyGoal(user.studyGoal);
      const topic = await getDailyChallengeTopic(examId);
      if (!topic) return null;
      const today = new Date().toISOString().split("T")[0];
      const attempt = await getDailyChallengeAttempt(user.id, today);
      return {
        topic,
        alreadyCompleted: !!attempt,
        score: attempt?.score || null,
        xpEarned: attempt?.xpEarned || null,
      };
    }),
    questions: protectedProcedure.query(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) return [];
      const examId = getExamIdForStudyGoal(user.studyGoal);
      const topic = await getDailyChallengeTopic(examId);
      if (!topic) return [];
      const allQuestions = await getQuizQuestionsByTopic(topic.id);
      // Pick 10 random questions
      const shuffled = allQuestions.sort(() => Math.random() - 0.5).slice(0, 10);
      return shuffled;
    }),
    submit: protectedProcedure
      .input(z.object({
        answers: z.array(z.object({ questionId: z.number(), selected: z.string(), correct: z.boolean() })),
      }))
      .mutation(async ({ input, ctx }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user) throw new Error("User not found");
        const examId = getExamIdForStudyGoal(user.studyGoal);
        const topic = await getDailyChallengeTopic(examId);
        if (!topic) throw new Error("No daily challenge topic");
        const today = new Date().toISOString().split("T")[0];
        const existing = await getDailyChallengeAttempt(user.id, today);
        if (existing) return { alreadyCompleted: true, score: existing.score, xpEarned: existing.xpEarned };
        const correct = input.answers.filter((a) => a.correct).length;
        const score = Math.round((correct / input.answers.length) * 100);
        // Daily challenge bonus: 1.5x XP multiplier
        const baseXp = 50 + Math.round(score * 1.0);
        const xpEarned = Math.round(baseXp * 1.5);
        await saveDailyChallengeAttempt(user.id, today, topic.id, score, xpEarned, input.answers);
        const result = await addXPWithCombo(user.id, xpEarned, score >= 80);
        await updateStreakWithFreeze(user.id);
        await checkAndAwardBadges(user.id);
        // Check daily challenge streak and award badge at 7 consecutive days
        const dcStreak = await getDailyChallengeStreak(user.id);
        let badgeEarned: string | null = null;
        if (dcStreak >= 7) {
          await awardBadge(user.id, "daily-devotion");
          badgeEarned = "daily-devotion";
        }
        return {
          alreadyCompleted: false,
          score,
          xpEarned: result?.xpEarned || xpEarned,
          combo: result?.combo || 0,
          multiplier: result?.multiplier || 1,
          dailyChallengeStreak: dcStreak,
          badgeEarned,
        };
      }),
    // Returns random custom deck cards for class-track Daily Challenge
    deckCards: protectedProcedure.query(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) return [];
      const decks = await getCustomDecks(user.id);
      if (decks.length === 0) return [];
      const allCards = (await Promise.all(
        decks.map((deck) => getCustomDeckWithCards(user.id, deck.id).then((d) => d?.cards ?? []))
      )).flat();
      if (allCards.length === 0) return [];
      const shuffled = allCards.sort(() => Math.random() - 0.5).slice(0, 10);
      return shuffled.map((c) => ({ id: c.id, front: c.front, back: c.back, deckId: c.deckId }));
    }),
  }),
  // ─── Boss Battlee ─────────────────────────────────────────────────────────────
  bossBattle: router({
    status: protectedProcedure.input(z.object({ subjectId: z.number() })).query(async ({ input, ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) return null;
      const attempt = await getBossBattleAttempt(user.id, input.subjectId);
      return {
        attempted: !!attempt,
        passed: attempt?.passed || false,
        score: attempt?.score || null,
        xpEarned: attempt?.xpEarned || null,
      };
    }),
    questions: protectedProcedure.input(z.object({ subjectId: z.number() })).query(async ({ input }) => {
      // Get all topics for this subject and pull questions from each
      const subjectTopics = await (async () => {
        const { getDb } = await import("./db");
        const { topics } = await import("../drizzle/schema");
        const { eq, asc } = await import("drizzle-orm");
        const db = await getDb();
        if (!db) return [];
        return db.select().from(topics).where(eq(topics.subjectId, input.subjectId)).orderBy(asc(topics.sortOrder));
      })();
      if (subjectTopics.length === 0) return [];
      // Pull up to 5 questions per topic, shuffle, take 30
      const allQuestions = (await Promise.all(subjectTopics.map((t) => getQuizQuestionsByTopic(t.id)))).flat();
      return allQuestions.sort(() => Math.random() - 0.5).slice(0, 30);
    }),
    submit: protectedProcedure
      .input(z.object({
        subjectId: z.number(),
        answers: z.array(z.object({ questionId: z.number(), selected: z.string(), correct: z.boolean() })),
      }))
      .mutation(async ({ input, ctx }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user) throw new Error("User not found");
        const correct = input.answers.filter((a) => a.correct).length;
        const score = Math.round((correct / input.answers.length) * 100);
        const passed = score >= 70; // Boss battle threshold is 70%
        const xpEarned = passed ? 400 + Math.round(score * 2) : 80;
        await saveBossBattleAttempt(user.id, input.subjectId, score, passed, xpEarned, input.answers);
        const result = await addXPWithCombo(user.id, xpEarned, passed);
        await updateStreakWithFreeze(user.id);
        await checkAndAwardBadges(user.id);
        if (passed) await awardBadge(user.id, "boss-slayer");
        return {
          score,
          passed,
          xpEarned: result?.xpEarned || xpEarned,
          combo: result?.combo || 0,
          multiplier: result?.multiplier || 1,
        };
      }),
  }),

  // ─── AI Chat (with weak-topic awareness) ─────────────────────────────────────
  chat: router({
    history: protectedProcedure.query(async ({ ctx }) => {
      return getChatHistory(ctx.user.id);
    }),
    send: protectedProcedure
      .input(z.object({ message: z.string().min(1).max(2000) }))
      .mutation(async ({ input, ctx }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        await saveChatMessage(ctx.user.id, "user", input.message);
        const history = await getChatHistory(ctx.user.id, 20);
        const messages = history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

        // Build weak-topic context for the AI
        let weakTopicContext = "";
        if (user) {
          const weakTopics = await getWeakTopics(user.id, 5);
          if (weakTopics.length > 0) {
            const topicList = weakTopics.map((t, i) => `${i + 1}. **${t.topicName}** — avg score ${Math.round(t.avgScore)}% (${t.attempts} attempt${t.attempts !== 1 ? "s" : ""})`).join("\n");
            weakTopicContext = `\n\nThis student's weak topics (low quiz scores):\n${topicList}\n\nProactively mention these topics when relevant, and suggest reviewing them.`;
          }
        }

        const response = await invokeLLM({
          messages: [
            {
              role: "system",
              content: `You are Medola AI, a knowledgeable and encouraging medical education assistant. You help medical students master content for USMLE Step 1, Step 2, COMLEX, and shelf exams.

Your role:
- Answer medical questions clearly and accurately with high-yield focus
- Use mnemonics and memory tricks when helpful
- Break down complex concepts into digestible explanations
- Encourage the student and celebrate their progress
- When explaining pathophysiology, use the "mechanism → clinical presentation → diagnosis → treatment" framework
- Keep responses concise but complete — aim for 150-300 words unless a longer explanation is truly needed
- Use bold text for key terms and concepts

Always be accurate — this is medical education content.${weakTopicContext}`,
            },
            ...messages,
          ],
        });
        const rawContent = response.choices[0]?.message?.content;
        const assistantMessage = typeof rawContent === "string" ? rawContent : "I'm sorry, I couldn't generate a response. Please try again.";
        await saveChatMessage(ctx.user.id, "assistant", assistantMessage);
        // Award 5 XP for using the AI tutor
        if (user) await addXPWithCombo(user.id, 5, true);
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
          if ("text" in result) transcription = result.text;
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
  // ─── Study Battles ────────────────────────────────────────────────────────────
  battles: router({
    // Create a new battle room (challenger picks topic + wager)
    create: protectedProcedure
      .input(z.object({ topicId: z.number(), xpWager: z.number().min(10).max(500) }))
      .mutation(async ({ input, ctx }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user) throw new Error("User not found");
        if (user.xp < input.xpWager) throw new Error("Not enough XP to wager");
        // Pick 10 random questions from the topic
        const questions = await getQuizQuestionsByTopic(input.topicId);
        if (questions.length < 5) throw new Error("Topic needs at least 5 questions for a battle");
        const shuffled = [...questions].sort(() => Math.random() - 0.5).slice(0, Math.min(10, questions.length));
        const questionIds = shuffled.map((q) => q.id);
        // Generate a short invite code
        const code = Math.random().toString(36).substring(2, 8).toUpperCase();
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 min
        const battle = await createBattleRoom(user.id, input.topicId, input.xpWager, questionIds, code, expiresAt);
        return { battleId: battle.id, code, expiresAt };
      }),

    // Join a battle by code
    join: protectedProcedure
      .input(z.object({ code: z.string() }))
      .mutation(async ({ input, ctx }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user) throw new Error("User not found");
        const battle = await getBattleRoomByCode(input.code.toUpperCase());
        if (!battle) throw new Error("Battle not found");
        if (battle.status !== "waiting") throw new Error("Battle is no longer open");
        if (battle.challengerId === user.id) throw new Error("You cannot join your own battle");
        if (battle.expiresAt < new Date()) throw new Error("Battle invite has expired");
        if (user.xp < battle.xpWager) throw new Error("Not enough XP to join this battle");
        await joinBattleRoom(battle.id, user.id);
        // Notify the challenger that someone joined their battle
        try {
          const topic = await getTopicById(battle.topicId);
          await notifyOwner({
            title: "⚔️ Battle Challenge Accepted!",
            content: `${user.name ?? "A student"} accepted your battle challenge on "${topic?.name ?? "Unknown Topic"}" — ${battle.xpWager} XP is on the line! Head to Battles to play now.`,
          });
        } catch {
          // Non-critical — don't fail the join if notification fails
        }
        return { battleId: battle.id, topicId: battle.topicId, xpWager: battle.xpWager };
      }),

    // Get battle state (used for polling)
    get: protectedProcedure
      .input(z.object({ battleId: z.number() }))
      .query(async ({ input, ctx }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user) return null;
        const battle = await getBattleRoom(input.battleId);
        if (!battle) return null;
        if (battle.challengerId !== user.id && battle.challengedId !== user.id) return null;
        // Get answers for both players
        const answers = await getBattleAnswers(input.battleId);
        const myAnswers = answers.filter((a) => a.userId === user.id);
        const opponentAnswers = answers.filter((a) => a.userId !== user.id);
        const topic = await getTopicById(battle.topicId);
        return {
          ...battle,
          topicName: topic?.name ?? "Unknown",
          myAnswerCount: myAnswers.length,
          opponentAnswerCount: opponentAnswers.length,
          myScore: myAnswers.length > 0 ? Math.round((myAnswers.filter((a) => a.correct).length / myAnswers.length) * 100) : null,
          isChallenger: battle.challengerId === user.id,
        };
      }),

    // Get questions for a battle
    questions: protectedProcedure
      .input(z.object({ battleId: z.number() }))
      .query(async ({ input, ctx }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user) return [];
        const battle = await getBattleRoom(input.battleId);
        if (!battle) return [];
        if (battle.challengerId !== user.id && battle.challengedId !== user.id) return [];
        if (!battle.questionIds || battle.questionIds.length === 0) return [];
        // Return questions in the fixed order for this battle
        const allQ = await getQuizQuestionsByTopic(battle.topicId);
        const qMap = new Map(allQ.map((q) => [q.id, q]));
        return battle.questionIds.map((id) => qMap.get(id)).filter(Boolean) as typeof allQ;
      }),

    // Submit a single answer
    answer: protectedProcedure
      .input(z.object({ battleId: z.number(), questionId: z.number(), selected: z.string() }))
      .mutation(async ({ input, ctx }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user) throw new Error("User not found");
        const battle = await getBattleRoom(input.battleId);
        if (!battle || battle.status !== "active") throw new Error("Battle not active");
        if (battle.challengerId !== user.id && battle.challengedId !== user.id) throw new Error("Not a participant");
        // Check if already answered this question
        const existing = await getBattleAnswers(input.battleId);
        const alreadyAnswered = existing.some((a) => a.userId === user.id && a.questionId === input.questionId);
        if (alreadyAnswered) return { ok: true };
        // Verify correctness
        const allQ = await getQuizQuestionsByTopic(battle.topicId);
        const question = allQ.find((q) => q.id === input.questionId);
        const correct = question ? question.correctOption === input.selected : false;
        await saveBattleAnswer(input.battleId, user.id, input.questionId, input.selected, correct);
        // Check if both players have finished
        const updatedAnswers = await getBattleAnswers(input.battleId);
        const totalQ = battle.questionIds?.length ?? 10;
        const challengerAnswers = updatedAnswers.filter((a) => a.userId === battle.challengerId);
        const challengedAnswers = updatedAnswers.filter((a) => a.userId === (battle.challengedId ?? -1));
        if (challengerAnswers.length >= totalQ && challengedAnswers.length >= totalQ) {
          // Both done — finalize
          const cScore = Math.round((challengerAnswers.filter((a) => a.correct).length / totalQ) * 100);
          const dScore = Math.round((challengedAnswers.filter((a) => a.correct).length / totalQ) * 100);
          const winnerId = cScore > dScore ? battle.challengerId : cScore < dScore ? battle.challengedId! : null;
          const xpTransfer = battle.xpWager;
          await finalizeBattle(battle.id, cScore, dScore, winnerId, xpTransfer);
          // Transfer XP
          if (winnerId) {
            const loserId = winnerId === battle.challengerId ? battle.challengedId! : battle.challengerId;
            await updateUserXP(winnerId, xpTransfer);
            await updateUserXP(loserId, -Math.min(xpTransfer, 0)); // don't go negative — handled in db
          }
        }
        return { ok: true, correct };
      }),

    // Open battles (waiting for opponent)
    openBattles: protectedProcedure.query(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) return [];
      return getOpenBattles(user.id);
    }),

    // My battle history
    myBattles: protectedProcedure.query(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) return [];
      return getUserBattles(user.id);
    }),
    // Create an async challenge (opponent has 24h to complete)
    createAsync: protectedProcedure
      .input(z.object({ topicId: z.number(), xpWager: z.number().min(0).max(500), opponentUsername: z.string().optional() }))
      .mutation(async ({ input, ctx }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user) throw new TRPCError({ code: "UNAUTHORIZED" });
        if (user.xp < input.xpWager) throw new TRPCError({ code: "BAD_REQUEST", message: "Not enough XP" });
        const allQ = await getQuizQuestionsByTopic(input.topicId);
        if (allQ.length < 5) throw new TRPCError({ code: "BAD_REQUEST", message: "Not enough questions for this topic" });
        const shuffled = [...allQ].sort(() => Math.random() - 0.5).slice(0, 10);
        const questionIds = shuffled.map((q) => q.id);
        const code = Math.random().toString(36).substring(2, 8).toUpperCase();
        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h deadline
        const battle = await createBattleRoom(user.id, input.topicId, input.xpWager, questionIds, code, expiresAt);
        // Mark as async
        const db = await (await import("./db")).getDb();
        if (db) {
          const { battleRooms } = await import("../drizzle/schema");
          const { eq } = await import("drizzle-orm");
          await db.update(battleRooms).set({ isAsync: true, asyncDeadline: expiresAt }).where(eq(battleRooms.id, battle.id));
        }
        return { battleId: battle.id, code, expiresAt, shareUrl: `/battles/async/${battle.id}?code=${code}` };
      }),
    // Get pending async challenges for the current user
    pendingAsync: protectedProcedure.query(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) return [];
      const db = await (await import("./db")).getDb();
      if (!db) return [];
      const { battleRooms, users } = await import("../drizzle/schema");
      const { eq, and, or, ne, isNull } = await import("drizzle-orm");
      const rows = await db.select({
        id: battleRooms.id,
        code: battleRooms.code,
        topicId: battleRooms.topicId,
        xpWager: battleRooms.xpWager,
        status: battleRooms.status,
        asyncDeadline: battleRooms.asyncDeadline,
        challengerName: users.name,
        challengerId: battleRooms.challengerId,
        challengedId: battleRooms.challengedId,
      }).from(battleRooms)
        .innerJoin(users, eq(users.id, battleRooms.challengerId))
        .where(and(
          eq(battleRooms.isAsync, true),
          or(
            eq(battleRooms.challengerId, user.id),
            eq(battleRooms.challengedId, user.id)
          )
        ))
        .orderBy((await import("drizzle-orm")).desc(battleRooms.createdAt))
        .limit(20);
      return rows;
    }),
  }),
  admin: router({
    // Get today's daily challenge seed info
    todaySeed: adminProcedure.query(async () => {
      const seed = await getTodaysDailyChallengeSeed();
      if (!seed) return null;
      const { getTopicById, getQuizQuestionsByTopic } = await import("./db");
      const topic = await getTopicById(seed.topicId);
      const allQ = await getQuizQuestionsByTopic(seed.topicId);
      const qMap = new Map(allQ.map((q) => [q.id, q]));
      const questions = seed.questionIds.map((id) => qMap.get(id)).filter(Boolean);
      return { ...seed, topicName: topic?.name ?? "Unknown", questions };
    }),
    // Get recent seeds history
    seedHistory: adminProcedure.query(async () => {
      return getDailyChallengeSeeds(7);
    }),
    // Manually trigger a reseed for today (admin use)
    reseedToday: adminProcedure.mutation(async () => {
      const { dailyChallengeSeeds } = await import("../drizzle/schema");
      const { getDb } = await import("./db");
      const db = await getDb();
      if (db) {
        const today = new Date().toISOString().split("T")[0];
        await db.delete(dailyChallengeSeeds).where(
          (await import("drizzle-orm")).eq(dailyChallengeSeeds.challengeDate, today)
        );
      }
      const result = await seedDailyChallenge();
      return result ?? { topicId: 0, questionIds: [], topicName: "No topics available" };
    }),
    // Get mastery decay logs
    decayLogs: adminProcedure.query(async () => {
      return getMasteryDecayLogs(10);
    }),
    // Manually trigger mastery decay (admin use)
    runDecay: adminProcedure.mutation(async () => {
      return runMasteryDecay();
    }),
    // Update topic description (admin use)
    updateTopicDesc: adminProcedure
      .input(z.object({ topicId: z.number(), description: z.string() }))
      .mutation(async ({ input }) => {
        await updateTopicDescription(input.topicId, input.description);
        return { success: true };
      }),
    // Bulk update topic descriptions (admin use)
    bulkUpdateTopicDescs: adminProcedure
      .input(z.array(z.object({ topicId: z.number(), description: z.string() })))
      .mutation(async ({ input }) => {
        await Promise.all(input.map((item) => updateTopicDescription(item.topicId, item.description)));
        return { updated: input.length };
      }),
  }),
  passages: router({
    // Get all passages for a topic (with completion status)
    list: protectedProcedure
      .input(z.object({ topicId: z.number() }))
      .query(async ({ input, ctx }) => {
        const [topicPassages, completionMap] = await Promise.all([
          getPassagesByTopic(input.topicId),
          getPassageCompletionMap(ctx.user.id, input.topicId),
        ]);
        return topicPassages.map((p) => ({
          ...p,
          completion: completionMap[p.id] ?? null,
        }));
      }),

    // Get a single passage with all its questions
    get: protectedProcedure
      .input(z.object({ passageId: z.number() }))
      .query(async ({ input }) => {
        return getPassageWithQuestions(input.passageId);
      }),

    // Get passage completion counts per topic for a subject (for Boss Battle unlock)
    completionBySubject: protectedProcedure
      .input(z.object({ subjectId: z.number() }))
      .query(async ({ input, ctx }) => {
        return getPassageCompletionCountForSubject(ctx.user.id, input.subjectId);
      }),
    // Get global passage stats for the current user
    stats: protectedProcedure.query(async ({ ctx }) => {
      return getPassageStatsForUser(ctx.user.id);
    }),
    // Submit passage completion and award XP
    complete: protectedProcedure
      .input(
        z.object({
          passageId: z.number(),
          score: z.number(),
          total: z.number(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const baseXP = 10;
        const bonusXP = input.score === input.total ? 5 : 0;
        const xpEarned = baseXP + bonusXP;
        await recordPassageAttempt(
          ctx.user.id,
          input.passageId,
          input.score,
          input.total,
          xpEarned
        );
        await addXPWithCombo(ctx.user.id, xpEarned, true);
        return { xpEarned, perfect: bonusXP > 0 };
      }),
  }),
  studyGroups: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) return [];
      return getMyGroups(me.id);
    }),
    create: protectedProcedure
      .input(z.object({
        name: z.string().min(2).max(64),
        description: z.string().max(256).optional(),
        isPublic: z.boolean().default(false),
        maxMembers: z.number().min(2).max(50).default(10),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new Error("User not found");
        const groupId = await createStudyGroup(me.id, input.name, input.description, input.isPublic, input.maxMembers);
        return { groupId };
      }),
    browse: publicProcedure.query(async () => {
      return browsePublicGroups();
    }),
    generateInvite: protectedProcedure
      .input(z.object({ groupId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const token = await generateInviteToken(input.groupId, me.id);
        if (!token) throw new TRPCError({ code: "FORBIDDEN", message: "Only the group owner can generate an invite link" });
        return { token };
      }),
    joinByToken: protectedProcedure
      .input(z.object({ token: z.string() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const result = await joinByToken(input.token, me.id);
        if (!result.success) {
          if (result.error === "full") throw new TRPCError({ code: "PRECONDITION_FAILED", message: "This group is full" });
          throw new TRPCError({ code: "NOT_FOUND", message: "Invalid invite link" });
        }
        return { groupId: result.groupId };
      }),
    updateSettings: protectedProcedure
      .input(z.object({
        groupId: z.number(),
        isPublic: z.boolean().optional(),
        maxMembers: z.number().min(2).max(50).optional(),
        name: z.string().min(2).max(64).optional(),
        description: z.string().max(256).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const { groupId, ...settings } = input;
        const ok = await updateGroupSettings(groupId, me.id, settings);
        if (!ok) throw new TRPCError({ code: "FORBIDDEN", message: "Only the group owner can update settings" });
        return { success: true };
      }),
    detail: protectedProcedure
      .input(z.object({ groupId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new Error("User not found");
        const isMember = await isGroupMember(input.groupId, me.id);
        if (!isMember) throw new Error("Not a member of this group");
        return getGroupDetail(input.groupId);
      }),
    join: protectedProcedure
      .input(z.object({ groupId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new Error("User not found");
        await addGroupMember(input.groupId, me.id);
        return { success: true };
      }),
    leave: protectedProcedure
      .input(z.object({ groupId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new Error("User not found");
        await removeGroupMember(input.groupId, me.id);
        return { success: true };
      }),
    messages: protectedProcedure
      .input(z.object({ groupId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new Error("User not found");
        const isMember = await isGroupMember(input.groupId, me.id);
        if (!isMember) throw new Error("Not a member of this group");
        return getGroupMessages(input.groupId);
      }),
    sendMessage: protectedProcedure
      .input(z.object({ groupId: z.number(), content: z.string().min(1).max(1000) }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new Error("User not found");
        const isMember = await isGroupMember(input.groupId, me.id);
        if (!isMember) throw new Error("Not a member of this group");
        await sendGroupMessage(input.groupId, me.id, input.content);
        return { success: true };
      }),
    pinAnnouncement: protectedProcedure
      .input(z.object({ groupId: z.number(), message: z.string().min(1).max(500) }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const detail = await getGroupDetail(input.groupId);
        const isOwner = detail?.members?.some((m: any) => m.userId === me.id && m.role === "owner");
        if (!isOwner) throw new TRPCError({ code: "FORBIDDEN", message: "Only the group owner can pin announcements" });
        await pinGroupAnnouncement(input.groupId, input.message);
        return { success: true };
      }),
    unpinAnnouncement: protectedProcedure
      .input(z.object({ groupId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const detail = await getGroupDetail(input.groupId);
        const isOwner = detail?.members?.some((m: any) => m.userId === me.id && m.role === "owner");
        if (!isOwner) throw new TRPCError({ code: "FORBIDDEN", message: "Only the group owner can unpin announcements" });
        await unpinGroupAnnouncement(input.groupId);
        return { success: true };
      }),
    activeSession: protectedProcedure
      .input(z.object({ groupId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return getActiveGroupSession(input.groupId);
      }),
    startSession: protectedProcedure
      .input(z.object({ groupId: z.number(), durationMinutes: z.number().min(5).max(60).default(25) }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const detail = await getGroupDetail(input.groupId);
        const isOwner = detail?.members?.some((m: any) => m.userId === me.id && m.role === "owner");
        if (!isOwner) throw new TRPCError({ code: "FORBIDDEN", message: "Only the group owner can start a session" });
        const sessionId = await startGroupSession(input.groupId, me.id, input.durationMinutes);
        return { sessionId };
      }),
    endSession: protectedProcedure
      .input(z.object({ groupId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const detail = await getGroupDetail(input.groupId);
        const isOwner = detail?.members?.some((m: any) => m.userId === me.id && m.role === "owner");
        if (!isOwner) throw new TRPCError({ code: "FORBIDDEN", message: "Only the group owner can end a session" });
        await endGroupSession(input.groupId);
        return { success: true };
      }),
    sessionHistory: protectedProcedure
      .input(z.object({ groupId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return getGroupSessionHistory(input.groupId);
      }),
    weeklySessionCount: protectedProcedure
      .input(z.object({ groupId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const count = await getWeeklySessionCount(input.groupId);
        return { count };
      }),
    announcementReactions: protectedProcedure
      .input(z.object({ groupId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return getAnnouncementReactions(input.groupId);
      }),
    toggleReaction: protectedProcedure
      .input(z.object({ groupId: z.number(), emoji: z.string().max(8) }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const result = await toggleAnnouncementReaction(input.groupId, me.id, input.emoji);
        return { result };
      }),
    setTopicOfWeek: protectedProcedure
      .input(z.object({ groupId: z.number(), topicId: z.number().nullable() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const ok = await setTopicOfWeek(input.groupId, me.id, input.topicId);
        if (!ok) throw new TRPCError({ code: "FORBIDDEN", message: "Only the group owner can set the topic of the week" });
        return { success: true };
      }),
    // ── Group Challenges ──────────────────────────────────────────────────────
    createChallenge: protectedProcedure
      .input(z.object({ groupId: z.number(), topicId: z.number(), deadlineHours: z.number().min(1).max(168).default(24) }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const detail = await getGroupDetail(input.groupId);
        const isOwner = detail?.members?.some((m: any) => m.userId === me.id && m.role === "owner");
        if (!isOwner) throw new TRPCError({ code: "FORBIDDEN", message: "Only the group owner can create a challenge" });
        // Pick 10 random questions from the topic
        const qs = await getQuestionsByTopic(input.topicId);
        if (qs.length < 5) throw new TRPCError({ code: "BAD_REQUEST", message: "Not enough questions in this topic" });
        const shuffled = qs.sort(() => Math.random() - 0.5).slice(0, Math.min(10, qs.length));
        const questionIds = shuffled.map((q: any) => q.id);
        const challengeId = await createGroupChallenge(input.groupId, input.topicId, me.id, questionIds, input.deadlineHours);
        // Post system message to group chat
        const topic = qs[0] as any;
        await sendGroupMessage(input.groupId, 0, `🏆 **Group Challenge launched!** Topic: ${input.topicId} · ${questionIds.length} questions · ${input.deadlineHours}h deadline. Good luck everyone!`);
        await addGroupXP(input.groupId, me.id, 5, "challenge_created");
        return { challengeId };
      }),
    activeChallenge: protectedProcedure
      .input(z.object({ groupId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const challenge = await getActiveGroupChallenge(input.groupId);
        if (!challenge) return null;
        const submitted = await hasUserSubmittedChallenge(challenge.id, me.id);
        return { ...challenge, submitted };
      }),
    challengeQuestions: protectedProcedure
      .input(z.object({ challengeId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const challenge = await getGroupChallengeById(input.challengeId);
        if (!challenge) throw new TRPCError({ code: "NOT_FOUND" });
        const questionIds = challenge.questionIds as number[];
        const questions = await getQuestionsByIds(questionIds);
        return questions;
      }),
    submitChallenge: protectedProcedure
      .input(z.object({ challengeId: z.number(), answers: z.array(z.number()) }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const challenge = await getGroupChallengeById(input.challengeId);
        if (!challenge) throw new TRPCError({ code: "NOT_FOUND" });
        if (new Date() > challenge.deadline) throw new TRPCError({ code: "BAD_REQUEST", message: "Challenge deadline has passed" });
        const alreadySubmitted = await hasUserSubmittedChallenge(input.challengeId, me.id);
        if (alreadySubmitted) throw new TRPCError({ code: "BAD_REQUEST", message: "Already submitted" });
        const questionIds = challenge.questionIds as number[];
        const questions = await getQuestionsByIds(questionIds);
        let score = 0;
        for (let i = 0; i < questions.length; i++) {
          if (input.answers[i] === (questions[i] as any).correctAnswer) score++;
        }
        await submitGroupChallengeAnswer(input.challengeId, me.id, input.answers, score);
        // Award group XP based on score
        const xpEarned = score * 10;
        const newTotal = await addGroupXP(challenge.groupId, me.id, xpEarned, "challenge_completed");
        // Check milestone
        const milestone = getGroupMilestone(newTotal ?? 0);
        const justHit = milestone.reached.find((m) => (newTotal ?? 0) >= m && (newTotal ?? 0) - xpEarned < m);
        if (justHit) {
          await sendGroupMessage(challenge.groupId, 0, `🎉 **Milestone unlocked!** The group has reached ${justHit} XP! Everyone earns a bonus badge. Keep it up! 🏅`);
        }
        // Post result to chat
        await sendGroupMessage(challenge.groupId, 0, `✅ ${me.name} completed the challenge: ${score}/${questions.length} correct (+${xpEarned} group XP)`);
        return { score, total: questions.length, xpEarned, newGroupTotal: newTotal };
      }),
    challengeResults: protectedProcedure
      .input(z.object({ challengeId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return getGroupChallengeResults(input.challengeId);
      }),
    // ── Group XP Pool ─────────────────────────────────────────────────────────
    groupXP: protectedProcedure
      .input(z.object({ groupId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const totalXp = await getGroupXP(input.groupId);
        const milestone = getGroupMilestone(totalXp);
        return { totalXp, ...milestone, milestones: GROUP_XP_MILESTONES };
      }),
    // ── Group Leaderboard ─────────────────────────────────────────────────────
    groupLeaderboard: protectedProcedure
      .input(z.object({ groupId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return getGroupLeaderboard(input.groupId);
      }),
    // ── Group Study Challenges ────────────────────────────────────────────────
    createStudyChallenge: protectedProcedure
      .input(z.object({
        groupId: z.number(),
        title: z.string().min(3).max(128),
        description: z.string().max(256).optional(),
        targetType: z.enum(["cards", "quizzes", "xp"]),
        targetCount: z.number().min(1).max(1000),
        deadlineHours: z.number().min(1).max(168).default(24),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const deadline = new Date(Date.now() + input.deadlineHours * 3600 * 1000);
        return createGroupStudyChallenge(
          input.groupId, me.id, input.title, input.description,
          input.targetType, input.targetCount, deadline
        );
      }),
    listStudyChallenges: protectedProcedure
      .input(z.object({ groupId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return getGroupStudyChallenges(input.groupId);
      }),
    challengeProgress: protectedProcedure
      .input(z.object({ challengeId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return getGroupChallengeProgress(input.challengeId);
      }),
    // ── Weekly Recap ──────────────────────────────────────────────────────────
    triggerWeeklyRecap: protectedProcedure
      .mutation(async ({ ctx }) => {
        // Admin only
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        await postWeeklyRecapToAllGroups();
        return { success: true };
      }),
  }),
  social: router({
    activityFeed: publicProcedure
      .input(z.object({ userId: z.number() }))
      .query(async ({ input }) => {
        return getUserActivityFeed(input.userId);
      }),
    followSuggestions: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) return [];
      return getFollowSuggestions(me.id);
    }),
  }),
  // ── Passage Ratings ────────────────────────────────────────────────────────
  passageRatings: router({
    rate: protectedProcedure
      .input(z.object({ passageId: z.number(), rating: z.enum(["easy", "medium", "hard"]) }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        await upsertPassageRating(me.id, input.passageId, input.rating);
        return { success: true };
      }),
    counts: publicProcedure
      .input(z.object({ passageId: z.number() }))
      .query(async ({ input }) => getPassageRatingCounts(input.passageId)),
    myRating: protectedProcedure
      .input(z.object({ passageId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) return null;
        return getUserPassageRating(me.id, input.passageId);
      }),
    batchCounts: publicProcedure
      .input(z.object({ passageIds: z.array(z.number()) }))
      .query(async ({ input }) => {
        const results: Record<number, { easy: number; medium: number; hard: number }> = {};
        for (const id of input.passageIds) {
          results[id] = await getPassageRatingCounts(id);
        }
        return results;
      }),
  }),
  // ── Bookmarks ───────────────────────────────────────────────────────────────
  bookmarks: router({
    toggle: protectedProcedure
      .input(z.object({ type: z.enum(["flashcard", "question"]), itemId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return toggleBookmark(me.id, input.type, input.itemId);
      }),
    check: protectedProcedure
      .input(z.object({ type: z.enum(["flashcard", "question"]), itemId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) return false;
        return isBookmarked(me.id, input.type, input.itemId);
      }),
    list: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getUserBookmarks(me.id);
    }),
  }),
  // ── Flashcard Notes ─────────────────────────────────────────────────────────
  flashcardNotes: router({
    upsert: protectedProcedure
      .input(z.object({ flashcardId: z.number(), note: z.string().max(2000) }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        await upsertFlashcardNote(me.id, input.flashcardId, input.note);
        return { success: true };
      }),
    get: protectedProcedure
      .input(z.object({ flashcardId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) return null;
        return getFlashcardNote(me.id, input.flashcardId);
      }),
    delete: protectedProcedure
      .input(z.object({ flashcardId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        await deleteFlashcardNote(me.id, input.flashcardId);
        return { success: true };
      }),
    listAll: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getUserFlashcardNotes(me.id);
    }),
  }),
  // ── Endorsements ────────────────────────────────────────────────────────────
  endorsements: router({
    toggle: protectedProcedure
      .input(z.object({ toUserId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        if (me.id === input.toUserId) throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot endorse yourself" });
        return toggleEndorsement(me.id, input.toUserId);
      }),
    count: publicProcedure
      .input(z.object({ userId: z.number() }))
      .query(async ({ input }) => getEndorsementCount(input.userId)),
    hasEndorsed: protectedProcedure
      .input(z.object({ toUserId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) return false;
        return hasEndorsed(me.id, input.toUserId);
      }),
  }),
  // ── Profile Views ────────────────────────────────────────────────────────────
  profile: router({
    recordView: publicProcedure
      .input(z.object({ userId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        // Don't count self-views
        if (ctx.user) {
          const me = await getUserByOpenId(ctx.user.openId);
          if (me?.id === input.userId) return { success: true };
        }
        await incrementProfileViews(input.userId);
        return { success: true };
      }),
    updateBio: protectedProcedure
      .input(z.object({ bio: z.string().max(300).nullable() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        await updateUserBio(me.id, input.bio);
        return { success: true };
      }),
    touchActive: protectedProcedure.mutation(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) return;
      await touchLastActive(me.id);
      return { success: true };
    }),
  }),
  // ── Boss Battle Global Leaderboard ──────────────────────────────────────────
  bossBattleLeaderboard: router({
    bySubject: publicProcedure
      .input(z.object({ subjectId: z.number() }))
      .query(async ({ input }) => getBossBattleLeaderboard(input.subjectId)),
    global: publicProcedure.query(async () => getGlobalBossBattleLeaderboard()),
    record: protectedProcedure
      .input(z.object({ subjectId: z.number(), score: z.number(), total: z.number(), timeTakenSeconds: z.number().optional() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        await recordBossBattleScore(me.id, input.subjectId, input.score, input.total, input.timeTakenSeconds);
        return { success: true };
      }),
  }),
  // ── Group Challenge History & Rematch ───────────────────────────────────────
  groupChallengeHistory: router({
    list: protectedProcedure
      .input(z.object({ groupId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return getGroupChallengeHistory(input.groupId);
      }),
    rematch: protectedProcedure
      .input(z.object({ challengeId: z.number(), deadlineHours: z.number().default(24) }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const original = await getGroupChallengeById(input.challengeId);
        if (!original) throw new TRPCError({ code: "NOT_FOUND" });
        const newChallenge = await createGroupChallenge(
          original.groupId, original.topicId, me.id,
          original.questionIds as number[], input.deadlineHours
        );
        // Notify group members
        await sendGroupMessage(original.groupId, 0, `🔁 **Rematch challenge!** ${me.name} re-launched the "${original.topicId}" challenge. Deadline: ${input.deadlineHours}h from now. Go! 🏆`);
        return newChallenge;
      }),
  }),
  // ── Groups Leaderboard ───────────────────────────────────────────────────────
  groupsLeaderboard: router({
    list: publicProcedure.query(async () => getGroupsLeaderboard()),
  }),
  // ── Weak Topic Digest ────────────────────────────────────────────────────────
  weakTopicDigest: router({
    get: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getWeakTopicsForDigest(me.id, 3);
    }),
  }),
  // ── Time-based Badges ────────────────────────────────────────────────────────
  timeBadges: router({
    check: protectedProcedure.mutation(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) return;
      await checkTimeBasedBadges(me.id);
      await touchLastActive(me.id);
      return { success: true };
    }),
  }),
  // ── Leaderboard with activity ────────────────────────────────────────────────
  leaderboardActivity: router({
    list: publicProcedure.query(async () => getLeaderboardWithActivity()),
  }),
  // ── Admin Bulk Question Editor ───────────────────────────────────────────────
  adminQuestions: router({
    list: protectedProcedure
      .input(z.object({ topicId: z.number().optional(), search: z.string().optional(), limit: z.number().default(50), offset: z.number().default(0) }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        return getQuestionsForAdmin(input.topicId, input.search, input.limit, input.offset);
      }),
    update: protectedProcedure
      .input(z.object({
        id: z.number(),
        question: z.string().min(1).optional(),
        optionA: z.string().optional(),
        optionB: z.string().optional(),
        optionC: z.string().optional(),
        optionD: z.string().optional(),
        correctOption: z.enum(["A", "B", "C", "D"]).optional(),
        explanation: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        const { id, ...data } = input;
        await updateQuestion(id, data);
        return { success: true };
      }),
    delete: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        await deleteQuestion(input.id);
        return { success: true };
      }),
    addQuestion: protectedProcedure
      .input(z.object({
        topicId: z.number(),
        question: z.string().min(1),
        optionA: z.string().min(1),
        optionB: z.string().min(1),
        optionC: z.string().min(1),
        optionD: z.string().min(1),
        correctOption: z.enum(["A", "B", "C", "D"]),
        explanation: z.string().optional(),
        difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        return createQuestion(input);
      }),
    listFlashcards: protectedProcedure
      .input(z.object({ topicId: z.number().optional(), search: z.string().optional(), limit: z.number().default(50), offset: z.number().default(0) }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        return getFlashcardsForAdmin(input.topicId, input.search, input.limit, input.offset);
      }),
    addFlashcard: protectedProcedure
      .input(z.object({
        topicId: z.number(),
        front: z.string().min(1),
        back: z.string().min(1),
        hint: z.string().optional(),
        frontImageUrl: z.string().optional(),
        backImageUrl: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        return createFlashcard(input);
      }),
    updateFlashcard: protectedProcedure
      .input(z.object({
        id: z.number(),
        front: z.string().optional(),
        back: z.string().optional(),
        hint: z.string().optional(),
        frontImageUrl: z.string().optional(),
        backImageUrl: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        const { id, ...data } = input;
        await updateFlashcard(id, data);
        return { success: true };
      }),
    deleteFlashcard: protectedProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        await deleteFlashcard(input.id);
        return { success: true };
      }),
    importCSV: protectedProcedure
      .input(z.object({
        rows: z.array(z.object({
          type: z.enum(["question", "flashcard"]),
          topicId: z.number(),
          question: z.string().optional(),
          optionA: z.string().optional(),
          optionB: z.string().optional(),
          optionC: z.string().optional(),
          optionD: z.string().optional(),
          correctOption: z.enum(["A", "B", "C", "D"]).optional(),
          explanation: z.string().optional(),
          difficulty: z.enum(["easy", "medium", "hard"]).optional(),
          front: z.string().optional(),
          back: z.string().optional(),
          hint: z.string().optional(),
        }))
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        return bulkImportFromCSV(input.rows);
      }),
    autoTagDifficulty: protectedProcedure
      .input(z.object({ topicId: z.number().optional() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        const questions = await getQuestionsForAdmin(input.topicId, undefined, 200, 0);
        let tagged = 0;
        for (const q of questions) {
          const prompt = `You are an MCAT/USMLE question difficulty classifier. Classify the following question as exactly one of: easy, medium, hard. Return ONLY valid JSON: {"difficulty": "easy" | "medium" | "hard"}\n\nQuestion: ${q.question}\nOptions: A) ${q.optionA} B) ${q.optionB} C) ${q.optionC} D) ${q.optionD}\nCorrect: ${q.correctOption}\nExplanation: ${q.explanation ?? ""}\n\nCriteria: easy = recall/definition, medium = application/analysis, hard = multi-step reasoning/synthesis`;
          try {
            const response = await invokeLLM({
              messages: [{ role: "user", content: prompt }],
              response_format: { type: "json_object" },
            });
            const raw = response.choices?.[0]?.message?.content;
            if (typeof raw === "string") {
              const parsed = JSON.parse(raw) as { difficulty: "easy" | "medium" | "hard" };
              if (["easy", "medium", "hard"].includes(parsed.difficulty)) {
                await updateQuestion(q.id, { difficulty: parsed.difficulty });
                tagged++;
              }
            }
          } catch { /* skip on LLM error */ }
        }
        return { tagged, total: questions.length };
      }),
  }),
  // ── Social Feed ───────────────────────────────────────────────────────────────
  feed: router({
    list: protectedProcedure
      .input(z.object({ limit: z.number().default(30) }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const activities = await getSocialFeed(me.id, input.limit);
        const activityIds = activities.map(a => a.id);
        const kudosMap = await getKudosForActivities(activityIds, me.id);
        return activities.map(a => ({ ...a, kudos: kudosMap[a.id] ?? { fire: 0, strong: 0, brain: 0, myReaction: null } }));
      }),
    giveKudo: protectedProcedure
      .input(z.object({ activityId: z.number(), reaction: z.enum(["fire", "strong", "brain"]) }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return giveKudo(input.activityId, me.id, input.reaction);
      }),
  }),

  // ── Topic Segment Leaderboard ─────────────────────────────────────────────
  segments: router({
    leaderboard: publicProcedure
      .input(z.object({ topicId: z.number(), limit: z.number().default(10) }))
      .query(async ({ input }) => getTopicSegmentLeaderboard(input.topicId, input.limit)),
  }),

  // ── Subject Mastery Crowns ────────────────────────────────────────────────
  crowns: router({
    mine: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getUserMasteryCrowns(me.id);
    }),
    forUser: publicProcedure
      .input(z.object({ userId: z.number() }))
      .query(async ({ input }) => getUserMasteryCrowns(input.userId)),
  }),

  // ── Question Quality Ratings ──────────────────────────────────────────────
  questionRatings: router({
    rate: protectedProcedure
      .input(z.object({ questionId: z.number(), rating: z.enum(["up", "down"]) }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return rateQuestion(me.id, input.questionId, input.rating);
      }),
    summary: publicProcedure
      .input(z.object({ questionId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = ctx.user ? await getUserByOpenId(ctx.user.openId) : null;
        return getQuestionRatingSummary(input.questionId, me?.id);
      }),
  }),

  // ── Community Question Submissions ────────────────────────────────────────
  communityQuestions: router({
    submit: protectedProcedure
      .input(z.object({
        topicId: z.number(),
        question: z.string().min(10),
        optionA: z.string().min(1),
        optionB: z.string().min(1),
        optionC: z.string().min(1),
        optionD: z.string().min(1),
        correctOption: z.enum(["A", "B", "C", "D"]),
        explanation: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const id = await submitCommunityQuestion({ submittedBy: me.id, ...input });
        return { id };
      }),
    list: publicProcedure
      .input(z.object({
        topicId: z.number().optional(),
        status: z.enum(["pending", "approved", "rejected"]).default("pending"),
      }))
      .query(async ({ input }) => getCommunityQuestions(input.topicId, input.status)),
    vote: protectedProcedure
      .input(z.object({ questionId: z.number(), vote: z.enum(["up", "down"]) }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        await voteCommunityQuestion(me.id, input.questionId, input.vote);
        return { success: true };
      }),
    review: protectedProcedure
      .input(z.object({ questionId: z.number(), action: z.enum(["approve", "reject"]) }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        await reviewCommunityQuestion(input.questionId, input.action);
        return { success: true };
      }),
    mySubmissions: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getMyCommunitySubmissions(me.id);
    }),
    adminList: protectedProcedure
      .input(z.object({ status: z.enum(["pending", "approved", "rejected"]).default("pending") }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        return getCommunityQuestions(undefined, input.status);
      }),
    buildTest: protectedProcedure
      .input(z.object({
        topicIds: z.array(z.number()).min(1),
        count: z.number().min(5).max(60).default(30),
        timed: z.boolean().default(true),
        minutesPerQuestion: z.number().min(0.5).max(5).default(1.5),
      }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const allQuestions: Awaited<ReturnType<typeof getCommunityQuestions>> = [];
        for (const topicId of input.topicIds) {
          const qs = await getCommunityQuestions(topicId, "approved");
          allQuestions.push(...qs);
        }
        const shuffled = allQuestions.sort(() => Math.random() - 0.5);
        const selected = shuffled.slice(0, input.count);
        const timeLimitSeconds = input.timed ? Math.round(input.count * input.minutesPerQuestion * 60) : null;
        return { questions: selected, totalAvailable: allQuestions.length, timeLimitSeconds, timed: input.timed };
      }),
  }),

  // ── Spin-the-Wheel ────────────────────────────────────────────────────────
  spinWheel: router({
    status: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      const status = await getSpinWheelStatus(me.id);
      const randomTopic = await getRandomTopicForSpin();
      return { ...status, randomTopic };
    }),
    getQuestions: protectedProcedure
      .input(z.object({ topicId: z.number() }))
      .query(async ({ input }) => {
        const qs = await getQuizQuestionsByTopic(input.topicId);
        // Pick 5 random questions
        const shuffled = [...qs].sort(() => Math.random() - 0.5).slice(0, 5);
        return shuffled;
      }),
    complete: protectedProcedure
      .input(z.object({ topicId: z.number(), score: z.number(), total: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const xpEarned = input.score * 5 + 25; // 5 XP per correct + 25 bonus
        await recordSpinWheelAttempt(me.id, input.topicId, input.score, input.total, xpEarned);
        await addXPWithCombo(me.id, xpEarned, true);
        await logActivity(me.id, "spin_wheel", { topicId: input.topicId, score: input.score, total: input.total });
        return { xpEarned };
      }),
  }),

  // ── Personal Best per Topic ───────────────────────────────────────────────
  personalBest: router({
    forTopic: protectedProcedure
      .input(z.object({ topicId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return getTopicPersonalBest(me.id, input.topicId);
      }),
  }),

  // ── Two-tier Subject Leaderboard ──────────────────────────────────────────
  subjectLeaderboard: router({
    twoTier: publicProcedure
      .input(z.object({ subjectId: z.number() }))
      .query(async ({ input }) => getSubjectTwoTierLeaderboard(input.subjectId)),
  }),

  // ── SRS Review Queue ─────────────────────────────────────────────────────
  srs: router({
    dueCards: protectedProcedure
      .input(z.object({ limit: z.number().min(1).max(100).optional() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const examId = getExamIdForStudyGoal(me.studyGoal);
        return getDueCardsAll(me.id, input.limit ?? 50, examId);
      }),
    dueCount: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) return 0;
      const examId = getExamIdForStudyGoal(me.studyGoal);
      return getDueCount(me.id, examId);
    }),
    breakStatus: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) return { active: false, endDate: null, daysRemaining: null };
      return getBreakStatus(me.id);
    }),
    startBreak: protectedProcedure
      .input(z.object({ days: z.number().int().min(1).max(30) }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const result = await startBreakMode(me.id, input.days);
        return result;
      }),
    endBreak: protectedProcedure
      .input(z.object({ spreadDays: z.number().int().min(1).max(30).optional() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const redistributed = await endBreakMode(me.id, input.spreadDays ?? 7);
        return { redistributed };
      }),
  }),
  // ── Study Mode (Adaptive Algorithm) ──────────────────────────────────────
  studyMode: router({
    getCards: protectedProcedure
      .input(z.object({ topicId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        // No batchSize cap — load ALL cards like Quizlet
        return getStudySessionCards(me.id, input.topicId);
      }),
    answerCard: protectedProcedure
      .input(z.object({ flashcardId: z.number(), correct: z.boolean() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const result = await updateStudyModeCard(me.id, input.flashcardId, input.correct);
        // Award XP for correct answers
        if (input.correct) {
          await updateUserXP(me.id, 2);
          await updateUserStreak(me.id);
        }
        return result ?? { newStatus: "LEARNING" as const, interval: 1, nextReviewAt: new Date() };
      }),
    // Complete session — award bonus XP for mastery
    completeSession: protectedProcedure
      .input(z.object({
        topicId: z.number(),
        masteredCardIds: z.array(z.number()),
        totalCards: z.number(),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const bonusXp = Math.round(input.masteredCardIds.length * 3);
        if (bonusXp > 0) await updateUserXP(me.id, bonusXp);
        return { success: true, bonusXp };
      }),
    // Grade a Feynman-style explanation in Study Mode (MCAT Prep)
    gradeFeynman: protectedProcedure
      .input(z.object({
        front: z.string(),
        back: z.string(),
        userExplanation: z.string(),
      }))
      .mutation(async ({ input }) => {
        try {
          const aiResult = await invokeLLM({
            messages: [
              {
                role: "system",
                content: `You are grading a student's explanation of a flashcard concept. The flashcard has a front (term) and back (definition). The student must demonstrate they understand the concept — not just recite the definition word-for-word. Grade strictly: if the core meaning is captured, it's correct. If key parts are missing or wrong, it's incorrect. Return JSON only: {"correct": true/false, "feedback": "<brief feedback>"}`
              },
              {
                role: "user",
                content: `Term: ${input.front}\nCorrect definition: ${input.back}\n\nStudent's explanation:\n${input.userExplanation}`
              }
            ],
            response_format: { type: "json_object" }
          });
          const parsed = JSON.parse(aiResult.choices[0].message.content as string);
          return {
            correct: !!parsed.correct,
            feedback: parsed.feedback || (parsed.correct ? "Good explanation!" : "Not quite right."),
          };
        } catch (err) {
          console.error("[studyMode.gradeFeynman] LLM error:", err);
          return { correct: false, feedback: "Could not grade your response. Please try again." };
        }
      }),
  }),
  // ── Streak Recovery ──────────────────────────────────────────────────────
  streakRecovery: router({
    status: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) return null;
      return getStreakRecoveryStatus(me.id);
    }),
    incrementProgress: protectedProcedure.mutation(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return incrementRecoveryProgress(me.id);
    }),
  }),
  // ── Review Heatmap ────────────────────────────────────────────────────────
  reviewHeatmap: router({
    get: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) return [];
      return getReviewHeatmap(me.id);
    }),
  }),
  // ── Push Notifications ────────────────────────────────────────────────────
  pushNotifications: router({
    saveSubscription: protectedProcedure
      .input(z.object({ subscription: z.string().nullable() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        await savePushSubscription(me.id, input.subscription);
        return { success: true };
      }),
    getSubscription: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) return { hasSubscription: false };
      return { hasSubscription: !!me.pushSubscription };
    }),
  }),
  // ── Email Preferences ─────────────────────────────────────────────────────
  emailPrefs: router({
    update: protectedProcedure
      .input(z.object({ optIn: z.boolean() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        await updateEmailOptIn(me.id, input.optIn);
        return { success: true };
      }),
    get: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return { emailOptIn: me.emailOptIn ?? true };
    }),
  }),
  // ── Exam Date ──────────────────────────────────────────────────────────────
  examDate: router({
    get: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) return { examDate: null };
      return { examDate: me.examDate ?? null };
    }),
    set: protectedProcedure
      .input(z.object({ examDate: z.string().nullable() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        await setExamDate(me.id, input.examDate);
        return { success: true };
      }),
  }),
  // ── Weak-Area Diagnostic Engine ─────────────────────────────────────────────
  weakArea: router({
    stats: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getWeakAreaStats(me.id);
    }),
    focusZone: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getFocusZone(me.id);
    }),
    drillQuestions: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getWeakAreaDrillQuestions(me.id, 10);
    }),
  }),
  // ── Score Predictor ───────────────────────────────────────────────────────
  scorePrediction: router({
    get: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      const examDate = await getExamDate(me.id);
      return getScorePrediction(me.id, examDate);
    }),
    history: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getScoreHistory(me.id);
    }),
    sectionDrill: protectedProcedure
      .input(z.object({ section: z.enum(["bb", "cp", "ps", "cars"]) }))
      .query(async ({ input }) => {
        return getSectionDrillQuestions(input.section, 10);
      }),
    submitSectionDrill: protectedProcedure
      .input(z.object({
        section: z.enum(["bb", "cp", "ps", "cars"]),
        score: z.number().min(0).max(100), // 0-100 accuracy %
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        // Convert 0-100 accuracy to 118-132 section score scale
        const sectionScore = Math.round(118 + (input.score / 100) * 14);
        await saveScoreSnapshot(me.id, input.section, sectionScore);
        return { saved: true, sectionScore };
      }),
    confidenceCalibration: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      const examSlug = getExamSlugForStudyGoal(me.studyGoal);
      return getConfidenceCalibrationByTopic(me.id, examSlug);
    }),
  }),
  // ── Shared Decks ──────────────────────────────────────────────────────────
  sharedDecks: router({
    create: protectedProcedure
      .input(z.object({ topicId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const result = await createSharedDeck(me.id, input.topicId);
        if (!result) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        return result;
      }),
    getByToken: publicProcedure
      .input(z.object({ token: z.string() }))
      .query(async ({ input }) => {
        const deck = await getSharedDeckByToken(input.token);
        if (!deck) throw new TRPCError({ code: "NOT_FOUND", message: "Deck not found" });
        return deck;
      }),
    import: protectedProcedure
      .input(z.object({ token: z.string() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const result = await importSharedDeck(me.id, input.token);
        if (!result) throw new TRPCError({ code: "NOT_FOUND", message: "Deck not found" });
        return result;
      }),
    shareToGroup: protectedProcedure
      .input(z.object({ groupId: z.number(), topicId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const result = await shareDeckToGroup(me.id, input.groupId, input.topicId);
        if (!result) throw new TRPCError({ code: "FORBIDDEN", message: "Not a group member or deck creation failed" });
        return result;
      }),
    // ── Marketplace ──────────────────────────────────────────────────────────
    browse: publicProcedure
      .input(z.object({
        examTag: z.string().optional(),
        subjectTag: z.string().optional(),
        sort: z.enum(["top", "newest", "most_cloned"]).default("newest"),
        limit: z.number().min(1).max(50).default(20),
        offset: z.number().min(0).default(0),
      }))
      .query(async ({ input }) => {
        return browseMarketplace(input);
      }),
    clone: protectedProcedure
      .input(z.object({ sharedDeckId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const newDeckId = await cloneSharedDeck(me.id, input.sharedDeckId);
        if (!newDeckId) throw new TRPCError({ code: "NOT_FOUND", message: "Deck not found or not public" });
        return { newDeckId };
      }),
    rate: protectedProcedure
      .input(z.object({
        sharedDeckId: z.number(),
        rating: z.number().int().min(1).max(5),
        reviewText: z.string().max(500).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        await rateSharedDeck(me.id, input.sharedDeckId, input.rating, input.reviewText);
        return { success: true };
      }),
    sampleCards: publicProcedure
      .input(z.object({ sharedDeckId: z.number() }))
      .query(async ({ input }) => {
        return getMarketplaceDeckSampleCards(input.sharedDeckId);
      }),
    deckRatings: publicProcedure
      .input(z.object({ sharedDeckId: z.number() }))
      .query(async ({ input }) => {
        return getMarketplaceDeckRatings(input.sharedDeckId);
      }),
  }),
  // ── Custom Decks ─────────────────────────────────────────────────────────
  customDecks: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      const decks = await getCustomDecks(me.id);
      // Attach per-deck due count and mastery % for the My Decks page
      const enriched = await Promise.all(decks.map(async (deck) => {
        const dueCards = await getDueCustomDeckCards(me.id, deck.id, 200);
        const dueCount = dueCards.length;
        // Mastery = % of cards that have been reviewed at least once (repetitions >= 1)
        const allSrCards = await getDueCustomDeckCards(me.id, deck.id, 9999);
        const reviewedCount = allSrCards.filter((c) => c.repetitions >= 1).length;
        const masteryPct = Number(deck.cardCount) > 0 ? Math.round((reviewedCount / Number(deck.cardCount)) * 100) : 0;
        return { ...deck, dueCount, masteryPct };
      }));
      return enriched;
    }),
    get: protectedProcedure
      .input(z.object({ deckId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const deck = await getCustomDeckWithCards(me.id, input.deckId);
        if (!deck) throw new TRPCError({ code: "NOT_FOUND" });
        return deck;
      }),
    create: protectedProcedure
      .input(z.object({ title: z.string().min(1).max(128), description: z.string().optional() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const id = await createCustomDeck(me.id, input.title, input.description);
        if (!id) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        return { id };
      }),
    update: protectedProcedure
      .input(z.object({ deckId: z.number(), title: z.string().min(1).max(128), description: z.string().optional() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return updateCustomDeck(me.id, input.deckId, input.title, input.description);
      }),
    saveNotes: protectedProcedure
      .input(z.object({ deckId: z.number(), notes: z.string().min(1) }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return saveDeckNotes(me.id, input.deckId, input.notes);
      }),
    delete: protectedProcedure
      .input(z.object({ deckId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return deleteCustomDeck(me.id, input.deckId);
      }),
    addCard: protectedProcedure
      .input(z.object({
        deckId: z.number(),
        front: z.string().min(1),
        back: z.string().min(1),
        frontImageUrl: z.string().optional(),
        backImageUrl: z.string().optional(),
        cardType: z.enum(["basic", "cloze", "matching", "image_occlusion"]).default("basic"),
        matchingPairs: z.array(z.object({ term: z.string().min(1), definition: z.string().min(1) })).optional(),
        occlusionData: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        if (input.cardType === "matching") {
          if (!input.matchingPairs || input.matchingPairs.length < 4) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Matching cards require at least 4 pairs" });
          }
          if (input.matchingPairs.length > 8) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Matching cards allow at most 8 pairs" });
          }
        }
        if (input.cardType === "image_occlusion") {
          if (!input.occlusionData) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Image occlusion cards require occlusionData" });
          }
          // Validate occlusionData is valid JSON with at least one box
          try {
            const parsed = JSON.parse(input.occlusionData);
            if (!parsed.imageUrl || !Array.isArray(parsed.boxes) || parsed.boxes.length === 0) {
              throw new TRPCError({ code: "BAD_REQUEST", message: "occlusionData must have imageUrl and at least one box" });
            }
          } catch (e) {
            if (e instanceof TRPCError) throw e;
            throw new TRPCError({ code: "BAD_REQUEST", message: "occlusionData must be valid JSON" });
          }
        }
        // For matching cards, serialize pairs to JSON and store in back field
        const back = input.cardType === "matching" && input.matchingPairs
          ? JSON.stringify(input.matchingPairs)
          : input.back;
        const id = await addCustomDeckCard(input.deckId, input.front, back, input.frontImageUrl, input.backImageUrl, input.cardType, input.occlusionData);
        if (!id) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        return { id };
      }),
    updateCard: protectedProcedure
      .input(z.object({
        cardId: z.number(),
        front: z.string().min(1),
        back: z.string().min(1),
        frontImageUrl: z.string().optional(),
        backImageUrl: z.string().optional(),
        cardType: z.enum(["basic", "cloze", "matching", "image_occlusion"]).optional(),
        matchingPairs: z.array(z.object({ term: z.string().min(1), definition: z.string().min(1) })).optional(),
        occlusionData: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        if (input.cardType === "matching") {
          if (!input.matchingPairs || input.matchingPairs.length < 4) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Matching cards require at least 4 pairs" });
          }
          if (input.matchingPairs.length > 8) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Matching cards allow at most 8 pairs" });
          }
        }
        if (input.cardType === "image_occlusion") {
          if (!input.occlusionData) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Image occlusion cards require occlusionData" });
          }
          try {
            const parsed = JSON.parse(input.occlusionData);
            if (!parsed.imageUrl || !Array.isArray(parsed.boxes) || parsed.boxes.length === 0) {
              throw new TRPCError({ code: "BAD_REQUEST", message: "occlusionData must have imageUrl and at least one box" });
            }
          } catch (e) {
            if (e instanceof TRPCError) throw e;
            throw new TRPCError({ code: "BAD_REQUEST", message: "occlusionData must be valid JSON" });
          }
        }
        const back = input.cardType === "matching" && input.matchingPairs
          ? JSON.stringify(input.matchingPairs)
          : input.back;
        return updateCustomDeckCard(input.cardId, input.front, back, input.frontImageUrl, input.backImageUrl, input.cardType, input.occlusionData);
      }),
    deleteCard: protectedProcedure
      .input(z.object({ cardId: z.number() }))
      .mutation(async ({ input }) => {
        return deleteCustomDeckCard(input.cardId);
      }),
    uploadImage: protectedProcedure
      .input(z.object({ base64: z.string(), mimeType: z.string().default("image/jpeg"), side: z.enum(["front", "back"]) }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const buffer = Buffer.from(input.base64, "base64");
        const ext = input.mimeType.split("/")[1] || "jpg";
        const key = `custom-deck-images/${me.id}/${Date.now()}-${input.side}.${ext}`;
        const { url } = await storagePut(key, buffer, input.mimeType);
        return { url };
      }),
    reviewCard: protectedProcedure
      .input(z.object({ customDeckCardId: z.number(), quality: z.number().min(0).max(5), confidenceRating: z.number().int().min(1).max(5).optional() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        await updateCustomDeckSRCard(me.id, input.customDeckCardId, input.quality, input.confidenceRating ?? null);
        const correct = input.quality >= 3;
        const baseXp = correct ? 10 : 2;
        const result = await addXPWithCombo(me.id, baseXp, correct);
        await updateStreakWithFreeze(me.id);
        await checkAndAwardBadges(me.id);
        return {
          success: true,
          xpGain: result?.xpEarned || baseXp,
          combo: result?.combo || 0,
          multiplier: result?.multiplier || 1,
          xp: result?.xp || 0,
          level: result?.level || 1,
        };
      }),
    getDueCards: protectedProcedure
      .input(z.object({ deckId: z.number().optional(), limit: z.number().optional() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return getDueCustomDeckCards(me.id, input.deckId, input.limit ?? 50);
      }),
    getDueCount: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getDueCustomDeckCount(me.id);
    }),
    // ── Sharing ──────────────────────────────────────────────────────────────
    share: protectedProcedure
      .input(z.object({
        deckId: z.number(),
        isPublic: z.boolean().default(false),
        subjectTag: z.string().max(64).optional(),
        examTag: z.enum(["mcat", "step1", "step2", "premed", "other"]).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const result = await shareCustomDeck(me.id, input.deckId, input.isPublic, input.subjectTag, input.examTag);
        if (!result) throw new TRPCError({ code: "NOT_FOUND", message: "Deck not found or not owned by you" });
        return result;
      }),
    getSharedByToken: publicProcedure
      .input(z.object({ token: z.string() }))
      .query(async ({ input }) => {
        const deck = await getSharedCustomDeckByToken(input.token);
        if (!deck) throw new TRPCError({ code: "NOT_FOUND", message: "Deck not found" });
        return deck;
      }),
    importByToken: protectedProcedure
      .input(z.object({ token: z.string() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const result = await importSharedCustomDeck(me.id, input.token);
        if (!result) throw new TRPCError({ code: "NOT_FOUND", message: "Deck not found" });
        await addXPWithCombo(me.id, 25, true);
        return result;
      }),
    communityDecks: publicProcedure
      .input(z.object({ limit: z.number().optional() }))
      .query(async ({ input }) => {
        return getPublicCustomDecks(input.limit ?? 20);
      }),
    // Generate MC questions from a deck's cards (for Quiz and Learn modes)
    generateMCForDeck: protectedProcedure
      .input(z.object({ deckId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const deck = await getCustomDeckWithCards(me.id, input.deckId);
        if (!deck) throw new TRPCError({ code: "NOT_FOUND" });
        if (deck.cards.length < 2) throw new TRPCError({ code: "BAD_REQUEST", message: "Need at least 2 cards to generate quiz questions" });
        // Matching and image_occlusion cards cannot be used for MC generation — skip them
        const eligibleCards = deck.cards.filter((c: { front: string; back: string; cardType?: string; occlusionData?: string | null }) =>
          c.cardType !== "matching" && c.cardType !== "image_occlusion"
        );
        if (eligibleCards.length < 2) throw new TRPCError({ code: "BAD_REQUEST", message: "Need at least 2 basic or cloze cards to generate quiz questions" });
        const cardPairs = eligibleCards.map((c: { front: string; back: string }) => ({ front: c.front, back: c.back }));
        const { generateQuizForCards } = await import("./claudeService");
        const quizzes = await generateQuizForCards(cardPairs);
        return quizzes.map((q) => ({
          question: q.question,
          optionA: q.options[0]?.replace(/^A\.\s*/, "") ?? "",
          optionB: q.options[1]?.replace(/^B\.\s*/, "") ?? "",
          optionC: q.options[2]?.replace(/^C\.\s*/, "") ?? "",
          optionD: q.options[3]?.replace(/^D\.\s*/, "") ?? "",
          correctOption: q.correct_answer as "A" | "B" | "C" | "D",
          explanation: q.explanation,
        }));
      }),
    // Save a study session result for stats
    saveResult: protectedProcedure
      .input(z.object({
        deckId: z.number(),
        mode: z.enum(["learn", "flashcards", "quiz", "quiz_exam"]),
        totalCards: z.number(),
        masteredCards: z.number(),
        score: z.number().optional(),
        durationSeconds: z.number().default(0),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const { getDb } = await import("./db");
        const { deckQuizResults } = await import("../drizzle/schema");
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        await db.insert(deckQuizResults).values({
          userId: me.id,
          deckId: input.deckId,
          mode: input.mode,
          totalCards: input.totalCards,
          masteredCards: input.masteredCards,
          score: input.score ?? null,
          durationSeconds: input.durationSeconds,
          completedAt: Date.now(),
        });
        // Award XP for completing a study session
        await addXPWithCombo(me.id, 15, true);
        return { ok: true };
      }),
    // Get per-deck stats
    getDeckStats: protectedProcedure
      .input(z.object({ deckId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const { getDb } = await import("./db");
        const { deckQuizResults, customDeckCards, spacedRepetitionCards } = await import("../drizzle/schema");
        const { eq, and, desc, isNotNull } = await import("drizzle-orm");
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

        // ── Session history ──────────────────────────────────────────────────
        const results = await db.select().from(deckQuizResults)
          .where(and(eq(deckQuizResults.userId, me.id), eq(deckQuizResults.deckId, input.deckId)))
          .orderBy(desc(deckQuizResults.completedAt))
          .limit(50);
        const totalSessions = results.length;
        const quizResults = results.filter((r) => r.mode === "quiz" || r.mode === "quiz_exam");
        const bestScore = quizResults.length > 0 ? Math.max(...quizResults.map((r) => r.score ?? 0)) : null;
        const lastScore = quizResults.length > 0 ? (quizResults[0].score ?? null) : null;
        const avgMastery = totalSessions > 0
          ? Math.round(results.reduce((sum, r) => sum + (r.totalCards > 0 ? r.masteredCards / r.totalCards : 0), 0) / totalSessions * 100)
          : 0;
        const totalTimeMinutes = Math.round(results.reduce((sum, r) => sum + r.durationSeconds, 0) / 60);
        const scoreTrend = quizResults.slice(0, 10).reverse().map((r) => ({ score: r.score ?? 0, completedAt: r.completedAt }));

        // ── Card-level SRS mastery ───────────────────────────────────────────
        const cards = await db.select({ id: customDeckCards.id, front: customDeckCards.front })
          .from(customDeckCards).where(eq(customDeckCards.deckId, input.deckId));
        const totalCards = cards.length;
        const srsRows = await db.select({
          cardId: spacedRepetitionCards.customDeckCardId,
          cardStatus: spacedRepetitionCards.cardStatus,
          easeFactor: spacedRepetitionCards.easeFactor,
          repetitions: spacedRepetitionCards.repetitions,
          lastReviewedAt: spacedRepetitionCards.lastReviewedAt,
        }).from(spacedRepetitionCards)
          .where(and(eq(spacedRepetitionCards.userId, me.id), isNotNull(spacedRepetitionCards.customDeckCardId)));
        const srsMap = new Map(srsRows.filter(r => r.cardId != null).map(r => [r.cardId!, r]));
        let masteredCount = 0, learningCount = 0, newCount = 0;
        const weakCards: { front: string; status: string; easeFactor: number }[] = [];
        for (const card of cards) {
          const srs = srsMap.get(card.id);
          if (!srs || srs.cardStatus === "NEW") { newCount++; }
          else if (srs.cardStatus === "MASTERED") { masteredCount++; }
          else { learningCount++; }
          if (srs && srs.easeFactor < 2.2 && srs.repetitions > 1) {
            weakCards.push({ front: card.front.slice(0, 80), status: srs.cardStatus, easeFactor: srs.easeFactor });
          }
        }
        const weakSpots = weakCards.sort((a, b) => a.easeFactor - b.easeFactor).slice(0, 5);

        // ── Retention rate ───────────────────────────────────────────────────
        const masteredSrs = srsRows.filter(r => r.cardStatus === "MASTERED");
        const retentionRate = masteredCount > 0 ? Math.round((masteredSrs.length / Math.max(masteredCount, 1)) * 100) : null;

        // ── Study velocity ───────────────────────────────────────────────────
        const fourteenDaysAgo = Date.now() - 14 * 86400000;
        const recentSessions14 = results.filter(r => r.completedAt > fourteenDaysAgo);
        const recentMastered = recentSessions14.reduce((sum, r) => sum + r.masteredCards, 0);
        const velocityPerDay = recentSessions14.length > 0 ? Math.round((recentMastered / 14) * 10) / 10 : 0;
        const remainingCards = totalCards - masteredCount;
        const daysToComplete = velocityPerDay > 0 ? Math.ceil(remainingCards / velocityPerDay) : null;

        // ── Predicted score with confidence interval ─────────────────────────
        let predictedScore: number | null = null;
        let predictedLow: number | null = null;
        let predictedHigh: number | null = null;
        if (quizResults.length >= 1) {
          const scores = quizResults.slice(0, 5).map(r => r.score ?? 0);
          const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
          if (scores.length === 1) {
            // With only 1 quiz, predict the same score with a ±10 range
            predictedScore = Math.round(scores[0]);
            predictedLow = Math.max(0, predictedScore - 10);
            predictedHigh = Math.min(100, predictedScore + 10);
          } else {
            const last = scores[0]; const prev = scores[1];
            const delta = last - prev;
            predictedScore = Math.min(100, Math.max(0, Math.round(last + delta * 0.5)));
            const variance = scores.reduce((sum, s) => sum + Math.pow(s - avg, 2), 0) / scores.length;
            const stdDev = Math.sqrt(variance);
            predictedLow = Math.max(0, Math.round(predictedScore - stdDev));
            predictedHigh = Math.min(100, Math.round(predictedScore + stdDev));
          }
        }

        // ── Study consistency heatmap (last 14 days) ─────────────────────────
        const heatmap: { date: string; count: number }[] = [];
        for (let i = 13; i >= 0; i--) {
          const d = new Date(Date.now() - i * 86400000);
          const dateStr = d.toISOString().slice(0, 10);
          const count = results.filter(r => new Date(r.completedAt).toISOString().slice(0, 10) === dateStr).length;
          heatmap.push({ date: dateStr, count });
        }
        const studyDaysLast14 = heatmap.filter(h => h.count > 0).length;

        // ── Composite readiness + letter grade ───────────────────────────────
        const consistencyScore = Math.round((studyDaysLast14 / 14) * 100);
        const composite = Math.round(0.5 * avgMastery + 0.3 * (lastScore ?? 0) + 0.2 * consistencyScore);
        const letterGrade = composite >= 90 ? "A" : composite >= 80 ? "B" : composite >= 70 ? "C" : composite >= 60 ? "D" : "F";

        return {
          totalSessions, bestScore, lastScore, avgMastery, totalTimeMinutes, scoreTrend,
          recentSessions: results.slice(0, 5),
          totalCards, masteredCount, learningCount, newCount,
          weakSpots, retentionRate,
          velocityPerDay, daysToComplete,
          predictedScore, predictedLow, predictedHigh,
          heatmap, studyDaysLast14,
          composite, letterGrade,
        };
      }),
    // Update deck exam metadata (name + date)
    updateExamMeta: protectedProcedure
      .input(z.object({ deckId: z.number(), examName: z.string().max(128).optional(), examDate: z.string().max(10).optional() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const { getDb } = await import("./db");
        const { customDecks: customDecksTable } = await import("../drizzle/schema");
        const { eq, and } = await import("drizzle-orm");
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        await db.update(customDecksTable)
          .set({ examName: input.examName ?? null, examDate: input.examDate ?? null })
          .where(and(eq(customDecksTable.id, input.deckId), eq(customDecksTable.userId, me.id)));
        return { ok: true };
      }),
  }),
  // ── Monthly Wrapped ───────────────────────────────────────────────────────
  wrapped: router({
    generate: protectedProcedure
      .input(z.object({ month: z.string().optional() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return generateMonthlyWrapped(me.id, input.month);
      }),
    get: protectedProcedure
      .input(z.object({ month: z.string().optional() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return getMonthlyWrapped(me.id, input.month);
      }),
  }),
  practiceExams: router({
    listExams: publicProcedure.query(async () => {
      return loadAllExamMeta();
    }),
    getExamData: publicProcedure
      .input(z.object({ examId: z.string() }))
      .query(async ({ input }) => {
        const data = loadExamData(input.examId);
        if (!data) throw new TRPCError({ code: "NOT_FOUND", message: "Exam not found" });
        return data;
      }),
    getAttempt: protectedProcedure
      .input(z.object({ examId: z.string() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return getExamAttempt(me.id, input.examId);
      }),
    getAllAttempts: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getAllExamAttempts(me.id);
    }),
    startExam: protectedProcedure
      .input(z.object({ examId: z.string(), sectionTimeRemaining: z.array(z.number()) }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return startExamAttempt(me.id, input.examId, input.sectionTimeRemaining);
      }),
    saveProgress: protectedProcedure
      .input(z.object({
        examId: z.string(),
        currentSectionIndex: z.number().optional(),
        currentQuestionIndex: z.number().optional(),
        answers: z.record(z.string(), z.string()).optional(),
        flaggedQuestions: z.array(z.string()).optional(),
        sectionTimeRemaining: z.array(z.number()).optional(),
        isPaused: z.boolean().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const { examId, ...rest } = input;
        await saveExamProgress(me.id, examId, rest);
        return { ok: true };
      }),
    completeExam: protectedProcedure
      .input(z.object({
        examId: z.string(),
        answers: z.record(z.string(), z.string()),
        testDayMode: z.boolean().optional(),
        answerTimestamps: z.array(z.object({ questionId: z.string(), answeredAt: z.number() })).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const examData = loadExamData(input.examId);
        if (!examData) throw new TRPCError({ code: "NOT_FOUND", message: "Exam not found" });
        const result = await completeExamAttempt(me.id, input.examId, input.answers as Record<string, string>, examData);
        // Compute pressure report if testDayMode
        let pressureReport = null;
        if (input.testDayMode && input.answerTimestamps && input.answerTimestamps.length > 0) {
          const sorted = [...input.answerTimestamps].sort((a, b) => a.answeredAt - b.answeredAt);
          const mid = Math.floor(sorted.length / 2);
          const firstHalf = sorted.slice(0, mid).map(t => t.questionId);
          const secondHalf = sorted.slice(mid).map(t => t.questionId);
          const calcAcc = (qIds: string[]) => {
            if (!qIds.length) return 0;
            const correct = qIds.filter(qId => {
              const ans = (input.answers as Record<string, string>)[qId];
              // find correct answer from examData
              for (const section of examData.sections) {
                const q = section.questions.find((q: any) => String(q.id) === qId);
                if (q) return ans === q.correctAnswer;
              }
              return false;
            }).length;
            return (correct / qIds.length) * 100;
          };
          const firstHalfAccuracy = calcAcc(firstHalf);
          const secondHalfAccuracy = calcAcc(secondHalf);
          const fatigueDropPct = Math.max(0, firstHalfAccuracy - secondHalfAccuracy);
          pressureReport = { firstHalfAccuracy, secondHalfAccuracy, fatigueDropPct };
        }
        // Award XP (2x for test day mode)
        const xpMultiplier = input.testDayMode ? 2 : 1;
        if (result.xpAwarded > 0) {
          await updateUserXP(me.id, result.xpAwarded * xpMultiplier);
        }
        // Award badges based on completed count
        const badgeMap: Record<number, string> = { 1: "Test Day Ready", 5: "Exam Warrior", 15: "Exam Master" };
        const badgeName = badgeMap[result.completedCount];
        let newBadge = null;
        if (badgeName) {
          const allBadges = await getAllBadges();
          const badge = allBadges.find((b: any) => b.name === badgeName);
          if (badge) {
            const userBadges = await getUserBadges(me.id);
            const alreadyHas = userBadges.some((ub: any) => ub.badgeId === badge.id);
            if (!alreadyHas) {
              await awardBadge(me.id, String(badge.id));
              newBadge = badge;
            }
          }
        }
        return { scoreReport: result.scoreReport, xpAwarded: result.xpAwarded * xpMultiplier, newBadge, pressureReport };
      }),
  }),

  // ─── Onboarding ───────────────────────────────────────────────────────────
  onboarding: router({
    getDiagnosticQuestions: publicProcedure.query(() => {
      return loadDiagnosticQuestions();
    }),
    completeOnboarding: protectedProcedure
      .input(
        z.object({
          studyGoal: z.enum(["premed_classes", "mcat_prep", "med_student_classes", "step2_prep"]).optional(),
          examDate: z.string().optional(), // YYYY-MM-DD or "not_scheduled" (exam-prep tracks only)
          classExamName: z.string().max(80).optional(), // class-track: name of the class/exam
          targetScore: z.number().min(472).max(528).optional(),
          diagnosticResults: z.record(z.string(), z.number()).optional(), // { CP, CARS, BB, PS }
          userAvailability: z.object({
            hoursPerDay: z.number().min(0.5).max(12),
            days: z.array(z.string()),
          }).optional(),
          myWhy: z.string().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const me = ctx.user;
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        // Save studyGoal immediately
        const _db = await (await import("./db")).getDb();
        const { users: usersTable2 } = await import("../drizzle/schema");
        const { eq: eq2 } = await import("drizzle-orm");
        if (_db && input.studyGoal) {
          await _db.update(usersTable2).set({ studyGoal: input.studyGoal }).where(eq2(usersTable2.id, me.id));
        }
        if (_db && input.myWhy) {
          await _db.update(usersTable2).set({ myWhy: input.myWhy }).where(eq2(usersTable2.id, me.id));
        }
        // For class-studying goals (premed_classes, med_student_classes), just mark onboarding complete
        const isClassStudying = input.studyGoal === "premed_classes" || input.studyGoal === "med_student_classes";
        if (isClassStudying || !input.examDate) {
          if (_db) {
            await _db.update(usersTable2).set({
              onboardingCompleted: true,
              // Save class exam date if provided (examDate is varchar YYYY-MM-DD)
              ...(input.examDate && input.examDate !== "not_scheduled" ? { examDate: input.examDate } : {}),
            }).where(eq2(usersTable2.id, me.id));
          }
          return { success: true, planGenerated: false, classExamName: input.classExamName ?? null };
        }
        // For exam-prep goals (mcat_prep, step2_prep), generate a study plan
        const examDate =
          input.examDate === "not_scheduled"
            ? new Date(Date.now() + 16 * 7 * 24 * 60 * 60 * 1000)
                .toISOString()
                .split("T")[0]
            : input.examDate;
        const result = await generateStudyPlan(
          me.id,
          examDate,
          input.targetScore ?? 510,
          input.diagnosticResults ?? { CP: 0.5, CARS: 0.5, BB: 0.5, PS: 0.5 },
          input.userAvailability ?? { hoursPerDay: 2, days: ["Mon", "Tue", "Wed", "Thu", "Fri"] }
        );
        return { ...result, planGenerated: true };
      }),
    getFirstWinCards: protectedProcedure.query(async () => {
      // Return 5 flashcards from the first available MCAT topic for the post-onboarding "first win" experience
      const _db = await (await import("./db")).getDb();
      if (!_db) return null;
      const { exams, subjects, topics: topicsTable2, flashcards: flashcardsTable2 } = await import("../drizzle/schema");
      const { eq: eq2, asc: asc2 } = await import("drizzle-orm");
      // Find the MCAT exam
      const mcatExam = await _db.select().from(exams).where(eq2(exams.slug, "mcat")).limit(1);
      if (!mcatExam[0]) return null;
      // Find the first subject in MCAT
      const firstSubject = await _db.select().from(subjects).where(eq2(subjects.examId, mcatExam[0].id)).orderBy(asc2(subjects.sortOrder)).limit(1);
      if (!firstSubject[0]) return null;
      // Find the first topic in that subject
      const firstTopic = await _db.select().from(topicsTable2).where(eq2(topicsTable2.subjectId, firstSubject[0].id)).orderBy(asc2(topicsTable2.sortOrder)).limit(1);
      if (!firstTopic[0]) return null;
      // Get 5 flashcards from that topic
      const cards = await _db.select().from(flashcardsTable2).where(eq2(flashcardsTable2.topicId, firstTopic[0].id)).orderBy(asc2(flashcardsTable2.sortOrder)).limit(5);
      return {
        topicId: firstTopic[0].id,
        topicName: firstTopic[0].name,
        subjectName: firstSubject[0].name,
        cards: cards.map(c => ({ id: c.id, front: c.front, back: c.back })),
      };
    }),
    updateStudyGoal: protectedProcedure
      .input(z.object({
        studyGoal: z.enum(["premed_classes", "mcat_prep", "med_student_classes", "step2_prep"]),
      }))
      .mutation(async ({ ctx, input }) => {
        const me = ctx.user;
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const _db2 = await (await import("./db")).getDb();
        const { users: usersTable3 } = await import("../drizzle/schema");
        const { eq: eq3 } = await import("drizzle-orm");
        // Only trigger re-onboarding if the user already completed onboarding and is switching tracks
        const prevGoal = (me as any).studyGoal as string | undefined;
        const isSwitch = !!prevGoal && prevGoal !== input.studyGoal;
        if (_db2) await _db2.update(usersTable3)
          .set({ studyGoal: input.studyGoal, needsReOnboarding: isSwitch })
          .where(eq3(usersTable3.id, me.id));
        return { success: true, switched: isSwitch };
      }),
    clearReOnboarding: protectedProcedure
      .mutation(async ({ ctx }) => {
        const me = ctx.user;
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const _db2 = await (await import("./db")).getDb();
        const { users: usersTable3 } = await import("../drizzle/schema");
        const { eq: eq3 } = await import("drizzle-orm");
        if (_db2) await _db2.update(usersTable3)
          .set({ needsReOnboarding: false })
          .where(eq3(usersTable3.id, me.id));
        return { success: true };
      }),
  }),

  // ─── Study Plan ───────────────────────────────────────────────────────────
  studyPlan: router({
    getActivePlan: protectedProcedure.query(async ({ ctx }) => {
      const me = ctx.user;
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getActivePlan(me.id);
    }),
    getTodayTasks: protectedProcedure.query(async ({ ctx }) => {
      const me = ctx.user;
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      const tasks = await getTodayTasks(me.id);
      // Enrich topic/review/feynman tasks with topicUrl for direct navigation
      return Promise.all(
        tasks.map(async (task) => {
          if ((task.taskType === "topic" || task.taskType === "review" || task.taskType === "feynman") && task.contentId) {
            const url = await getTopicUrl(Number(task.contentId));
            const topicPageUrl = url ? url.replace(/\/flashcards$/, "") : null;
            return { ...task, topicUrl: topicPageUrl };
          }
          return { ...task, topicUrl: null };
        })
      );
    }),
    getWeeklyView: protectedProcedure
      .input(z.object({ weekOffset: z.number().default(0) }))
      .query(async ({ ctx, input }) => {
        const me = ctx.user;
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const view = await getWeeklyPlanView(me.id, input.weekOffset);
        if (!view) return null;
        // Enrich topic_study tasks with a topicUrl for direct navigation
        const enrichedTasks = await Promise.all(
          view.tasks.map(async (task) => {
            if ((task.taskType === "topic" || task.taskType === "review") && task.contentId) {
              const url = await getTopicUrl(Number(task.contentId));
              return { ...task, topicUrl: url };
            }
            return { ...task, topicUrl: null };
          })
        );
        return { ...view, tasks: enrichedTasks };
      }),
    markTaskComplete: protectedProcedure
      .input(z.object({ taskId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const me = ctx.user;
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        await markPlanTaskComplete(input.taskId);
        // Check for plan milestone (25/50/75/100%) and notify
        const milestones = await checkPlanMilestones(me.id);
        return { success: true, milestones };
      }),
    moveTask: protectedProcedure
      .input(z.object({ taskId: z.number(), newDate: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const me = ctx.user;
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        await movePlanTask(input.taskId, input.newDate);
        return { success: true };
      }),
    recalculate: protectedProcedure.mutation(async ({ ctx }) => {
      const me = ctx.user;
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return recalculatePlan(me.id);
    }),
    regeneratePlan: protectedProcedure.mutation(async ({ ctx }) => {
      const me = ctx.user;
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      await deactivatePlan(me.id);
      return { success: true };
    }),
    getScoreTrend: protectedProcedure.query(async ({ ctx }) => {
      const me = ctx.user;
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getPlanScoreTrend(me.id);
    }),
    adaptiveReschedule: protectedProcedure.mutation(async ({ ctx }) => {
      const me = ctx.user;
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return adaptiveReschedulePlan(me.id);
    }),
    getMilestones: protectedProcedure.query(async ({ ctx }) => {
      const me = ctx.user;
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return checkPlanMilestones(me.id);
    }),
    getTopicUrl: protectedProcedure.input(z.object({ topicId: z.number() })).query(async ({ input }) => {
      return getTopicUrl(input.topicId);
    }),
    addTopicTask: protectedProcedure
      .input(
        z.object({
          topicId: z.number(),
          topicLabel: z.string(),
          scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const me = ctx.user;
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return addTopicTaskToPlan(me.id, input.topicId, input.topicLabel, input.scheduledDate);
      }),
    // Generate a study plan directly from the Study Plan page (when onboarding didn't create one)
    generateFromPage: protectedProcedure
      .input(z.object({
        examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        targetScore: z.number().min(1).max(528).default(510),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const result = await generateStudyPlan(
          me.id,
          input.examDate,
          input.targetScore,
          { CP: 0.5, CARS: 0.5, BB: 0.5, PS: 0.5 },
          { hoursPerDay: 2, days: ["Mon", "Tue", "Wed", "Thu", "Fri"] }
        );
        return { ...result, planGenerated: true };
      }),
    // Generate a day-by-day study plan for a deck using LLM
    generateForDeck: protectedProcedure
      .input(z.object({
        deckId: z.number(),
        examDate: z.string(), // YYYY-MM-DD
        dailyMinutes: z.number().min(15).max(480).default(60),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return generateDeckStudyPlan(me.id, input.deckId, input.examDate, input.dailyMinutes);
      }),
  }),

  practiceExamEnhanced: router({
    pause: protectedProcedure.input(z.object({ attemptId: z.number() })).mutation(async ({ ctx, input }) => {
      const me = ctx.user;
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return pausePracticeExam(me.id, input.attemptId);
    }),
    resume: protectedProcedure.input(z.object({ attemptId: z.number() })).mutation(async ({ ctx, input }) => {
      const me = ctx.user;
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return resumePracticeExam(me.id, input.attemptId);
    }),
    getInProgress: protectedProcedure.query(async ({ ctx }) => {
      const me = ctx.user;
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getInProgressExams(me.id);
    }),
    getScoreTrend: protectedProcedure.query(async ({ ctx }) => {
      const me = ctx.user;
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getPracticeExamScoreTrend(me.id);
    }),
    getComparison: protectedProcedure.input(z.object({ examId: z.string() })).query(async ({ ctx, input }) => {
      const me = ctx.user;
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getPracticeExamComparison(me.id, input.examId);
    }),
  }),

  studySessions: router({
    log: protectedProcedure.input(z.object({
      activityType: z.enum(["flashcards", "quiz", "practice_exam", "passages", "review"]),
      durationMinutes: z.number().min(1).max(480),
      topicId: z.number().optional(),
    })).mutation(async ({ ctx, input }) => {
      const me = ctx.user;
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      await logStudySession(me.id, input.activityType, input.durationMinutes, input.topicId);
      return { ok: true };
    }),
    getWeeklyHours: protectedProcedure.query(async ({ ctx }) => {
      const me = ctx.user;
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getWeeklyStudyHours(me.id);
    }),
  }),

  xpShop: router({
    getItems: publicProcedure.query(async () => getXpShopItems()),
    getMyPurchases: protectedProcedure.query(async ({ ctx }) => {
      const me = ctx.user;
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getUserXpShopPurchases(me.id);
    }),
    purchase: protectedProcedure.input(z.object({ itemId: z.number() })).mutation(async ({ ctx, input }) => {
      const me = ctx.user;
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      const result = await purchaseXpShopItem(me.id, input.itemId);
      if (!result.ok) {
        if (result.error === "insufficient_xp") throw new TRPCError({ code: "BAD_REQUEST", message: "Not enough XP to purchase this item." });
        if (result.error === "already_owned") throw new TRPCError({ code: "CONFLICT", message: "You already own this item." });
        if (result.error === "item_not_found") throw new TRPCError({ code: "NOT_FOUND", message: "Item not found or no longer available." });
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Purchase failed. Please try again." });
      }
      return result;
    }),
    equip: protectedProcedure.input(z.object({ itemId: z.number() })).mutation(async ({ ctx, input }) => {
      const me = ctx.user;
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      const result = await equipXpShopItem(me.id, input.itemId);
      if (!result.ok) {
        if (result.error === "not_owned") throw new TRPCError({ code: "FORBIDDEN", message: "You do not own this item." });
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to equip item." });
      }
      return result;
    }),
    getEquipped: protectedProcedure.query(async ({ ctx }) => {
      const me = ctx.user;
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getEquippedItems(me.id);
    }),
  }),

  referrals: router({
    getStats: protectedProcedure.query(async ({ ctx }) => {
      const me = ctx.user;
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getReferralStats(me.id);
    }),
    complete: protectedProcedure.input(z.object({ code: z.string() })).mutation(async ({ ctx, input }) => {
      const me = ctx.user;
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      const result = await completeReferral(input.code, me.id);
      if (result.ok && result.referrerId) {
        // Award XP to referrer — find the referral row
        const stats = await getReferralStats(result.referrerId);
        // XP awarded inline
        await awardReferralXp(0, result.referrerId); // simplified: award directly
      }
      return result;
    }),
  }),

  contentFlags: router({
    flag: protectedProcedure.input(z.object({
      contentType: z.enum(["flashcard", "question"]),
      contentId: z.number(),
      reason: z.string().min(5).max(255),
    })).mutation(async ({ ctx, input }) => {
      const me = ctx.user;
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      const result = await flagContent(me.id, input.contentType, input.contentId, input.reason);
      if (!result.ok) {
        if (result.error === "already_flagged") throw new TRPCError({ code: "CONFLICT", message: "You have already flagged this item. Our team will review it." });
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to submit flag. Please try again." });
      }
      return result;
    }),
    getOpen: adminProcedure.query(async () => getOpenFlags()),
    resolve: adminProcedure.input(z.object({
      flagId: z.number(),
      action: z.enum(["resolved", "dismissed"]),
      adminNote: z.string().optional(),
    })).mutation(async ({ input }) => {
      await resolveFlag(input.flagId, input.action, input.adminNote);
      return { ok: true };
    }),
  }),

  leaderboard: router({
    getSeasonEnd: protectedProcedure.query(async ({ ctx }) => {
      const me = ctx.user;
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getLeaderboardSeasonEnd(me.id);
    }),
  }),
  wellness: router({
    logRestDay: protectedProcedure
      .input(z.object({ date: z.string() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const result = await logRestDay(me.id, input.date);
        return { ok: true, restDay: result };
      }),
    getRestDays: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getRestDays(me.id, 30);
    }),
    logCheckin: protectedProcedure
      .input(z.object({
        energy: z.number().min(1).max(5),
        motivation: z.number().min(1).max(5),
        anxiety: z.number().min(1).max(5),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const checkin = await logMentalHealthCheckin(me.id, input.energy, input.motivation, input.anxiety);
        return { ok: true, checkin };
      }),
    getTodayCheckin: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getTodayCheckin(me.id);
    }),
    getRecentCheckins: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getRecentCheckins(me.id, 7);
    }),
  }),
  studyRooms: router({
    list: protectedProcedure.query(async () => {
      return getActiveStudyRooms();
    }),
    get: protectedProcedure
      .input(z.object({ roomId: z.number() }))
      .query(async ({ input }) => {
        const room = await getStudyRoom(input.roomId);
        if (!room) throw new TRPCError({ code: "NOT_FOUND" });
        const members = await getRoomMembers(input.roomId);
        return { ...room, members };
      }),
    create: protectedProcedure
      .input(z.object({
        name: z.string().min(1).max(128),
        pomodoroMinutes: z.number().min(5).max(90).default(25),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const room = await createStudyRoom(me.id, input.name, input.pomodoroMinutes);
        if (!room) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        await joinStudyRoom(room.id, me.id, me.xp ?? 0);
        return room;
      }),
    join: protectedProcedure
      .input(z.object({ roomId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const room = await getStudyRoom(input.roomId);
        if (!room || room.status === "closed") throw new TRPCError({ code: "NOT_FOUND", message: "Room not found or closed" });
        const member = await joinStudyRoom(input.roomId, me.id, me.xp ?? 0);
        return { ok: true, member };
      }),
    startPomodoro: protectedProcedure
      .input(z.object({ roomId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const room = await getStudyRoom(input.roomId);
        if (!room) throw new TRPCError({ code: "NOT_FOUND" });
        if (room.hostUserId !== me.id) throw new TRPCError({ code: "FORBIDDEN", message: "Only the host can start the timer" });
        const result = await startStudyRoomPomodoro(input.roomId);
        return result;
      }),
    close: protectedProcedure
      .input(z.object({ roomId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const result = await closeStudyRoom(input.roomId, me.id);
        if (!result) throw new TRPCError({ code: "FORBIDDEN" });
        // Award XP to all members for completing a session
        const members = await getRoomMembers(input.roomId);
        for (const { member } of members) {
          if (member?.userId) {
            await addXPWithCombo(member.userId, 25, true);
          }
        }
        return { ok: true };
      }),
    syncTimer: protectedProcedure
      .input(z.object({ roomId: z.number() }))
      .query(async ({ input }) => {
        const state = await getRoomTimerState(input.roomId);
        if (!state) throw new TRPCError({ code: "NOT_FOUND" });
        return state;
      }),
    startBreak: protectedProcedure
      .input(z.object({ roomId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const room = await getStudyRoom(input.roomId);
        if (!room) throw new TRPCError({ code: "NOT_FOUND" });
        if (room.hostUserId !== me.id) throw new TRPCError({ code: "FORBIDDEN", message: "Only the host can control the timer" });
        const result = await startBreakPhase(input.roomId);
        return result;
      }),
    joinByCode: protectedProcedure
      .input(z.object({ code: z.string().min(4).max(12) }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const room = await getRoomByInviteCode(input.code);
        if (!room) throw new TRPCError({ code: "NOT_FOUND", message: "Room not found or invite code expired" });
        await joinStudyRoom(room.id, me.id, me.xp ?? 0);
        return { roomId: room.id, roomName: room.name };
      }),
  }),
  myWhy: router({
    get: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      return { myWhy: me.myWhy ?? null, examDate: me.examDate ?? null, goalScore: me.goalScore ?? null };
    }),
    set: protectedProcedure
      .input(z.object({ myWhy: z.string().max(500) }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const db = await import("./db").then(m => m.getDb());
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const { users: usersTable } = await import("../drizzle/schema");
        const { eq } = await import("drizzle-orm");
        await db.update(usersTable).set({ myWhy: input.myWhy }).where(eq(usersTable.id, me.id));
        return { ok: true };
      }),
  }),
  retakePrediction: router({
    get: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      const examDate = me.examDate ?? null;
      const goalScore = me.goalScore ?? 511;
      const prediction = await getScorePrediction(me.id, examDate);
      if (!prediction?.hasEnoughData) return { hasData: false };
      const currentComposite = prediction.composite;
      const gap = goalScore - currentComposite;
      const needsRetake = gap > 3; // More than 3 points below goal
      const daysToExam = examDate
        ? Math.max(0, Math.ceil((new Date(examDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
        : null;
      const atRisk = needsRetake && daysToExam !== null && daysToExam < 30;
      return {
        hasData: true,
        currentComposite,
        goalScore,
        gap,
        needsRetake,
        atRisk,
        daysToExam,
        sections: prediction.sections,
        weakestSection: prediction.sections?.sort((a: any, b: any) => a.scaled - b.scaled)[0] ?? null,
      };
    }),
  }),
  feynman: router({
    submit: protectedProcedure
      .input(z.object({
        topicId: z.number(),
        response: z.string().min(20),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const topic = await getTopicById(input.topicId);
        const topicName = topic?.name ?? `Topic ${input.topicId}`;
        // AI scoring
        let aiScore = 50;
        let aiFeedback = "Good effort! Keep practicing.";
        let gaps: string[] = [];
        try {
          const aiResult = await invokeLLM({
            messages: [
              {
                role: "system",
                content: `You're a med student who's good at knowing when someone actually understands something vs. when they're just reciting words. Evaluate this Feynman explanation and score it 0-100 based on: accuracy (40%), clarity/simplicity (30%), completeness (30%). Give honest, helpful feedback — be real about what's missing. Return JSON only with these exact keys: {"score": <integer 0-100>, "feedback": "<string>", "gaps": ["<string>", ...]}`
              },
              {
                role: "user",
                content: `Topic: ${topicName}\n\nStudent explanation:\n${input.response}`
              }
            ],
            response_format: { type: "json_object" }
          });
          const parsed = JSON.parse(aiResult.choices[0].message.content as string);
          aiScore = Math.min(100, Math.max(0, Number(parsed.score) || 50));
          aiFeedback = parsed.feedback || aiFeedback;
          gaps = Array.isArray(parsed.gaps) ? parsed.gaps : [];
        } catch (err) {
          console.error("[feynman.submit] LLM error:", err);
        }
        // Award XP based on score
        const xpAwarded = Math.round((aiScore / 100) * 40);
        if (xpAwarded > 0) await addXPWithCombo(me.id, xpAwarded, aiScore >= 70);
        const attempt = await saveFeynmanAttempt(me.id, input.topicId, input.response, aiScore, aiFeedback, xpAwarded);
        const feynmanBadgeEarned = await checkFeynmanMasterBadge(me.id);
        return { attempt, aiScore, aiFeedback, gaps, xpAwarded, feynmanBadgeEarned };
      }),
    history: protectedProcedure
      .input(z.object({ topicId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        return getFeynmanHistory(me.id, input.topicId);
      }),
    // For class-track users: submit a Feynman explanation for a custom deck/topic by name
    submitFreeform: protectedProcedure
      .input(z.object({
        topicName: z.string().min(1).max(200),
        response: z.string().min(20),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        let aiScore = 50;
        let aiFeedback = "Good effort! Keep practicing.";
        let gaps: string[] = [];
        try {
          const aiResult = await invokeLLM({
            messages: [
              {
                role: "system",
                content: `You're a knowledgeable teacher evaluating a student's understanding. Evaluate this Feynman explanation and score it 0-100 based on: accuracy (40%), clarity/simplicity (30%), completeness (30%). Give honest, helpful feedback. Return JSON only with these exact keys: {"score": <integer 0-100>, "feedback": "<string>", "gaps": ["<string>", ...]}`
              },
              {
                role: "user",
                content: `Topic: ${input.topicName}\n\nStudent explanation:\n${input.response}`
              }
            ],
            response_format: { type: "json_object" }
          });
          const parsed = JSON.parse(aiResult.choices[0].message.content as string);
          aiScore = Math.min(100, Math.max(0, Number(parsed.score) || 50));
          aiFeedback = parsed.feedback || aiFeedback;
          gaps = Array.isArray(parsed.gaps) ? parsed.gaps : [];
        } catch (err) {
          console.error("[feynman.submitFreeform] LLM error:", err);
        }
        const xpAwarded = Math.round((aiScore / 100) * 40);
        if (xpAwarded > 0) await addXPWithCombo(me.id, xpAwarded, aiScore >= 70);
        return { aiScore, aiFeedback, gaps, xpAwarded };
      }),
    // Transcribe a voice note for Feynman Mode (base64 audio → transcription text)
    transcribeVoice: protectedProcedure
      .input(z.object({
        audioBase64: z.string(),
        mimeType: z.string().default("audio/webm"),
      }))
      .mutation(async ({ input, ctx }) => {
        const buffer = Buffer.from(input.audioBase64, "base64");
        const key = `feynman-voice/${ctx.user.id}/${Date.now()}.webm`;
        const { url } = await storagePut(key, buffer, input.mimeType);
        try {
          const result = await transcribeAudio({ audioUrl: url, language: "en" });
          const text = (result as any).text ?? "";
          return { transcription: text as string };
        } catch (e) {
          console.warn("Feynman voice transcription failed:", e);
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Transcription failed. Please try again." });
        }
      }),
    // Per-card Feynman: score explanation against the actual card answer
    submitCardFeynman: protectedProcedure
      .input(z.object({
        cardFront: z.string().min(1),
        cardBack: z.string().min(1),
        response: z.string().min(10),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        let aiScore = 50;
        let aiFeedback = "Good effort! Keep practicing.";
        let gaps: string[] = [];
        try {
          const aiResult = await invokeLLM({
            messages: [
              {
                role: "system",
                content: `You are evaluating a student's Feynman-style explanation of a flashcard concept. Compare their explanation against the correct answer and score 0-100 based on: accuracy vs the correct answer (50%), clarity/simplicity of explanation (25%), completeness — did they cover all key points (25%). Be specific about what they got right and what they missed. Return JSON only with these exact keys: {"score": <integer 0-100>, "feedback": "<string>", "gaps": ["<string>", ...]}`
              },
              {
                role: "user",
                content: `Flashcard concept (front): ${input.cardFront}\n\nCorrect answer (back): ${input.cardBack}\n\nStudent's explanation:\n${input.response}`
              }
            ],
            response_format: { type: "json_object" }
          });
          const parsed = JSON.parse(aiResult.choices[0].message.content as string);
          aiScore = Math.min(100, Math.max(0, Number(parsed.score) || 50));
          aiFeedback = parsed.feedback || aiFeedback;
          gaps = Array.isArray(parsed.gaps) ? parsed.gaps : [];
        } catch (err) {
          console.error("[feynman.submitCardFeynman] LLM error:", err);
        }
        const xpAwarded = Math.round((aiScore / 100) * 30);
        if (xpAwarded > 0) await addXPWithCombo(me.id, xpAwarded, aiScore >= 70);
        return { aiScore, aiFeedback, gaps, xpAwarded };
      }),
  }),
  ai: router({
    explainConcept: protectedProcedure
      .input(z.object({
        question: z.string(),
        correctAnswer: z.string(),
        explanation: z.string().optional(),
        topic: z.string().optional(),
        userAnswer: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const systemPrompt = `You're that med student friend who actually gets it — the one people text at 11pm before an exam. Break this concept down like you're explaining it to a study buddy: why the right answer is right, a solid analogy or mnemonic to make it stick, and the clinical context so it actually makes sense. Keep it real, keep it useful. Format with markdown, 3-5 paragraphs max.`;
        const userMsg = `Question: ${input.question}\n\nCorrect Answer: ${input.correctAnswer}\n${input.explanation ? `Official Explanation: ${input.explanation}\n` : ""}${input.userAnswer ? `Student's Answer: ${input.userAnswer}\n` : ""}${input.topic ? `Topic: ${input.topic}\n` : ""}\n\nPlease explain this concept in depth. Include:\n1. Why the correct answer is right\n2. A memorable analogy or mnemonic\n3. Clinical context (when would a doctor see this?)\n4. Common traps or misconceptions`;
        const response = await invokeLLM({
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userMsg },
          ],
        });
        const content = response.choices?.[0]?.message?.content ?? "Unable to generate explanation.";
        return { explanation: content };
      }),
    generateNotes: protectedProcedure
      .input(z.object({ rawText: z.string().min(1).max(1000000) }))
      .mutation(async ({ input }) => {
        const { generateNotes } = await import("./claudeService");
        const result = await generateNotes(input.rawText);
        return { notes: result.notes, truncated: result.truncated };
      }),
    generateFlashcards: protectedProcedure
      .input(z.object({ notesText: z.string().min(1).max(1000000) }))
      .mutation(async ({ input }) => {
        const { generateFlashcards } = await import("./claudeService");
        const result = await generateFlashcards(input.notesText);
        return { flashcards: result.flashcards, truncated: result.truncated };
      }),
    generateQuiz: protectedProcedure
      .input(z.object({ notesText: z.string().min(1).max(1000000) }))
      .mutation(async ({ input }) => {
        const { generateQuiz } = await import("./claudeService");
        const result = await generateQuiz(input.notesText);
        return { quizzes: result.quizzes, truncated: result.truncated };
      }),
    generateAll: protectedProcedure
      .input(z.object({ rawText: z.string().min(1).max(10000000) }))
      .mutation(async ({ input }) => {
        const { generateAll } = await import("./claudeService");
        return await generateAll(input.rawText);
      }),
    // ── Progressive generation: each part fires independently so the frontend
    // can unlock tabs as soon as each section is ready.
    generateNotesPart: protectedProcedure
      .input(z.object({ rawText: z.string().min(1).max(10000000) }))
      .mutation(async ({ input }) => {
        const { generateNotes } = await import("./claudeService");
        const result = await generateNotes(input.rawText);
        return { notes: result.notes, truncated: result.truncated };
      }),
    generateFlashcardsPart: protectedProcedure
      .input(z.object({ rawText: z.string().min(1).max(10000000) }))
      .mutation(async ({ input }) => {
        const { generateFlashcards } = await import("./claudeService");
        const result = await generateFlashcards(input.rawText);
        return { flashcards: result.flashcards, truncated: result.truncated };
      }),
    generateQuizPart: protectedProcedure
      .input(z.object({ rawText: z.string().min(1).max(10000000) }))
      .mutation(async ({ input }) => {
        const { generateQuiz } = await import("./claudeService");
        const result = await generateQuiz(input.rawText);
        return { quizzes: result.quizzes, truncated: result.truncated };
      }),
    generateQuizFromFlashcards: protectedProcedure
      .input(z.object({
        flashcards: z.array(z.object({ front: z.string(), back: z.string() })).min(1).max(5000),
      }))
      .mutation(async ({ input }) => {
        const { generateQuizForCards } = await import("./claudeService");
        const quizzes = await generateQuizForCards(input.flashcards);
        return { quizzes };
      }),
    chat: protectedProcedure
      .input(z.object({
        userMessage: z.string().min(1).max(4000),
        notesContext: z.string().max(1000000).default(""),
        chatHistory: z.array(z.object({
          role: z.enum(["user", "assistant"]),
          content: z.string(),
        })).default([]),
      }))
      .mutation(async ({ input }) => {
        const { chatWithTutor } = await import("./claudeService");
        const reply = await chatWithTutor(input.userMessage, input.notesContext, input.chatHistory);
        return { reply };
      }),
    // Extract text from an uploaded file (base64-encoded)
    extractFile: protectedProcedure
      .input(z.object({
        fileBase64: z.string().min(1),
        mimeType: z.string().min(1),
        filename: z.string().min(1),
      }))
      .mutation(async ({ input }) => {
        const { extractFileContent } = await import("./fileExtractor");
        const buffer = Buffer.from(input.fileBase64, "base64");
        const result = await extractFileContent(buffer, input.mimeType, input.filename);
        return { text: result.text, method: result.method };
      }),
    // Extract transcript from a YouTube or video URL
    extractVideoLink: protectedProcedure
      .input(z.object({
        url: z.string().url(),
      }))
      .mutation(async ({ input }) => {
        const { extractYouTubeTranscript, extractVideoUrl } = await import("./fileExtractor");
        const isYouTube = /youtube\.com|youtu\.be/.test(input.url);
        // YouTube: uses Supadata API (works from server IPs, bypasses bot detection)
        // Other URLs: uses Whisper transcription
        const text = isYouTube
          ? await extractYouTubeTranscript(input.url)
          : await extractVideoUrl(input.url);
        return { text, method: isYouTube ? "youtube_transcript" : "video_transcription" };
      }),
    // Save AI-generated flashcards to a custom deck (creates deck if deckId is null)
    saveFlashcardsToDeck: protectedProcedure
      .input(z.object({
        deckId: z.number().nullable(),
        deckTitle: z.string().min(1).max(128).optional(),
        cards: z.array(z.object({
          front: z.string().min(1),
          back: z.string().min(1),
        })).min(1),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        let deckId = input.deckId;
        if (!deckId) {
          const title = input.deckTitle ?? "AI Study Hub Deck";
          const newId = await createCustomDeck(me.id, title, "Generated by AI Study Hub");
          if (!newId) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to create deck" });
          deckId = newId;
        }
        let saved = 0;
        for (const card of input.cards) {
          await addCustomDeckCard(deckId, card.front, card.back);
          saved++;
        }
        return { deckId, saved };
      }),
    // Save AI-generated quiz questions to the community question bank (pending admin approval)
    saveQuizToQuestionBank: protectedProcedure
      .input(z.object({
        topicId: z.number(),
        questions: z.array(z.object({
          question: z.string().min(10),
          optionA: z.string().min(1),
          optionB: z.string().min(1),
          optionC: z.string().min(1),
          optionD: z.string().min(1),
          correctOption: z.enum(["A", "B", "C", "D"]),
          explanation: z.string().optional(),
        })).min(1),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        let saved = 0;
        for (const q of input.questions) {
          await submitCommunityQuestion({ submittedBy: me.id, topicId: input.topicId, ...q });
          saved++;
        }
        return { saved };
      }),
    // Generate a mnemonic for a flashcard concept
    generateMnemonic: protectedProcedure
      .input(z.object({ front: z.string().min(1), back: z.string().min(1) }))
      .mutation(async ({ input }) => {
        const resp = await invokeLLM({
          messages: [
            { role: "system", content: "You're a med student who's great at making stuff stick. Create one short, vivid mnemonic or memory trick (max 2 sentences) to help remember the answer to this flashcard. Get creative — acronyms, rhymes, weird visual stories, whatever works. Output only the mnemonic, nothing else." },
            { role: "user", content: `Concept: ${input.front}\nAnswer: ${input.back}` },
          ],
        });
        const mnemonic = resp.choices?.[0]?.message?.content ?? "";
        return { mnemonic };
      }),
    // Grade a voice answer against the correct flashcard back
    gradeVoiceAnswer: protectedProcedure
      .input(z.object({ front: z.string(), correctBack: z.string(), spokenAnswer: z.string() }))
      .mutation(async ({ input }) => {
        const resp = await invokeLLM({
          messages: [
            { role: "system", content: "You're a med student grading a friend's answer. Compare their spoken answer to the correct answer and return a JSON object: { correct: boolean, score: number (0-5), feedback: string (1 sentence) }. Don't be picky about exact wording, but do be honest about medical accuracy." },
            { role: "user", content: `Question: ${input.front}\nCorrect Answer: ${input.correctBack}\nStudent Said: ${input.spokenAnswer}` },
          ],
          response_format: { type: "json_object" },
        });
        const rawContent = resp.choices?.[0]?.message?.content;
        const raw = typeof rawContent === "string" ? rawContent : "{}";
        const result = JSON.parse(raw) as { correct: boolean; score: number; feedback: string };
        return result;
      }),
  }),
  // ─── Notifications ──────────────────────────────────────────────────────────
  notifications: router({
    checkAndSend: protectedProcedure.mutation(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) return { srs: false, exam: false, dueCount: 0, daysLeft: null as number | null };
      const srsResult = await checkSrsNotification(user.id);
      const examResult = await checkExamAlert(user.id);
      const results = { srs: false, exam: false, dueCount: srsResult.dueCount, daysLeft: examResult.daysLeft };
      if (srsResult.shouldNotify) {
        await markSrsNotifSent(user.id);
        results.srs = true;
      }
      if (examResult.shouldAlert) {
        await markExamAlertSent(user.id);
        results.exam = true;
      }
      return results;
    }),
    checkStatus: protectedProcedure.query(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) return { dueCount: 0, daysLeft: null, examDate: null };
      const [srs, exam] = await Promise.all([checkSrsNotification(user.id), checkExamAlert(user.id)]);
      return { dueCount: srs.dueCount, daysLeft: exam.daysLeft, examDate: exam.examDate };
    }),
  }),
  // ─── Study Calendar ────────────────────────────────────────────────────────
  calendar: router({
    events: protectedProcedure
      .input(z.object({ year: z.number().int().min(2020).max(2040), month: z.number().int().min(1).max(12) }))
      .query(async ({ input, ctx }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user) return { events: [], examDate: null, srsCountByDate: {} };
        return getCalendarEvents(user.id, input.year, input.month);
      }),
    restDays: protectedProcedure
      .input(z.object({ year: z.number().int(), month: z.number().int() }))
      .query(async ({ input, ctx }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user) return [];
        return getRestDaysForMonth(user.id, input.year, input.month);
      }),
    studySessions: protectedProcedure
      .input(z.object({ year: z.number().int(), month: z.number().int() }))
      .query(async ({ input, ctx }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user) return [];
        return getStudySessionsForMonth(user.id, input.year, input.month);
      }),
  }),
  // ─── Boss Battle History ──────────────────────────────────────────────────
  bossBattleHistory: router({
    mine: protectedProcedure.query(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) return [];
      return getUserBossBattleHistory(user.id);
    }),
  }),
  // ─── Passage Leaderboard ─────────────────────────────────────────────────
  passageLeaderboard: router({
    hardest: publicProcedure.query(() => getHardestPassages()),
  }),
  // ─── Spin Wheel History ───────────────────────────────────────────────────
  spinHistory: router({
    mine: protectedProcedure.query(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) return [];
      return getUserSpinWheelHistory(user.id);
    }),
  }),
  // ─── Feynman Profile History ──────────────────────────────────────────────
  feynmanHistory: router({
    mine: protectedProcedure.query(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) return [];
      return getUserFeynmanHistory(user.id);
    }),
  }),
  // ─── Topic Weakness Radar ─────────────────────────────────────────────────
  radar: router({
    subjects: protectedProcedure
      .input(z.object({ examSlug: z.string() }))
      .query(async ({ input, ctx }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user) return [];
        return getUserSubjectRadar(user.id, input.examSlug);
      }),
  }),
  // ─── Notification Preferences ─────────────────────────────────────────────
  notifPrefs: router({
    update: protectedProcedure
      .input(z.object({
        notifSrsEnabled: z.boolean().optional(),
        notifExamEnabled: z.boolean().optional(),
        notifSrsThreshold: z.number().int().min(1).max(100).optional(),
        notifExamDaysThreshold: z.number().int().min(1).max(365).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user) throw new Error("Not found");
        await updateNotifPrefs(user.id, input);
        return { success: true };
      }),
    get: protectedProcedure.query(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) return null;
      return {
        notifSrsEnabled: user.notifSrsEnabled ?? true,
        notifExamEnabled: user.notifExamEnabled ?? true,
        notifSrsThreshold: user.notifSrsThreshold ?? 10,
        notifExamDaysThreshold: user.notifExamDaysThreshold ?? 30,
      };
    }),
  }),
  // ─── Streak Freeze ────────────────────────────────────────────────────────
  streakFreeze: router({
    use: protectedProcedure.mutation(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) throw new Error("Not found");
      const used = await useStreakFreeze(user.id);
      return { success: used, remaining: (user.streakFreezes ?? 0) - (used ? 1 : 0) };
    }),
    status: protectedProcedure.query(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) return { freezes: 0 };
      return { freezes: user.streakFreezes ?? 0 };
    }),
  }),
  // ─── Study Plan Templates ─────────────────────────────────────────────────
  planTemplates: router({
    list: publicProcedure.query(() => getPublishedTemplates()),
    listAll: protectedProcedure.query(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user || user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      return getAllTemplates();
    }),
    get: publicProcedure
      .input(z.object({ id: z.number().int() }))
      .query(({ input }) => getTemplateWithTasks(input.id)),
    create: protectedProcedure
      .input(z.object({ name: z.string().min(1).max(128), description: z.string().optional(), durationWeeks: z.number().int().min(1).max(52) }))
      .mutation(async ({ input, ctx }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user || user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        return createTemplate(user.id, input);
      }),
    publish: protectedProcedure
      .input(z.object({ id: z.number().int(), publish: z.boolean() }))
      .mutation(async ({ input, ctx }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user || user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        await publishTemplate(input.id, input.publish);
        return { success: true };
      }),
    addTask: protectedProcedure
      .input(z.object({
        templateId: z.number().int(),
        dayOffset: z.number().int().min(0),
        taskType: z.enum(["quiz","flashcards","practice_exam","passages","review","feynman","rest"]),
        contentLabel: z.string().min(1).max(128),
        topicId: z.number().int().optional(),
        subjectId: z.number().int().optional(),
        sortOrder: z.number().int().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user || user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        await addTemplateTask(input.templateId, input);
        return { success: true };
      }),
    clone: protectedProcedure
      .input(z.object({ templateId: z.number().int(), startDate: z.string() }))
      .mutation(async ({ input, ctx }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user) throw new TRPCError({ code: "UNAUTHORIZED" });
        const planId = await cloneTemplateToUserPlan(user.id, input.templateId, input.startDate);
        if (!planId) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to clone template" });
        return { planId };
      }),
  }),

  // ─── Dashboard ───────────────────────────────────────────────────────────────
  cohort: router({
    create: protectedProcedure
      .input(z.object({ name: z.string().min(2).max(128), institution: z.string().max(256).optional() }))
      .mutation(async ({ input, ctx }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user) throw new TRPCError({ code: "UNAUTHORIZED" });
        return createCohort(user.id, input.name, input.institution ?? null);
      }),
    join: protectedProcedure
      .input(z.object({ code: z.string().min(4).max(32) }))
      .mutation(async ({ input, ctx }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user) throw new TRPCError({ code: "UNAUTHORIZED" });
        return joinCohort(user.id, input.code.toUpperCase());
      }),
    leave: protectedProcedure.mutation(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) throw new TRPCError({ code: "UNAUTHORIZED" });
      return leaveCohort(user.id);
    }),
    mine: protectedProcedure.query(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getMyCohort(user.id);
    }),
    members: protectedProcedure
      .input(z.object({ code: z.string() }))
      .query(async ({ input }) => {
        return getCohortMembers(input.code);
      }),
    byCode: protectedProcedure
      .input(z.object({ code: z.string() }))
      .query(async ({ input }) => {
        return getCohortByCode(input.code.toUpperCase());
      }),
  }),

  dashboard: router({
    nextAction: protectedProcedure.query(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) throw new TRPCError({ code: "UNAUTHORIZED" });
      return getNextAction(user.id);
    }),
    markTourSeen: protectedProcedure.mutation(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) throw new TRPCError({ code: "UNAUTHORIZED" });
      await markTourSeen(user.id);
      return { ok: true };
    }),
    resetTourSeen: protectedProcedure.mutation(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) throw new TRPCError({ code: "UNAUTHORIZED" });
      const { users: usersTable } = await import("../drizzle/schema");
      const { eq: eqFn } = await import("drizzle-orm");
      const dbClient = await (await import("./db")).getDb();
      if (!dbClient) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      await dbClient.update(usersTable).set({ tourSeen: false }).where(eqFn(usersTable.id, user.id));
      return { ok: true };
    }),
  }),

  feedback: router({
    submit: publicProcedure
      .input(z.object({
        rating: z.number().int().min(1).max(5),
        category: z.string().default("general"),
        message: z.string().min(1).max(2000),
        page: z.string().nullable().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const user = ctx.user ? await getUserByOpenId(ctx.user.openId) : null;
        return submitBetaFeedback({
          userId: user?.id ?? null,
          rating: input.rating,
          category: input.category,
          message: input.message,
          page: input.page ?? null,
        });
      }),
    list: protectedProcedure.query(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user || user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      return getAllBetaFeedback();
    }),
    updateStatus: protectedProcedure
      .input(z.object({
        id: z.number().int(),
        status: z.enum(["new", "reviewed", "resolved"]),
        adminNote: z.string().nullable().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user || user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        return updateFeedbackStatus(input.id, input.status, input.adminNote ?? null);
      }),
  }),
  changelog: router({
    list: publicProcedure.query(async () => getChangelog(30)),
    unreadCount: protectedProcedure.query(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) return 0;
      return getUnreadChangelogCount(user.id);
    }),
    markRead: protectedProcedure.mutation(async ({ ctx }) => {
      const user = await getUserByOpenId(ctx.user.openId);
      if (!user) throw new TRPCError({ code: "UNAUTHORIZED" });
      return markChangelogRead(user.id);
    }),
    create: protectedProcedure
      .input(z.object({
        title: z.string().min(1).max(256),
        body: z.string().min(1),
        type: z.enum(["feature", "improvement", "fix", "announcement"]),
      }))
      .mutation(async ({ ctx, input }) => {
        const user = await getUserByOpenId(ctx.user.openId);
        if (!user || user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        return createChangelogEntry({ ...input, createdBy: user.id });
      }),
  }),

  // ── Adaptive Learn Mode (Quizlet-style) ─────────────────────────────────────────────
  learnMode: router({
    // Start a new learn session for a custom deck — returns ALL cards (Quizlet-style, no cap)
    startSession: protectedProcedure
      .input(z.object({
        deckId: z.number(),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        // No batchSize — load ALL cards in the deck like Quizlet
        return getLearnSessionBatch(me.id, input.deckId);
      }),

    // Answer a card: updates SM-2 fields and returns new status
    answerCard: protectedProcedure
      .input(z.object({
        customDeckCardId: z.number(),
        correct: z.boolean(),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const result = await updateLearnModeCard(me.id, input.customDeckCardId, input.correct);
        if (input.correct) {
          await updateUserXP(me.id, 2);
          await updateUserStreak(me.id);
        }
        return result;
      }),

    // Complete the session — award bonus XP
    completeSession: protectedProcedure
      .input(z.object({
        deckId: z.number(),
        masteredCardIds: z.array(z.number()),
        totalCards: z.number(),
      }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        const bonusXp = Math.round(input.masteredCardIds.length * 3);
        if (bonusXp > 0) await updateUserXP(me.id, bonusXp);
        return { success: true, bonusXp };
      }),

    // Get session stats for a deck
    deckStats: protectedProcedure
      .input(z.object({ deckId: z.number() }))
      .query(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) return { dueCount: 0, newCount: 0, masteredCount: 0, learningCount: 0, totalCards: 0 };
        return getLearnDeckStats(me.id, input.deckId);
      }),
    // Get due counts for all decks at once (for deck list badges)
    allDeckDueCounts: protectedProcedure
      .query(async ({ ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) return {} as Record<number, number>;
        return getLearnAllDeckDueCounts(me.id);
      }),

    // Grade a Feynman-style explanation in Learn Mode
    gradeFeynman: protectedProcedure
      .input(z.object({
        front: z.string(),
        back: z.string(),
        userExplanation: z.string(),
      }))
      .mutation(async ({ input }) => {
        try {
          const aiResult = await invokeLLM({
            messages: [
              {
                role: "system",
                content: `You are grading a student's explanation of a flashcard concept. The flashcard has a front (term) and back (definition). The student must demonstrate they understand the concept — not just recite the definition word-for-word. Grade strictly: if the core meaning is captured, it's correct. If key parts are missing or wrong, it's incorrect. Return JSON only: {"correct": true/false, "feedback": "<brief feedback>"}`
              },
              {
                role: "user",
                content: `Term: ${input.front}\nCorrect definition: ${input.back}\n\nStudent's explanation:\n${input.userExplanation}`
              }
            ],
            response_format: { type: "json_object" }
          });
          const parsed = JSON.parse(aiResult.choices[0].message.content as string);
          return {
            correct: !!parsed.correct,
            feedback: parsed.feedback || (parsed.correct ? "Good explanation!" : "Not quite right."),
          };
        } catch (err) {
          console.error("[learnMode.gradeFeynman] LLM error:", err);
          // On LLM failure, mark as incorrect to be safe
          return { correct: false, feedback: "Could not grade your response. Please try again." };
        }
      }),
  }),

  // ── Daily Study Goal ────────────────────────────────────────────────────────
  dailyGoal: router({
    // Get today's progress + goal setting
    getProgress: protectedProcedure.query(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) return { cardsToday: 0, goal: 20, completed: false };
      return getDailyGoalProgress(me.id, me.dailyCardGoal ?? 20);
    }),
    // Set the daily card goal
    setGoal: protectedProcedure
      .input(z.object({ goal: z.number().min(5).max(200) }))
      .mutation(async ({ input, ctx }) => {
        const me = await getUserByOpenId(ctx.user.openId);
        if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
        await setUserDailyCardGoal(me.id, input.goal);
        return { success: true };
      }),
    // Award bonus XP when daily goal is first completed today
    claimGoalBonus: protectedProcedure.mutation(async ({ ctx }) => {
      const me = await getUserByOpenId(ctx.user.openId);
      if (!me) throw new TRPCError({ code: "UNAUTHORIZED" });
      const progress = await getDailyGoalProgress(me.id, me.dailyCardGoal ?? 20);
      if (!progress.completed) return { awarded: false, xp: 0 };
      // Only award once per day — check if already claimed
      const alreadyClaimed = await checkDailyGoalBonusClaimed(me.id);
      if (alreadyClaimed) return { awarded: false, xp: 0 };
      const bonusXp = 25;
      await updateUserXP(me.id, bonusXp);
      await markDailyGoalBonusClaimed(me.id);
      return { awarded: true, xp: bonusXp };
    }),
  }),
});
export type AppRouter = typeof appRouter;

