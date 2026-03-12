import { and, asc, desc, eq, gt, gte, inArray, isNotNull, lte, ne, or, isNull, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  InsertUser,
  audioRecordings,
  badges,
  battleAnswers,
  battleRooms,
  chatMessages,
  exams,
  flashcards,
  quizAttempts,
  quizQuestions,
  spacedRepetitionCards,
  subjects,
  topics,
  userBadges,
  userTopicProgress,
  users,
  passages,
  passageQuestions,
  passageAttempts,
  userFollows,
  studyGroups,
  groupMembers,
  groupMessages,
  groupSessions,
  groupAnnouncementReactions,
  userActivity,
  groupChallenges,
  groupChallengeAnswers,
  groupXp,
  groupXpLog,
  passageRatings,
  bookmarks,
  flashcardNotes,
  endorsements,
  bossBattleScores,
  feedKudos,
  topicSegmentScores,
  subjectMasteryCrowns,
  questionQualityRatings,
  communityQuestions,
  communityQuestionVotes,
  spinWheelAttempts,
  monthlyWrapped,
  sharedDecks,
  scorePredictionSnapshots,
  customDecks,
  customDeckCards,
  groupStudyChallenges,
  groupStudyChallengeProgress,
  practiceExamAttempts,
  studyPlans,
  studyPlanTasks,
  contentFlags,
  referrals,
  xpShopItems,
  xpShopPurchases,
  studySessions,
  restDays,
  mentalHealthCheckins,
  feynmanAttempts,
  studyRooms,
  studyRoomMembers,
  deckRatings,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

import mysql from "mysql2";
import type { Pool } from "mysql2";

// ─── Helper: map studyGoal to examId (mirrors getExamIdForStudyGoal in routers.ts) ─
function getExamIdFromStudyGoal(studyGoal?: string | null): number | undefined {
  if (!studyGoal) return undefined;
  if (studyGoal === "step2_prep" || studyGoal === "med_student_classes") return 2;
  return 1; // MCAT (premed_classes, mcat_prep)
}

let _db: ReturnType<typeof drizzle> | null = null;
let _pool: Pool | null = null;

function createPool(): Pool | null {
  if (!process.env.DATABASE_URL) return null;
  const pool = mysql.createPool({
    uri: process.env.DATABASE_URL,
    waitForConnections: true,
    connectionLimit: 10,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
  });
  return pool;
}

export async function getDb() {
  if (!_db) {
    try {
      if (!_pool) _pool = createPool();
      if (!_pool) return null;
      _db = drizzle(_pool);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
      _pool = null;
    }
  }
  return _db;
}

// Called when a query fails with ECONNRESET so the next call re-creates the pool
export function resetDbConnection() {
  _db = null;
  if (_pool) {
    _pool.end(() => {});
    _pool = null;
  }
}

// ─── Users ────────────────────────────────────────────────────────────────────
export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) return;

  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  const textFields = ["name", "email", "loginMethod"] as const;

  textFields.forEach((field) => {
    const value = user[field];
    if (value === undefined) return;
    const normalized = value ?? null;
    values[field] = normalized;
    updateSet[field] = normalized;
  });

  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }
  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (user.openId === ENV.ownerOpenId) {
    values.role = "admin";
    updateSet.role = "admin";
  }
  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();

  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}
export async function getUserById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}
export async function getUserByEmail(email: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}
export async function updatePasswordHash(userId: number, passwordHash: string) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ passwordHash }).where(eq(users.id, userId));
}

export async function updateUserXP(userId: number, xpToAdd: number) {
  const db = await getDb();
  if (!db) return;
  const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user[0]) return;
  const newXp = (user[0].xp || 0) + xpToAdd;
  const newLevel = Math.floor(newXp / 200) + 1;
  await db.update(users).set({ xp: newXp, level: newLevel, lastStudiedAt: new Date() }).where(eq(users.id, userId));
  return { xp: newXp, level: newLevel };
}

export async function updateUserStreak(userId: number) {
  const db = await getDb();
  if (!db) return;
  const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user[0]) return;
  const lastStudied = user[0].lastStudiedAt;
  const now = new Date();
  const oneDayMs = 24 * 60 * 60 * 1000;
  let newStreak = user[0].streakDays || 0;
  if (lastStudied) {
    const diffMs = now.getTime() - lastStudied.getTime();
    if (diffMs < oneDayMs) {
      // same day, no change
    } else if (diffMs < 2 * oneDayMs) {
      newStreak += 1;
    } else {
      newStreak = 1;
    }
  } else {
    newStreak = 1;
  }
  await db.update(users).set({ streakDays: newStreak, lastStudiedAt: now }).where(eq(users.id, userId));
  return newStreak;
}

export async function getLeaderboard(limit = 20) {
  const db = await getDb();
  if (!db) return [];
  return db.select({ id: users.id, name: users.name, username: users.username, xp: users.xp, level: users.level, streakDays: users.streakDays, instagramHandle: users.instagramHandle }).from(users).orderBy(desc(users.xp)).limit(limit);
}

// ─── Exams ────────────────────────────────────────────────────────────────────
export async function getAllExams() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(exams).orderBy(asc(exams.sortOrder));
}

export async function getExamBySlug(slug: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(exams).where(eq(exams.slug, slug)).limit(1);
  return result[0];
}

// ─── Subjects ─────────────────────────────────────────────────────────────────
export async function getSubjectsByExam(examId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(subjects).where(eq(subjects.examId, examId)).orderBy(asc(subjects.sortOrder));
}

export async function getSubjectBySlug(slug: string, examId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(subjects).where(and(eq(subjects.slug, slug), eq(subjects.examId, examId))).limit(1);
  return result[0];
}

// ─── Topics ───────────────────────────────────────────────────────────────────
export async function getTopicsBySubject(subjectId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(topics).where(eq(topics.subjectId, subjectId)).orderBy(asc(topics.sortOrder));
}

export async function getTopicById(topicId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(topics).where(eq(topics.id, topicId)).limit(1);
  return result[0];
}

export async function updateTopicDescription(topicId: number, description: string) {
  const db = await getDb();
  if (!db) return;
  await db.update(topics).set({ description }).where(eq(topics.id, topicId));
}

// ─── Flashcards ───────────────────────────────────────────────────────────────
export async function getFlashcardsByTopic(topicId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(flashcards).where(eq(flashcards.topicId, topicId)).orderBy(asc(flashcards.sortOrder));
}

// ─── Quiz Questions ───────────────────────────────────────────────────────────
export async function getQuizQuestionsByTopic(topicId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(quizQuestions).where(eq(quizQuestions.topicId, topicId)).orderBy(asc(quizQuestions.sortOrder));
}

// ─── User Topic Progress ──────────────────────────────────────────────────────
export async function getUserTopicProgress(userId: number, topicId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(userTopicProgress).where(and(eq(userTopicProgress.userId, userId), eq(userTopicProgress.topicId, topicId))).limit(1);
  return result[0];
}

export async function getUserProgressForSubject(userId: number, subjectId: number) {
  const db = await getDb();
  if (!db) return [];
  const subjectTopics = await db.select({ id: topics.id }).from(topics).where(eq(topics.subjectId, subjectId));
  const topicIds = subjectTopics.map((t) => t.id);
  if (topicIds.length === 0) return [];
  const progress = await db.select().from(userTopicProgress).where(eq(userTopicProgress.userId, userId));
  return progress.filter((p) => topicIds.includes(p.topicId));
}

export async function upsertTopicProgress(userId: number, topicId: number, data: Partial<typeof userTopicProgress.$inferInsert>) {
  const db = await getDb();
  if (!db) return;
  const existing = await getUserTopicProgress(userId, topicId);
  if (existing) {
    await db.update(userTopicProgress).set(data).where(and(eq(userTopicProgress.userId, userId), eq(userTopicProgress.topicId, topicId)));
  } else {
    await db.insert(userTopicProgress).values({ userId, topicId, ...data });
  }
}

export async function unlockNextTopic(userId: number, currentTopicId: number) {
  const db = await getDb();
  if (!db) return;
  const currentTopic = await getTopicById(currentTopicId);
  if (!currentTopic) return;
  const nextTopics = await db.select().from(topics).where(and(eq(topics.subjectId, currentTopic.subjectId), eq(topics.sortOrder, currentTopic.sortOrder + 1))).limit(1);
  if (nextTopics[0]) {
    const nextProgress = await getUserTopicProgress(userId, nextTopics[0].id);
    if (!nextProgress || nextProgress.status === "locked") {
      await upsertTopicProgress(userId, nextTopics[0].id, { status: "unlocked" });
    }
  }
}

export async function getAllUserProgress(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(userTopicProgress).where(eq(userTopicProgress.userId, userId));
}

// ─── Spaced Repetition ────────────────────────────────────────────────────────
export async function getOrCreateSRCard(userId: number, flashcardId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const existing = await db.select().from(spacedRepetitionCards).where(and(eq(spacedRepetitionCards.userId, userId), eq(spacedRepetitionCards.flashcardId, flashcardId))).limit(1);
  if (existing[0]) return existing[0];
  await db.insert(spacedRepetitionCards).values({ userId, flashcardId, nextReviewAt: new Date() });
  const created = await db.select().from(spacedRepetitionCards).where(and(eq(spacedRepetitionCards.userId, userId), eq(spacedRepetitionCards.flashcardId, flashcardId))).limit(1);
  return created[0];
}

export async function updateSRCard(userId: number, flashcardId: number, quality: number, confidenceRating?: number | null) {
  // SM-2 algorithm: quality 0-5 (0-2 = fail, 3-5 = pass)
  const db = await getDb();
  if (!db) return;
  const card = await getOrCreateSRCard(userId, flashcardId);
  if (!card) return;

  let { easeFactor, interval, repetitions } = card;
  if (quality >= 3) {
    if (repetitions === 0) interval = 1;
    else if (repetitions === 1) interval = 6;
    else interval = Math.round(interval * easeFactor);
    repetitions += 1;
    easeFactor = Math.max(1.3, easeFactor + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  } else {
    repetitions = 0;
    interval = 1;
  }

  const nextReviewAt = new Date();
  nextReviewAt.setDate(nextReviewAt.getDate() + interval);

  const setFields: Record<string, unknown> = { easeFactor, interval, repetitions, nextReviewAt, lastReviewedAt: new Date() };
  if (confidenceRating !== undefined) setFields.confidenceRating = confidenceRating;
  await db.update(spacedRepetitionCards).set(setFields as any).where(and(eq(spacedRepetitionCards.userId, userId), eq(spacedRepetitionCards.flashcardId, flashcardId)));
}

// ─── Custom Deck SRS ──────────────────────────────────────────────────────────
export async function getOrCreateCustomDeckSRCard(userId: number, customDeckCardId: number) {
  const db = await getDb();
  if (!db) return null;
  const existing = await db.select().from(spacedRepetitionCards)
    .where(and(eq(spacedRepetitionCards.userId, userId), eq(spacedRepetitionCards.customDeckCardId, customDeckCardId)))
    .limit(1);
  if (existing.length > 0) return existing[0];
  await db.insert(spacedRepetitionCards).values({ userId, customDeckCardId, nextReviewAt: new Date() } as any);
  const created = await db.select().from(spacedRepetitionCards)
    .where(and(eq(spacedRepetitionCards.userId, userId), eq(spacedRepetitionCards.customDeckCardId, customDeckCardId)))
    .limit(1);
  return created[0] ?? null;
}

export async function updateCustomDeckSRCard(userId: number, customDeckCardId: number, quality: number, confidenceRating?: number | null) {
  const db = await getDb();
  if (!db) return;
  const card = await getOrCreateCustomDeckSRCard(userId, customDeckCardId);
  if (!card) return;
  let { easeFactor, interval, repetitions } = card;
  if (quality >= 3) {
    if (repetitions === 0) interval = 1;
    else if (repetitions === 1) interval = 6;
    else interval = Math.round(interval * easeFactor);
    repetitions += 1;
    easeFactor = Math.max(1.3, easeFactor + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  } else {
    repetitions = 0;
    interval = 1;
  }
  const nextReviewAt = new Date();
  nextReviewAt.setDate(nextReviewAt.getDate() + interval);
  const setFields: Record<string, unknown> = { easeFactor, interval, repetitions, nextReviewAt, lastReviewedAt: new Date() };
  if (confidenceRating !== undefined) setFields.confidenceRating = confidenceRating;
  await db.update(spacedRepetitionCards)
    .set(setFields as any)
    .where(and(eq(spacedRepetitionCards.userId, userId), eq(spacedRepetitionCards.customDeckCardId, customDeckCardId)));
}

export async function getDueCustomDeckCards(userId: number, deckId?: number, limit = 50) {
  const db = await getDb();
  if (!db) return [];
  const now = new Date();
  const rows = await db
    .select({
      id: spacedRepetitionCards.id,
      customDeckCardId: spacedRepetitionCards.customDeckCardId,
      easeFactor: spacedRepetitionCards.easeFactor,
      interval: spacedRepetitionCards.interval,
      repetitions: spacedRepetitionCards.repetitions,
      nextReviewAt: spacedRepetitionCards.nextReviewAt,
      lastReviewedAt: spacedRepetitionCards.lastReviewedAt,
      front: customDeckCards.front,
      back: customDeckCards.back,
      frontImageUrl: customDeckCards.frontImageUrl,
      backImageUrl: customDeckCards.backImageUrl,
      cardType: customDeckCards.cardType,
      occlusionData: customDeckCards.occlusionData,
      deckId: customDeckCards.deckId,
    })
    .from(spacedRepetitionCards)
    .innerJoin(customDeckCards, eq(spacedRepetitionCards.customDeckCardId, customDeckCards.id))
    .where(
      and(
        eq(spacedRepetitionCards.userId, userId),
        lte(spacedRepetitionCards.nextReviewAt, now),
        isNotNull(spacedRepetitionCards.customDeckCardId),
        deckId !== undefined ? eq(customDeckCards.deckId, deckId) : undefined
      )
    )
    .orderBy(asc(spacedRepetitionCards.nextReviewAt))
    .limit(limit);
  return rows;
}

export async function getDueCustomDeckCount(userId: number): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  // Return 0 while user is on break
  const [userBreakRow] = await db
    .select({ breakModeActive: users.breakModeActive, breakEndDate: users.breakEndDate })
    .from(users)
    .where(eq(users.id, userId));
  if (userBreakRow?.breakModeActive && userBreakRow.breakEndDate && userBreakRow.breakEndDate > Date.now()) return 0;
  const now = new Date();
  const [row] = await db
    .select({ count: sql<number>`count(*)` })
    .from(spacedRepetitionCards)
    .where(
      and(
        eq(spacedRepetitionCards.userId, userId),
        lte(spacedRepetitionCards.nextReviewAt, now),
        isNotNull(spacedRepetitionCards.customDeckCardId)
      )
    );
  return Number(row?.count ?? 0);
}

export async function getDueCards(userId: number, topicId: number) {
  const db = await getDb();
  if (!db) return [];
  const topicFlashcards = await getFlashcardsByTopic(topicId);
  const flashcardIds = topicFlashcards.map((f) => f.id);
  if (flashcardIds.length === 0) return [];
  const now = new Date();
  const srCards = await db.select().from(spacedRepetitionCards).where(and(eq(spacedRepetitionCards.userId, userId), gte(sql`1`, sql`0`))).orderBy(asc(spacedRepetitionCards.nextReviewAt));
  const dueCards = srCards.filter((c) => c.flashcardId !== null && flashcardIds.includes(c.flashcardId) && c.nextReviewAt <= now);
  return dueCards;
}

// ─── Study Mode: Adaptive Session ────────────────────────────────────────────
/**
 * Returns ALL cards for a Study Mode session on a topic (Quizlet-style — no cap).
 * Priority: LEARNING cards first, then NEW cards, then REVIEW (due).
 */
export async function getStudySessionCards(userId: number, topicId: number) {
  const db = await getDb();
  if (!db) return [];
  const topicFlashcards = await getFlashcardsByTopic(topicId);
  if (topicFlashcards.length === 0) return [];
  const flashcardIds = topicFlashcards.map((f) => f.id);
  const now = new Date();
  const srRecords = await db
    .select()
    .from(spacedRepetitionCards)
    .where(and(eq(spacedRepetitionCards.userId, userId), inArray(spacedRepetitionCards.flashcardId, flashcardIds)));
  const srByCardId = new Map(srRecords.map((r) => [r.flashcardId!, r]));
  const learningCards: typeof topicFlashcards = [];
  const reviewDueCards: typeof topicFlashcards = [];
  const newCards: typeof topicFlashcards = [];
  for (const card of topicFlashcards) {
    const sr = srByCardId.get(card.id);
    if (!sr) {
      newCards.push(card);
    } else if (sr.cardStatus === "LEARNING") {
      learningCards.push(card);
    } else if (sr.cardStatus === "MASTERED") {
      if (sr.nextReviewAt <= now) reviewDueCards.push(card);
    } else {
      // NEW or REVIEW
      if (sr.nextReviewAt <= now) reviewDueCards.push(card);
      else if (sr.cardStatus === "NEW") newCards.push(card);
    }
  }
  // No caps — include ALL cards in priority order
  const batch = [...learningCards, ...newCards, ...reviewDueCards];
  // If all mastered and nothing due, return ALL mastered cards for a refresher
  if (batch.length === 0) {
    const mastered = topicFlashcards.filter((c) => srByCardId.get(c.id)?.cardStatus === "MASTERED");
    batch.push(...mastered);
  }
  return batch.map((card) => ({ ...card, srsRecord: srByCardId.get(card.id) ?? null }));
}

/**
 * SM-2 update for a single card after a Study Mode answer.
 * correct=true → quality 4; correct=false → quality 1
 */
export async function updateStudyModeCard(userId: number, flashcardId: number, correct: boolean) {
  const db = await getDb();
  if (!db) return;
  const card = await getOrCreateSRCard(userId, flashcardId);
  if (!card) return;

  const quality = correct ? 4 : 1;
  let { easeFactor, interval, repetitions } = card;
  let newStatus: "NEW" | "LEARNING" | "REVIEW" | "MASTERED";

  if (quality >= 3) {
    if (repetitions === 0) interval = 1;
    else if (repetitions === 1) interval = 6;
    else interval = Math.round(interval * easeFactor);
    repetitions += 1;
    easeFactor = Math.max(1.3, easeFactor + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
    newStatus = repetitions >= 3 && interval >= 21 ? "MASTERED" : "REVIEW";
  } else {
    repetitions = 0;
    interval = 1;
    newStatus = "LEARNING";
  }

  const nextReviewAt = new Date();
  nextReviewAt.setDate(nextReviewAt.getDate() + interval);

  await db
    .update(spacedRepetitionCards)
    .set({ easeFactor, interval, repetitions, nextReviewAt, lastReviewedAt: new Date(), cardStatus: newStatus })
    .where(and(eq(spacedRepetitionCards.userId, userId), eq(spacedRepetitionCards.flashcardId, flashcardId)));

  return { newStatus, interval, nextReviewAt };
}

// ─── Quiz Attempts ────────────────────────────────────────────────────────────
export async function saveQuizAttempt(userId: number, topicId: number, score: number, passed: boolean, answers: { questionId: number; selected: string; correct: boolean }[]) {
  const db = await getDb();
  if (!db) return;
  await db.insert(quizAttempts).values({ userId, topicId, score, passed, answers });
  await upsertTopicProgress(userId, topicId, {
    quizAttempts: sql`quizAttempts + 1` as unknown as number,
    lastScore: score,
    bestScore: sql`GREATEST(bestScore, ${score})` as unknown as number,
    status: passed ? "passed" : "in_progress",
    passedAt: passed ? new Date() : undefined,
  });
  if (passed) {
    await unlockNextTopic(userId, topicId);
  }
}

export async function getQuizHistory(userId: number, topicId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(quizAttempts).where(and(eq(quizAttempts.userId, userId), eq(quizAttempts.topicId, topicId))).orderBy(desc(quizAttempts.completedAt)).limit(10);
}

export async function getTopicAverageScore(topicId: number) {
  const db = await getDb();
  if (!db) return 0;
  const result = await db.select({ avg: sql<number>`AVG(score)` }).from(quizAttempts).where(eq(quizAttempts.topicId, topicId));
  return result[0]?.avg || 0;
}

// ─── Badges ───────────────────────────────────────────────────────────────────
export async function getAllBadges() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(badges);
}

export async function getUserBadges(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select({ badge: badges, earnedAt: userBadges.earnedAt }).from(userBadges).innerJoin(badges, eq(userBadges.badgeId, badges.id)).where(eq(userBadges.userId, userId));
}

export async function awardBadge(userId: number, badgeSlug: string): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const badge = await db.select().from(badges).where(eq(badges.slug, badgeSlug)).limit(1);
  if (!badge[0]) return false;
  const existing = await db.select().from(userBadges).where(and(eq(userBadges.userId, userId), eq(userBadges.badgeId, badge[0].id))).limit(1);
  if (!existing[0]) {
    await db.insert(userBadges).values({ userId, badgeId: badge[0].id });
    return true; // newly awarded
  }
  return false; // already had it
}

export async function checkAndAwardBadges(userId: number) {
  const db = await getDb();
  if (!db) return [];
  const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user[0]) return [];
  const awarded: string[] = [];
  const { xp, streakDays } = user[0];
  // Helper: award badge and log activity if newly awarded
  const awardAndLog = async (slug: string, name: string) => {
    const wasNew = await awardBadge(userId, slug);
    awarded.push(slug);
    if (wasNew) {
      await logActivity(userId, "badge_earned", { slug, name });
    }
  };
  if (xp >= 100) await awardAndLog("xp-100", "XP Milestone: 100");
  if (xp >= 500) await awardAndLog("xp-500", "XP Milestone: 500");
  if (xp >= 1000) await awardAndLog("xp-1000", "XP Milestone: 1000");
  if (streakDays >= 3) await awardAndLog("streak-3", "3-Day Streak");
  if (streakDays >= 7) await awardAndLog("streak-7", "7-Day Streak");
  if (streakDays >= 30) await awardAndLog("streak-30", "30-Day Streak");
  const passedAttempts = await db.select().from(quizAttempts).where(and(eq(quizAttempts.userId, userId), eq(quizAttempts.passed, true))).limit(1);
  if (passedAttempts.length > 0) await awardAndLog("first-pass", "First Pass");
  const perfectAttempts = await db.select().from(quizAttempts).where(and(eq(quizAttempts.userId, userId), eq(quizAttempts.score, 100))).limit(1);
  if (perfectAttempts.length > 0) await awardAndLog("perfect-score", "Perfect Score");
  return awarded;
}

// ─── Chat Messages ────────────────────────────────────────────────────────────
export async function getChatHistory(userId: number, limit = 50) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(chatMessages).where(eq(chatMessages.userId, userId)).orderBy(asc(chatMessages.createdAt)).limit(limit);
}

export async function saveChatMessage(userId: number, role: "user" | "assistant", content: string) {
  const db = await getDb();
  if (!db) return;
  await db.insert(chatMessages).values({ userId, role, content });
}

// ─── Audio Recordings ─────────────────────────────────────────────────────────
export async function saveAudioRecording(userId: number, flashcardId: number, audioUrl: string, transcription?: string) {
  const db = await getDb();
  if (!db) return;
  await db.insert(audioRecordings).values({ userId, flashcardId, audioUrl, transcription });
}

export async function getAudioRecordingsForFlashcard(userId: number, flashcardId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(audioRecordings).where(and(eq(audioRecordings.userId, userId), eq(audioRecordings.flashcardId, flashcardId))).orderBy(desc(audioRecordings.createdAt)).limit(5);
}

// ─── Resume / Progress Summaries ─────────────────────────────────────────────
export async function getLastStudiedTopic(userId: number) {
  const db = await getDb();
  if (!db) return null;
  // Most recently updated progress rows, pick the first one that has flashcard content
  const rows = await db
    .select()
    .from(userTopicProgress)
    .where(and(eq(userTopicProgress.userId, userId)))
    .orderBy(desc(userTopicProgress.updatedAt))
    .limit(20);
  if (!rows.length) return null;
  // Find the first topic that actually has flashcards
  let progress = rows[0];
  for (const row of rows) {
    const fcCount = await db.select({ id: flashcards.id }).from(flashcards).where(eq(flashcards.topicId, row.topicId)).limit(1);
    if (fcCount.length > 0) { progress = row; break; }
  }
  const topic = await getTopicById(progress.topicId);
  if (!topic) return null;
  // Get subject and exam for building the URL
  const subjectRows = await db.select().from(subjects).where(eq(subjects.id, topic.subjectId)).limit(1);
  const subject = subjectRows[0];
  if (!subject) return null;
  const examRows = await db.select().from(exams).where(eq(exams.id, subject.examId)).limit(1);
  const exam = examRows[0];
  if (!exam) return null;
  return {
    topicId: topic.id,
    topicName: topic.name,
    subjectName: subject.name,
    examName: exam.name,
    examSlug: exam.slug,
    subjectSlug: subject.slug,
    lastCardIndex: progress.lastCardIndex,
    status: progress.status,
  };
}

export async function getExamProgressSummary(userId: number) {
  const db = await getDb();
  if (!db) return [];
  // Get all exams with topic counts and passed counts
  const allExams = await db.select().from(exams).orderBy(asc(exams.sortOrder));
  const results = await Promise.all(
    allExams.map(async (exam) => {
      const examSubjects = await db.select().from(subjects).where(eq(subjects.examId, exam.id));
      const subjectIds = examSubjects.map((s) => s.id);
      if (subjectIds.length === 0) return { examId: exam.id, examSlug: exam.slug, totalTopics: 0, passedTopics: 0 };
      // Get all topics for this exam's subjects
      const allTopics = await Promise.all(subjectIds.map((sid) => db.select().from(topics).where(eq(topics.subjectId, sid))));
      const topicIds = allTopics.flat().map((t) => t.id);
      if (topicIds.length === 0) return { examId: exam.id, examSlug: exam.slug, totalTopics: 0, passedTopics: 0 };
      const progressRows = await db
        .select()
        .from(userTopicProgress)
        .where(and(eq(userTopicProgress.userId, userId)));
      const passedTopics = progressRows.filter((p) => topicIds.includes(p.topicId) && p.status === "passed").length;
      return { examId: exam.id, examSlug: exam.slug, totalTopics: topicIds.length, passedTopics };
    })
  );
  return results;
}

export async function getSubjectProgressSummary(userId: number, examSlug: string) {
  const db = await getDb();
  if (!db) return [];
  const examRows = await db.select().from(exams).where(eq(exams.slug, examSlug)).limit(1);
  const exam = examRows[0];
  if (!exam) return [];
  const examSubjects = await db.select().from(subjects).where(eq(subjects.examId, exam.id)).orderBy(asc(subjects.sortOrder));
  const results = await Promise.all(
    examSubjects.map(async (subject) => {
      const subjectTopics = await db.select().from(topics).where(eq(topics.subjectId, subject.id));
      const topicIds = subjectTopics.map((t) => t.id);
      if (topicIds.length === 0) return { subjectId: subject.id, subjectSlug: subject.slug, totalTopics: 0, passedTopics: 0 };
      const progressRows = await db
        .select()
        .from(userTopicProgress)
        .where(and(eq(userTopicProgress.userId, userId)));
      const passedTopics = progressRows.filter((p) => topicIds.includes(p.topicId) && p.status === "passed").length;
      return { subjectId: subject.id, subjectSlug: subject.slug, totalTopics: topicIds.length, passedTopics };
    })
  );
  return results;
}

// ─── Gamification: XP with Combo Multiplier ───────────────────────────────────
export async function addXPWithCombo(userId: number, baseXp: number, correct: boolean) {
  const db = await getDb();
  if (!db) return null;
  const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user[0]) return null;

  let newCombo = correct ? (user[0].comboCount || 0) + 1 : 0;
  // Multiplier: 1x for <5, 1.5x for 5-9, 2x for 10-14, 3x for 15+
  const multiplier = newCombo >= 15 ? 3 : newCombo >= 10 ? 2 : newCombo >= 5 ? 1.5 : 1;
  const xpEarned = Math.round(baseXp * multiplier);

  const newXp = (user[0].xp || 0) + xpEarned;
  const oldLevel = Math.floor((user[0].xp || 0) / 200) + 1;
  const newLevel = Math.floor(newXp / 200) + 1;
  // Log level-up activity if level changed
  if (newLevel > oldLevel) {
    await logActivity(userId, "level_up", { level: newLevel, xp: newXp });
  }
  // Reset weekly XP if it's a new week (Monday reset))
  const now = new Date();
  const resetAt = user[0].weeklyXpResetAt;
  let newWeeklyXp = (user[0].weeklyXp || 0) + xpEarned;
  let weeklyXpResetAt = resetAt;
  if (!resetAt || now.getTime() - resetAt.getTime() > 7 * 24 * 60 * 60 * 1000) {
    newWeeklyXp = xpEarned;
    weeklyXpResetAt = now;
  }

  await db.update(users).set({
    xp: newXp,
    level: newLevel,
    comboCount: newCombo,
    weeklyXp: newWeeklyXp,
    weeklyXpResetAt,
    lastStudiedAt: now,
  }).where(eq(users.id, userId));

  return { xp: newXp, level: newLevel, combo: newCombo, multiplier, xpEarned };
}

// ─── Gamification: Streak ────────────────────────────────────────────────────
export async function updateStreakWithFreeze(userId: number) {
  // Kept the same function name so existing call sites don't need updating
  const db = await getDb();
  if (!db) return;
  const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user[0]) return;
  const lastStudied = user[0].lastStudiedAt;
  const now = new Date();
  const oneDayMs = 24 * 60 * 60 * 1000;
  let newStreak = user[0].streakDays || 0;
  if (lastStudied) {
    const diffMs = now.getTime() - lastStudied.getTime();
    if (diffMs < oneDayMs) {
      // Same day — no change to streak
      return newStreak;
    } else if (diffMs < 2 * oneDayMs) {
      // Consecutive day
      newStreak += 1;
    } else {
      // Missed day — enter recovery window instead of zeroing immediately
      const prevStreak = user[0].streakDays || 0;
      if (prevStreak > 0 && !user[0].streakBrokenAt) {
        // Mark the break; streak stays at prevStreak until recovery window expires
        await db.update(users).set({
          streakBrokenAt: now,
          streakBeforeBreak: prevStreak,
          recoveryCardsReviewed: 0,
          lastStudiedAt: now,
        }).where(eq(users.id, userId));
        return prevStreak;
      } else if (user[0].streakBrokenAt) {
        // Already in recovery — just update lastStudiedAt
        await db.update(users).set({ lastStudiedAt: now }).where(eq(users.id, userId));
        return user[0].streakDays;
      }
      newStreak = 1;
    }
  } else {
    newStreak = 1;
  }
  await db.update(users).set({ streakDays: newStreak, streakBrokenAt: null, streakBeforeBreak: 0, recoveryCardsReviewed: 0 }).where(eq(users.id, userId));
  // Log streak milestone activity
  if (newStreak > 0 && (newStreak % 7 === 0 || newStreak === 3 || newStreak === 1)) {
    await logActivity(userId, "streak", { days: newStreak });
  }
  return newStreak;
}
// ─── Gamification: Weekly Leaderboard ────────────────────────────────────────
export async function getWeeklyLeaderboard(limit = 20) {
  const db = await getDb();
  if (!db) return [];
  return db.select({
    id: users.id,
    name: users.name,
    username: users.username,
    weeklyXp: users.weeklyXp,
    level: users.level,
    streakDays: users.streakDays,
    instagramHandle: users.instagramHandle,
  }).from(users).orderBy(desc(users.weeklyXp)).limit(limit);
}

// ─── Gamification: Daily Challenge ───────────────────────────────────────────
export async function getDailyChallengeTopic(examId?: number) {
  const db = await getDb();
  if (!db) return null;
  // Pick a deterministic topic based on today's date, filtered by exam
  const today = new Date();
  const dayOfYear = Math.floor((today.getTime() - new Date(today.getFullYear(), 0, 0).getTime()) / (1000 * 60 * 60 * 24));
  const baseQuery = db.select({ id: topics.id, name: topics.name })
    .from(topics)
    .innerJoin(subjects, eq(topics.subjectId, subjects.id));
  const allTopics = examId
    ? await baseQuery.where(eq(subjects.examId, examId)).orderBy(asc(topics.id))
    : await baseQuery.orderBy(asc(topics.id));
  if (allTopics.length === 0) return null;
  return allTopics[dayOfYear % allTopics.length];
}

export async function getDailyChallengeAttempt(userId: number, date: string) {
  const db = await getDb();
  if (!db) return null;
  const { dailyChallengeAttempts } = await import("../drizzle/schema");
  const result = await db.select().from(dailyChallengeAttempts).where(
    and(eq(dailyChallengeAttempts.userId, userId), eq(dailyChallengeAttempts.challengeDate, date))
  ).limit(1);
  return result[0] || null;
}

export async function saveDailyChallengeAttempt(userId: number, date: string, topicId: number, score: number, xpEarned: number, answers: { questionId: number; selected: string; correct: boolean }[]) {
  const db = await getDb();
  if (!db) return;
  const { dailyChallengeAttempts } = await import("../drizzle/schema");
  await db.insert(dailyChallengeAttempts).values({
    userId,
    challengeDate: date,
    topicId,
    score,
    xpEarned,
    answers,
  });
}

// Count how many consecutive days (ending today) the user has completed the daily challenge
export async function getDailyChallengeStreak(userId: number): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  const { dailyChallengeAttempts } = await import("../drizzle/schema");
  // Get all attempt dates for this user, sorted descending
  const rows = await db
    .select({ challengeDate: dailyChallengeAttempts.challengeDate })
    .from(dailyChallengeAttempts)
    .where(eq(dailyChallengeAttempts.userId, userId))
    .orderBy(desc(dailyChallengeAttempts.challengeDate));
  if (rows.length === 0) return 0;
  const dateSet = new Set(rows.map((r) => r.challengeDate));
  let streak = 0;
  const today = new Date();
  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split("T")[0];
    if (dateSet.has(dateStr)) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}
// ─── Gamification: Boss Battle ────────────────────────────────────────────────
export async function getBossBattleAttempt(userId: number, subjectId: number) {
  const db = await getDb();
  if (!db) return null;
  const { bossBattleAttempts } = await import("../drizzle/schema");
  const result = await db.select().from(bossBattleAttempts).where(
    and(eq(bossBattleAttempts.userId, userId), eq(bossBattleAttempts.subjectId, subjectId))
  ).orderBy(desc(bossBattleAttempts.completedAt)).limit(1);
  return result[0] || null;
}

export async function saveBossBattleAttempt(userId: number, subjectId: number, score: number, passed: boolean, xpEarned: number, answers: { questionId: number; selected: string; correct: boolean }[]) {
  const db = await getDb();
  if (!db) return;
  const { bossBattleAttempts } = await import("../drizzle/schema");
  await db.insert(bossBattleAttempts).values({ userId, subjectId, score, passed, xpEarned, answers });
}

// ─── Gamification: Topic Mastery ─────────────────────────────────────────────
export async function getTopicMastery(userId: number, topicId: number) {
  const db = await getDb();
  if (!db) return 0;
  // Mastery = weighted average of: best quiz score (60%) + SR card performance (40%)
  const progress = await getUserTopicProgress(userId, topicId);
  if (!progress) return 0;
  const quizScore = progress.bestScore || 0;
  // SR performance: ratio of cards with repetitions >= 2
  const allCards = await db.select().from(spacedRepetitionCards).where(
    and(eq(spacedRepetitionCards.userId, userId))
  );
  const topicFlashcards = await getFlashcardsByTopic(topicId);
  const topicCardIds = new Set(topicFlashcards.map((f) => f.id));
  const topicSRCards = allCards.filter((c) => c.flashcardId !== null && topicCardIds.has(c.flashcardId));
  const masteredCards = topicSRCards.filter((c) => c.repetitions >= 2).length;
  const srScore = topicFlashcards.length > 0 ? (masteredCards / topicFlashcards.length) * 100 : 0;
  return Math.round(quizScore * 0.6 + srScore * 0.4);
}

// ─── Gamification: Weak Topics for AI Tutor ──────────────────────────────────
export async function getWeakTopics(userId: number, limit = 5) {
  const db = await getDb();
  if (!db) return [];
  // Topics with quiz attempts where avg score < 70%
  const attempts = await db.select({
    topicId: quizAttempts.topicId,
    avgScore: sql<number>`AVG(score)`,
    attempts: sql<number>`COUNT(*)`,
  }).from(quizAttempts).where(eq(quizAttempts.userId, userId)).groupBy(quizAttempts.topicId).having(sql`AVG(score) < 70`).orderBy(sql`AVG(score) ASC`).limit(limit);

  const result = await Promise.all(attempts.map(async (a) => {
    const topic = await getTopicById(a.topicId);
    return { topicId: a.topicId, topicName: topic?.name || "Unknown", avgScore: a.avgScore, attempts: a.attempts };
  }));
  return result;
}

// ─── Study Battles ────────────────────────────────────────────────────────────
export async function createBattleRoom(
  challengerId: number,
  topicId: number,
  xpWager: number,
  questionIds: number[],
  code: string,
  expiresAt: Date
) {
  const db = await getDb();
  if (!db) throw new Error("No DB");
  await db.insert(battleRooms).values({
    challengerId,
    topicId,
    xpWager,
    questionIds,
    code,
    expiresAt,
    status: "waiting",
  });
  const [room] = await db.select().from(battleRooms).where(eq(battleRooms.code, code)).limit(1);
  return room;
}

export async function getBattleRoom(id: number) {
  const db = await getDb();
  if (!db) return null;
  const [room] = await db.select().from(battleRooms).where(eq(battleRooms.id, id)).limit(1);
  return room ?? null;
}

export async function getBattleRoomByCode(code: string) {
  const db = await getDb();
  if (!db) return null;
  const [room] = await db.select().from(battleRooms).where(eq(battleRooms.code, code)).limit(1);
  return room ?? null;
}

export async function joinBattleRoom(battleId: number, challengedId: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(battleRooms)
    .set({ challengedId, status: "active", startedAt: new Date() })
    .where(eq(battleRooms.id, battleId));
}

export async function saveBattleAnswer(
  battleId: number,
  userId: number,
  questionId: number,
  selected: string,
  correct: boolean
) {
  const db = await getDb();
  if (!db) return;
  await db.insert(battleAnswers).values({ battleId, userId, questionId, selected, correct });
}

export async function getBattleAnswers(battleId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(battleAnswers).where(eq(battleAnswers.battleId, battleId));
}

export async function finalizeBattle(
  battleId: number,
  challengerScore: number,
  challengedScore: number,
  winnerId: number | null,
  xpTransferred: number
) {
  const db = await getDb();
  if (!db) return;
  await db.update(battleRooms)
    .set({ status: "finished", challengerScore, challengedScore, winnerId, xpTransferred, finishedAt: new Date() })
    .where(eq(battleRooms.id, battleId));
}

export async function getOpenBattles(excludeUserId: number) {
  const db = await getDb();
  if (!db) return [];
  // Return waiting battles not created by this user, not expired
  const rows = await db.select({
    id: battleRooms.id,
    code: battleRooms.code,
    topicId: battleRooms.topicId,
    xpWager: battleRooms.xpWager,
    challengerId: battleRooms.challengerId,
    expiresAt: battleRooms.expiresAt,
    createdAt: battleRooms.createdAt,
  }).from(battleRooms)
    .where(and(
      eq(battleRooms.status, "waiting"),
      sql`${battleRooms.challengerId} != ${excludeUserId}`,
      sql`${battleRooms.expiresAt} > NOW()`
    ))
    .orderBy(desc(battleRooms.createdAt))
    .limit(20);
  // Enrich with challenger name and topic name
  const enriched = await Promise.all(rows.map(async (r) => {
    const [challenger] = await db.select({ name: users.name }).from(users).where(eq(users.id, r.challengerId)).limit(1);
    const topic = await getTopicById(r.topicId);
    return { ...r, challengerName: challenger?.name ?? "Unknown", topicName: topic?.name ?? "Unknown" };
  }));
  return enriched;
}

export async function getUserBattles(userId: number) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.select().from(battleRooms)
    .where(sql`(${battleRooms.challengerId} = ${userId} OR ${battleRooms.challengedId} = ${userId})`)
    .orderBy(desc(battleRooms.createdAt))
    .limit(20);
  const enriched = await Promise.all(rows.map(async (r) => {
    const opponentId = r.challengerId === userId ? r.challengedId : r.challengerId;
    const topic = await getTopicById(r.topicId);
    let opponentName = "Waiting...";
    if (opponentId) {
      const [opp] = await db.select({ name: users.name }).from(users).where(eq(users.id, opponentId)).limit(1);
      opponentName = opp?.name ?? "Unknown";
    }
    const myScore = r.challengerId === userId ? r.challengerScore : r.challengedScore;
    const oppScore = r.challengerId === userId ? r.challengedScore : r.challengerScore;
    const won = r.winnerId === userId;
    const tied = r.status === "finished" && r.winnerId === null;
    return {
      id: r.id,
      code: r.code,
      topicName: topic?.name ?? "Unknown",
      xpWager: r.xpWager,
      status: r.status,
      opponentName,
      myScore,
      oppScore,
      won,
      tied,
      xpTransferred: r.xpTransferred,
      createdAt: r.createdAt,
    };
  }));
  return enriched;
}

// ─── Daily Challenge Seeder ───────────────────────────────────────────────────
export async function getTodaysDailyChallengeSeed() {
  const db = await getDb();
  if (!db) return null;
  const { dailyChallengeSeeds } = await import("../drizzle/schema");
  const today = new Date().toISOString().split("T")[0];
  const result = await db.select().from(dailyChallengeSeeds).where(eq(dailyChallengeSeeds.challengeDate, today)).limit(1);
  return result[0] || null;
}

export async function seedDailyChallenge(date?: string): Promise<{ topicId: number; questionIds: number[]; topicName: string } | null> {
  const db = await getDb();
  if (!db) return null;
  const { dailyChallengeSeeds } = await import("../drizzle/schema");
  const targetDate = date || new Date().toISOString().split("T")[0];
  // Check if already seeded for this date
  const existing = await db.select().from(dailyChallengeSeeds).where(eq(dailyChallengeSeeds.challengeDate, targetDate)).limit(1);
  if (existing[0]) {
    const topic = await getTopicById(existing[0].topicId);
    return { topicId: existing[0].topicId, questionIds: existing[0].questionIds, topicName: topic?.name || "Unknown" };
  }
  // Pick a random topic that has at least 10 questions
  const allTopics = await db.select({ id: topics.id, name: topics.name }).from(topics).orderBy(asc(topics.id));
  // Shuffle and find one with enough questions
  const shuffledTopics = allTopics.sort(() => Math.random() - 0.5);
  let selectedTopic: { id: number; name: string } | null = null;
  let selectedQuestionIds: number[] = [];
  for (const t of shuffledTopics) {
    const qs = await getQuizQuestionsByTopic(t.id);
    if (qs.length >= 10) {
      selectedTopic = t;
      selectedQuestionIds = qs.sort(() => Math.random() - 0.5).slice(0, 10).map((q) => q.id);
      break;
    }
  }
  if (!selectedTopic || selectedQuestionIds.length === 0) return null;
  // Save the seed
  await db.insert(dailyChallengeSeeds).values({
    challengeDate: targetDate,
    topicId: selectedTopic.id,
    questionIds: selectedQuestionIds,
  });
  return { topicId: selectedTopic.id, questionIds: selectedQuestionIds, topicName: selectedTopic.name };
}

export async function getDailyChallengeSeeds(limit = 7) {
  const db = await getDb();
  if (!db) return [];
  const { dailyChallengeSeeds } = await import("../drizzle/schema");
  const seeds = await db.select().from(dailyChallengeSeeds).orderBy(desc(dailyChallengeSeeds.challengeDate)).limit(limit);
  return Promise.all(seeds.map(async (s) => {
    const topic = await getTopicById(s.topicId);
    return { ...s, topicName: topic?.name || "Unknown" };
  }));
}

// ─── Mastery Decay Job ────────────────────────────────────────────────────────
export async function runMasteryDecay(): Promise<{ usersAffected: number; topicsDecayed: number }> {
  const db = await getDb();
  if (!db) return { usersAffected: 0, topicsDecayed: 0 };
  const { masteryDecayLog } = await import("../drizzle/schema");
  const today = new Date().toISOString().split("T")[0];
  // Check if decay already ran today
  const alreadyRan = await db.select().from(masteryDecayLog).where(eq(masteryDecayLog.runDate, today)).limit(1);
  if (alreadyRan[0]) return { usersAffected: alreadyRan[0].usersAffected, topicsDecayed: alreadyRan[0].topicsDecayed };
  // Find all topic progress records not updated in 7+ days
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const staleProgress = await db.select().from(userTopicProgress).where(
    and(
      sql`${userTopicProgress.updatedAt} < ${sevenDaysAgo}`,
      sql`${userTopicProgress.bestScore} > 0`
    )
  );
  // Apply 5-point decay to bestScore (floor at 0)
  const affectedUserIds = new Set<number>();
  let topicsDecayed = 0;
  for (const p of staleProgress) {
    const newScore = Math.max(0, (p.bestScore || 0) - 5);
    if (newScore !== p.bestScore) {
      await db.update(userTopicProgress)
        .set({ bestScore: newScore })
        .where(eq(userTopicProgress.id, p.id));
      affectedUserIds.add(p.userId);
      topicsDecayed++;
    }
  }
  const usersAffected = affectedUserIds.size;
  // Log the decay run
  await db.insert(masteryDecayLog).values({ runDate: today, usersAffected, topicsDecayed });
  return { usersAffected, topicsDecayed };
}

export async function getMasteryDecayLogs(limit = 10) {
  const db = await getDb();
  if (!db) return [];
  const { masteryDecayLog } = await import("../drizzle/schema");
  return db.select().from(masteryDecayLog).orderBy(desc(masteryDecayLog.runDate)).limit(limit);
}

// ─── Passages ─────────────────────────────────────────────────────────────────

export async function getPassagesByTopic(topicId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(passages)
    .where(eq(passages.topicId, topicId))
    .orderBy(asc(passages.sortOrder), asc(passages.id));
}

export async function getPassageWithQuestions(passageId: number) {
  const db = await getDb();
  if (!db) return null;
  const [passage] = await db
    .select()
    .from(passages)
    .where(eq(passages.id, passageId))
    .limit(1);
  if (!passage) return null;
  const questions = await db
    .select()
    .from(passageQuestions)
    .where(eq(passageQuestions.passageId, passageId))
    .orderBy(asc(passageQuestions.sortOrder));
  return { ...passage, questions };
}

export async function getPassageAttemptsByUser(userId: number, topicId: number) {
  const db = await getDb();
  if (!db) return [];
  // Get all passage IDs for this topic
  const topicPassages = await db
    .select({ id: passages.id })
    .from(passages)
    .where(eq(passages.topicId, topicId));
  if (topicPassages.length === 0) return [];
  const passageIds = topicPassages.map((p) => p.id);
  // Get attempts for these passages
  const attempts = await db
    .select()
    .from(passageAttempts)
    .where(
      and(
        eq(passageAttempts.userId, userId),
        sql`${passageAttempts.passageId} IN (${sql.join(passageIds.map((id) => sql`${id}`), sql`, `)})`
      )
    )
    .orderBy(desc(passageAttempts.completedAt));
  return attempts;
}

export async function recordPassageAttempt(
  userId: number,
  passageId: number,
  score: number,
  total: number,
  xpEarned: number
) {
  const db = await getDb();
  if (!db) return null;
  const [result] = await db.insert(passageAttempts).values({
    userId,
    passageId,
    score,
    total,
    xpEarned,
  });
  return result;
}

export async function getPassageCompletionMap(userId: number, topicId: number): Promise<Record<number, { score: number; total: number; xpEarned: number }>> {
  const attempts = await getPassageAttemptsByUser(userId, topicId);
  const map: Record<number, { score: number; total: number; xpEarned: number }> = {};
  for (const a of attempts) {
    // Keep best score per passage
    if (!map[a.passageId] || a.score > map[a.passageId].score) {
      map[a.passageId] = { score: a.score, total: a.total, xpEarned: a.xpEarned };
    }
  }
  return map;
}

export async function getPassageStatsForUser(userId: number) {
  const db = await getDb();
  if (!db) return { totalCompleted: 0, avgScore: 0, perfectCount: 0, totalXpEarned: 0 };
  // Get best attempt per passage
  const attempts = await db
    .select()
    .from(passageAttempts)
    .where(eq(passageAttempts.userId, userId));
  // Deduplicate: keep best score per passage
  const best: Record<number, typeof attempts[0]> = {};
  for (const a of attempts) {
    if (!best[a.passageId] || a.score > best[a.passageId].score) {
      best[a.passageId] = a;
    }
  }
  const bestList = Object.values(best);
  const totalCompleted = bestList.length;
  const avgScore = totalCompleted > 0
    ? Math.round(bestList.reduce((sum, a) => sum + (a.score / a.total) * 100, 0) / totalCompleted)
    : 0;
  const perfectCount = bestList.filter((a) => a.score === a.total).length;
  const totalXpEarned = bestList.reduce((sum, a) => sum + a.xpEarned, 0);
  return { totalCompleted, avgScore, perfectCount, totalXpEarned };
}



export async function getPassageCompletionCountForSubject(userId: number, subjectId: number): Promise<{ topicId: number; completedCount: number; totalCount: number }[]> {
  const db = await getDb();
  if (!db) return [];
  // Get all topics for this subject
  const topicList = await db.select({ id: topics.id }).from(topics).where(eq(topics.subjectId, subjectId));
  const results = await Promise.all(topicList.map(async (t) => {
    const [passageRows, attemptRows] = await Promise.all([
      db.select({ id: passages.id }).from(passages).where(eq(passages.topicId, t.id)),
      db.select({ passageId: passageAttempts.passageId }).from(passageAttempts).where(eq(passageAttempts.userId, userId)),
    ]);
    const completedIds = new Set(attemptRows.map((a) => a.passageId));
    const completedCount = passageRows.filter((p) => completedIds.has(p.id)).length;
    return { topicId: t.id, completedCount, totalCount: passageRows.length };
  }));
  return results;
}

// ─── Profile Social Links ─────────────────────────────────────────────────────
export async function updateInstagramHandle(userId: number, handle: string | null) {
  const db = await getDb();
  if (!db) return;
  // Strip leading @ if user typed it
  const cleaned = handle ? handle.replace(/^@/, "").trim() : null;
  await db.update(users).set({ instagramHandle: cleaned }).where(eq(users.id, userId));
}

// ─── Social Links ─────────────────────────────────────────────────────────────
export async function updateSocialLinks(userId: number, links: { twitterHandle?: string | null; linkedinHandle?: string | null }) {
  const db = await getDb();
  if (!db) return;
  const update: Record<string, string | null> = {};
  if ("twitterHandle" in links) update.twitterHandle = links.twitterHandle ? links.twitterHandle.replace(/^@/, "").trim() : null;
  if ("linkedinHandle" in links) update.linkedinHandle = links.linkedinHandle ? links.linkedinHandle.trim() : null;
  if (Object.keys(update).length > 0) {
    await db.update(users).set(update).where(eq(users.id, userId));
  }
}

// ─── Public Profile ───────────────────────────────────────────────────────────
export async function getPublicProfile(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select({
    id: users.id,
    name: users.name,
    username: users.username,
    level: users.level,
    xp: users.xp,
    streakDays: users.streakDays,
    instagramHandle: users.instagramHandle,
    twitterHandle: users.twitterHandle,
    linkedinHandle: users.linkedinHandle,
    createdAt: users.createdAt,
    bio: users.bio,
    profileViews: users.profileViews,
    lastActiveAt: users.lastActiveAt,
  }).from(users).where(eq(users.id, userId)).limit(1);
  return result[0];
}

// ─── Username ─────────────────────────────────────────────────────────────────
export async function setUsername(userId: number, username: string) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ username }).where(eq(users.id, userId));
}

export async function isUsernameAvailable(username: string, excludeUserId?: number) {
  const db = await getDb();
  if (!db) return false;
  const result = await db.select({ id: users.id }).from(users).where(eq(users.username, username)).limit(1);
  if (result.length === 0) return true;
  return excludeUserId !== undefined && result[0].id === excludeUserId;
}

export async function getUserByUsername(username: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select({
    id: users.id,
    name: users.name,
    username: users.username,
    level: users.level,
    xp: users.xp,
    streakDays: users.streakDays,
    instagramHandle: users.instagramHandle,
    twitterHandle: users.twitterHandle,
    linkedinHandle: users.linkedinHandle,
    createdAt: users.createdAt,
    bio: users.bio,
    profileViews: users.profileViews,
    lastActiveAt: users.lastActiveAt,
  }).from(users).where(eq(users.username, username)).limit(1);
  return result[0];
}

// ─── Follows ──────────────────────────────────────────────────────────────────
export async function followUser(followerId: number, followingId: number) {
  const db = await getDb();
  if (!db) return;
  // Ignore if already following
  const existing = await db.select({ id: userFollows.id }).from(userFollows)
    .where(and(eq(userFollows.followerId, followerId), eq(userFollows.followingId, followingId))).limit(1);
  if (existing.length > 0) return;
  await db.insert(userFollows).values({ followerId, followingId });
}

export async function unfollowUser(followerId: number, followingId: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(userFollows).where(and(eq(userFollows.followerId, followerId), eq(userFollows.followingId, followingId)));
}

export async function isFollowing(followerId: number, followingId: number) {
  const db = await getDb();
  if (!db) return false;
  const result = await db.select({ id: userFollows.id }).from(userFollows)
    .where(and(eq(userFollows.followerId, followerId), eq(userFollows.followingId, followingId))).limit(1);
  return result.length > 0;
}

export async function getFollowingIds(followerId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select({ followingId: userFollows.followingId }).from(userFollows).where(eq(userFollows.followerId, followerId));
}

export async function getFollowCounts(userId: number) {
  const db = await getDb();
  if (!db) return { following: 0, followers: 0 };
  const [followingRows, followerRows] = await Promise.all([
    db.select({ id: userFollows.id }).from(userFollows).where(eq(userFollows.followerId, userId)),
    db.select({ id: userFollows.id }).from(userFollows).where(eq(userFollows.followingId, userId)),
  ]);
  return { following: followingRows.length, followers: followerRows.length };
}

export async function getFriendsLeaderboard(followerId: number) {
  const db = await getDb();
  if (!db) return [];
  const followingIds = (await getFollowingIds(followerId)).map((r) => r.followingId);
  // Always include self
  const ids = Array.from(new Set([followerId, ...followingIds]));
  if (ids.length === 0) return [];
  const result = await db.select({
    id: users.id,
    name: users.name,
    username: users.username,
    xp: users.xp,
    weeklyXp: users.weeklyXp,
    level: users.level,
    streakDays: users.streakDays,
    instagramHandle: users.instagramHandle,
  }).from(users).where(inArray(users.id, ids)).orderBy(desc(users.xp));
  return result;
}

export async function getFollowerIds(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select({ followerId: userFollows.followerId }).from(userFollows).where(eq(userFollows.followingId, userId));
}

export async function getFriendsLeaderboardWithMutual(currentUserId: number) {
  const db = await getDb();
  if (!db) return [];
  const [followingRows, followerRows] = await Promise.all([
    getFollowingIds(currentUserId),
    getFollowerIds(currentUserId),
  ]);
  const followingSet = new Set(followingRows.map((r) => r.followingId));
  const followerSet = new Set(followerRows.map((r) => r.followerId));
  const ids = Array.from(new Set([currentUserId, ...Array.from(followingSet)]));
  if (ids.length === 0) return [];
  const result = await db.select({
    id: users.id,
    name: users.name,
    username: users.username,
    xp: users.xp,
    weeklyXp: users.weeklyXp,
    level: users.level,
    streakDays: users.streakDays,
    instagramHandle: users.instagramHandle,
  }).from(users).where(inArray(users.id, ids)).orderBy(desc(users.xp));
  return result.map((u) => ({
    ...u,
    isMutual: u.id !== currentUserId && followingSet.has(u.id) && followerSet.has(u.id),
  }));
}

export async function searchUsers(query: string, limit = 10) {
  const db = await getDb();
  if (!db) return [];
  const q = `%${query.replace(/^@/, "")}%`;
  return db.select({
    id: users.id,
    name: users.name,
    username: users.username,
    level: users.level,
    xp: users.xp,
    streakDays: users.streakDays,
    instagramHandle: users.instagramHandle,
  }).from(users)
    .where(sql`(${users.name} LIKE ${q} OR ${users.username} LIKE ${q})`)
    .orderBy(desc(users.xp))
    .limit(limit);
}

// ─── Study Groups ─────────────────────────────────────────────────────────────
export async function createStudyGroup(creatorId: number, name: string, description?: string, isPublic = false, maxMembers = 10) {
  const db = await getDb();
  if (!db) return null;
  const [result] = await db.insert(studyGroups).values({ name, description, creatorId, isPublic, maxMembers });
  const groupId = (result as { insertId: number }).insertId;
  await db.insert(groupMembers).values({ groupId, userId: creatorId, role: "owner" });
  return groupId;
}
export async function generateInviteToken(groupId: number, requesterId: number) {
  const db = await getDb();
  if (!db) return null;
  // Only owner can generate token
  const [member] = await db.select({ role: groupMembers.role }).from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, requesterId))).limit(1);
  if (!member || member.role !== "owner") return null;
  const token = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
  await db.update(studyGroups).set({ inviteToken: token }).where(eq(studyGroups.id, groupId));
  return token;
}
export async function joinByToken(token: string, userId: number) {
  const db = await getDb();
  if (!db) return { success: false, error: "db" };
  const [group] = await db.select().from(studyGroups).where(eq(studyGroups.inviteToken, token)).limit(1);
  if (!group) return { success: false, error: "invalid_token" };
  // Check member cap
  const [countRow] = await db.select({ count: sql<number>`COUNT(*)` }).from(groupMembers).where(eq(groupMembers.groupId, group.id));
  const memberCount = Number(countRow?.count ?? 0);
  if (memberCount >= group.maxMembers) return { success: false, error: "full", groupId: group.id };
  await addGroupMember(group.id, userId);
  return { success: true, groupId: group.id };
}
export async function browsePublicGroups(limit = 20) {
  const db = await getDb();
  if (!db) return [];
  const groups = await db.select().from(studyGroups).where(eq(studyGroups.isPublic, true)).orderBy(desc(studyGroups.createdAt)).limit(limit);
  if (groups.length === 0) return [];
  const ids = groups.map((g) => g.id);
  const counts = await db.select({ groupId: groupMembers.groupId, count: sql<number>`COUNT(*)` })
    .from(groupMembers).where(inArray(groupMembers.groupId, ids)).groupBy(groupMembers.groupId);
  const countMap = Object.fromEntries(counts.map((c) => [c.groupId, c.count]));
  return groups.map((g) => ({ ...g, memberCount: Number(countMap[g.id] ?? 1) }));
}
export async function updateGroupSettings(groupId: number, requesterId: number, settings: { isPublic?: boolean; maxMembers?: number; name?: string; description?: string }) {
  const db = await getDb();
  if (!db) return false;
  const [member] = await db.select({ role: groupMembers.role }).from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, requesterId))).limit(1);
  if (!member || member.role !== "owner") return false;
  await db.update(studyGroups).set(settings).where(eq(studyGroups.id, groupId));
  return true;
}

export async function getMyGroups(userId: number) {
  const db = await getDb();
  if (!db) return [];
  const memberRows = await db.select({ groupId: groupMembers.groupId })
    .from(groupMembers).where(eq(groupMembers.userId, userId));
  if (memberRows.length === 0) return [];
  const ids = memberRows.map((r) => r.groupId);
  const groups = await db.select().from(studyGroups).where(inArray(studyGroups.id, ids)).orderBy(desc(studyGroups.createdAt));
  // Get member counts
  const counts = await db.select({ groupId: groupMembers.groupId, count: sql<number>`COUNT(*)` })
    .from(groupMembers).where(inArray(groupMembers.groupId, ids)).groupBy(groupMembers.groupId);
  const countMap = Object.fromEntries(counts.map((c) => [c.groupId, c.count]));
  return groups.map((g) => ({ ...g, memberCount: countMap[g.id] ?? 1 }));
}

export async function getGroupDetail(groupId: number) {
  const db = await getDb();
  if (!db) return null;
  const [group] = await db.select().from(studyGroups).where(eq(studyGroups.id, groupId)).limit(1);
  if (!group) return null;
  const members = await db.select({
    id: groupMembers.id,
    userId: groupMembers.userId,
    role: groupMembers.role,
    joinedAt: groupMembers.joinedAt,
    name: users.name,
    username: users.username,
    xp: users.xp,
    level: users.level,
    streakDays: users.streakDays,
  }).from(groupMembers)
    .innerJoin(users, eq(groupMembers.userId, users.id))
    .where(eq(groupMembers.groupId, groupId))
    .orderBy(desc(users.xp));
  return { ...group, members };
}

export async function isGroupMember(groupId: number, userId: number) {
  const db = await getDb();
  if (!db) return false;
  const [row] = await db.select({ id: groupMembers.id }).from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, userId))).limit(1);
  return !!row;
}

export async function addGroupMember(groupId: number, userId: number) {
  const db = await getDb();
  if (!db) return;
  const already = await isGroupMember(groupId, userId);
  if (already) return;
  // Enforce maxMembers cap
  const [group] = await db.select({ maxMembers: studyGroups.maxMembers }).from(studyGroups).where(eq(studyGroups.id, groupId)).limit(1);
  if (group) {
    const [countRow] = await db.select({ count: sql<number>`COUNT(*)` }).from(groupMembers).where(eq(groupMembers.groupId, groupId));
    if (Number(countRow?.count ?? 0) >= group.maxMembers) return;
  }
  await db.insert(groupMembers).values({ groupId, userId, role: "member" });
}

export async function removeGroupMember(groupId: number, userId: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(groupMembers).where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, userId)));
}

export async function getGroupMessages(groupId: number, limit = 50) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.select({
    id: groupMessages.id,
    content: groupMessages.content,
    createdAt: groupMessages.createdAt,
    userId: groupMessages.userId,
    name: users.name,
    username: users.username,
  }).from(groupMessages)
    .innerJoin(users, eq(groupMessages.userId, users.id))
    .where(eq(groupMessages.groupId, groupId))
    .orderBy(asc(groupMessages.createdAt))
    .limit(limit);
  return rows;
}

export async function sendGroupMessage(groupId: number, userId: number, content: string) {
  const db = await getDb();
  if (!db) return;
  await db.insert(groupMessages).values({ groupId, userId, content });
}

// ─── User Activity ─────────────────────────────────────────────────────────────
export async function logActivity(userId: number, type: string, payload?: Record<string, unknown>) {
  const db = await getDb();
  if (!db) return;
  await db.insert(userActivity).values({ userId, type, payload: payload ?? null });
}

export async function getUserActivityFeed(userId: number, limit = 20) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(userActivity)
    .where(eq(userActivity.userId, userId))
    .orderBy(desc(userActivity.createdAt))
    .limit(limit);
}

// ─── Follow Suggestions ───────────────────────────────────────────────────────
export async function getFollowSuggestions(userId: number, limit = 5) {
  const db = await getDb();
  if (!db) return [];
  // Get topics the current user has studied
  const myTopics = await db.select({ topicId: userTopicProgress.topicId })
    .from(userTopicProgress).where(eq(userTopicProgress.userId, userId));
  if (myTopics.length === 0) {
    // Fallback: return top XP users not already followed and not self
    const following = await getFollowingIds(userId);
    const followingIds = following.map((r) => r.followingId);
    const excluded = [userId, ...followingIds];
    return db.select({
      id: users.id, name: users.name, username: users.username,
      level: users.level, xp: users.xp, streakDays: users.streakDays,
      instagramHandle: users.instagramHandle,
    }).from(users)
      .where(sql`${users.id} NOT IN (${excluded.join(",")})`)
      .orderBy(desc(users.xp)).limit(limit);
  }
  const topicIds = myTopics.map((r) => r.topicId);
  // Find users who have studied the same topics, excluding self and already-followed
  const following = await getFollowingIds(userId);
  const followingIds = following.map((r) => r.followingId);
  const excluded = [userId, ...followingIds];
  const candidates = await db.select({
    userId: userTopicProgress.userId,
    sharedCount: sql<number>`COUNT(*)`,
  }).from(userTopicProgress)
    .where(and(
      inArray(userTopicProgress.topicId, topicIds),
      sql`${userTopicProgress.userId} NOT IN (${excluded.join(",")})`,
    ))
    .groupBy(userTopicProgress.userId)
    .orderBy(sql`COUNT(*) DESC`)
    .limit(limit);
  if (candidates.length === 0) return [];
  const candidateIds = candidates.map((c) => c.userId);
  const result = await db.select({
    id: users.id, name: users.name, username: users.username,
    level: users.level, xp: users.xp, streakDays: users.streakDays,
    instagramHandle: users.instagramHandle,
  }).from(users).where(inArray(users.id, candidateIds)).orderBy(desc(users.xp));
  return result;
}

// ─── Group Announcements ───────────────────────────────────────────────────────
export async function pinGroupAnnouncement(groupId: number, message: string) {
  const db = await getDb();
  if (!db) return;
  await db.update(studyGroups)
    .set({ pinnedMessage: message, pinnedAt: new Date() })
    .where(eq(studyGroups.id, groupId));
}

export async function unpinGroupAnnouncement(groupId: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(studyGroups)
    .set({ pinnedMessage: null, pinnedAt: null })
    .where(eq(studyGroups.id, groupId));
}

// ─── Group Pomodoro Sessions ───────────────────────────────────────────────────
export async function startGroupSession(groupId: number, userId: number, durationMinutes: number) {
  const db = await getDb();
  if (!db) return null;
  // End any existing active session first
  await db.update(groupSessions)
    .set({ endedAt: new Date() })
    .where(and(eq(groupSessions.groupId, groupId), sql`${groupSessions.endedAt} IS NULL`));
  const [result] = await db.insert(groupSessions)
    .values({ groupId, startedBy: userId, durationMinutes });
  return (result as any).insertId as number;
}

export async function endGroupSession(groupId: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(groupSessions)
    .set({ endedAt: new Date() })
    .where(and(eq(groupSessions.groupId, groupId), sql`${groupSessions.endedAt} IS NULL`));
}

export async function getActiveGroupSession(groupId: number) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(groupSessions)
    .where(and(eq(groupSessions.groupId, groupId), sql`${groupSessions.endedAt} IS NULL`))
    .orderBy(desc(groupSessions.startedAt))
    .limit(1);
  return rows[0] ?? null;
}

// ─── Group Session History ─────────────────────────────────────────────────────
export async function getGroupSessionHistory(groupId: number) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select()
    .from(groupSessions)
    .where(eq(groupSessions.groupId, groupId))
    .orderBy(desc(groupSessions.startedAt))
    .limit(20);
  return rows;
}

export async function getWeeklySessionCount(groupId: number): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const rows = await db
    .select({ count: sql<number>`count(*)` })
    .from(groupSessions)
    .where(
      and(
        eq(groupSessions.groupId, groupId),
        gte(groupSessions.startedAt, weekAgo)
      )
    );
  return Number(rows[0]?.count ?? 0);
}

// ─── Announcement Reactions ────────────────────────────────────────────────────
export async function getAnnouncementReactions(groupId: number) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select()
    .from(groupAnnouncementReactions)
    .where(eq(groupAnnouncementReactions.groupId, groupId));
  // Aggregate: { emoji: string, count: number, userIds: number[] }
  const map = new Map<string, { count: number; userIds: number[] }>();
  for (const row of rows) {
    const existing = map.get(row.emoji) ?? { count: 0, userIds: [] };
    existing.count++;
    existing.userIds.push(row.userId);
    map.set(row.emoji, existing);
  }
  return Array.from(map.entries()).map(([emoji, data]) => ({ emoji, ...data }));
}

export async function toggleAnnouncementReaction(groupId: number, userId: number, emoji: string): Promise<"added" | "removed"> {
  const db = await getDb();
  if (!db) return "removed";
  const existing = await db
    .select()
    .from(groupAnnouncementReactions)
    .where(
      and(
        eq(groupAnnouncementReactions.groupId, groupId),
        eq(groupAnnouncementReactions.userId, userId),
        eq(groupAnnouncementReactions.emoji, emoji)
      )
    )
    .limit(1);
  if (existing.length > 0) {
    await db
      .delete(groupAnnouncementReactions)
      .where(
        and(
          eq(groupAnnouncementReactions.groupId, groupId),
          eq(groupAnnouncementReactions.userId, userId),
          eq(groupAnnouncementReactions.emoji, emoji)
        )
      );
    return "removed";
  } else {
    await db.insert(groupAnnouncementReactions).values({ groupId, userId, emoji });
    return "added";
  }
}

// ─── Topic of the Week ────────────────────────────────────────────────────────
export async function setTopicOfWeek(groupId: number, ownerId: number, topicId: number | null): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const group = await db
    .select()
    .from(studyGroups)
    .where(eq(studyGroups.id, groupId))
    .limit(1);
  if (!group[0] || group[0].creatorId !== ownerId) return false;
  await db
    .update(studyGroups)
    .set({ topicOfWeekId: topicId })
    .where(eq(studyGroups.id, groupId));
  return true;
}

// ─── Question helpers for group challenges ───────────────────────────────────
export async function getQuestionsByTopic(topicId: number) {
  return getQuizQuestionsByTopic(topicId);
}
export async function getQuestionsByIds(ids: number[]) {
  const db = await getDb();
  if (!db || ids.length === 0) return [];
  return db.select().from(quizQuestions).where(inArray(quizQuestions.id, ids));
}
// ─── Group Challenges ─────────────────────────────────────────────────────────
export async function createGroupChallenge(groupId: number, topicId: number, createdBy: number, questionIds: number[], deadlineHours = 24) {
  const db = await getDb();
  if (!db) return null;
  const deadline = new Date(Date.now() + deadlineHours * 60 * 60 * 1000);
  const [result] = await db.insert(groupChallenges).values({ groupId, topicId, createdBy, questionIds, deadline });
  return (result as any).insertId as number;
}

export async function getActiveGroupChallenge(groupId: number) {
  const db = await getDb();
  if (!db) return null;
  const now = new Date();
  const [challenge] = await db.select().from(groupChallenges)
    .where(and(eq(groupChallenges.groupId, groupId), gte(groupChallenges.deadline, now)))
    .orderBy(desc(groupChallenges.createdAt))
    .limit(1);
  return challenge ?? null;
}

export async function getGroupChallengeById(challengeId: number) {
  const db = await getDb();
  if (!db) return null;
  const [challenge] = await db.select().from(groupChallenges).where(eq(groupChallenges.id, challengeId)).limit(1);
  return challenge ?? null;
}

export async function hasUserSubmittedChallenge(challengeId: number, userId: number) {
  const db = await getDb();
  if (!db) return false;
  const [row] = await db.select({ id: groupChallengeAnswers.id }).from(groupChallengeAnswers)
    .where(and(eq(groupChallengeAnswers.challengeId, challengeId), eq(groupChallengeAnswers.userId, userId)))
    .limit(1);
  return !!row;
}

export async function submitGroupChallengeAnswer(challengeId: number, userId: number, answers: number[], score: number) {
  const db = await getDb();
  if (!db) return;
  await db.insert(groupChallengeAnswers).values({ challengeId, userId, answers, score });
}

export async function getGroupChallengeResults(challengeId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select({
    userId: groupChallengeAnswers.userId,
    score: groupChallengeAnswers.score,
    completedAt: groupChallengeAnswers.completedAt,
    name: users.name,
    username: users.username,
  }).from(groupChallengeAnswers)
    .innerJoin(users, eq(groupChallengeAnswers.userId, users.id))
    .where(eq(groupChallengeAnswers.challengeId, challengeId))
    .orderBy(desc(groupChallengeAnswers.score));
}

// ─── Group XP Pool ────────────────────────────────────────────────────────────
export const GROUP_XP_MILESTONES = [100, 250, 500, 1000, 2500, 5000, 10000];

export async function addGroupXP(groupId: number, userId: number, amount: number, reason: string) {
  const db = await getDb();
  if (!db) return null;
  // Upsert group_xp row
  await db.insert(groupXp).values({ groupId, totalXp: amount }).onDuplicateKeyUpdate({ set: { totalXp: sql`${groupXp.totalXp} + ${amount}`, updatedAt: new Date() } });
  await db.insert(groupXpLog).values({ groupId, userId, amount, reason });
  const [row] = await db.select({ totalXp: groupXp.totalXp }).from(groupXp).where(eq(groupXp.groupId, groupId)).limit(1);
  return row?.totalXp ?? 0;
}

export async function getGroupXP(groupId: number) {
  const db = await getDb();
  if (!db) return 0;
  const [row] = await db.select({ totalXp: groupXp.totalXp }).from(groupXp).where(eq(groupXp.groupId, groupId)).limit(1);
  return row?.totalXp ?? 0;
}

export function getGroupMilestone(totalXp: number) {
  const reached = GROUP_XP_MILESTONES.filter((m) => totalXp >= m);
  const next = GROUP_XP_MILESTONES.find((m) => totalXp < m) ?? null;
  return { reached, next, current: reached[reached.length - 1] ?? 0 };
}

// ─── Weekly Recap ─────────────────────────────────────────────────────────────
export async function postWeeklyRecapToAllGroups() {
  const db = await getDb();
  if (!db) return;
  const allGroups = await db.select({ id: studyGroups.id, name: studyGroups.name }).from(studyGroups);
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  for (const group of allGroups) {
    // Top scorer this week (by XP earned in group_xp_log)
    const topScorers = await db.select({
      userId: groupXpLog.userId,
      total: sql<number>`SUM(${groupXpLog.amount})`,
      name: users.name,
    }).from(groupXpLog)
      .innerJoin(users, eq(groupXpLog.userId, users.id))
      .where(and(eq(groupXpLog.groupId, group.id), gte(groupXpLog.createdAt, weekAgo)))
      .groupBy(groupXpLog.userId, users.name)
      .orderBy(desc(sql`SUM(${groupXpLog.amount})`))
      .limit(1);
    // Sessions this week
    const [sessionsRow] = await db.select({ count: sql<number>`COUNT(*)` }).from(groupSessions)
      .where(and(eq(groupSessions.groupId, group.id), gte(groupSessions.startedAt, weekAgo)));
    const sessionCount = Number(sessionsRow?.count ?? 0);
    // Member count
    const [memberRow] = await db.select({ count: sql<number>`COUNT(*)` }).from(groupMembers).where(eq(groupMembers.groupId, group.id));
    const memberCount = Number(memberRow?.count ?? 0);
    if (memberCount === 0) continue;
    const topScorer = topScorers[0];
    const lines = [
      `📊 **Weekly Recap — ${group.name}**`,
      `🏆 Top scorer: ${topScorer ? `${topScorer.name} (+${topScorer.total} group XP)` : "No activity this week"}`,
      `⏱️ Study sessions: ${sessionCount}`,
      `👥 Members: ${memberCount}`,
      `Keep it up! New week, new goals. 💪`,
    ];
    // Post as system message (userId = 0 means system)
    await db.insert(groupMessages).values({ groupId: group.id, userId: 0, content: lines.join("\n") });
  }
}

// ─── Passage Ratings ──────────────────────────────────────────────────────────
export async function upsertPassageRating(userId: number, passageId: number, rating: "easy" | "medium" | "hard") {
  const db = await getDb();
  if (!db) return;
  // Delete existing then insert (MySQL upsert workaround)
  await db.delete(passageRatings).where(and(eq(passageRatings.userId, userId), eq(passageRatings.passageId, passageId)));
  await db.insert(passageRatings).values({ userId, passageId, rating });
}

export async function getPassageRatingCounts(passageId: number) {
  const db = await getDb();
  if (!db) return { easy: 0, medium: 0, hard: 0 };
  const rows = await db.select({
    rating: passageRatings.rating,
    count: sql<number>`COUNT(*)`,
  }).from(passageRatings).where(eq(passageRatings.passageId, passageId)).groupBy(passageRatings.rating);
  const result = { easy: 0, medium: 0, hard: 0 };
  for (const row of rows) {
    result[row.rating] = Number(row.count);
  }
  return result;
}

export async function getUserPassageRating(userId: number, passageId: number) {
  const db = await getDb();
  if (!db) return null;
  const [row] = await db.select({ rating: passageRatings.rating }).from(passageRatings)
    .where(and(eq(passageRatings.userId, userId), eq(passageRatings.passageId, passageId))).limit(1);
  return row?.rating ?? null;
}

// ─── Bookmarks ────────────────────────────────────────────────────────────────
export async function toggleBookmark(userId: number, type: "flashcard" | "question", itemId: number) {
  const db = await getDb();
  if (!db) return { bookmarked: false };
  const existing = await db.select({ id: bookmarks.id }).from(bookmarks)
    .where(and(eq(bookmarks.userId, userId), eq(bookmarks.type, type), eq(bookmarks.itemId, itemId))).limit(1);
  if (existing.length > 0) {
    await db.delete(bookmarks).where(eq(bookmarks.id, existing[0].id));
    return { bookmarked: false };
  } else {
    await db.insert(bookmarks).values({ userId, type, itemId });
    return { bookmarked: true };
  }
}

export async function isBookmarked(userId: number, type: "flashcard" | "question", itemId: number) {
  const db = await getDb();
  if (!db) return false;
  const [row] = await db.select({ id: bookmarks.id }).from(bookmarks)
    .where(and(eq(bookmarks.userId, userId), eq(bookmarks.type, type), eq(bookmarks.itemId, itemId))).limit(1);
  return !!row;
}

export async function getUserBookmarks(userId: number) {
  const db = await getDb();
  if (!db) return { flashcards: [], questions: [] };
  const bms = await db.select().from(bookmarks).where(eq(bookmarks.userId, userId)).orderBy(desc(bookmarks.createdAt));
  const fcIds = bms.filter(b => b.type === "flashcard").map(b => b.itemId);
  const qIds = bms.filter(b => b.type === "question").map(b => b.itemId);
  const fcRows = fcIds.length > 0 ? await db.select({
    id: flashcards.id,
    front: flashcards.front,
    back: flashcards.back,
    topicId: flashcards.topicId,
  }).from(flashcards).where(inArray(flashcards.id, fcIds)) : [];
  const qRows = qIds.length > 0 ? await db.select({
    id: quizQuestions.id,
    question: quizQuestions.question,
    optionA: quizQuestions.optionA,
    optionB: quizQuestions.optionB,
    optionC: quizQuestions.optionC,
    optionD: quizQuestions.optionD,
    correctOption: quizQuestions.correctOption,
    explanation: quizQuestions.explanation,
    topicId: quizQuestions.topicId,
  }).from(quizQuestions).where(inArray(quizQuestions.id, qIds)) : [];
  return { flashcards: fcRows, questions: qRows };
}

// ─── Admin Question Editor ────────────────────────────────────────────────────
export async function updateQuestion(id: number, data: {
  question?: string;
  optionA?: string;
  optionB?: string;
  optionC?: string;
  optionD?: string;
  correctOption?: "A" | "B" | "C" | "D";
  explanation?: string;
  difficulty?: "easy" | "medium" | "hard";
}) {
  const db = await getDb();
  if (!db) return;
  const update: Record<string, unknown> = {};
  if (data.question !== undefined) update.question = data.question;
  if (data.optionA !== undefined) update.optionA = data.optionA;
  if (data.optionB !== undefined) update.optionB = data.optionB;
  if (data.optionC !== undefined) update.optionC = data.optionC;
  if (data.optionD !== undefined) update.optionD = data.optionD;
  if (data.correctOption !== undefined) update.correctOption = data.correctOption;
  if (data.explanation !== undefined) update.explanation = data.explanation;
  if (data.difficulty !== undefined) update.difficulty = data.difficulty;
  if (Object.keys(update).length === 0) return;
  await db.update(quizQuestions).set(update).where(eq(quizQuestions.id, id));
}

export async function deleteQuestion(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(quizQuestions).where(eq(quizQuestions.id, id));
}

export async function getQuestionsForAdmin(topicId?: number, search?: string, limit = 50, offset = 0) {
  const db = await getDb();
  if (!db) return [];
  let query = db.select({
    id: quizQuestions.id,
    topicId: quizQuestions.topicId,
    question: quizQuestions.question,
    optionA: quizQuestions.optionA,
    optionB: quizQuestions.optionB,
    optionC: quizQuestions.optionC,
    optionD: quizQuestions.optionD,
    correctOption: quizQuestions.correctOption,
    explanation: quizQuestions.explanation,
    difficulty: quizQuestions.difficulty,
    topicName: topics.name,
  }).from(quizQuestions)
    .innerJoin(topics, eq(quizQuestions.topicId, topics.id));
  const conditions = [];
  if (topicId) conditions.push(eq(quizQuestions.topicId, topicId));
  if (search) conditions.push(sql`${quizQuestions.question} LIKE ${`%${search}%`}`);
  if (conditions.length > 0) {
    return (query as any).where(and(...conditions)).limit(limit).offset(offset);
  }
  return query.limit(limit).offset(offset);
}

// ─── Flashcard Notes ─────────────────────────────────────────────────────────
export async function upsertFlashcardNote(userId: number, flashcardId: number, note: string) {
  const db = await getDb();
  if (!db) return;
  const existing = await db.select({ id: flashcardNotes.id }).from(flashcardNotes)
    .where(and(eq(flashcardNotes.userId, userId), eq(flashcardNotes.flashcardId, flashcardId))).limit(1);
  if (existing.length > 0) {
    await db.update(flashcardNotes).set({ note }).where(eq(flashcardNotes.id, existing[0].id));
  } else {
    await db.insert(flashcardNotes).values({ userId, flashcardId, note });
  }
}

export async function getFlashcardNote(userId: number, flashcardId: number) {
  const db = await getDb();
  if (!db) return null;
  const [row] = await db.select({ note: flashcardNotes.note }).from(flashcardNotes)
    .where(and(eq(flashcardNotes.userId, userId), eq(flashcardNotes.flashcardId, flashcardId))).limit(1);
  return row?.note ?? null;
}

export async function deleteFlashcardNote(userId: number, flashcardId: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(flashcardNotes).where(and(eq(flashcardNotes.userId, userId), eq(flashcardNotes.flashcardId, flashcardId)));
}

export async function getUserFlashcardNotes(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(flashcardNotes).where(eq(flashcardNotes.userId, userId)).orderBy(desc(flashcardNotes.updatedAt));
}

// ─── Endorsements ────────────────────────────────────────────────────────────
export async function toggleEndorsement(fromUserId: number, toUserId: number) {
  const db = await getDb();
  if (!db) return { endorsed: false };
  const existing = await db.select({ id: endorsements.id }).from(endorsements)
    .where(and(eq(endorsements.fromUserId, fromUserId), eq(endorsements.toUserId, toUserId))).limit(1);
  if (existing.length > 0) {
    await db.delete(endorsements).where(eq(endorsements.id, existing[0].id));
    return { endorsed: false };
  } else {
    await db.insert(endorsements).values({ fromUserId, toUserId });
    return { endorsed: true };
  }
}

export async function getEndorsementCount(toUserId: number) {
  const db = await getDb();
  if (!db) return 0;
  const [row] = await db.select({ count: sql<number>`COUNT(*)` }).from(endorsements).where(eq(endorsements.toUserId, toUserId));
  return Number(row?.count ?? 0);
}

export async function hasEndorsed(fromUserId: number, toUserId: number) {
  const db = await getDb();
  if (!db) return false;
  const [row] = await db.select({ id: endorsements.id }).from(endorsements)
    .where(and(eq(endorsements.fromUserId, fromUserId), eq(endorsements.toUserId, toUserId))).limit(1);
  return !!row;
}

// ─── Profile Views ────────────────────────────────────────────────────────────
export async function incrementProfileViews(userId: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ profileViews: sql`${users.profileViews} + 1` }).where(eq(users.id, userId));
}

// ─── Last Active ──────────────────────────────────────────────────────────────
export async function touchLastActive(userId: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ lastActiveAt: new Date() }).where(eq(users.id, userId));
}

export async function isRecentlyActive(userId: number) {
  const db = await getDb();
  if (!db) return false;
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [row] = await db.select({ lastActiveAt: users.lastActiveAt }).from(users).where(eq(users.id, userId)).limit(1);
  if (!row?.lastActiveAt) return false;
  return row.lastActiveAt >= cutoff;
}

// ─── Bio / Tagline ────────────────────────────────────────────────────────────
export async function updateUserBio(userId: number, bio: string | null) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ bio }).where(eq(users.id, userId));
}

// ─── Battle Win Streak ────────────────────────────────────────────────────────
export async function updateBattleWinStreak(userId: number, won: boolean) {
  const db = await getDb();
  if (!db) return 0;
  const [row] = await db.select({ battleWinStreak: users.battleWinStreak }).from(users).where(eq(users.id, userId)).limit(1);
  const current = row?.battleWinStreak ?? 0;
  const newStreak = won ? current + 1 : 0;
  await db.update(users).set({ battleWinStreak: newStreak }).where(eq(users.id, userId));
  return newStreak;
}

// ─── Boss Battle Scores ───────────────────────────────────────────────────────
export async function recordBossBattleScore(userId: number, subjectId: number, score: number, total: number, timeTakenSeconds?: number) {
  const db = await getDb();
  if (!db) return;
  await db.insert(bossBattleScores).values({ userId, subjectId, score, total, timeTakenSeconds });
}

export async function getBossBattleLeaderboard(subjectId: number, limit = 20) {
  const db = await getDb();
  if (!db) return [];
  // Best score per user for this subject
  const rows = await db.select({
    userId: bossBattleScores.userId,
    score: sql<number>`MAX(${bossBattleScores.score})`,
    total: bossBattleScores.total,
    timeTakenSeconds: sql<number>`MIN(${bossBattleScores.timeTakenSeconds})`,
    name: users.name,
    username: users.username,
    level: users.level,
  }).from(bossBattleScores)
    .innerJoin(users, eq(bossBattleScores.userId, users.id))
    .where(eq(bossBattleScores.subjectId, subjectId))
    .groupBy(bossBattleScores.userId, users.name, users.username, users.level, bossBattleScores.total)
    .orderBy(desc(sql`MAX(${bossBattleScores.score})`), asc(sql`MIN(${bossBattleScores.timeTakenSeconds})`))
    .limit(limit);
  return rows;
}

export async function getGlobalBossBattleLeaderboard(limit = 50) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.select({
    userId: bossBattleScores.userId,
    subjectId: bossBattleScores.subjectId,
    subjectName: subjects.name,
    score: sql<number>`MAX(${bossBattleScores.score})`,
    total: bossBattleScores.total,
    name: users.name,
    username: users.username,
    level: users.level,
  }).from(bossBattleScores)
    .innerJoin(users, eq(bossBattleScores.userId, users.id))
    .innerJoin(subjects, eq(bossBattleScores.subjectId, subjects.id))
    .groupBy(bossBattleScores.userId, bossBattleScores.subjectId, subjects.name, users.name, users.username, users.level, bossBattleScores.total)
    .orderBy(desc(sql`MAX(${bossBattleScores.score})`))
    .limit(limit);
  return rows;
}

// ─── Group Challenge History ──────────────────────────────────────────────────
export async function getGroupChallengeHistory(groupId: number, limit = 20) {
  const db = await getDb();
  if (!db) return [];
  const challenges = await db.select({
    id: groupChallenges.id,
    topicId: groupChallenges.topicId,
    createdBy: groupChallenges.createdBy,
    deadline: groupChallenges.deadline,
    createdAt: groupChallenges.createdAt,
    topicName: topics.name,
  }).from(groupChallenges)
    .innerJoin(topics, eq(groupChallenges.topicId, topics.id))
    .where(eq(groupChallenges.groupId, groupId))
    .orderBy(desc(groupChallenges.createdAt))
    .limit(limit);
  // For each challenge, get participant count and top scorer
  const result = [];
  for (const ch of challenges) {
    const [countRow] = await db.select({ count: sql<number>`COUNT(*)` }).from(groupChallengeAnswers).where(eq(groupChallengeAnswers.challengeId, ch.id));
    const [topRow] = await db.select({
      score: groupChallengeAnswers.score,
      name: users.name,
    }).from(groupChallengeAnswers)
      .innerJoin(users, eq(groupChallengeAnswers.userId, users.id))
      .where(eq(groupChallengeAnswers.challengeId, ch.id))
      .orderBy(desc(groupChallengeAnswers.score))
      .limit(1);
    result.push({
      ...ch,
      participantCount: Number(countRow?.count ?? 0),
      topScorer: topRow ?? null,
    });
  }
  return result;
}

// ─── Group Leaderboard (by total XP) ─────────────────────────────────────────
export async function getGroupsLeaderboard(limit = 50) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.select({
    groupId: groupXp.groupId,
    totalXp: groupXp.totalXp,
    name: studyGroups.name,
    memberCount: sql<number>`(SELECT COUNT(*) FROM group_members WHERE group_members.groupId = ${groupXp.groupId})`,
  }).from(groupXp)
    .innerJoin(studyGroups, eq(groupXp.groupId, studyGroups.id))
    .orderBy(desc(groupXp.totalXp))
    .limit(limit);
  return rows;
}

// ─── Weak Topic Digest ────────────────────────────────────────────────────────
export async function getWeakTopicsForDigest(userId: number, limit = 3) {
  return getWeakTopics(userId, limit);
}

// ─── Night Owl / Early Bird badge check ──────────────────────────────────────
export async function checkTimeBasedBadges(userId: number) {
  const db = await getDb();
  if (!db) return;
  const now = new Date();
  const hour = now.getHours();
  // Night Owl: after midnight (0-4am)
  if (hour >= 0 && hour < 4) {
    await awardBadge(userId, "night-owl");
  }
  // Early Bird: before 7am
  if (hour >= 5 && hour < 7) {
    await awardBadge(userId, "early-bird");
  }
}

// ─── Perfect Week badge check ─────────────────────────────────────────────────
export async function checkPerfectWeekBadge(userId: number) {
  const db = await getDb();
  if (!db) return;
  const streak = await getDailyChallengeStreak(userId);
  if (streak >= 7) {
    await awardBadge(userId, "perfect-week");
  }
}

// ─── Battle Blaze badge check (battle win streak) ────────────────────────────
export async function checkOnFireBadge(userId: number, battleWinStreak: number) {
  if (battleWinStreak >= 3) {
    await awardBadge(userId, "on_fire"); // Battle Blaze badge (slug: on_fire)
  }
}

// ─── Leaderboard with recently active + profile views ────────────────────────
export async function getLeaderboardWithActivity(limit = 100) {
  const db = await getDb();
  if (!db) return [];
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const rows = await db.select({
    id: users.id,
    name: users.name,
    username: users.username,
    xp: users.xp,
    level: users.level,
    streakDays: users.streakDays,
    lastActiveAt: users.lastActiveAt,
    profileViews: users.profileViews,
  }).from(users)
    .orderBy(desc(users.xp))
    .limit(limit);
  return rows.map(u => ({
    ...u,
    isRecentlyActive: u.lastActiveAt ? u.lastActiveAt >= cutoff : false,
  }));
}

// ═══════════════════════════════════════════════════════════════════════════════
// TRIVIA CRACK / STRAVA FEATURES
// ═══════════════════════════════════════════════════════════════════════════════

// ─── Feed Kudos ───────────────────────────────────────────────────────────────
export async function giveKudo(activityId: number, fromUserId: number, reaction: "fire" | "strong" | "brain") {
  const db = await getDb();
  if (!db) return;
  // Remove existing kudo from this user on this activity, then re-insert (toggle)
  const existing = await db.select().from(feedKudos)
    .where(and(eq(feedKudos.activityId, activityId), eq(feedKudos.fromUserId, fromUserId)))
    .limit(1);
  if (existing.length > 0) {
    if (existing[0].reaction === reaction) {
      // Same reaction → remove (toggle off)
      await db.delete(feedKudos).where(eq(feedKudos.id, existing[0].id));
      return { removed: true };
    } else {
      // Different reaction → update
      await db.update(feedKudos).set({ reaction }).where(eq(feedKudos.id, existing[0].id));
      return { updated: true };
    }
  }
  await db.insert(feedKudos).values({ activityId, fromUserId, reaction });
  return { added: true };
}

export async function getKudosForActivities(activityIds: number[], viewerUserId?: number) {
  if (activityIds.length === 0) return {};
  const db = await getDb();
  if (!db) return {};
  const rows = await db.select().from(feedKudos).where(inArray(feedKudos.activityId, activityIds));
  const map: Record<number, { fire: number; strong: number; brain: number; myReaction: string | null }> = {};
  for (const id of activityIds) {
    map[id] = { fire: 0, strong: 0, brain: 0, myReaction: null };
  }
  for (const k of rows) {
    if (map[k.activityId]) {
      map[k.activityId][k.reaction]++;
      if (viewerUserId && k.fromUserId === viewerUserId) {
        map[k.activityId].myReaction = k.reaction;
      }
    }
  }
  return map;
}

// ─── Social Feed (following + self activity) ─────────────────────────────────
export async function getSocialFeed(userId: number, limit = 30) {
  const db = await getDb();
  if (!db) return [];
  // Get users this person follows
  const following = await db.select({ followingId: userFollows.followingId })
    .from(userFollows).where(eq(userFollows.followerId, userId));
  const followingIds = following.map(f => f.followingId);
  const feedUserIds = [userId, ...followingIds];
  if (feedUserIds.length === 0) return [];
  const activities = await db.select({
    id: userActivity.id,
    userId: userActivity.userId,
    type: userActivity.type,
    payload: userActivity.payload,
    createdAt: userActivity.createdAt,
    userName: users.name,
    userUsername: users.username,
    userAvatarUrl: users.avatarUrl,
    userLastActiveAt: users.lastActiveAt,
  }).from(userActivity)
    .innerJoin(users, eq(users.id, userActivity.userId))
    .where(inArray(userActivity.userId, feedUserIds))
    .orderBy(desc(userActivity.createdAt))
    .limit(limit);
  return activities;
}

// ─── Topic Segment Leaderboard ────────────────────────────────────────────────
function getWeekStart(date = new Date()): string {
  const d = new Date(date);
  const day = d.getDay(); // 0=Sun
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday
  d.setDate(diff);
  return d.toISOString().slice(0, 10);
}

export async function updateTopicSegmentScore(userId: number, topicId: number, correct: number, total: number) {
  const db = await getDb();
  if (!db) return;
  const weekStart = getWeekStart();
  const existing = await db.select().from(topicSegmentScores)
    .where(and(
      eq(topicSegmentScores.userId, userId),
      eq(topicSegmentScores.topicId, topicId),
      eq(topicSegmentScores.weekStart, weekStart),
    )).limit(1);
  if (existing.length > 0) {
    const newTotal = existing[0].totalQuestions + total;
    const newCorrect = existing[0].correctAnswers + correct;
    const newAccuracy = newTotal > 0 ? (newCorrect / newTotal) * 100 : 0;
    await db.update(topicSegmentScores).set({
      totalQuestions: newTotal,
      correctAnswers: newCorrect,
      accuracy: newAccuracy,
    }).where(eq(topicSegmentScores.id, existing[0].id));
  } else {
    const accuracy = total > 0 ? (correct / total) * 100 : 0;
    await db.insert(topicSegmentScores).values({ userId, topicId, weekStart, totalQuestions: total, correctAnswers: correct, accuracy });
  }
}

export async function getTopicSegmentLeaderboard(topicId: number, limit = 10) {
  const db = await getDb();
  if (!db) return [];
  const weekStart = getWeekStart();
  const rows = await db.select({
    userId: topicSegmentScores.userId,
    accuracy: topicSegmentScores.accuracy,
    totalQuestions: topicSegmentScores.totalQuestions,
    correctAnswers: topicSegmentScores.correctAnswers,
    userName: users.name,
    userUsername: users.username,
    userAvatarUrl: users.avatarUrl,
  }).from(topicSegmentScores)
    .innerJoin(users, eq(users.id, topicSegmentScores.userId))
    .where(and(
      eq(topicSegmentScores.topicId, topicId),
      eq(topicSegmentScores.weekStart, weekStart),
      gte(topicSegmentScores.totalQuestions, 5), // min 5 questions to appear
    ))
    .orderBy(desc(topicSegmentScores.accuracy), desc(topicSegmentScores.totalQuestions))
    .limit(limit);
  return rows;
}

// ─── Subject Mastery Crowns ───────────────────────────────────────────────────
export async function updateSubjectMasteryCrown(userId: number, subjectId: number, correct: number, total: number) {
  const db = await getDb();
  if (!db) return;
  const existing = await db.select().from(subjectMasteryCrowns)
    .where(and(eq(subjectMasteryCrowns.userId, userId), eq(subjectMasteryCrowns.subjectId, subjectId)))
    .limit(1);
  if (existing.length > 0) {
    const newTotal = existing[0].totalQuestions + total;
    const newCorrect = existing[0].correctAnswers + correct;
    const newAccuracy = newTotal > 0 ? (newCorrect / newTotal) * 100 : 0;
    const wasCrowned = existing[0].crowned;
    const nowCrowned = newAccuracy >= 80 && newTotal >= 50;
    await db.update(subjectMasteryCrowns).set({
      totalQuestions: newTotal,
      correctAnswers: newCorrect,
      accuracy: newAccuracy,
      crowned: nowCrowned,
      crownedAt: !wasCrowned && nowCrowned ? new Date() : existing[0].crownedAt,
    }).where(eq(subjectMasteryCrowns.id, existing[0].id));
    return { justCrowned: !wasCrowned && nowCrowned };
  } else {
    const accuracy = total > 0 ? (correct / total) * 100 : 0;
    const crowned = accuracy >= 80 && total >= 50;
    await db.insert(subjectMasteryCrowns).values({
      userId, subjectId, totalQuestions: total, correctAnswers: correct, accuracy, crowned,
      crownedAt: crowned ? new Date() : null,
    });
    return { justCrowned: crowned };
  }
}

export async function getUserMasteryCrowns(userId: number) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.select({
    subjectId: subjectMasteryCrowns.subjectId,
    accuracy: subjectMasteryCrowns.accuracy,
    totalQuestions: subjectMasteryCrowns.totalQuestions,
    crowned: subjectMasteryCrowns.crowned,
    crownedAt: subjectMasteryCrowns.crownedAt,
    subjectName: subjects.name,
    subjectIcon: subjects.icon,
  }).from(subjectMasteryCrowns)
    .innerJoin(subjects, eq(subjects.id, subjectMasteryCrowns.subjectId))
    .where(eq(subjectMasteryCrowns.userId, userId))
    .orderBy(desc(subjectMasteryCrowns.accuracy));
  return rows;
}

// ─── Question Quality Ratings ─────────────────────────────────────────────────
export async function rateQuestion(userId: number, questionId: number, rating: "up" | "down") {
  const db = await getDb();
  if (!db) return;
  const existing = await db.select().from(questionQualityRatings)
    .where(and(eq(questionQualityRatings.userId, userId), eq(questionQualityRatings.questionId, questionId)))
    .limit(1);
  if (existing.length > 0) {
    if (existing[0].rating === rating) {
      await db.delete(questionQualityRatings).where(eq(questionQualityRatings.id, existing[0].id));
      return { removed: true };
    }
    await db.update(questionQualityRatings).set({ rating }).where(eq(questionQualityRatings.id, existing[0].id));
    return { updated: true };
  }
  await db.insert(questionQualityRatings).values({ userId, questionId, rating });
  return { added: true };
}

export async function getQuestionRatingSummary(questionId: number, viewerUserId?: number) {
  const db = await getDb();
  if (!db) return { ups: 0, downs: 0, myRating: null as string | null };
  const rows = await db.select().from(questionQualityRatings)
    .where(eq(questionQualityRatings.questionId, questionId));
  const ups = rows.filter(r => r.rating === "up").length;
  const downs = rows.filter(r => r.rating === "down").length;
  const myRating = viewerUserId ? (rows.find(r => r.userId === viewerUserId)?.rating ?? null) : null;
  return { ups, downs, myRating };
}

// ─── Community Question Submissions ──────────────────────────────────────────
export async function submitCommunityQuestion(data: {
  submittedBy: number; topicId: number; question: string;
  optionA: string; optionB: string; optionC: string; optionD: string;
  correctOption: "A" | "B" | "C" | "D"; explanation?: string;
}) {
  const db = await getDb();
  if (!db) return null;
  const [result] = await db.insert(communityQuestions).values(data);
  return (result as any).insertId as number;
}

export async function getCommunityQuestions(topicId?: number, status: "pending" | "approved" | "rejected" = "pending") {
  const db = await getDb();
  if (!db) return [];
  const conditions = [eq(communityQuestions.status, status)];
  if (topicId) conditions.push(eq(communityQuestions.topicId, topicId));
  const rows = await db.select({
    id: communityQuestions.id,
    question: communityQuestions.question,
    optionA: communityQuestions.optionA,
    optionB: communityQuestions.optionB,
    optionC: communityQuestions.optionC,
    optionD: communityQuestions.optionD,
    correctOption: communityQuestions.correctOption,
    explanation: communityQuestions.explanation,
    upvotes: communityQuestions.upvotes,
    downvotes: communityQuestions.downvotes,
    status: communityQuestions.status,
    promotedToOfficial: communityQuestions.promotedToOfficial,
    createdAt: communityQuestions.createdAt,
    topicId: communityQuestions.topicId,
    topicName: topics.name,
    submittedBy: communityQuestions.submittedBy,
    submitterName: users.name,
    submitterUsername: users.username,
  }).from(communityQuestions)
    .innerJoin(topics, eq(topics.id, communityQuestions.topicId))
    .innerJoin(users, eq(users.id, communityQuestions.submittedBy))
    .where(and(...conditions))
    .orderBy(desc(communityQuestions.upvotes), desc(communityQuestions.createdAt));
  return rows;
}

export async function voteCommunityQuestion(userId: number, questionId: number, vote: "up" | "down") {
  const db = await getDb();
  if (!db) return;
  const existing = await db.select().from(communityQuestionVotes)
    .where(and(eq(communityQuestionVotes.userId, userId), eq(communityQuestionVotes.questionId, questionId)))
    .limit(1);
  let delta = { up: 0, down: 0 };
  if (existing.length > 0) {
    if (existing[0].vote === vote) {
      // Remove vote
      await db.delete(communityQuestionVotes).where(eq(communityQuestionVotes.id, existing[0].id));
      delta[vote] = -1;
    } else {
      // Switch vote
      await db.update(communityQuestionVotes).set({ vote }).where(eq(communityQuestionVotes.id, existing[0].id));
      delta[vote] = 1;
      delta[vote === "up" ? "down" : "up"] = -1;
    }
  } else {
    await db.insert(communityQuestionVotes).values({ userId, questionId, vote });
    delta[vote] = 1;
  }
  // Update denormalized counts
  if (delta.up !== 0) {
    await db.update(communityQuestions).set({ upvotes: sql`upvotes + ${delta.up}` }).where(eq(communityQuestions.id, questionId));
  }
  if (delta.down !== 0) {
    await db.update(communityQuestions).set({ downvotes: sql`downvotes + ${delta.down}` }).where(eq(communityQuestions.id, questionId));
  }
}

export async function promoteCommunityQuestion(questionId: number) {
  const db = await getDb();
  if (!db) return;
  const [cq] = await db.select().from(communityQuestions).where(eq(communityQuestions.id, questionId)).limit(1);
  if (!cq) return;
  // Insert into official quiz_questions
  await db.insert(quizQuestions).values({
    topicId: cq.topicId,
    question: cq.question,
    optionA: cq.optionA,
    optionB: cq.optionB,
    optionC: cq.optionC,
    optionD: cq.optionD,
    correctOption: cq.correctOption,
    explanation: cq.explanation ?? "",
    difficulty: "medium",
    sortOrder: 9999,
  });
  await db.update(communityQuestions).set({ status: "approved", promotedToOfficial: true, promotedAt: new Date() })
    .where(eq(communityQuestions.id, questionId));
}

export async function reviewCommunityQuestion(questionId: number, action: "approve" | "reject") {
  const db = await getDb();
  if (!db) return;
  if (action === "approve") {
    await promoteCommunityQuestion(questionId);
  } else {
    await db.update(communityQuestions).set({ status: "rejected" }).where(eq(communityQuestions.id, questionId));
  }
}

export async function getMyCommunitySubmissions(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select({
    id: communityQuestions.id,
    question: communityQuestions.question,
    upvotes: communityQuestions.upvotes,
    downvotes: communityQuestions.downvotes,
    status: communityQuestions.status,
    promotedToOfficial: communityQuestions.promotedToOfficial,
    topicName: topics.name,
    createdAt: communityQuestions.createdAt,
  }).from(communityQuestions)
    .innerJoin(topics, eq(topics.id, communityQuestions.topicId))
    .where(eq(communityQuestions.submittedBy, userId))
    .orderBy(desc(communityQuestions.createdAt));
}

// ─── Spin-the-Wheel ───────────────────────────────────────────────────────────
export async function getSpinWheelStatus(userId: number) {
  const db = await getDb();
  if (!db) return { canSpin: true, todayAttempt: null };
  const today = new Date().toISOString().slice(0, 10);
  const existing = await db.select().from(spinWheelAttempts)
    .where(and(eq(spinWheelAttempts.userId, userId), eq(spinWheelAttempts.attemptDate, today)))
    .limit(1);
  return { canSpin: existing.length === 0, todayAttempt: existing[0] ?? null };
}

export async function recordSpinWheelAttempt(userId: number, topicId: number, score: number, total: number, xpEarned: number) {
  const db = await getDb();
  if (!db) return;
  const today = new Date().toISOString().slice(0, 10);
  await db.insert(spinWheelAttempts).values({ userId, topicId, attemptDate: today, score, total, xpEarned });
}

export async function getRandomTopicForSpin() {
  const db = await getDb();
  if (!db) return null;
  // Pick a random topic that has at least 5 questions
  const allTopics = await db.select({ id: topics.id, name: topics.name, subjectId: topics.subjectId })
    .from(topics).orderBy(sql`RAND()`).limit(1);
  return allTopics[0] ?? null;
}

// ─── Personal Best per Topic ──────────────────────────────────────────────────
// Uses userTopicProgress.bestScore which already exists.
// This helper returns the best score + last score delta for display.
export async function getTopicPersonalBest(userId: number, topicId: number) {
  const db = await getDb();
  if (!db) return null;
  const [row] = await db.select({
    bestScore: userTopicProgress.bestScore,
    lastScore: userTopicProgress.lastScore,
  }).from(userTopicProgress)
    .where(and(eq(userTopicProgress.userId, userId), eq(userTopicProgress.topicId, topicId)))
    .limit(1);
  if (!row) return null;
  return {
    bestScore: row.bestScore,
    lastScore: row.lastScore,
    delta: row.lastScore - row.bestScore, // positive = new best, negative = below best
  };
}

// ─── Two-tier Leaderboard (Top Score + Most Dedicated) ───────────────────────
export async function getSubjectTwoTierLeaderboard(subjectId: number) {
  const db = await getDb();
  if (!db) return { topScore: [], mostDedicated: [] };
  // Get all topics for this subject
  const subjectTopics = await db.select({ id: topics.id }).from(topics).where(eq(topics.subjectId, subjectId));
  if (subjectTopics.length === 0) return { topScore: [], mostDedicated: [] };
  const topicIds = subjectTopics.map(t => t.id);
  // Top Score: best accuracy across all quiz attempts in this subject's topics
  const accuracyRows = await db.select({
    userId: quizAttempts.userId,
    avgScore: sql<number>`AVG(${quizAttempts.score})`,
    totalAttempts: sql<number>`COUNT(*)`,
    userName: users.name,
    userUsername: users.username,
    userAvatarUrl: users.avatarUrl,
  }).from(quizAttempts)
    .innerJoin(users, eq(users.id, quizAttempts.userId))
    .where(inArray(quizAttempts.topicId, topicIds))
    .groupBy(quizAttempts.userId, users.name, users.username, users.avatarUrl)
    .orderBy(desc(sql`AVG(${quizAttempts.score})`))
    .limit(10);
  // Most Dedicated: most total questions answered (via segment scores)
  const weekStart = getWeekStart();
  const dedicatedRows = await db.select({
    userId: topicSegmentScores.userId,
    totalQuestions: sql<number>`SUM(${topicSegmentScores.totalQuestions})`,
    userName: users.name,
    userUsername: users.username,
    userAvatarUrl: users.avatarUrl,
  }).from(topicSegmentScores)
    .innerJoin(users, eq(users.id, topicSegmentScores.userId))
    .where(and(inArray(topicSegmentScores.topicId, topicIds), eq(topicSegmentScores.weekStart, weekStart)))
    .groupBy(topicSegmentScores.userId, users.name, users.username, users.avatarUrl)
    .orderBy(desc(sql`SUM(${topicSegmentScores.totalQuestions})`))
    .limit(10);
  return {
    topScore: accuracyRows.map(r => ({ ...r, avgScore: Number(r.avgScore) })),
    mostDedicated: dedicatedRows.map(r => ({ ...r, totalQuestions: Number(r.totalQuestions) })),
  };
}

// ─── Monthly Wrapped ──────────────────────────────────────────────────────────
export async function generateMonthlyWrapped(userId: number, month?: string) {
  const db = await getDb();
  if (!db) return null;
  const targetMonth = month ?? new Date().toISOString().slice(0, 7); // YYYY-MM
  const monthStart = new Date(`${targetMonth}-01T00:00:00Z`);
  const monthEnd = new Date(monthStart);
  monthEnd.setMonth(monthEnd.getMonth() + 1);

  // Total quiz questions answered
  const quizRows = await db.select({
    count: sql<number>`COUNT(*)`,
    score: sql<number>`AVG(${quizAttempts.score})`,
  }).from(quizAttempts)
    .where(and(
      eq(quizAttempts.userId, userId),
      gte(quizAttempts.completedAt, monthStart),
      lte(quizAttempts.completedAt, monthEnd),
    ));
  const totalQuestions = Number(quizRows[0]?.count ?? 0) * 10; // ~10 q per attempt

  // Total flashcards reviewed (from user_activity)
  const fcRows = await db.select({ count: sql<number>`COUNT(*)` }).from(userActivity)
    .where(and(
      eq(userActivity.userId, userId),
      eq(userActivity.type, "flashcard_completed"),
      gte(userActivity.createdAt, monthStart),
      lte(userActivity.createdAt, monthEnd),
    ));
  const totalFlashcards = Number(fcRows[0]?.count ?? 0);

  // XP earned this month (approximate from user_activity level_up + badge events)
  const user = await db.select({ xp: users.xp }).from(users).where(eq(users.id, userId)).limit(1);
  // We don't have per-month XP tracking; use segment scores as proxy
  const segRows = await db.select({ total: sql<number>`SUM(${topicSegmentScores.totalQuestions})` })
    .from(topicSegmentScores).where(eq(topicSegmentScores.userId, userId));
  const totalXpEarned = Number(segRows[0]?.total ?? 0) * 3; // ~3 XP per question

  // Battles
  const battleRows = await db.select({
    total: sql<number>`COUNT(*)`,
    won: sql<number>`SUM(CASE WHEN ${battleRooms.winnerId} = ${userId} THEN 1 ELSE 0 END)`,
  }).from(battleRooms)
    .where(and(
      or(eq(battleRooms.challengerId, userId), eq(battleRooms.challengedId, userId)),
      eq(battleRooms.status, "finished"),
      gte(battleRooms.finishedAt, monthStart),
      lte(battleRooms.finishedAt, monthEnd),
    ));
  const totalBattles = Number(battleRows[0]?.total ?? 0);
  const battlesWon = Number(battleRows[0]?.won ?? 0);

  // Badges earned this month
  const badgeRows = await db.select({ count: sql<number>`COUNT(*)` }).from(userActivity)
    .where(and(
      eq(userActivity.userId, userId),
      eq(userActivity.type, "badge_earned"),
      gte(userActivity.createdAt, monthStart),
      lte(userActivity.createdAt, monthEnd),
    ));
  const badgesEarned = Number(badgeRows[0]?.count ?? 0);

  // Longest streak (from user record)
  const userRow = await db.select({ streakDays: users.streakDays }).from(users).where(eq(users.id, userId)).limit(1);
  const longestStreak = userRow[0]?.streakDays ?? 0;

  // Subject accuracy breakdown
  const subjectTopicsMap = await db.select({
    subjectId: topics.subjectId,
    subjectName: subjects.name,
    avgScore: sql<number>`AVG(${quizAttempts.score})`,
  }).from(quizAttempts)
    .innerJoin(topics, eq(topics.id, quizAttempts.topicId))
    .innerJoin(subjects, eq(subjects.id, topics.subjectId))
    .where(and(
      eq(quizAttempts.userId, userId),
      gte(quizAttempts.completedAt, monthStart),
      lte(quizAttempts.completedAt, monthEnd),
    ))
    .groupBy(topics.subjectId, subjects.name)
    .orderBy(desc(sql`AVG(${quizAttempts.score})`));

  const subjectAccuracy: Record<string, number> = {};
  let topSubject: string | null = null;
  for (const row of subjectTopicsMap) {
    subjectAccuracy[row.subjectName] = Math.round(Number(row.avgScore));
    if (!topSubject) topSubject = row.subjectName;
  }

  // Upsert monthly_wrapped
  const existing = await db.select().from(monthlyWrapped)
    .where(and(eq(monthlyWrapped.userId, userId), eq(monthlyWrapped.month, targetMonth)))
    .limit(1);
  const data = {
    totalQuestions, totalFlashcards, totalXpEarned, totalBattles, battlesWon,
    badgesEarned, longestStreak, subjectAccuracy, topSubject, generatedAt: new Date(),
  };
  if (existing.length > 0) {
    await db.update(monthlyWrapped).set(data).where(eq(monthlyWrapped.id, existing[0].id));
    return { ...existing[0], ...data };
  } else {
    await db.insert(monthlyWrapped).values({ userId, month: targetMonth, ...data });
    return { userId, month: targetMonth, ...data };
  }
}

export async function getMonthlyWrapped(userId: number, month?: string) {
  const db = await getDb();
  if (!db) return null;
  const targetMonth = month ?? new Date().toISOString().slice(0, 7);
  const [row] = await db.select().from(monthlyWrapped)
    .where(and(eq(monthlyWrapped.userId, userId), eq(monthlyWrapped.month, targetMonth)))
    .limit(1);
  return row ?? null;
}

// ─── SRS: Cross-topic due cards ───────────────────────────────────────────────
/**
 * Returns all flashcards due for review today for a user, across all topics.
 * Joins with flashcards table to include front/back text.
 * Cards are sorted by nextReviewAt ascending (most overdue first).
 */
export async function getDueCardsAll(userId: number, limit = 50, examId?: number) {
  const db = await getDb();
  if (!db) return [];
  const now = new Date();
  const conditions = [
    eq(spacedRepetitionCards.userId, userId),
    lte(spacedRepetitionCards.nextReviewAt, now),
  ];
  // If examId is provided, filter to only show cards from that exam's topics
  if (examId) {
    conditions.push(eq(subjects.examId, examId));
  }
  const srCards = await db
    .select({
      id: spacedRepetitionCards.id,
      flashcardId: spacedRepetitionCards.flashcardId,
      easeFactor: spacedRepetitionCards.easeFactor,
      interval: spacedRepetitionCards.interval,
      repetitions: spacedRepetitionCards.repetitions,
      nextReviewAt: spacedRepetitionCards.nextReviewAt,
      lastReviewedAt: spacedRepetitionCards.lastReviewedAt,
      front: flashcards.front,
      back: flashcards.back,
      hint: flashcards.hint,
      topicId: flashcards.topicId,
    })
    .from(spacedRepetitionCards)
    .innerJoin(flashcards, eq(spacedRepetitionCards.flashcardId, flashcards.id))
    .leftJoin(topics, eq(flashcards.topicId, topics.id))
    .leftJoin(subjects, eq(topics.subjectId, subjects.id))
    .where(and(...conditions))
    .orderBy(asc(spacedRepetitionCards.nextReviewAt))
    .limit(limit);
  return srCards;
}

/**
 * Returns the count of flashcards due for review today for a user.
 */
/**
 * Redistributes all overdue SRS cards for a user evenly across the next `spreadDays` days.
 * Only touches cards where nextReviewAt < NOW(). Cards not yet due are untouched.
 * Returns the count of redistributed cards.
 */
export async function redistributeOverdueCards(userId: number, spreadDays: number): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  const now = new Date();
  const overdueCards = await db
    .select({ id: spacedRepetitionCards.id })
    .from(spacedRepetitionCards)
    .where(
      and(
        eq(spacedRepetitionCards.userId, userId),
        lte(spacedRepetitionCards.nextReviewAt, now)
      )
    );
  if (overdueCards.length === 0) return 0;
  const totalCards = overdueCards.length;
  const dayMs = 24 * 60 * 60 * 1000;
  const safeSpreadDays = Math.max(1, Math.min(spreadDays, 30));
  const cardsPerDay = Math.ceil(totalCards / safeSpreadDays);
  for (let i = 0; i < overdueCards.length; i++) {
    const dayOffset = Math.floor(i / cardsPerDay);
    const newReviewAt = new Date(now.getTime() + dayOffset * dayMs + i * 60000);
    await db
      .update(spacedRepetitionCards)
      .set({ nextReviewAt: newReviewAt })
      .where(eq(spacedRepetitionCards.id, overdueCards[i]!.id));
  }
  return totalCards;
}

/**
 * Returns the break mode status for a user.
 * If breakEndDate has passed, automatically clears break mode and redistributes cards.
 */
export async function getBreakStatus(userId: number): Promise<{ active: boolean; endDate: number | null; daysRemaining: number | null }> {
  const db = await getDb();
  if (!db) return { active: false, endDate: null, daysRemaining: null };
  const [userRow] = await db
    .select({ breakModeActive: users.breakModeActive, breakEndDate: users.breakEndDate })
    .from(users)
    .where(eq(users.id, userId));
  if (!userRow || !userRow.breakModeActive) return { active: false, endDate: null, daysRemaining: null };
  const now = Date.now();
  // Auto-end: if break has expired, clear it and redistribute
  if (userRow.breakEndDate && userRow.breakEndDate <= now) {
    await db.update(users).set({ breakModeActive: false, breakEndDate: null }).where(eq(users.id, userId));
    await redistributeOverdueCards(userId, 5);
    return { active: false, endDate: null, daysRemaining: null };
  }
  const daysRemaining = userRow.breakEndDate
    ? Math.ceil((userRow.breakEndDate - now) / (24 * 60 * 60 * 1000))
    : null;
  return { active: true, endDate: userRow.breakEndDate ?? null, daysRemaining };
}

export async function startBreakMode(userId: number, days: number): Promise<{ active: boolean; endDate: number; daysRemaining: number }> {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const endDate = Date.now() + days * 24 * 60 * 60 * 1000;
  await db.update(users).set({ breakModeActive: true, breakEndDate: endDate }).where(eq(users.id, userId));
  return { active: true, endDate, daysRemaining: days };
}

export async function endBreakMode(userId: number, spreadDays: number): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  await db.update(users).set({ breakModeActive: false, breakEndDate: null }).where(eq(users.id, userId));
  return redistributeOverdueCards(userId, spreadDays);
}

export async function getDueCount(userId: number, examId?: number): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  // Return 0 while user is on break
  const [userBreakRow] = await db
    .select({ breakModeActive: users.breakModeActive, breakEndDate: users.breakEndDate })
    .from(users)
    .where(eq(users.id, userId));
  if (userBreakRow?.breakModeActive && userBreakRow.breakEndDate && userBreakRow.breakEndDate > Date.now()) return 0;
  const now = new Date();
  const conditions = [
    eq(spacedRepetitionCards.userId, userId),
    lte(spacedRepetitionCards.nextReviewAt, now),
  ];
  if (examId) {
    conditions.push(eq(subjects.examId, examId));
  }
  let query = db
    .select({ count: sql<number>`count(*)` })
    .from(spacedRepetitionCards);
  if (examId) {
    query = query
      .innerJoin(flashcards, eq(spacedRepetitionCards.flashcardId, flashcards.id))
      .leftJoin(topics, eq(flashcards.topicId, topics.id))
      .leftJoin(subjects, eq(topics.subjectId, subjects.id)) as any;
  }
  const [row] = await query.where(and(...conditions));
  return Number(row?.count ?? 0);
}

// ─── Email Preferences ────────────────────────────────────────────────────────
export async function updateEmailOptIn(userId: number, optIn: boolean) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ emailOptIn: optIn }).where(eq(users.id, userId));
}

/**
 * Returns all users who have opted in to email digests.
 * Used by the weekly digest cron job.
 */
export async function getAllOptedInUsers() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({ id: users.id, name: users.name, email: users.email, xp: users.xp, streakDays: users.streakDays, weeklyXp: users.weeklyXp })
    .from(users)
    .where(eq(users.emailOptIn, true));
}

/**
 * Compiles a weekly digest summary for a single user.
 * Returns stats for the past 7 days.
 */
export async function generateWeeklyDigestForUser(userId: number) {
  const db = await getDb();
  if (!db) return null;
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  // XP earned this week (from user record)
  const [userRow] = await db.select({ weeklyXp: users.weeklyXp, streakDays: users.streakDays, xp: users.xp, level: users.level, name: users.name, studyGoal: users.studyGoal }).from(users).where(eq(users.id, userId)).limit(1);
  if (!userRow) return null;

  // Quiz attempts this week
  const recentAttempts = await db
    .select({ score: quizAttempts.score, passed: quizAttempts.passed, topicId: quizAttempts.topicId })
    .from(quizAttempts)
    .where(and(eq(quizAttempts.userId, userId), gte(quizAttempts.completedAt, sevenDaysAgo)));

  const totalQuizzes = recentAttempts.length;
  const avgScore = totalQuizzes > 0 ? Math.round(recentAttempts.reduce((s, a) => s + a.score, 0) / totalQuizzes) : 0;

  // Flashcard reviews this week (SRS cards reviewed)
  const recentReviews = await db
    .select({ id: spacedRepetitionCards.id })
    .from(spacedRepetitionCards)
    .where(and(eq(spacedRepetitionCards.userId, userId), gte(spacedRepetitionCards.lastReviewedAt, sevenDaysAgo)));

  const totalFlashcards = recentReviews.length;

  // Badges earned this week
  const recentBadges = await db
    .select({ badgeId: userBadges.badgeId })
    .from(userBadges)
    .where(and(eq(userBadges.userId, userId), gte(userBadges.earnedAt, sevenDaysAgo)));

  // Due cards count (filtered by user's exam)
  const examId = getExamIdFromStudyGoal(userRow.studyGoal);
  const dueCount = await getDueCount(userId, examId);

  // Weak topics (bottom 3 by bestScore)
  const weakTopics = await getWeakTopics(userId, 3);

  return {
    name: userRow.name ?? "Student",
    weeklyXp: userRow.weeklyXp,
    streakDays: userRow.streakDays,
    level: userRow.level,
    totalQuizzes,
    avgScore,
    totalFlashcards,
    badgesEarned: recentBadges.length,
    dueCount,
    weakTopics,
  };
}

// ─── Streak Recovery ─────────────────────────────────────────────────────────
const RECOVERY_REQUIRED_CARDS = 20;
const RECOVERY_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours

export async function getStreakRecoveryStatus(userId: number) {
  const db = await getDb();
  if (!db) return null;
  const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user[0] || !user[0].streakBrokenAt) return null;
  const brokenAt = user[0].streakBrokenAt;
  const now = new Date();
  const elapsed = now.getTime() - brokenAt.getTime();
  if (elapsed > RECOVERY_WINDOW_MS) {
    // Window expired — zero the streak
    await db.update(users).set({
      streakDays: 0,
      streakBrokenAt: null,
      streakBeforeBreak: 0,
      recoveryCardsReviewed: 0,
    }).where(eq(users.id, userId));
    return null;
  }
  return {
    brokenAt,
    expiresAt: new Date(brokenAt.getTime() + RECOVERY_WINDOW_MS),
    streakBeforeBreak: user[0].streakBeforeBreak,
    cardsReviewed: user[0].recoveryCardsReviewed,
    cardsRequired: RECOVERY_REQUIRED_CARDS,
    msRemaining: RECOVERY_WINDOW_MS - elapsed,
  };
}

export async function incrementRecoveryProgress(userId: number): Promise<{ recovered: boolean; cardsReviewed: number; cardsRequired: number }> {
  const db = await getDb();
  if (!db) return { recovered: false, cardsReviewed: 0, cardsRequired: RECOVERY_REQUIRED_CARDS };
  const user = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user[0] || !user[0].streakBrokenAt) return { recovered: false, cardsReviewed: 0, cardsRequired: RECOVERY_REQUIRED_CARDS };
  const newCount = (user[0].recoveryCardsReviewed || 0) + 1;
  if (newCount >= RECOVERY_REQUIRED_CARDS) {
    // Recovery complete — restore streak
    const restoredStreak = user[0].streakBeforeBreak || 1;
    await db.update(users).set({
      streakDays: restoredStreak,
      streakBrokenAt: null,
      streakBeforeBreak: 0,
      recoveryCardsReviewed: 0,
      lastStudiedAt: new Date(),
    }).where(eq(users.id, userId));
    await logActivity(userId, "streak", { days: restoredStreak, recovered: true });
    return { recovered: true, cardsReviewed: newCount, cardsRequired: RECOVERY_REQUIRED_CARDS };
  }
  await db.update(users).set({ recoveryCardsReviewed: newCount }).where(eq(users.id, userId));
  return { recovered: false, cardsReviewed: newCount, cardsRequired: RECOVERY_REQUIRED_CARDS };
}

// ─── SRS Review Heatmap ───────────────────────────────────────────────────────
export async function getReviewHeatmap(userId: number) {
  const db = await getDb();
  if (!db) return [];
  const { spacedRepetitionCards } = await import("../drizzle/schema");
  // Get all reviews in the last 84 days (12 weeks)
  const since = new Date();
  since.setDate(since.getDate() - 83);
  const rows = await db
    .select({ lastReviewedAt: spacedRepetitionCards.lastReviewedAt })
    .from(spacedRepetitionCards)
    .where(
      and(
        eq(spacedRepetitionCards.userId, userId),
        gte(spacedRepetitionCards.lastReviewedAt, since)
      )
    );
  // Count reviews per day (YYYY-MM-DD)
  const counts: Record<string, number> = {};
  for (const row of rows) {
    if (!row.lastReviewedAt) continue;
    const day = row.lastReviewedAt.toISOString().split("T")[0];
    counts[day] = (counts[day] || 0) + 1;
  }
  // Build array for last 84 days
  const result: { date: string; count: number }[] = [];
  for (let i = 83; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const day = d.toISOString().split("T")[0];
    result.push({ date: day, count: counts[day] || 0 });
  }
  return result;
}

// ─── Push Subscription ───────────────────────────────────────────────────────
export async function savePushSubscription(userId: number, subscription: string | null) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ pushSubscription: subscription }).where(eq(users.id, userId));
}

// ─── Exam Date ────────────────────────────────────────────────────────────────
export async function setExamDate(userId: number, examDate: string | null) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ examDate }).where(eq(users.id, userId));
}

export async function getExamDate(userId: number): Promise<string | null> {
  const db = await getDb();
  if (!db) return null;
  const [row] = await db.select({ examDate: users.examDate }).from(users).where(eq(users.id, userId)).limit(1);
  return row?.examDate ?? null;
}

// ─── Shared Flashcard Decks ───────────────────────────────────────────────────
function generateShareToken(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let token = "";
  for (let i = 0; i < 12; i++) token += chars[Math.floor(Math.random() * chars.length)];
  return token;
}

export async function createSharedDeck(userId: number, topicId: number): Promise<{ shareToken: string; cardCount: number } | null> {
  const db = await getDb();
  if (!db) return null;
  // Count cards in this topic
  const [countRow] = await db.select({ count: sql<number>`count(*)` }).from(flashcards).where(eq(flashcards.topicId, topicId));
  const cardCount = countRow?.count ?? 0;
  // Get topic name for title
  const [topicRow] = await db.select({ name: topics.name }).from(topics).where(eq(topics.id, topicId)).limit(1);
  const title = topicRow?.name ?? "Shared Deck";
  // Check if user already shared this topic
  const [existing] = await db.select().from(sharedDecks).where(and(eq(sharedDecks.creatorId, userId), eq(sharedDecks.topicId, topicId))).limit(1);
  if (existing) return { shareToken: existing.shareToken, cardCount: existing.cardCount };
  // Generate unique token
  let shareToken = generateShareToken();
  let attempts = 0;
  while (attempts < 5) {
    const [dup] = await db.select({ id: sharedDecks.id }).from(sharedDecks).where(eq(sharedDecks.shareToken, shareToken)).limit(1);
    if (!dup) break;
    shareToken = generateShareToken();
    attempts++;
  }
  await db.insert(sharedDecks).values({ topicId, creatorId: userId, shareToken, title, cardCount });
  return { shareToken, cardCount };
}

export async function getSharedDeckByToken(token: string) {
  const db = await getDb();
  if (!db) return null;
  const [deck] = await db.select({
    id: sharedDecks.id,
    topicId: sharedDecks.topicId,
    creatorId: sharedDecks.creatorId,
    shareToken: sharedDecks.shareToken,
    title: sharedDecks.title,
    description: sharedDecks.description,
    cardCount: sharedDecks.cardCount,
    importCount: sharedDecks.importCount,
    createdAt: sharedDecks.createdAt,
    creatorName: users.name,
  }).from(sharedDecks)
    .leftJoin(users, eq(sharedDecks.creatorId, users.id))
    .where(eq(sharedDecks.shareToken, token))
    .limit(1);
  if (!deck) return null;
  if (!deck.topicId) return null; // custom-deck shares handled by getSharedCustomDeckByToken
  // Get a preview of the first 5 cards
  const previewCards = await db.select({ front: flashcards.front, back: flashcards.back })
    .from(flashcards)
    .where(eq(flashcards.topicId, deck.topicId))
    .orderBy(asc(flashcards.sortOrder))
    .limit(5);
  return { ...deck, previewCards };
}

export async function importSharedDeck(userId: number, token: string): Promise<{ imported: number } | null> {
  const db = await getDb();
  if (!db) return null;
  const [deck] = await db.select().from(sharedDecks).where(eq(sharedDecks.shareToken, token)).limit(1);
  if (!deck || !deck.topicId) return null;
  // Get all cards from the topic
  const cards = await db.select({ id: flashcards.id }).from(flashcards).where(eq(flashcards.topicId, deck.topicId));
  if (!cards.length) return { imported: 0 };
  // Find which cards the user doesn't already have in SRS
  const existing = await db.select({ flashcardId: spacedRepetitionCards.flashcardId }).from(spacedRepetitionCards)
    .where(and(eq(spacedRepetitionCards.userId, userId), inArray(spacedRepetitionCards.flashcardId, cards.map(c => c.id))));
  const existingIds = new Set(existing.map(e => e.flashcardId));
  const newCards = cards.filter(c => !existingIds.has(c.id));
  if (newCards.length > 0) {
    const now = Date.now();
    await db.insert(spacedRepetitionCards).values(
      newCards.map(c => ({
        userId,
        flashcardId: c.id,
        dueAt: now,
        interval: 1,
        easeFactor: 2.5,
        repetitions: 0,
      }))
    );
  }
  // Increment import count
  await db.update(sharedDecks).set({ importCount: deck.importCount + 1 }).where(eq(sharedDecks.id, deck.id));
  return { imported: newCards.length };
}

// ── Custom Deck Sharing ─────────────────────────────────────────────────────
export async function shareCustomDeck(
  userId: number,
  deckId: number,
  isPublic = false,
  subjectTag?: string,
  examTag?: "mcat" | "step1" | "step2" | "premed" | "other",
): Promise<{ shareToken: string; cardCount: number } | null> {
  const db = await getDb();
  if (!db) return null;
  const [deck] = await db
    .select({ id: customDecks.id, title: customDecks.title, description: customDecks.description })
    .from(customDecks)
    .where(and(eq(customDecks.id, deckId), eq(customDecks.userId, userId)))
    .limit(1);
  if (!deck) return null;
  const [countRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(customDeckCards)
    .where(eq(customDeckCards.deckId, deckId));
  const cardCount = Number(countRow?.count ?? 0);
  const [existing] = await db
    .select({ shareToken: sharedDecks.shareToken, id: sharedDecks.id })
    .from(sharedDecks)
    .where(and(eq(sharedDecks.customDeckId, deckId), eq(sharedDecks.creatorId, userId)))
    .limit(1);
  if (existing) {
    await db.update(sharedDecks).set({ isPublic, cardCount, subjectTag: subjectTag ?? null, examTag: examTag ?? null }).where(eq(sharedDecks.id, existing.id));
    return { shareToken: existing.shareToken, cardCount };
  }
  let shareToken = generateShareToken();
  for (let i = 0; i < 5; i++) {
    const [dup] = await db.select({ id: sharedDecks.id }).from(sharedDecks).where(eq(sharedDecks.shareToken, shareToken)).limit(1);
    if (!dup) break;
    shareToken = generateShareToken();
  }
  await db.insert(sharedDecks).values({
    customDeckId: deckId,
    creatorId: userId,
    shareToken,
    title: deck.title,
    description: deck.description ?? undefined,
    cardCount,
    isPublic,
    subjectTag: subjectTag ?? undefined,
    examTag: examTag ?? undefined,
  });
  return { shareToken, cardCount };
}

export async function getSharedCustomDeckByToken(token: string) {
  const db = await getDb();
  if (!db) return null;
  const [row] = await db
    .select({
      id: sharedDecks.id,
      customDeckId: sharedDecks.customDeckId,
      creatorId: sharedDecks.creatorId,
      shareToken: sharedDecks.shareToken,
      title: sharedDecks.title,
      description: sharedDecks.description,
      cardCount: sharedDecks.cardCount,
      importCount: sharedDecks.importCount,
      isPublic: sharedDecks.isPublic,
      createdAt: sharedDecks.createdAt,
      creatorName: users.name,
    })
    .from(sharedDecks)
    .leftJoin(users, eq(sharedDecks.creatorId, users.id))
    .where(and(eq(sharedDecks.shareToken, token), isNotNull(sharedDecks.customDeckId)))
    .limit(1);
  if (!row || !row.customDeckId) return null;
  const previewCards = await db
    .select({ front: customDeckCards.front, back: customDeckCards.back })
    .from(customDeckCards)
    .where(eq(customDeckCards.deckId, row.customDeckId))
    .orderBy(asc(customDeckCards.sortOrder))
    .limit(5);
  return { ...row, deckType: "custom" as const, previewCards };
}

export async function importSharedCustomDeck(
  userId: number,
  token: string,
): Promise<{ imported: number; newDeckId: number } | null> {
  const db = await getDb();
  if (!db) return null;
  const [shared] = await db
    .select()
    .from(sharedDecks)
    .where(and(eq(sharedDecks.shareToken, token), isNotNull(sharedDecks.customDeckId)))
    .limit(1);
  if (!shared || !shared.customDeckId) return null;
  const sourceCards = await db
    .select({ front: customDeckCards.front, back: customDeckCards.back, frontImageUrl: customDeckCards.frontImageUrl, backImageUrl: customDeckCards.backImageUrl, sortOrder: customDeckCards.sortOrder })
    .from(customDeckCards)
    .where(eq(customDeckCards.deckId, shared.customDeckId))
    .orderBy(asc(customDeckCards.sortOrder));
  if (!sourceCards.length) return { imported: 0, newDeckId: 0 };
  const [newDeck] = await db
    .insert(customDecks)
    .values({ userId, title: shared.title, description: shared.description ?? undefined })
    .$returningId();
  const newDeckId = newDeck.id;
  await db.insert(customDeckCards).values(
    sourceCards.map((c, i) => ({
      deckId: newDeckId,
      front: c.front,
      back: c.back,
      frontImageUrl: c.frontImageUrl ?? undefined,
      backImageUrl: c.backImageUrl ?? undefined,
      sortOrder: c.sortOrder ?? i,
    }))
  );
  await db.update(sharedDecks).set({ importCount: shared.importCount + 1 }).where(eq(sharedDecks.id, shared.id));
  return { imported: sourceCards.length, newDeckId };
}

export async function getPublicCustomDecks(limit = 20) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      id: sharedDecks.id,
      shareToken: sharedDecks.shareToken,
      title: sharedDecks.title,
      description: sharedDecks.description,
      cardCount: sharedDecks.cardCount,
      importCount: sharedDecks.importCount,
      createdAt: sharedDecks.createdAt,
      creatorName: users.name,
    })
    .from(sharedDecks)
    .leftJoin(users, eq(sharedDecks.creatorId, users.id))
    .where(and(isNotNull(sharedDecks.customDeckId), eq(sharedDecks.isPublic, true)))
    .orderBy(desc(sharedDecks.importCount))
    .limit(limit);
}

// ── Share Deck to Group Chat ──────────────────────────────────────────────────
export async function shareDeckToGroup(userId: number, groupId: number, topicId: number): Promise<{ messageId: number } | null> {
  const db = await getDb();
  if (!db) return null;
  // Ensure user is a member of the group
  const [membership] = await db.select({ id: groupMembers.userId }).from(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, userId))).limit(1);
  if (!membership) return null;
  // Get or create a shared deck for this topic
  const [existing] = await db.select({ shareToken: sharedDecks.shareToken, title: sharedDecks.title, cardCount: sharedDecks.cardCount })
    .from(sharedDecks).where(and(eq(sharedDecks.topicId, topicId), eq(sharedDecks.creatorId, userId))).limit(1);
  let shareToken: string;
  let deckTitle: string;
  let cardCount: number;
  if (existing) {
    shareToken = existing.shareToken;
    deckTitle = existing.title;
    cardCount = existing.cardCount;
  } else {
    const result = await createSharedDeck(userId, topicId);
    if (!result) return null;
    shareToken = result.shareToken;
    deckTitle = result.shareToken; // fallback, will be overridden below
    cardCount = result.cardCount;
    // Fetch the actual title
    const [deck] = await db.select({ title: sharedDecks.title }).from(sharedDecks)
      .where(eq(sharedDecks.shareToken, shareToken)).limit(1);
    if (deck) deckTitle = deck.title;
  }
  // Post a special deck-share message to the group chat
  // Format: DECK_SHARE::{shareToken}::{title}::{cardCount}
  const content = `DECK_SHARE::${shareToken}::${deckTitle}::${cardCount}`;
  const [result] = await db.insert(groupMessages).values({ groupId, userId, content }).$returningId();
  return { messageId: result.id };
}

// ── Weak-Area Diagnostic Engine ───────────────────────────────────────────────
export async function getWeakAreaStats(userId: number) {
  const db = await getDb();
  if (!db) return [];
  // Aggregate per-topic accuracy from quiz attempts (all time)
  const rows = await db.select({
    topicId: quizAttempts.topicId,
    avgScore: sql<number>`AVG(${quizAttempts.score})`,
    totalAttempts: sql<number>`COUNT(*)`,
    totalQuestions: sql<number>`SUM(JSON_LENGTH(${quizAttempts.answers}))`,
  }).from(quizAttempts)
    .where(eq(quizAttempts.userId, userId))
    .groupBy(quizAttempts.topicId)
    .orderBy(sql`AVG(${quizAttempts.score}) ASC`);

  if (!rows.length) return [];

  // Fetch topic names in one query
  const topicIds = rows.map((r) => r.topicId);
  const topicRows = await db.select({ id: topics.id, name: topics.name, subjectId: topics.subjectId })
    .from(topics).where(inArray(topics.id, topicIds));
  const topicMap = new Map(topicRows.map((t) => [t.id, t]));

  return rows.map((r) => ({
    topicId: r.topicId,
    topicName: topicMap.get(r.topicId)?.name ?? "Unknown",
    subjectId: topicMap.get(r.topicId)?.subjectId ?? 0,
    avgScore: Math.round(r.avgScore),
    totalAttempts: r.totalAttempts,
    totalQuestions: r.totalQuestions ?? 0,
  }));
}

export async function getFocusZone(userId: number) {
  const stats = await getWeakAreaStats(userId);
  // Focus zone = bottom 3 topics with at least 1 attempt
  return stats.filter((s) => s.totalAttempts > 0).slice(0, 3);
}

export async function getWeakAreaDrillQuestions(userId: number, count = 10) {
  const db = await getDb();
  if (!db) return [];
  const focus = await getFocusZone(userId);
  if (!focus.length) {
    // Fallback: random questions
    const qs = await db.select().from(quizQuestions).orderBy(sql`RAND()`).limit(count);
    return qs;
  }
  const topicIds = focus.map((f) => f.topicId);
  const perTopic = Math.ceil(count / topicIds.length);
  const allQuestions: typeof quizQuestions.$inferSelect[] = [];
  for (const tid of topicIds) {
    const qs = await db.select().from(quizQuestions)
      .where(eq(quizQuestions.topicId, tid))
      .orderBy(sql`RAND()`)
      .limit(perTopic);
    allQuestions.push(...qs);
  }
  // Shuffle and trim to count
  for (let i = allQuestions.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [allQuestions[i], allQuestions[j]] = [allQuestions[j], allQuestions[i]];
  }
  return allQuestions.slice(0, count);
}

// ── Score Predictor ───────────────────────────────────────────────────────────
// MCAT section → subject IDs mapping (Biology=1, Biochemistry=2, GenChem=3, OrgChem=4, Physics=5, PsychSoc=6, CARS=7)
const MCAT_SECTIONS: { name: string; label: string; subjectIds: number[]; weight: number }[] = [
  { name: "bb",   label: "B/B (Bio & Biochem)",  subjectIds: [1, 2],    weight: 0.30 },
  { name: "cp",   label: "C/P (Chem & Physics)", subjectIds: [3, 4, 5], weight: 0.30 },
  { name: "ps",   label: "P/S (Psych & Soc)",    subjectIds: [6],       weight: 0.25 },
  { name: "cars", label: "CARS",                  subjectIds: [7],       weight: 0.15 },
];

// Maps 0-100 quiz accuracy to an approximate MCAT section score (118–132)
function accuracyToSectionScore(accuracy: number): number {
  // Linear interpolation: 0% → 118, 100% → 132
  return Math.round(118 + (accuracy / 100) * 14);
}

export async function getScorePrediction(userId: number, examDate?: string | null) {
  const db = await getDb();
  if (!db) return null;

  // 1. Quiz accuracy per subject (last 30 days)
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const quizRows = await db.select({
    topicId: quizAttempts.topicId,
    avgScore: sql<number>`AVG(${quizAttempts.score})`,
    attempts: sql<number>`COUNT(*)`,
  }).from(quizAttempts)
    .where(and(eq(quizAttempts.userId, userId), gte(quizAttempts.completedAt, thirtyDaysAgo)))
    .groupBy(quizAttempts.topicId);

  if (quizRows.length === 0) return null; // Not enough data

  // 2. Fetch topic→subject mapping
  const topicIds = quizRows.map((r) => r.topicId);
  const topicRows = await db.select({ id: topics.id, subjectId: topics.subjectId })
    .from(topics).where(inArray(topics.id, topicIds));
  const topicSubjectMap = new Map(topicRows.map((t) => [t.id, t.subjectId]));

  // 3. Compute per-section accuracy
  const sectionAccuracy: Record<string, { total: number; count: number }> = {};
  for (const row of quizRows) {
    const subjectId = topicSubjectMap.get(row.topicId);
    if (!subjectId) continue;
    for (const section of MCAT_SECTIONS) {
      if (section.subjectIds.includes(subjectId)) {
        if (!sectionAccuracy[section.name]) sectionAccuracy[section.name] = { total: 0, count: 0 };
        sectionAccuracy[section.name].total += row.avgScore * row.attempts;
        sectionAccuracy[section.name].count += row.attempts;
      }
    }
  }

  // 4. SRS retention modifier (avg easeFactor relative to 2.5 baseline)
  const srsRows = await db.select({
    avgEase: sql<number>`AVG(${spacedRepetitionCards.easeFactor})`,
    totalCards: sql<number>`COUNT(*)`,
  }).from(spacedRepetitionCards).where(eq(spacedRepetitionCards.userId, userId));
  const avgEase = srsRows[0]?.avgEase ?? 2.5;
  const srsModifier = Math.max(-5, Math.min(5, Math.round((avgEase - 2.5) * 10))); // -5 to +5

  // 5. Daily challenge trend (last 14 days)
  const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
  const { dailyChallengeAttempts: dcTable } = await import("../drizzle/schema");
  const dcRows = await db.select({ avgScore: sql<number>`AVG(${dcTable.score})` })
    .from(dcTable)
    .where(and(eq(dcTable.userId, userId), gte(dcTable.completedAt, fourteenDaysAgo)));
  const dcAvg = dcRows[0]?.avgScore ?? null;
  const dcModifier = dcAvg != null ? Math.round((dcAvg - 70) / 10) : 0; // -7 to +3

  // 6. Days-to-exam urgency modifier
  let daysModifier = 0;
  if (examDate) {
    const daysLeft = Math.ceil((new Date(examDate + "T00:00:00").getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    if (daysLeft > 0 && daysLeft < 30) daysModifier = -2; // cramming penalty
    else if (daysLeft >= 30 && daysLeft <= 90) daysModifier = 1;
  }

  // 7. Build section scores
  const sections = MCAT_SECTIONS.map((s) => {
    const acc = sectionAccuracy[s.name];
    const accuracy = acc ? acc.total / acc.count : null;
    const baseScore = accuracy != null ? accuracyToSectionScore(accuracy) : null;
    return {
      name: s.name,
      label: s.label,
      accuracy: accuracy != null ? Math.round(accuracy) : null,
      sectionScore: baseScore,
    };
  });

  const sectionsWithData = sections.filter((s) => s.sectionScore != null);
  if (sectionsWithData.length === 0) return null;

  // 8. Weighted composite
  let weightedSum = 0;
  let totalWeight = 0;
  for (const s of sectionsWithData) {
    const section = MCAT_SECTIONS.find((ms) => ms.name === s.name)!;
    weightedSum += s.sectionScore! * section.weight;
    totalWeight += section.weight;
  }
  const baseComposite = Math.round(weightedSum / totalWeight * (sectionsWithData.length / MCAT_SECTIONS.length));
  // Normalize to 472–528 range
  const normalizedBase = Math.round(472 + ((baseComposite - 118) / 14) * 56);
  const composite = Math.max(472, Math.min(528, normalizedBase + srsModifier + dcModifier + daysModifier));
  const bandLow = Math.max(472, composite - 3);
  const bandHigh = Math.min(528, composite + 3);

  const totalQuestions = quizRows.reduce((sum, r) => sum + r.attempts, 0);

  return {
    bandLow,
    bandHigh,
    composite,
    sections,
    totalQuestions,
    srsModifier,
    dcModifier,
    daysModifier,
    hasEnoughData: totalQuestions >= 20,
  };
}

// ── Score Prediction Snapshots ────────────────────────────────────────────────
export async function saveScoreSnapshot(userId: number, sectionName?: string, sectionScore?: number): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  if (sectionName && sectionScore != null) {
    // Section drill snapshot — always insert (multiple per day allowed for different sections)
    const existingSection = await db.select({ id: scorePredictionSnapshots.id })
      .from(scorePredictionSnapshots)
      .where(and(
        eq(scorePredictionSnapshots.userId, userId),
        eq(scorePredictionSnapshots.snapshotDate, today),
        sql`${scorePredictionSnapshots.sectionName} = ${sectionName}`,
      ))
      .limit(1);
    if (existingSection.length > 0) return;
    await db.insert(scorePredictionSnapshots).values({
      userId,
      snapshotDate: today,
      composite: sectionScore,
      bandLow: Math.max(118, sectionScore - 3),
      bandHigh: Math.min(132, sectionScore + 3),
      sectionName,
    } as typeof scorePredictionSnapshots.$inferInsert);
    return;
  }
  // Composite snapshot — only one per day
  const existing = await db.select({ id: scorePredictionSnapshots.id })
    .from(scorePredictionSnapshots)
    .where(and(
      eq(scorePredictionSnapshots.userId, userId),
      eq(scorePredictionSnapshots.snapshotDate, today),
      isNull(scorePredictionSnapshots.sectionName),
    ))
    .limit(1);
  if (existing.length > 0) return;
  // Compute today's prediction
  const examDate = await getExamDate(userId);
  const prediction = await getScorePrediction(userId, examDate);
  if (!prediction || !prediction.hasEnoughData) return;
  await db.insert(scorePredictionSnapshots).values({
    userId,
    snapshotDate: today,
    composite: prediction.composite,
    bandLow: prediction.bandLow,
    bandHigh: prediction.bandHigh,
  } as typeof scorePredictionSnapshots.$inferInsert);
}

export async function getScoreHistory(userId: number) {
  const db = await getDb();
  if (!db) return [];
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const rows = await db.select({
    snapshotDate: scorePredictionSnapshots.snapshotDate,
    composite: scorePredictionSnapshots.composite,
    bandLow: scorePredictionSnapshots.bandLow,
    bandHigh: scorePredictionSnapshots.bandHigh,
    sectionName: scorePredictionSnapshots.sectionName,
  })
    .from(scorePredictionSnapshots)
    .where(and(
      eq(scorePredictionSnapshots.userId, userId),
      gte(scorePredictionSnapshots.snapshotDate, thirtyDaysAgo),
    ))
    .orderBy(asc(scorePredictionSnapshots.snapshotDate));
  return rows;
}

// ── Weak-Area Drop Detection ──────────────────────────────────────────────────
// Returns the current average accuracy for a topic after the latest attempt.
// Used to detect if a topic just dropped below 50%.
export async function getTopicAccuracyForUser(userId: number, topicId: number): Promise<{ topicName: string; accuracy: number; totalAttempts: number } | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select({
    avgScore: sql<number>`AVG(${quizAttempts.score})`,
    totalAttempts: sql<number>`COUNT(*)`,
  }).from(quizAttempts)
    .where(and(eq(quizAttempts.userId, userId), eq(quizAttempts.topicId, topicId)));
  if (!rows.length || rows[0].totalAttempts === 0) return null;
  const topicRow = await db.select({ name: topics.name }).from(topics).where(eq(topics.id, topicId)).limit(1);
  return {
    topicName: topicRow[0]?.name ?? "Unknown",
    accuracy: Math.round(rows[0].avgScore),
    totalAttempts: rows[0].totalAttempts,
  };
}

// ── Section Drill Questions ───────────────────────────────────────────────────
// MCAT_SECTIONS is defined above in the Score Predictor block; re-export the mapping here
const SECTION_MAP: Record<string, number[]> = {
  bb:   [1, 2],
  cp:   [3, 4, 5],
  ps:   [6],
  cars: [7],
};

export async function getSectionDrillQuestions(sectionName: string, count = 10) {
  const db = await getDb();
  if (!db) return [];
  const subjectIds = SECTION_MAP[sectionName.toLowerCase()];
  if (!subjectIds || subjectIds.length === 0) return [];
  // Get topic IDs for the section's subjects
  const topicRows = await db.select({ id: topics.id })
    .from(topics)
    .where(inArray(topics.subjectId, subjectIds));
  if (!topicRows.length) return [];
  const topicIds = topicRows.map((t) => t.id);
  // Pull random questions from those topics
  const qs = await db.select().from(quizQuestions)
    .where(inArray(quizQuestions.topicId, topicIds))
    .orderBy(sql`RAND()`)
    .limit(count);
  return qs;
}

// ── Custom Decks ──────────────────────────────────────────────────────────────
export async function getCustomDecks(userId: number) {
  const db = await getDb();
  if (!db) return [];
  const decks = await db.select().from(customDecks)
    .where(eq(customDecks.userId, userId))
    .orderBy(desc(customDecks.updatedAt));
  // Attach card count to each deck
  const results = await Promise.all(decks.map(async (deck) => {
    const [{ count }] = await db.select({ count: sql<number>`COUNT(*)` })
      .from(customDeckCards).where(eq(customDeckCards.deckId, deck.id));
    return { ...deck, cardCount: count };
  }));
  return results;
}

export async function getCustomDeckWithCards(userId: number, deckId: number) {
  const db = await getDb();
  if (!db) return null;
  const [deck] = await db.select().from(customDecks)
    .where(and(eq(customDecks.id, deckId), eq(customDecks.userId, userId))).limit(1);
  if (!deck) return null;
  const cards = await db.select().from(customDeckCards)
    .where(eq(customDeckCards.deckId, deckId))
    .orderBy(customDeckCards.sortOrder, customDeckCards.createdAt);
  return { ...deck, cards };
}

export async function createCustomDeck(userId: number, title: string, description?: string) {
  const db = await getDb();
  if (!db) return null;
  const [result] = await db.insert(customDecks).values({ userId, title, description: description ?? null });
  return result.insertId;
}

export async function updateCustomDeck(userId: number, deckId: number, title: string, description?: string) {
  const db = await getDb();
  if (!db) return false;
  await db.update(customDecks)
    .set({ title, description: description ?? null })
    .where(and(eq(customDecks.id, deckId), eq(customDecks.userId, userId)));
  return true;
}

export async function saveDeckNotes(userId: number, deckId: number, notes: string) {
  const db = await getDb();
  if (!db) return false;
  await db.update(customDecks)
    .set({ notes })
    .where(and(eq(customDecks.id, deckId), eq(customDecks.userId, userId)));
  return true;
}

export async function deleteCustomDeck(userId: number, deckId: number) {
  const db = await getDb();
  if (!db) return false;
  await db.delete(customDeckCards).where(eq(customDeckCards.deckId, deckId));
  await db.delete(customDecks).where(and(eq(customDecks.id, deckId), eq(customDecks.userId, userId)));
  return true;
}

export async function addCustomDeckCard(
  deckId: number,
  front: string,
  back: string,
  frontImageUrl?: string,
  backImageUrl?: string,
  cardType: "basic" | "cloze" | "matching" | "image_occlusion" = "basic",
  occlusionData?: string
) {
  const db = await getDb();
  if (!db) return null;
  const [result] = await db.insert(customDeckCards).values({
    deckId, front, back,
    frontImageUrl: frontImageUrl ?? null,
    backImageUrl: backImageUrl ?? null,
    cardType,
    occlusionData: occlusionData ?? null,
    sortOrder: 0,
  });
  return result.insertId;
}

export async function updateCustomDeckCard(
  cardId: number,
  front: string,
  back: string,
  frontImageUrl?: string,
  backImageUrl?: string,
  cardType?: "basic" | "cloze" | "matching" | "image_occlusion",
  occlusionData?: string
) {
  const db = await getDb();
  if (!db) return false;
  await db.update(customDeckCards)
    .set({
      front,
      back,
      frontImageUrl: frontImageUrl ?? null,
      backImageUrl: backImageUrl ?? null,
      ...(cardType !== undefined ? { cardType } : {}),
      ...(occlusionData !== undefined ? { occlusionData } : {}),
    })
    .where(eq(customDeckCards.id, cardId));
  return true;
}

export async function deleteCustomDeckCard(cardId: number) {
  const db = await getDb();
  if (!db) return false;
  await db.delete(customDeckCards).where(eq(customDeckCards.id, cardId));
  return true;
}

// ── Flashcard Search ──────────────────────────────────────────────────────────
export async function searchFlashcards(userId: number, query: string, limit = 30) {
  const db = await getDb();
  if (!db || !query.trim()) return [];
  const pattern = `%${query.trim()}%`;
  const rows = await db
    .select({
      id: flashcards.id,
      front: flashcards.front,
      back: flashcards.back,
      hint: flashcards.hint,
      frontImageUrl: flashcards.frontImageUrl,
      backImageUrl: flashcards.backImageUrl,
      topicId: flashcards.topicId,
      topicName: topics.name,
      subjectName: subjects.name,
    })
    .from(flashcards)
    .innerJoin(topics, eq(flashcards.topicId, topics.id))
    .innerJoin(subjects, eq(topics.subjectId, subjects.id))
    .where(
      sql`(${flashcards.front} LIKE ${pattern} OR ${flashcards.back} LIKE ${pattern})`
    )
    .limit(limit);
  return rows;
}

// ── Group Leaderboard ─────────────────────────────────────────────────────────
export async function getGroupLeaderboard(groupId: number) {
  const db = await getDb();
  if (!db) return [];
  // Return group members ordered by total XP (weekly approximation via total XP)
  const rows = await db
    .select({
      userId: groupMembers.userId,
      username: users.username,
      name: users.name,
      avatarUrl: users.avatarUrl,
      xp: users.xp,
      level: users.level,
      streakDays: users.streakDays,
      joinedAt: groupMembers.joinedAt,
    })
    .from(groupMembers)
    .innerJoin(users, eq(groupMembers.userId, users.id))
    .where(eq(groupMembers.groupId, groupId))
    .orderBy(desc(users.xp));
  return rows;
}

// ── Group Study Challenges ────────────────────────────────────────────────────
export async function createGroupStudyChallenge(
  groupId: number,
  createdBy: number,
  title: string,
  description: string | undefined,
  targetType: "cards" | "quizzes" | "xp",
  targetCount: number,
  deadline: Date
) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const [result] = await db.insert(groupStudyChallenges).values({
    groupId,
    createdBy,
    title,
    description,
    targetType,
    targetCount,
    deadline,
  });
  return { id: (result as any).insertId as number };
}

export async function getGroupStudyChallenges(groupId: number) {
  const db = await getDb();
  if (!db) return [];
  const challenges = await db
    .select()
    .from(groupStudyChallenges)
    .where(eq(groupStudyChallenges.groupId, groupId))
    .orderBy(desc(groupStudyChallenges.createdAt));
  return challenges;
}

export async function getGroupChallengeProgress(challengeId: number) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({
      userId: groupStudyChallengeProgress.userId,
      progress: groupStudyChallengeProgress.progress,
      username: users.username,
      name: users.name,
      avatarUrl: users.avatarUrl,
    })
    .from(groupStudyChallengeProgress)
    .innerJoin(users, eq(groupStudyChallengeProgress.userId, users.id))
    .where(eq(groupStudyChallengeProgress.challengeId, challengeId))
    .orderBy(desc(groupStudyChallengeProgress.progress));
  return rows;
}

export async function updateGroupChallengeProgress(challengeId: number, userId: number, delta: number) {
  const db = await getDb();
  if (!db) return;
  // Upsert progress
  await db
    .insert(groupStudyChallengeProgress)
    .values({ challengeId, userId, progress: delta })
    .onDuplicateKeyUpdate({ set: { progress: sql`progress + ${delta}` } });
}

// ─── Admin: Create / Edit / Delete Questions & Flashcards ────────────────────

export async function createQuestion(data: {
  topicId: number;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: "A" | "B" | "C" | "D";
  explanation?: string;
  difficulty?: "easy" | "medium" | "hard";
}) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const [result] = await db.insert(quizQuestions).values({
    topicId: data.topicId,
    question: data.question,
    optionA: data.optionA,
    optionB: data.optionB,
    optionC: data.optionC,
    optionD: data.optionD,
    correctOption: data.correctOption,
    explanation: data.explanation ?? null,
    difficulty: data.difficulty ?? "medium",
    sortOrder: 0,
  });
  return { id: (result as { insertId: number }).insertId };
}

export async function createFlashcard(data: {
  topicId: number;
  front: string;
  back: string;
  hint?: string;
  frontImageUrl?: string;
  backImageUrl?: string;
}) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const [result] = await db.insert(flashcards).values({
    topicId: data.topicId,
    front: data.front,
    back: data.back,
    hint: data.hint ?? null,
    frontImageUrl: data.frontImageUrl ?? null,
    backImageUrl: data.backImageUrl ?? null,
    sortOrder: 0,
  });
  return { id: (result as { insertId: number }).insertId };
}

export async function updateFlashcard(id: number, data: {
  front?: string;
  back?: string;
  hint?: string;
  frontImageUrl?: string;
  backImageUrl?: string;
}) {
  const db = await getDb();
  if (!db) return;
  await db.update(flashcards).set(data).where(eq(flashcards.id, id));
}

export async function deleteFlashcard(id: number) {
  const db = await getDb();
  if (!db) return;
  await db.delete(flashcards).where(eq(flashcards.id, id));
}

export async function getFlashcardsForAdmin(topicId?: number, search?: string, limit = 50, offset = 0) {
  const db = await getDb();
  if (!db) return [];
  const conditions = [];
  if (topicId) conditions.push(eq(flashcards.topicId, topicId));
  if (search) conditions.push(sql`(${flashcards.front} LIKE ${`%${search}%`} OR ${flashcards.back} LIKE ${`%${search}%`})`);
  const rows = await db
    .select({
      id: flashcards.id,
      topicId: flashcards.topicId,
      front: flashcards.front,
      back: flashcards.back,
      hint: flashcards.hint,
      frontImageUrl: flashcards.frontImageUrl,
      backImageUrl: flashcards.backImageUrl,
      topicName: topics.name,
    })
    .from(flashcards)
    .leftJoin(topics, eq(flashcards.topicId, topics.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(flashcards.createdAt))
    .limit(limit)
    .offset(offset);
  return rows;
}

// Bulk import from CSV rows — returns counts of created questions and flashcards
export async function bulkImportFromCSV(rows: {
  type: "question" | "flashcard";
  topicId: number;
  // question fields
  question?: string;
  optionA?: string;
  optionB?: string;
  optionC?: string;
  optionD?: string;
  correctOption?: "A" | "B" | "C" | "D";
  explanation?: string;
  difficulty?: "easy" | "medium" | "hard";
  // flashcard fields
  front?: string;
  back?: string;
  hint?: string;
}[]): Promise<{ questions: number; flashcards: number; errors: string[] }> {
  const errors: string[] = [];
  let qCount = 0;
  let fcCount = 0;
  for (const row of rows) {
    try {
      if (row.type === "question") {
        if (!row.question || !row.optionA || !row.optionB || !row.optionC || !row.optionD || !row.correctOption) {
          errors.push(`Row skipped: missing required question fields`);
          continue;
        }
        await createQuestion({
          topicId: row.topicId,
          question: row.question,
          optionA: row.optionA,
          optionB: row.optionB,
          optionC: row.optionC,
          optionD: row.optionD,
          correctOption: row.correctOption,
          explanation: row.explanation,
          difficulty: row.difficulty,
        });
        qCount++;
      } else {
        if (!row.front || !row.back) {
          errors.push(`Row skipped: missing front or back for flashcard`);
          continue;
        }
        await createFlashcard({
          topicId: row.topicId,
          front: row.front,
          back: row.back,
          hint: row.hint,
        });
        fcCount++;
      }
    } catch (e) {
      errors.push(`Row error: ${(e as Error).message}`);
    }
  }
  return { questions: qCount, flashcards: fcCount, errors };
}

// ─────────────────────────────────────────────
// Practice Exam Helpers
// ─────────────────────────────────────────────
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
const _dbFilename = fileURLToPath(import.meta.url);
const _dbDirname = path.dirname(_dbFilename);
export function loadExamData(examId: string) {
  const examsDir = path.join(_dbDirname, "data/exams");
  if (!fs.existsSync(examsDir)) return null;
  // Search all exam files for matching exam_id field
  const files = fs.readdirSync(examsDir).filter(f => f.endsWith(".json"));
  for (const f of files) {
    const raw = JSON.parse(fs.readFileSync(path.join(examsDir, f), "utf-8"));
    if (raw.exam_id === examId) return raw;
  }
  return null;
}

export function loadAllExamMeta() {
  const examsDir = path.join(_dbDirname, "data/exams");
  const files = fs.readdirSync(examsDir).filter(f => f.endsWith(".json"));
  const exams = files.map(f => {
    const raw = JSON.parse(fs.readFileSync(path.join(examsDir, f), "utf-8"));
    return {
      examId: raw.exam_id as string,
      examName: raw.exam_name as string,
      totalQuestions: raw.total_questions as number,
      totalTimeMinutes: raw.total_time_minutes as number,
      sections: (raw.sections as any[]).map((s: any) => ({
        sectionCode: s.section_code,
        sectionName: s.section_name,
        timeMinutes: s.time_minutes,
        totalQuestions: s.total_questions,
      })),
    };
  });
  // Sort numerically by exam number extracted from examId (e.g. STUDOLA_FL1 → 1)
  return exams.sort((a, b) => {
    const numA = parseInt(a.examId.replace(/\D/g, ""), 10) || 0;
    const numB = parseInt(b.examId.replace(/\D/g, ""), 10) || 0;
    return numA - numB;
  });
}

export async function getExamAttempt(userId: number, examId: string) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db
    .select()
    .from(practiceExamAttempts)
    .where(and(eq(practiceExamAttempts.userId, userId), eq(practiceExamAttempts.examId, examId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function getAllExamAttempts(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(practiceExamAttempts)
    .where(eq(practiceExamAttempts.userId, userId))
    .orderBy(desc(practiceExamAttempts.startedAt));
}

export async function startExamAttempt(userId: number, examId: string, sectionTimeRemaining: number[]) {
  const db = await getDb();
  if (!db) return null;
  // Check if an attempt already exists
  const existing = await getExamAttempt(userId, examId);
  if (existing) return existing;
  await db.insert(practiceExamAttempts).values({
    userId,
    examId,
    status: "in_progress",
    answers: "{}",
    flaggedQuestions: "[]",
    sectionTimeRemaining: JSON.stringify(sectionTimeRemaining),
    startedAt: new Date(),
  });
  return getExamAttempt(userId, examId);
}

export async function saveExamProgress(
  userId: number,
  examId: string,
  data: {
    currentSectionIndex?: number;
    currentQuestionIndex?: number;
    answers?: Record<string, string>;
    flaggedQuestions?: string[];
    sectionTimeRemaining?: number[];
    isPaused?: boolean;
    pausedAt?: Date | null;
  }
) {
  const db = await getDb();
  if (!db) return;
  const update: Record<string, any> = {};
  if (data.currentSectionIndex !== undefined) update.currentSectionIndex = data.currentSectionIndex;
  if (data.currentQuestionIndex !== undefined) update.currentQuestionIndex = data.currentQuestionIndex;
  if (data.answers !== undefined) update.answers = JSON.stringify(data.answers);
  if (data.flaggedQuestions !== undefined) update.flaggedQuestions = JSON.stringify(data.flaggedQuestions);
  if (data.sectionTimeRemaining !== undefined) update.sectionTimeRemaining = JSON.stringify(data.sectionTimeRemaining);
  if (data.isPaused !== undefined) update.isPaused = data.isPaused;
  if (data.pausedAt !== undefined) update.pausedAt = data.pausedAt;
  await db
    .update(practiceExamAttempts)
    .set(update)
    .where(and(eq(practiceExamAttempts.userId, userId), eq(practiceExamAttempts.examId, examId)));
}

// Score conversion table per section
function rawPctToScaled(pct: number): number {
  if (pct >= 96) return 132;
  if (pct >= 90) return 131;
  if (pct >= 85) return 130;
  if (pct >= 80) return 129;
  if (pct >= 74) return 128;
  if (pct >= 68) return 127;
  if (pct >= 62) return 126;
  if (pct >= 56) return 125;
  if (pct >= 50) return 124;
  if (pct >= 44) return 123;
  if (pct >= 38) return 122;
  if (pct >= 32) return 121;
  if (pct >= 26) return 120;
  if (pct >= 20) return 119;
  return 118;
}

// Percentile mapping for total score
const PERCENTILE_MAP: [number, number][] = [
  [528, 100], [524, 99], [520, 97], [516, 92], [514, 88],
  [511, 80], [508, 69], [505, 57], [502, 44], [499, 32],
  [496, 21], [492, 11], [488, 5], [484, 2], [472, 1],
];

function totalScoreToPercentile(score: number): number {
  for (let i = 0; i < PERCENTILE_MAP.length - 1; i++) {
    const [s1, p1] = PERCENTILE_MAP[i];
    const [s2, p2] = PERCENTILE_MAP[i + 1];
    if (score >= s2 && score <= s1) {
      // linear interpolation
      const t = (score - s2) / (s1 - s2);
      return Math.round(p2 + t * (p1 - p2));
    }
  }
  if (score >= 528) return 100;
  return 1;
}

export function computeScoreReport(examData: any, answers: Record<string, string>) {
  const sectionResults: any[] = [];
  const topicMap: Record<string, { section: string; total: number; correct: number }> = {};

  for (const section of examData.sections) {
    let sectionTotal = 0;
    let sectionCorrect = 0;
    const questionResults: any[] = [];

    const processQuestion = (q: any, passageText?: string, passageId?: string) => {
      const userAnswer = answers[q.question_id] ?? null;
      const correct = userAnswer === q.answer;
      sectionTotal++;
      if (correct) sectionCorrect++;
      const topic = q.topic || "General";
      if (!topicMap[topic]) topicMap[topic] = { section: section.section_code, total: 0, correct: 0 };
      topicMap[topic].total++;
      if (correct) topicMap[topic].correct++;
      questionResults.push({
        questionId: q.question_id,
        questionNumber: q.question_number,
        questionText: q.question,
        choices: q.choices,
        correctAnswer: q.answer,
        userAnswer,
        isCorrect: correct,
        explanation: q.explanation,
        topic,
        difficulty: q.difficulty,
        passageText: passageText ?? null,
        passageId: passageId ?? null,
      });
    };

    for (const item of section.items) {
      if (item.type === "passage") {
        for (const q of item.questions) {
          processQuestion(q, item.passage_text, item.passage_id);
        }
      } else {
        // standalone group
        for (const q of (item.questions || [item])) {
          processQuestion(q);
        }
      }
    }

    const pct = sectionTotal > 0 ? (sectionCorrect / sectionTotal) * 100 : 0;
    const scaledScore = rawPctToScaled(pct);
    sectionResults.push({
      sectionCode: section.section_code,
      sectionName: section.section_name,
      rawCorrect: sectionCorrect,
      rawTotal: sectionTotal,
      pctCorrect: Math.round(pct),
      scaledScore,
      questions: questionResults,
    });
  }

  const totalScaled = sectionResults.reduce((s, r) => s + r.scaledScore, 0);
  const percentile = totalScoreToPercentile(totalScaled);

  const topicBreakdown = Object.entries(topicMap).map(([topic, d]) => ({
    topic,
    section: d.section,
    total: d.total,
    correct: d.correct,
    accuracy: d.total > 0 ? Math.round((d.correct / d.total) * 100) : 0,
  })).sort((a, b) => a.accuracy - b.accuracy);

  return {
    totalScaled,
    percentile,
    sections: sectionResults,
    topicBreakdown,
  };
}

export async function completeExamAttempt(
  userId: number,
  examId: string,
  answers: Record<string, string>,
  examData: any
) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const scoreReport = computeScoreReport(examData, answers);
  const now = new Date();

  // Determine XP to award
  const allAttempts = await getAllExamAttempts(userId);
  const completedCount = allAttempts.filter((a: any) => a.status === "completed").length;
  const xpToAward = completedCount === 0 ? 500 : 250;

  await db
    .update(practiceExamAttempts)
    .set({
      status: "completed",
      completedAt: now,
      answers: JSON.stringify(answers),
      scoreReport: JSON.stringify(scoreReport),
      xpAwarded: xpToAward,
    })
    .where(and(eq(practiceExamAttempts.userId, userId), eq(practiceExamAttempts.examId, examId)));

  return { scoreReport, xpAwarded: xpToAward, completedCount: completedCount + 1 };
}

// ─── Diagnostic Questions ─────────────────────────────────────────────────────
export function loadDiagnosticQuestions() {
  const filePath = path.join(_dbDirname, "data/diagnostic_questions.json");
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, "utf-8");
  return JSON.parse(raw);
}

// ─── Study Plan Helpers ───────────────────────────────────────────────────────

// Map MCAT subjects to diagnostic section codes
const SUBJECT_TO_SECTION: Record<string, string> = {
  "Biology": "BB",
  "Biochemistry": "BB",
  "General Chemistry": "CP",
  "Organic Chemistry": "CP",
  "Physics": "CP",
  "CARS": "CARS",
  "Psychology & Sociology": "PS",
};

// Practice exam anchors: exam number → week number (1-indexed)
const EXAM_WEEK_ANCHORS: Record<number, number> = {
  1: 3,  2: 5,  3: 7,  4: 9,  5: 11,
  6: 13, 7: 15, 8: 17, 9: 19, 10: 21,
  11: 22, 12: 23, 13: 24, 14: 25, 15: 26,
};

export async function generateStudyPlan(
  userId: number,
  examDate: string,
  targetScore: number,
  diagnosticResults: Record<string, number>, // { CP: 0.4, CARS: 0.2, BB: 0.6, PS: 0.5 }
  userAvailability: { hoursPerDay: number; days: string[] }
) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");

  // 1. Get all MCAT topics
  const allTopics = await db
    .select({ id: topics.id, name: topics.name, subjectName: subjects.name })
    .from(topics)
    .innerJoin(subjects, eq(topics.subjectId, subjects.id))
    .innerJoin(exams, eq(subjects.examId, exams.id))
    .where(sql`${exams.name} LIKE '%MCAT%'`);

  // 2. Calculate weeks until exam
  const today = new Date();
  const exam = new Date(examDate);
  const msPerWeek = 7 * 24 * 60 * 60 * 1000;
  const weeksUntilExam = Math.min(26, Math.max(1, Math.floor((exam.getTime() - today.getTime()) / msPerWeek)));
  const sessionsPerWeek = userAvailability.days.length;

  // 3. Prioritize topics by diagnostic weakness
  const prioritized = allTopics.map(t => {
    const section = SUBJECT_TO_SECTION[t.subjectName] ?? "BB";
    const diagScore = diagnosticResults[section] ?? 0.5;
    // Lower diagnostic score → higher priority
    const priority = 1.5 - diagScore;
    return { ...t, section, priority };
  }).sort((a, b) => b.priority - a.priority);

  // 4. Build daily schedule
  const tasks: Array<{
    scheduledDate: string;
    taskType: "topic" | "practice_exam" | "review" | "feynman";
    contentId: string;
    contentLabel: string;
    sortOrder: number;
  }> = [];

  // Distribute topics across weeks (front-load high-priority topics)
  const totalSessions = weeksUntilExam * sessionsPerWeek;
  const topicsToSchedule = prioritized.slice(0, Math.min(prioritized.length, totalSessions - 15)); // reserve 15 slots for exams

  let sessionIndex = 0;
  const studyDays = userAvailability.days; // e.g. ["Mon", "Wed", "Fri"]
  const dayNameToNum: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

  // Generate all study dates for the plan
  const allStudyDates: string[] = [];
  const cursor = new Date(today);
  cursor.setHours(0, 0, 0, 0);
  while (allStudyDates.length < totalSessions * 2 && cursor < exam) {
    const dayName = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][cursor.getDay()];
    if (studyDays.includes(dayName)) {
      allStudyDates.push(cursor.toISOString().split("T")[0]);
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  // Place exam anchors first
  const examDates = new Set<string>();
  for (let examNum = 1; examNum <= 15; examNum++) {
    const targetWeek = EXAM_WEEK_ANCHORS[examNum] ?? (examNum * 1.5);
    if (targetWeek > weeksUntilExam) continue;
    const targetSessionIdx = Math.min(Math.floor(targetWeek * sessionsPerWeek), allStudyDates.length - 1);
    const dateStr = allStudyDates[targetSessionIdx];
    if (dateStr && !examDates.has(dateStr)) {
      examDates.add(dateStr);
      tasks.push({
        scheduledDate: dateStr,
        taskType: "practice_exam",
        contentId: `exam_${examNum}`,
        contentLabel: `Full-Length Practice Exam ${examNum}`,
        sortOrder: 100,
      });
    }
  }

  // Fill remaining dates with topics
  let topicIdx = 0;
  // Identify weak sections for Feynman scheduling (diagnostic score < 0.6 = needs Feynman)
  const weakSections = new Set<string>(
    Object.entries(diagnosticResults)
      .filter(([, score]) => score < 0.6)
      .map(([section]) => section)
  );
  const feynmanTopicIds = new Set<string>(); // track which topics already have feynman tasks
  for (let i = 0; i < allStudyDates.length && topicIdx < topicsToSchedule.length; i++) {
    const dateStr = allStudyDates[i];
    if (!examDates.has(dateStr)) {
      const topic = topicsToSchedule[topicIdx++];
      tasks.push({
        scheduledDate: dateStr,
        taskType: "topic",
        contentId: String(topic.id),
        contentLabel: topic.name,
        sortOrder: topicIdx,
      });
      // Schedule a Feynman task 2 days after the topic session for weak sections
      const isWeak = weakSections.has(topic.section);
      const topicIdStr = String(topic.id);
      if (isWeak && !feynmanTopicIds.has(topicIdStr)) {
        feynmanTopicIds.add(topicIdStr);
        // Find the next available study date 2+ days after this topic
        const topicDate = new Date(dateStr);
        const feynmanCursor = new Date(topicDate);
        feynmanCursor.setDate(feynmanCursor.getDate() + 2);
        const feynmanDateStr = feynmanCursor.toISOString().split("T")[0];
        // Only add if before exam date
        if (feynmanDateStr < exam.toISOString().split("T")[0]) {
          tasks.push({
            scheduledDate: feynmanDateStr,
            taskType: "feynman",
            contentId: topicIdStr,
            contentLabel: `Teach: ${topic.name}`,
            sortOrder: topicIdx + 50,
          });
        }
      }
    }
  }

  // 5. Deactivate any existing active plan
  await db.update(studyPlans).set({ isActive: false }).where(eq(studyPlans.userId, userId));

  // 6. Save new plan
  const [planResult] = await db.insert(studyPlans).values({
    userId,
    examDate,
    targetScore,
    diagnosticResults: JSON.stringify(diagnosticResults),
    userAvailability: JSON.stringify(userAvailability),
    isActive: true,
  });
  const planId = (planResult as any).insertId as number;

  // 7. Save tasks in batches
  if (tasks.length > 0) {
    const batchSize = 50;
    for (let i = 0; i < tasks.length; i += batchSize) {
      const batch = tasks.slice(i, i + batchSize).map(t => ({ ...t, planId }));
      await db.insert(studyPlanTasks).values(batch);
    }
  }

  // 8. Mark onboarding complete
  await db.update(users).set({ onboardingCompleted: true }).where(eq(users.id, userId));

  return { planId, totalTasks: tasks.length, weeksUntilExam };
}

export async function getActivePlan(userId: number) {
  const db = await getDb();
  if (!db) return null;
  const plans = await db.select().from(studyPlans).where(and(eq(studyPlans.userId, userId), eq(studyPlans.isActive, true))).limit(1);
  if (!plans[0]) return null;
  const plan = plans[0];
  const tasks = await db.select().from(studyPlanTasks).where(eq(studyPlanTasks.planId, plan.id)).orderBy(studyPlanTasks.scheduledDate, studyPlanTasks.sortOrder);
  return { plan, tasks };
}

export async function getTodayTasks(userId: number) {
  const db = await getDb();
  if (!db) return [];
  const plans = await db.select().from(studyPlans).where(and(eq(studyPlans.userId, userId), eq(studyPlans.isActive, true))).limit(1);
  if (!plans[0]) return [];
  const today = new Date().toISOString().split("T")[0];
  return db.select().from(studyPlanTasks)
    .where(and(eq(studyPlanTasks.planId, plans[0].id), eq(studyPlanTasks.scheduledDate, today)))
    .orderBy(studyPlanTasks.sortOrder);
}

export async function markPlanTaskComplete(taskId: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(studyPlanTasks).set({ status: "completed", completedAt: new Date() }).where(eq(studyPlanTasks.id, taskId));
}

export async function movePlanTask(taskId: number, newDate: string) {
  const db = await getDb();
  if (!db) return;
  await db.update(studyPlanTasks).set({ scheduledDate: newDate }).where(eq(studyPlanTasks.id, taskId));
}

export async function getWeeklyPlanView(userId: number, weekOffset: number = 0) {
  const db = await getDb();
  if (!db) return null;
  const plans = await db.select().from(studyPlans).where(and(eq(studyPlans.userId, userId), eq(studyPlans.isActive, true))).limit(1);
  if (!plans[0]) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const monday = new Date(today);
  monday.setDate(today.getDate() - today.getDay() + 1 + weekOffset * 7);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  const startStr = monday.toISOString().split("T")[0];
  const endStr = sunday.toISOString().split("T")[0];

  const tasks = await db.select().from(studyPlanTasks)
    .where(and(
      eq(studyPlanTasks.planId, plans[0].id),
      sql`${studyPlanTasks.scheduledDate} >= ${startStr}`,
      sql`${studyPlanTasks.scheduledDate} <= ${endStr}`
    ))
    .orderBy(studyPlanTasks.scheduledDate, studyPlanTasks.sortOrder);

  return { plan: plans[0], tasks, weekStart: startStr, weekEnd: endStr };
}

export async function recalculatePlan(userId: number) {
  const db = await getDb();
  if (!db) return null;
  const plans = await db.select().from(studyPlans).where(and(eq(studyPlans.userId, userId), eq(studyPlans.isActive, true))).limit(1);
  if (!plans[0]) return null;

  const today = new Date().toISOString().split("T")[0];

  // Find pending tasks that are past due
  const overdueTasks = await db.select().from(studyPlanTasks)
    .where(and(
      eq(studyPlanTasks.planId, plans[0].id),
      eq(studyPlanTasks.status, "pending"),
      sql`${studyPlanTasks.scheduledDate} < ${today}`
    ))
    .orderBy(studyPlanTasks.scheduledDate);

  // Find future pending dates to redistribute overdue tasks
  const futureTasks = await db.select().from(studyPlanTasks)
    .where(and(
      eq(studyPlanTasks.planId, plans[0].id),
      eq(studyPlanTasks.status, "pending"),
      sql`${studyPlanTasks.scheduledDate} >= ${today}`
    ))
    .orderBy(studyPlanTasks.scheduledDate);

  const completedCount = await db.select({ count: sql<number>`COUNT(*)` }).from(studyPlanTasks)
    .where(and(eq(studyPlanTasks.planId, plans[0].id), eq(studyPlanTasks.status, "completed")));

  const totalCount = await db.select({ count: sql<number>`COUNT(*)` }).from(studyPlanTasks)
    .where(eq(studyPlanTasks.planId, plans[0].id));

  const completed = Number(completedCount[0]?.count ?? 0);
  const total = Number(totalCount[0]?.count ?? 0);
  const overdueCount = overdueTasks.length;
  // ── Adaptive rescheduling: push overdue tasks to the nearest future free slots ──
  if (overdueTasks.length > 0) {
    // Build a map of how many tasks are already scheduled per future date
    const futureDateCount: Record<string, number> = {};
    for (const t of futureTasks) {
      const d = t.scheduledDate;
      futureDateCount[d] = (futureDateCount[d] ?? 0) + 1;
    };
    // Generate future dates from today up to 90 days out
    const examDate2 = new Date(plans[0].examDate);
    const candidateDates: string[] = [];
    for (let i = 0; i < 90; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const ds = d.toISOString().split("T")[0];
      if (d > examDate2) break;
      candidateDates.push(ds);
    }
    // For each overdue task, find the nearest date with the fewest tasks
    for (const overdueTask of overdueTasks) {
      // Pick the date with the lowest load (prefer earliest)
      let bestDate = candidateDates[0];
      let bestLoad = Infinity;
      for (const cd of candidateDates) {
        const load = futureDateCount[cd] ?? 0;
        if (load < bestLoad) {
          bestLoad = load;
          bestDate = cd;
        }
      }
      // Reschedule this task
      await db.update(studyPlanTasks)
        .set({ scheduledDate: bestDate })
        .where(eq(studyPlanTasks.id, overdueTask.id));
      // Update our running count so next task picks a different slot
      futureDateCount[bestDate] = (futureDateCount[bestDate] ?? 0) + 1;
    }
  }
  // Determine schedule status
  const today2 = new Date();
  const examDate = new Date(plans[0].examDate);
  const daysLeft = Math.floor((examDate.getTime() - today2.getTime()) / (24 * 60 * 60 * 1000));
  const pendingCount = futureTasks.length;
  let scheduleStatus: "on_track" | "behind" | "ahead" = "on_track";
  if (overdueCount > 2) scheduleStatus = "behind";
  else if (completed > 0 && pendingCount > 0 && completed / total > 0.6 && daysLeft > 30) scheduleStatus = "ahead";
  return {
    completed,
    total,
    overdueCount,
    scheduleStatus,
    daysLeft,
    atRiskTopics: overdueTasks.slice(0, 3).map(t => t.contentLabel),
  };
}

export async function deactivatePlan(userId: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(studyPlans).set({ isActive: false }).where(eq(studyPlans.userId, userId));
  // Reset onboardingCompleted so wizard re-runs
  await db.update(users).set({ onboardingCompleted: false }).where(eq(users.id, userId));
}

export async function getPlanScoreTrend(userId: number) {
  const db = await getDb();
  if (!db) return [];
  // Get the active plan's diagnostic results and practice exam completions
  const plans = await db.select().from(studyPlans)
    .where(eq(studyPlans.userId, userId))
    .orderBy(desc(studyPlans.createdAt))
    .limit(1);
  if (!plans[0]) return [];
  const plan = plans[0];

  // Parse diagnostic results
  let diagnosticResults: Record<string, number> = {};
  try {
    diagnosticResults = JSON.parse(plan.diagnosticResults ?? "{}");
  } catch { /* ignore */ }

  // Compute initial composite from diagnostic (each section 0-1 → scale to 118-132 range per section)
  const sections = ["CP", "CARS", "BB", "PS"];
  const initialScores = sections.map(s => {
    const raw = diagnosticResults[s] ?? 0.5;
    return Math.round(118 + raw * 14); // 118 (0%) to 132 (100%)
  });
  const initialComposite = initialScores.reduce((a, b) => a + b, 0);

  // Get completed practice exam tasks (ordered by completedAt)
  const completedExams = await db.select().from(studyPlanTasks)
    .where(and(
      eq(studyPlanTasks.planId, plan.id),
      eq(studyPlanTasks.taskType, "practice_exam"),
      eq(studyPlanTasks.status, "completed")
    ))
    .orderBy(asc(studyPlanTasks.completedAt));

  const trend: { date: string; score: number; label: string }[] = [
    {
      date: plan.createdAt.toISOString().split("T")[0],
      score: initialComposite,
      label: "Diagnostic",
    },
  ];

  // For each completed practice exam, look up the actual score from exam_attempts
  for (const exam of completedExams) {
    // Try to find the score in exam_attempts
    const attempts = await db.execute(
      sql`SELECT composite_score, completed_at FROM exam_attempts 
          WHERE user_id = ${userId} AND exam_id = ${exam.contentId} 
          AND completed_at IS NOT NULL 
          ORDER BY completed_at DESC LIMIT 1`
    ) as any;
    const row = attempts?.[0]?.[0];
    if (row?.composite_score) {
      trend.push({
        date: (exam.completedAt ?? new Date()).toISOString().split("T")[0],
        score: Number(row.composite_score),
        label: exam.contentLabel ?? exam.contentId,
      });
    }
  }

  return trend;
}

// ─── Practice Exam: Pause / Resume ───────────────────────────────────────────
export async function pausePracticeExam(userId: number, attemptId: number) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(practiceExamAttempts)
    .where(and(eq(practiceExamAttempts.id, attemptId), eq(practiceExamAttempts.userId, userId))).limit(1);
  if (!rows[0] || rows[0].status === "completed") return null;
  await db.update(practiceExamAttempts).set({ isPaused: true, pausedAt: new Date() })
    .where(eq(practiceExamAttempts.id, attemptId));
  return { ok: true };
}
export async function resumePracticeExam(userId: number, attemptId: number) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(practiceExamAttempts)
    .where(and(eq(practiceExamAttempts.id, attemptId), eq(practiceExamAttempts.userId, userId))).limit(1);
  if (!rows[0] || rows[0].status === "completed") return null;
  await db.update(practiceExamAttempts).set({ isPaused: false, pausedAt: null })
    .where(eq(practiceExamAttempts.id, attemptId));
  return { ok: true };
}
export async function getInProgressExams(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(practiceExamAttempts)
    .where(and(eq(practiceExamAttempts.userId, userId), eq(practiceExamAttempts.status, "in_progress")))
    .orderBy(desc(practiceExamAttempts.startedAt));
}

// ─── Practice Exam: Score Trend (landing page) ────────────────────────────────
export async function getPracticeExamScoreTrend(userId: number) {
  const db = await getDb();
  if (!db) return [];
  const attempts = await db.select().from(practiceExamAttempts)
    .where(and(eq(practiceExamAttempts.userId, userId), eq(practiceExamAttempts.status, "completed")))
    .orderBy(asc(practiceExamAttempts.completedAt));
  return attempts
    .filter(a => a.scoreReport)
    .map(a => {
      const report = JSON.parse(a.scoreReport!);
      return {
        examId: a.examId,
        completedAt: a.completedAt,
        composite: report.composite ?? null,
        CP: report.sections?.CP?.score ?? null,
        CARS: report.sections?.CARS?.score ?? null,
        BB: report.sections?.BB?.score ?? null,
        PS: report.sections?.PS?.score ?? null,
      };
    });
}

// ─── Practice Exam: Comparison View ──────────────────────────────────────────
export async function getPracticeExamComparison(userId: number, examId: string) {
  const db = await getDb();
  if (!db) return null;
  const attempts = await db.select().from(practiceExamAttempts)
    .where(and(eq(practiceExamAttempts.userId, userId), eq(practiceExamAttempts.examId, examId), eq(practiceExamAttempts.status, "completed")))
    .orderBy(desc(practiceExamAttempts.completedAt));
  if (attempts.length < 2) return null;
  const [latest, previous] = attempts;
  const latestAnswers: Record<string, string> = JSON.parse(latest.answers);
  const prevAnswers: Record<string, string> = JSON.parse(previous.answers);
  const latestReport = JSON.parse(latest.scoreReport!);
  const prevReport = JSON.parse(previous.scoreReport!);
  // Build per-question comparison
  const allQIds = new Set([...Object.keys(latestAnswers), ...Object.keys(prevAnswers)]);
  const comparison = Array.from(allQIds).map(qId => {
    const latestAns = latestAnswers[qId];
    const prevAns = prevAnswers[qId];
    const latestCorrect = latestReport.questionResults?.[qId]?.correct ?? null;
    const prevCorrect = prevReport.questionResults?.[qId]?.correct ?? null;
    let change: "improved" | "regressed" | "same" | "unknown" = "unknown";
    if (latestCorrect !== null && prevCorrect !== null) {
      if (latestCorrect && !prevCorrect) change = "improved";
      else if (!latestCorrect && prevCorrect) change = "regressed";
      else change = "same";
    }
    return { questionId: qId, latestAnswer: latestAns, prevAnswer: prevAns, latestCorrect, prevCorrect, change };
  });
  return {
    latest: { attemptId: latest.id, completedAt: latest.completedAt, composite: latestReport.composite, sections: latestReport.sections },
    previous: { attemptId: previous.id, completedAt: previous.completedAt, composite: prevReport.composite, sections: prevReport.sections },
    comparison,
    improved: comparison.filter(c => c.change === "improved").length,
    regressed: comparison.filter(c => c.change === "regressed").length,
    same: comparison.filter(c => c.change === "same").length,
  };
}

// ─── Study Sessions ───────────────────────────────────────────────────────────
export async function logStudySession(userId: number, activityType: "flashcards" | "quiz" | "practice_exam" | "passages" | "review", durationMinutes: number, topicId?: number) {
  const db = await getDb();
  if (!db) return;
  const today = new Date().toISOString().split("T")[0];
  await db.insert(studySessions).values({ userId, sessionDate: today, durationMinutes, activityType, topicId: topicId ?? null });
}
export async function getWeeklyStudyHours(userId: number) {
  const db = await getDb();
  if (!db) return [];
  const days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().split("T")[0]);
  }
  const rows = await db.select({
    sessionDate: studySessions.sessionDate,
    totalMinutes: sql<number>`SUM(${studySessions.durationMinutes})`,
  }).from(studySessions)
    .where(and(eq(studySessions.userId, userId), sql`${studySessions.sessionDate} >= ${days[0]}`))
    .groupBy(studySessions.sessionDate);
  const map: Record<string, number> = {};
  for (const r of rows) map[r.sessionDate] = Number(r.totalMinutes);
  return days.map(d => ({ date: d, minutes: map[d] ?? 0, hours: Math.round((map[d] ?? 0) / 60 * 10) / 10 }));
}

// ─── XP Shop ──────────────────────────────────────────────────────────────────
export async function getXpShopItems() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(xpShopItems).where(eq(xpShopItems.isActive, true)).orderBy(asc(xpShopItems.cost));
}
export async function getUserXpShopPurchases(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select({ purchase: xpShopPurchases, item: xpShopItems })
    .from(xpShopPurchases)
    .innerJoin(xpShopItems, eq(xpShopPurchases.itemId, xpShopItems.id))
    .where(eq(xpShopPurchases.userId, userId));
}
export async function purchaseXpShopItem(userId: number, itemId: number) {
  const db = await getDb();
  if (!db) return { ok: false, error: "db_unavailable" };
  const items = await db.select().from(xpShopItems).where(and(eq(xpShopItems.id, itemId), eq(xpShopItems.isActive, true))).limit(1);
  if (!items[0]) return { ok: false, error: "item_not_found" };
  const item = items[0];
  // Check already purchased (streak_freeze is consumable — allow re-purchase)
  if (item.itemType !== "streak_freeze") {
    const existing = await db.select().from(xpShopPurchases).where(and(eq(xpShopPurchases.userId, userId), eq(xpShopPurchases.itemId, itemId))).limit(1);
    if (existing[0]) return { ok: false, error: "already_owned" };
  }
  // Check XP balance
  const userRows = await db.select({ xp: users.xp }).from(users).where(eq(users.id, userId)).limit(1);
  if (!userRows[0] || userRows[0].xp < item.cost) return { ok: false, error: "insufficient_xp" };
  // Deduct XP and record purchase
  await db.update(users).set({ xp: sql`${users.xp} - ${item.cost}` }).where(eq(users.id, userId));
  // For streak_freeze: grant a freeze instead of a cosmetic item (allow re-purchase)
  if (item.itemType === "streak_freeze") {
    await db.update(users).set({ streakFreezes: sql`${users.streakFreezes} + 1` }).where(eq(users.id, userId));
    // Don't insert into xpShopPurchases so they can buy again
    return { ok: true, item };
  }
  await db.insert(xpShopPurchases).values({ userId, itemId });
  return { ok: true, item };
}
export async function equipXpShopItem(userId: number, itemId: number) {
  const db = await getDb();
  if (!db) return { ok: false };
  const existing = await db.select().from(xpShopPurchases).where(and(eq(xpShopPurchases.userId, userId), eq(xpShopPurchases.itemId, itemId))).limit(1);
  if (!existing[0]) return { ok: false, error: "not_owned" };
  // Unequip all items of same type first
  const item = await db.select().from(xpShopItems).where(eq(xpShopItems.id, itemId)).limit(1);
  if (!item[0]) return { ok: false };
  const sameType = await db.select({ id: xpShopPurchases.id }).from(xpShopPurchases)
    .innerJoin(xpShopItems, eq(xpShopPurchases.itemId, xpShopItems.id))
    .where(and(eq(xpShopPurchases.userId, userId), eq(xpShopItems.itemType, item[0].itemType)));
  for (const p of sameType) {
    await db.update(xpShopPurchases).set({ equippedAt: null }).where(eq(xpShopPurchases.id, p.id));
  }
  await db.update(xpShopPurchases).set({ equippedAt: new Date() }).where(and(eq(xpShopPurchases.userId, userId), eq(xpShopPurchases.itemId, itemId)));
  return { ok: true };
}
export async function getEquippedItems(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select({ item: xpShopItems, equippedAt: xpShopPurchases.equippedAt })
    .from(xpShopPurchases)
    .innerJoin(xpShopItems, eq(xpShopPurchases.itemId, xpShopItems.id))
    .where(and(eq(xpShopPurchases.userId, userId), sql`${xpShopPurchases.equippedAt} IS NOT NULL`));
}

// ─── Referrals ────────────────────────────────────────────────────────────────
function generateReferralCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 8; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}
export async function getOrCreateReferralCode(userId: number) {
  const db = await getDb();
  if (!db) return null;
  const existing = await db.select().from(referrals).where(and(eq(referrals.referrerId, userId), isNull(referrals.refereeId))).limit(1);
  if (existing[0]) return existing[0].code;
  let code = generateReferralCode();
  // Ensure uniqueness
  for (let i = 0; i < 5; i++) {
    const clash = await db.select().from(referrals).where(eq(referrals.code, code)).limit(1);
    if (!clash[0]) break;
    code = generateReferralCode();
  }
  await db.insert(referrals).values({ referrerId: userId, code });
  return code;
}
export async function completeReferral(code: string, refereeId: number) {
  const db = await getDb();
  if (!db) return { ok: false };
  const rows = await db.select().from(referrals).where(and(eq(referrals.code, code), isNull(referrals.refereeId))).limit(1);
  if (!rows[0]) return { ok: false, error: "invalid_code" };
  if (rows[0].referrerId === refereeId) return { ok: false, error: "self_referral" };
  await db.update(referrals).set({ refereeId, completedAt: new Date() }).where(eq(referrals.id, rows[0].id));
  return { ok: true, referrerId: rows[0].referrerId };
}
export async function awardReferralXp(referralId: number, referrerId: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(referrals).set({ xpAwarded: true }).where(eq(referrals.id, referralId));
  await db.update(users).set({ xp: sql`${users.xp} + 200` }).where(eq(users.id, referrerId));
}
export async function getReferralStats(userId: number) {
  const db = await getDb();
  if (!db) return { code: null, totalReferrals: 0, pendingReferrals: 0 };
  const code = await getOrCreateReferralCode(userId);
  const allReferrals = await db.select().from(referrals).where(eq(referrals.referrerId, userId));
  const completed = allReferrals.filter(r => r.completedAt !== null);
  return { code, totalReferrals: completed.length, pendingReferrals: allReferrals.filter(r => !r.completedAt).length };
}

// ─── Content Flags ────────────────────────────────────────────────────────────
export async function flagContent(userId: number, contentType: "flashcard" | "question", contentId: number, reason: string) {
  const db = await getDb();
  if (!db) return { ok: false };
  // Prevent duplicate flags from same user
  const existing = await db.select().from(contentFlags)
    .where(and(eq(contentFlags.userId, userId), eq(contentFlags.contentType, contentType), eq(contentFlags.contentId, contentId), eq(contentFlags.status, "open"))).limit(1);
  if (existing[0]) return { ok: false, error: "already_flagged" };
  await db.insert(contentFlags).values({ userId, contentType, contentId, reason });
  return { ok: true };
}
export async function getOpenFlags(limit = 50) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(contentFlags).where(eq(contentFlags.status, "open")).orderBy(asc(contentFlags.createdAt)).limit(limit);
}
export async function resolveFlag(flagId: number, action: "resolved" | "dismissed", adminNote?: string) {
  const db = await getDb();
  if (!db) return;
  await db.update(contentFlags).set({ status: action, adminNote: adminNote ?? null, resolvedAt: new Date() }).where(eq(contentFlags.id, flagId));
}

// ─── Study Plan: Milestone Notifications ─────────────────────────────────────
export async function checkPlanMilestones(userId: number): Promise<number[]> {
  const db = await getDb();
  if (!db) return [];
  const plans = await db.select().from(studyPlans).where(and(eq(studyPlans.userId, userId), eq(studyPlans.isActive, true))).limit(1);
  if (!plans[0]) return [];
  const total = await db.select({ count: sql<number>`COUNT(*)` }).from(studyPlanTasks).where(eq(studyPlanTasks.planId, plans[0].id));
  const completed = await db.select({ count: sql<number>`COUNT(*)` }).from(studyPlanTasks).where(and(eq(studyPlanTasks.planId, plans[0].id), eq(studyPlanTasks.status, "completed")));
  const t = Number(total[0]?.count ?? 0);
  const c = Number(completed[0]?.count ?? 0);
  if (t === 0) return [];
  const pct = c / t;
  const milestones: number[] = [];
  if (pct >= 0.25 && pct < 0.5) milestones.push(25);
  else if (pct >= 0.5 && pct < 0.75) milestones.push(50);
  else if (pct >= 0.75 && pct < 1.0) milestones.push(75);
  else if (pct >= 1.0) milestones.push(100);
  return milestones;
}

// ─── Study Plan: Adaptive Overdue Rescheduling ────────────────────────────────
export async function adaptiveReschedulePlan(userId: number) {
  const db = await getDb();
  if (!db) return { rescheduled: 0 };
  const plans = await db.select().from(studyPlans).where(and(eq(studyPlans.userId, userId), eq(studyPlans.isActive, true))).limit(1);
  if (!plans[0]) return { rescheduled: 0 };
  const today = new Date().toISOString().split("T")[0];
  const overdueTasks = await db.select().from(studyPlanTasks)
    .where(and(eq(studyPlanTasks.planId, plans[0].id), eq(studyPlanTasks.status, "pending"), sql`${studyPlanTasks.scheduledDate} < ${today}`))
    .orderBy(asc(studyPlanTasks.scheduledDate));
  if (overdueTasks.length === 0) return { rescheduled: 0 };
  // Find future days that have fewer than 3 tasks (to avoid overloading)
  const futureTasks = await db.select({ date: studyPlanTasks.scheduledDate, count: sql<number>`COUNT(*)` })
    .from(studyPlanTasks)
    .where(and(eq(studyPlanTasks.planId, plans[0].id), eq(studyPlanTasks.status, "pending"), sql`${studyPlanTasks.scheduledDate} >= ${today}`))
    .groupBy(studyPlanTasks.scheduledDate)
    .orderBy(asc(studyPlanTasks.scheduledDate));
  // Build a queue of future dates with capacity
  const dateQueue: string[] = [];
  for (const ft of futureTasks) {
    const slots = Math.max(0, 3 - Number(ft.count));
    for (let i = 0; i < slots; i++) dateQueue.push(ft.date);
  }
  // If not enough slots, generate new dates after the last future task
  let lastDate = futureTasks.length > 0 ? futureTasks[futureTasks.length - 1].date : today;
  while (dateQueue.length < overdueTasks.length) {
    const d = new Date(lastDate);
    d.setDate(d.getDate() + 1);
    lastDate = d.toISOString().split("T")[0];
    dateQueue.push(lastDate);
  }
  let rescheduled = 0;
  for (const task of overdueTasks) {
    const newDate = dateQueue.shift();
    if (!newDate) break;
    await db.update(studyPlanTasks).set({ scheduledDate: newDate }).where(eq(studyPlanTasks.id, task.id));
    rescheduled++;
  }
  return { rescheduled };
}

// ─── Study Plan: Topic Deep-link ──────────────────────────────────────────────
export async function getTopicUrl(topicId: number): Promise<string | null> {
  const db = await getDb();
  if (!db) return null;
  const topic = await getTopicById(topicId);
  if (!topic) return null;
  const subjectRows = await db.select().from(subjects).where(eq(subjects.id, topic.subjectId)).limit(1);
  const subject = subjectRows[0];
  if (!subject) return null;
  const examRows = await db.select().from(exams).where(eq(exams.id, subject.examId)).limit(1);
  const exam = examRows[0];
  if (!exam) return null;
  return `/exam/${exam.slug}/subject/${subject.slug}/topic/${topicId}/flashcards`;
}

// ─── Monthly Leaderboard: Season End Data ────────────────────────────────────
export async function getLeaderboardSeasonEnd(userId: number) {
  const db = await getDb();
  if (!db) return null;
  // Get top 10 global leaderboard for the current month
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const topUsers = await db.select({
    id: users.id,
    name: users.name,
    xp: users.xp,
    level: users.level,
    avatarUrl: users.avatarUrl,
  }).from(users).orderBy(desc(users.xp)).limit(10);
  // Get current user's rank
  const allUsers = await db.select({ id: users.id, xp: users.xp }).from(users).orderBy(desc(users.xp));
  const rank = allUsers.findIndex(u => u.id === userId) + 1;
  const userRow = allUsers.find(u => u.id === userId);
  // Determine league based on rank
  const league = rank <= 10 ? "Diamond" : rank <= 50 ? "Gold" : rank <= 200 ? "Silver" : "Bronze";
  const nextLeague = league === "Bronze" ? "Silver" : league === "Silver" ? "Gold" : league === "Gold" ? "Diamond" : null;
  const promoted = rank <= 50; // simplified: top 50 promote
  return { rank, total: allUsers.length, league, nextLeague, promoted, topUsers, userXp: userRow?.xp ?? 0 };
}

// ── Rest Day & Mental Health ─────────────────────────────────────────────────
export async function logRestDay(userId: number, date: string) {
  const db = await getDb();
  if (!db) return null;
  // Check if already logged today
  const existing = await db
    .select()
    .from(restDays)
    .where(and(eq(restDays.userId, userId), eq(restDays.date, date)))
    .limit(1);
  if (existing.length > 0) return existing[0];
  await db.insert(restDays).values({ userId, date });
  const rows = await db
    .select()
    .from(restDays)
    .where(and(eq(restDays.userId, userId), eq(restDays.date, date)))
    .limit(1);
  return rows[0] ?? null;
}

export async function getRestDays(userId: number, limit = 30) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(restDays)
    .where(eq(restDays.userId, userId))
    .orderBy(desc(restDays.date))
    .limit(limit);
}

export async function logMentalHealthCheckin(
  userId: number,
  energy: number,
  motivation: number,
  anxiety: number
) {
  const db = await getDb();
  if (!db) return null;
  await db.insert(mentalHealthCheckins).values({ userId, energy, motivation, anxiety });
  const rows = await db
    .select()
    .from(mentalHealthCheckins)
    .where(eq(mentalHealthCheckins.userId, userId))
    .orderBy(desc(mentalHealthCheckins.createdAt))
    .limit(1);
  return rows[0] ?? null;
}

export async function getRecentCheckins(userId: number, limit = 7) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(mentalHealthCheckins)
    .where(eq(mentalHealthCheckins.userId, userId))
    .orderBy(desc(mentalHealthCheckins.createdAt))
    .limit(limit);
}

export async function getTodayCheckin(userId: number) {
  const db = await getDb();
  if (!db) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const rows = await db
    .select()
    .from(mentalHealthCheckins)
    .where(and(
      eq(mentalHealthCheckins.userId, userId),
      gte(mentalHealthCheckins.createdAt, today)
    ))
    .orderBy(desc(mentalHealthCheckins.createdAt))
    .limit(1);
  return rows[0] ?? null;
}

// ── Study Rooms ──────────────────────────────────────────────────────────────
function generateInviteCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}
export async function createStudyRoom(hostUserId: number, name: string, pomodoroMinutes: number) {
  const db = await getDb();
  if (!db) return null;
  const inviteCode = generateInviteCode();
  await db.insert(studyRooms).values({ hostUserId, name, pomodoroMinutes, status: "active", inviteCode });
  const rows = await db
    .select()
    .from(studyRooms)
    .where(eq(studyRooms.hostUserId, hostUserId))
    .orderBy(desc(studyRooms.createdAt))
    .limit(1);
  return rows[0] ?? null;
}

export async function getActiveStudyRooms() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(studyRooms)
    .where(eq(studyRooms.status, "active"))
    .orderBy(desc(studyRooms.createdAt))
    .limit(20);
}

export async function getStudyRoom(roomId: number) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(studyRooms).where(eq(studyRooms.id, roomId)).limit(1);
  return rows[0] ?? null;
}
export async function getRoomByInviteCode(code: string) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(studyRooms)
    .where(and(eq(studyRooms.inviteCode, code.toUpperCase()), eq(studyRooms.status, "active")))
    .limit(1);
  return rows[0] ?? null;
}
export async function joinStudyRoom(roomId: number, userId: number, xpAtJoin: number) {
  const db = await getDb();
  if (!db) return null;
  // Check if already a member
  const existing = await db
    .select()
    .from(studyRoomMembers)
    .where(and(eq(studyRoomMembers.roomId, roomId), eq(studyRoomMembers.userId, userId)))
    .limit(1);
  if (existing.length > 0) return existing[0];
  await db.insert(studyRoomMembers).values({ roomId, userId, xpAtJoin });
  const rows = await db
    .select()
    .from(studyRoomMembers)
    .where(and(eq(studyRoomMembers.roomId, roomId), eq(studyRoomMembers.userId, userId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function getRoomMembers(roomId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({ member: studyRoomMembers, user: users })
    .from(studyRoomMembers)
    .leftJoin(users, eq(studyRoomMembers.userId, users.id))
    .where(eq(studyRoomMembers.roomId, roomId));
}

export async function closeStudyRoom(roomId: number, hostUserId: number) {
  const db = await getDb();
  if (!db) return null;
  await db.update(studyRooms).set({ status: "closed" }).where(and(eq(studyRooms.id, roomId), eq(studyRooms.hostUserId, hostUserId)));
  return { ok: true };
}

export async function startStudyRoomPomodoro(roomId: number) {
  const db = await getDb();
  if (!db) return null;
  const room = await getStudyRoom(roomId);
  if (!room) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  const endsAt = nowSec + (room.pomodoroMinutes ?? 25) * 60;
  const nextRound = (room.pomodoroRound ?? 0) + 1;
  await db.update(studyRooms).set({
    startedAt: new Date(),
    currentPhase: "work",
    pomodoroEndsAt: endsAt,
    pomodoroRound: nextRound,
  }).where(eq(studyRooms.id, roomId));
  return { pomodoroEndsAt: endsAt, currentPhase: "work" as const, pomodoroRound: nextRound };
}
export async function startBreakPhase(roomId: number) {
  const db = await getDb();
  if (!db) return null;
  const room = await getStudyRoom(roomId);
  if (!room) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  const endsAt = nowSec + (room.breakMinutes ?? 5) * 60;
  await db.update(studyRooms).set({
    currentPhase: "break",
    pomodoroEndsAt: endsAt,
  }).where(eq(studyRooms.id, roomId));
  return { pomodoroEndsAt: endsAt, currentPhase: "break" as const };
}
export async function getRoomTimerState(roomId: number) {
  const db = await getDb();
  if (!db) return null;
  const room = await getStudyRoom(roomId);
  if (!room) return null;
  const members = await getRoomMembers(roomId);
  const nowSec = Math.floor(Date.now() / 1000);
  const secondsLeft = room.pomodoroEndsAt ? Math.max(0, room.pomodoroEndsAt - nowSec) : null;
  // Auto-advance phase on server if timer expired
  let currentPhase = room.currentPhase ?? "idle";
  if (room.pomodoroEndsAt && nowSec >= room.pomodoroEndsAt) {
    if (currentPhase === "work") {
      // Transition to break
      const breakEndsAt = nowSec + (room.breakMinutes ?? 5) * 60;
      await db.update(studyRooms).set({ currentPhase: "break", pomodoroEndsAt: breakEndsAt }).where(eq(studyRooms.id, roomId));
      currentPhase = "break";
    } else if (currentPhase === "break") {
      // Transition back to idle
      await db.update(studyRooms).set({ currentPhase: "idle", pomodoroEndsAt: null }).where(eq(studyRooms.id, roomId));
      currentPhase = "idle";
    }
  }
  return {
    roomId,
    currentPhase,
    pomodoroEndsAt: room.pomodoroEndsAt,
    pomodoroRound: room.pomodoroRound ?? 0,
    pomodoroMinutes: room.pomodoroMinutes ?? 25,
    breakMinutes: room.breakMinutes ?? 5,
    secondsLeft,
    memberCount: members.length,
    members: members.map(({ user }) => ({ id: user?.id, name: user?.name, avatarUrl: user?.avatarUrl })),
  };
}

// ── Feynman Attempts ─────────────────────────────────────────────────────────
export async function saveFeynmanAttempt(
  userId: number,
  topicId: number,
  response: string,
  aiScore: number,
  aiFeedback: string,
  xpAwarded: number
) {
  const db = await getDb();
  if (!db) return null;
  await db.insert(feynmanAttempts).values({ userId, topicId, response, aiScore, aiFeedback, xpAwarded });
  const rows = await db
    .select()
    .from(feynmanAttempts)
    .where(eq(feynmanAttempts.userId, userId))
    .orderBy(desc(feynmanAttempts.createdAt))
    .limit(1);
  return rows[0] ?? null;
}

export async function checkFeynmanMasterBadge(userId: number): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const rows = await db
    .select({ attempts: sql<number>`COUNT(*)`, avgScore: sql<number>`AVG(${feynmanAttempts.aiScore})` })
    .from(feynmanAttempts)
    .where(eq(feynmanAttempts.userId, userId));
  const { attempts, avgScore } = rows[0] ?? { attempts: 0, avgScore: 0 };
  if (attempts >= 10 && avgScore >= 85) {
    const wasNew = await awardBadge(userId, "feynman-master");
    if (wasNew) await logActivity(userId, "badge_earned", { slug: "feynman-master", name: "Feynman Master" });
    return wasNew;
  }
  return false;
}

export async function getFeynmanHistory(userId: number, topicId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(feynmanAttempts)
    .where(and(eq(feynmanAttempts.userId, userId), eq(feynmanAttempts.topicId, topicId)))
    .orderBy(desc(feynmanAttempts.createdAt))
    .limit(5);
}

// ─── Feynman Leaderboard ──────────────────────────────────────────────────────
export async function getFeynmanLeaderboard(limit = 50) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({
      userId: feynmanAttempts.userId,
      name: users.name,
      attempts: sql<number>`COUNT(*)`,
      avgScore: sql<number>`ROUND(AVG(${feynmanAttempts.aiScore}), 1)`,
      totalXp: sql<number>`SUM(${feynmanAttempts.xpAwarded})`,
      bestScore: sql<number>`MAX(${feynmanAttempts.aiScore})`,
    })
    .from(feynmanAttempts)
    .innerJoin(users, eq(feynmanAttempts.userId, users.id))
    .groupBy(feynmanAttempts.userId, users.name)
    .orderBy(desc(sql`AVG(${feynmanAttempts.aiScore})`), desc(sql`COUNT(*)`))
    .limit(limit);
  return rows;
}

// ─── Notification Helpers ─────────────────────────────────────────────────────
/** Returns true if the user has ≥10 due SRS cards and hasn't been notified today. */
export async function checkSrsNotification(userId: number): Promise<{ shouldNotify: boolean; dueCount: number }> {
  const db = await getDb();
  if (!db) return { shouldNotify: false, dueCount: 0 };
  const [userInfo] = await db.select({ studyGoal: users.studyGoal }).from(users).where(eq(users.id, userId));
  const examId = userInfo ? getExamIdFromStudyGoal(userInfo.studyGoal) : undefined;
  const dueCount = await getDueCount(userId, examId);
  if (dueCount < 10) return { shouldNotify: false, dueCount };
  const [row] = await db.select({ srsNotifSentAt: users.srsNotifSentAt }).from(users).where(eq(users.id, userId));
  if (!row) return { shouldNotify: false, dueCount };
  const lastSent = row.srsNotifSentAt;
  const today = new Date().toISOString().split("T")[0];
  if (lastSent && lastSent.toISOString().split("T")[0] === today) return { shouldNotify: false, dueCount };
  return { shouldNotify: true, dueCount };
}

export async function markSrsNotifSent(userId: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ srsNotifSentAt: new Date() }).where(eq(users.id, userId));
}

/** Returns days until exam and whether to alert (within 7 days, not yet alerted today). */
export async function checkExamAlert(userId: number): Promise<{ shouldAlert: boolean; daysLeft: number | null; examDate: string | null }> {
  const db = await getDb();
  if (!db) return { shouldAlert: false, daysLeft: null, examDate: null };
  const [row] = await db.select({ examDate: users.examDate, examAlertSentAt: users.examAlertSentAt }).from(users).where(eq(users.id, userId));
  if (!row?.examDate) return { shouldAlert: false, daysLeft: null, examDate: null };
  const exam = new Date(row.examDate);
  const now = new Date();
  const daysLeft = Math.ceil((exam.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (daysLeft < 0 || daysLeft > 30) return { shouldAlert: false, daysLeft, examDate: row.examDate };
  const today = now.toISOString().split("T")[0];
  if (row.examAlertSentAt && row.examAlertSentAt.toISOString().split("T")[0] === today) return { shouldAlert: false, daysLeft, examDate: row.examDate };
  return { shouldAlert: true, daysLeft, examDate: row.examDate };
}

export async function markExamAlertSent(userId: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ examAlertSentAt: new Date() }).where(eq(users.id, userId));
}

// ─── Study Calendar ───────────────────────────────────────────────────────────
export async function getCalendarEvents(userId: number, year: number, month: number) {
  const db = await getDb();
  if (!db) return { events: [], examDate: null, srsCountByDate: {} };

  // Build date range for the month
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0, 23, 59, 59);

  // 1. Exam date from users table
  const userRow = await db.select({ examDate: users.examDate }).from(users).where(eq(users.id, userId)).limit(1);
  const examDate = userRow[0]?.examDate ?? null;

  // 1b. Deck exam dates from custom_decks (for class-track users)
  const monthStr = `${year}-${String(month).padStart(2, "0")}`;
  const deckExamRows = await db
    .select({ id: customDecks.id, title: customDecks.title, examName: customDecks.examName, examDate: customDecks.examDate })
    .from(customDecks)
    .where(and(
      eq(customDecks.userId, userId),
      isNotNull(customDecks.examDate),
      sql`${customDecks.examDate} LIKE ${monthStr + '%'}`
    ));
  const deckExamDates = deckExamRows
    .filter(r => r.examDate)
    .map(r => ({ deckId: r.id, title: r.examName || r.title, date: r.examDate! }));

  // 2. Quiz attempts this month
  const quizRows = await db
    .select({ completedAt: quizAttempts.completedAt, score: quizAttempts.score, passed: quizAttempts.passed, topicId: quizAttempts.topicId })
    .from(quizAttempts)
    .where(and(eq(quizAttempts.userId, userId), gte(quizAttempts.completedAt, startDate), lte(quizAttempts.completedAt, endDate)));

  // 3. Daily challenge completions this month
  const { dailyChallengeAttempts } = await import("../drizzle/schema");
  const challengeRows = await db
    .select({ challengeDate: dailyChallengeAttempts.challengeDate, score: dailyChallengeAttempts.score, xpEarned: dailyChallengeAttempts.xpEarned })
    .from(dailyChallengeAttempts)
    .where(and(
      eq(dailyChallengeAttempts.userId, userId),
      gte(dailyChallengeAttempts.completedAt, startDate),
      lte(dailyChallengeAttempts.completedAt, endDate)
    ));

  // 4. SRS reviews this month (cards reviewed = lastReviewedAt in range)
  const srsRows = await db
    .select({ lastReviewedAt: spacedRepetitionCards.lastReviewedAt })
    .from(spacedRepetitionCards)
    .where(and(
      eq(spacedRepetitionCards.userId, userId),
      isNotNull(spacedRepetitionCards.lastReviewedAt),
      gte(spacedRepetitionCards.lastReviewedAt, startDate),
      lte(spacedRepetitionCards.lastReviewedAt, endDate)
    ));

  // 5. SRS cards due per future date (next 60 days, within month)
  const srsUpcoming = await db
    .select({ nextReviewAt: spacedRepetitionCards.nextReviewAt })
    .from(spacedRepetitionCards)
    .where(and(
      eq(spacedRepetitionCards.userId, userId),
      gte(spacedRepetitionCards.nextReviewAt, startDate),
      lte(spacedRepetitionCards.nextReviewAt, endDate)
    ));

  // Aggregate SRS due count by date string YYYY-MM-DD
  const srsCountByDate: Record<string, number> = {};
  for (const row of srsUpcoming) {
    if (!row.nextReviewAt) continue;
    const d = new Date(row.nextReviewAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    srsCountByDate[key] = (srsCountByDate[key] ?? 0) + 1;
  }

  // 6. Study plan tasks for this month
  const planRows = await db
    .select({
      id: studyPlanTasks.id,
      scheduledDate: studyPlanTasks.scheduledDate,
      taskType: studyPlanTasks.taskType,
      contentLabel: studyPlanTasks.contentLabel,
      status: studyPlanTasks.status,
      completedAt: studyPlanTasks.completedAt,
    })
    .from(studyPlanTasks)
    .innerJoin(studyPlans, eq(studyPlanTasks.planId, studyPlans.id))
    .where(and(
      eq(studyPlans.userId, userId),
      eq(studyPlans.isActive, true),
      gte(studyPlanTasks.scheduledDate, `${year}-${String(month).padStart(2, "0")}-01`),
      lte(studyPlanTasks.scheduledDate, `${year}-${String(month).padStart(2, "0")}-${String(new Date(year, month, 0).getDate()).padStart(2, "0")}`)
    ));

  // 7. Rest days this month
  const restDayRows = await db
    .select({ date: restDays.date })
    .from(restDays)
    .where(and(
      eq(restDays.userId, userId),
      gte(restDays.date, `${year}-${String(month).padStart(2, "0")}-01`),
      lte(restDays.date, `${year}-${String(month).padStart(2, "0")}-${String(new Date(year, month, 0).getDate()).padStart(2, "0")}`)
    ));

  // 8. Study sessions this month
  const sessionRows = await db
    .select({
      sessionDate: studySessions.sessionDate,
      durationMinutes: studySessions.durationMinutes,
      activityType: studySessions.activityType,
    })
    .from(studySessions)
    .where(and(
      eq(studySessions.userId, userId),
      gte(studySessions.sessionDate, `${year}-${String(month).padStart(2, "0")}-01`),
      lte(studySessions.sessionDate, `${year}-${String(month).padStart(2, "0")}-${String(new Date(year, month, 0).getDate()).padStart(2, "0")}`)
    ));

  // Build events array
  type CalEvent = { date: string; type: "quiz" | "challenge" | "srs_review" | "exam" | "plan_task" | "rest_day" | "study_session"; label: string; meta?: Record<string, unknown> };
  const events: CalEvent[] = [];

  for (const q of quizRows) {
    const d = new Date(q.completedAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    events.push({ date: key, type: "quiz", label: `Quiz ${q.passed ? "passed" : "attempted"} (${Math.round(q.score)}%)`, meta: { score: q.score, passed: q.passed, topicId: q.topicId } });
  }

  for (const c of challengeRows) {
    events.push({ date: c.challengeDate, type: "challenge", label: `Daily Challenge (${Math.round(c.score)}%)`, meta: { score: c.score, xpEarned: c.xpEarned } });
  }

  // SRS reviews — group by date
  const srsReviewByDate: Record<string, number> = {};
  for (const row of srsRows) {
    if (!row.lastReviewedAt) continue;
    const d = new Date(row.lastReviewedAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    srsReviewByDate[key] = (srsReviewByDate[key] ?? 0) + 1;
  }
  for (const [date, count] of Object.entries(srsReviewByDate)) {
    events.push({ date, type: "srs_review", label: `${count} SRS card${count > 1 ? "s" : ""} reviewed` });
  }

  // Study plan tasks
  const today = new Date().toISOString().slice(0, 10);
  for (const t of planRows) {
    const taskLabel = t.contentLabel ?? t.taskType;
    const isOverdue = t.status === "pending" && t.scheduledDate < today;
    const statusMeta = isOverdue ? "overdue" : t.status;
    events.push({
      date: t.scheduledDate,
      type: "plan_task",
      label: `${taskLabel}`,
      meta: { taskId: t.id, taskType: t.taskType, status: statusMeta, completedAt: t.completedAt ?? null },
    });
  }

  // Rest days
  for (const r of restDayRows) {
    events.push({ date: r.date, type: "rest_day", label: "Rest Day" });
  }

  // Study sessions — aggregate by date
  const sessionByDate: Record<string, { totalMinutes: number; types: Set<string> }> = {};
  for (const s of sessionRows) {
    if (!sessionByDate[s.sessionDate]) sessionByDate[s.sessionDate] = { totalMinutes: 0, types: new Set() };
    sessionByDate[s.sessionDate].totalMinutes += s.durationMinutes;
    sessionByDate[s.sessionDate].types.add(s.activityType);
  }
  for (const [date, { totalMinutes, types }] of Object.entries(sessionByDate)) {
    events.push({
      date,
      type: "study_session",
      label: `${totalMinutes} min studied (${Array.from(types).join(", ")})`,
      meta: { totalMinutes, types: Array.from(types) },
    });
  }

  // Add deck exam dates as exam events
  for (const de of deckExamDates) {
    events.push({ date: de.date, type: "exam", label: `Exam: ${de.title}`, meta: { deckId: de.deckId, isDeckExam: true } });
  }

  return { events, examDate, srsCountByDate, deckExamDates };
}

// ─── Boss Battle Personal History ─────────────────────────────────────────────
export async function getUserBossBattleHistory(userId: number, limit = 20) {
  const db = await getDb();
  if (!db) return [];
  const { bossBattleAttempts, subjects } = await import("../drizzle/schema");
  return db
    .select({
      id: bossBattleAttempts.id,
      subjectId: bossBattleAttempts.subjectId,
      subjectName: subjects.name,
      score: bossBattleAttempts.score,
      passed: bossBattleAttempts.passed,
      xpEarned: bossBattleAttempts.xpEarned,
      completedAt: bossBattleAttempts.completedAt,
    })
    .from(bossBattleAttempts)
    .innerJoin(subjects, eq(bossBattleAttempts.subjectId, subjects.id))
    .where(eq(bossBattleAttempts.userId, userId))
    .orderBy(desc(bossBattleAttempts.completedAt))
    .limit(limit);
}

// ─── Passage Difficulty Leaderboard ──────────────────────────────────────────
export async function getHardestPassages(limit = 20) {
  const db = await getDb();
  if (!db) return [];
  const { passageRatings, passages, topics } = await import("../drizzle/schema");
  const rows = await db
    .select({
      passageId: passageRatings.passageId,
      topicId: passages.topicId,
      topicName: topics.name,
      difficulty: passages.difficulty,
      hardCount: sql<number>`SUM(CASE WHEN ${passageRatings.rating} = 'hard' THEN 1 ELSE 0 END)`,
      mediumCount: sql<number>`SUM(CASE WHEN ${passageRatings.rating} = 'medium' THEN 1 ELSE 0 END)`,
      easyCount: sql<number>`SUM(CASE WHEN ${passageRatings.rating} = 'easy' THEN 1 ELSE 0 END)`,
      totalRatings: sql<number>`COUNT(*)`,
    })
    .from(passageRatings)
    .innerJoin(passages, eq(passageRatings.passageId, passages.id))
    .innerJoin(topics, eq(passages.topicId, topics.id))
    .groupBy(passageRatings.passageId, passages.topicId, topics.name, passages.difficulty)
    .having(sql`COUNT(*) >= 1`)
    .orderBy(desc(sql`SUM(CASE WHEN ${passageRatings.rating} = 'hard' THEN 1 ELSE 0 END)`))
    .limit(limit);
  return rows.map(r => ({
    ...r,
    hardPct: r.totalRatings > 0 ? Math.round((r.hardCount / r.totalRatings) * 100) : 0,
  }));
}

// ─── Spin Wheel History ───────────────────────────────────────────────────────
export async function getUserSpinWheelHistory(userId: number, limit = 30) {
  const db = await getDb();
  if (!db) return [];
  const { spinWheelAttempts, topics } = await import("../drizzle/schema");
  return db
    .select({
      id: spinWheelAttempts.id,
      topicId: spinWheelAttempts.topicId,
      topicName: topics.name,
      attemptDate: spinWheelAttempts.attemptDate,
      score: spinWheelAttempts.score,
      total: spinWheelAttempts.total,
      xpEarned: spinWheelAttempts.xpEarned,
      completedAt: spinWheelAttempts.completedAt,
    })
    .from(spinWheelAttempts)
    .innerJoin(topics, eq(spinWheelAttempts.topicId, topics.id))
    .where(eq(spinWheelAttempts.userId, userId))
    .orderBy(desc(spinWheelAttempts.completedAt))
    .limit(limit);
}

// ─── Feynman Profile History (cross-topic) ────────────────────────────────────
export async function getUserFeynmanHistory(userId: number, limit = 20) {
  const db = await getDb();
  if (!db) return [];
  const { feynmanAttempts, topics } = await import("../drizzle/schema");
  return db
    .select({
      id: feynmanAttempts.id,
      topicId: feynmanAttempts.topicId,
      topicName: topics.name,
      aiScore: feynmanAttempts.aiScore,
      aiFeedback: feynmanAttempts.aiFeedback,
      xpAwarded: feynmanAttempts.xpAwarded,
      createdAt: feynmanAttempts.createdAt,
    })
    .from(feynmanAttempts)
    .innerJoin(topics, eq(feynmanAttempts.topicId, topics.id))
    .where(eq(feynmanAttempts.userId, userId))
    .orderBy(desc(feynmanAttempts.createdAt))
    .limit(limit);
}

// ─── Topic Weakness Radar (per-subject mastery %) ────────────────────────────
export async function getUserSubjectRadar(userId: number, examSlug: string) {
  const db = await getDb();
  if (!db) return [];
  const { exams, subjects, topics, userTopicProgress } = await import("../drizzle/schema");
  const examRows = await db.select().from(exams).where(eq(exams.slug, examSlug)).limit(1);
  const exam = examRows[0];
  if (!exam) return [];
  const examSubjects = await db.select().from(subjects).where(eq(subjects.examId, exam.id)).orderBy(asc(subjects.sortOrder));
  const results = await Promise.all(
    examSubjects.map(async (subject) => {
      const subjectTopics = await db.select().from(topics).where(eq(topics.subjectId, subject.id));
      const topicIds = subjectTopics.map((t) => t.id);
      if (topicIds.length === 0) return { subjectId: subject.id, subjectName: subject.name, subjectSlug: subject.slug, totalTopics: 0, passedTopics: 0, masteryPct: 0 };
      const progressRows = await db.select().from(userTopicProgress).where(eq(userTopicProgress.userId, userId));
      const passedTopics = progressRows.filter((p) => topicIds.includes(p.topicId) && p.status === "passed").length;
      const masteryPct = topicIds.length > 0 ? Math.round((passedTopics / topicIds.length) * 100) : 0;
      return { subjectId: subject.id, subjectName: subject.name, subjectSlug: subject.slug, totalTopics: topicIds.length, passedTopics, masteryPct };
    })
  );
  return results;
}

// ─── Notification Preferences Update ─────────────────────────────────────────
export async function updateNotifPrefs(userId: number, prefs: {
  notifSrsEnabled?: boolean;
  notifExamEnabled?: boolean;
  notifSrsThreshold?: number;
  notifExamDaysThreshold?: number;
}) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set(prefs).where(eq(users.id, userId));
}

// ─── Streak Freeze Purchase & Use ────────────────────────────────────────────
export async function addStreakFreeze(userId: number, count = 1) {
  const db = await getDb();
  if (!db) return;
  const user = await db.select({ streakFreezes: users.streakFreezes }).from(users).where(eq(users.id, userId)).limit(1);
  const current = user[0]?.streakFreezes ?? 0;
  await db.update(users).set({ streakFreezes: current + count }).where(eq(users.id, userId));
}

export async function useStreakFreeze(userId: number): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const user = await db.select({ streakFreezes: users.streakFreezes }).from(users).where(eq(users.id, userId)).limit(1);
  const current = user[0]?.streakFreezes ?? 0;
  if (current <= 0) return false;
  await db.update(users).set({ streakFreezes: current - 1 }).where(eq(users.id, userId));
  return true;
}

// ─── Study Plan Templates ─────────────────────────────────────────────────────
export async function getPublishedTemplates() {
  const db = await getDb();
  if (!db) return [];
  const { studyPlanTemplates } = await import("../drizzle/schema");
  return db.select().from(studyPlanTemplates).where(eq(studyPlanTemplates.isPublished, true)).orderBy(asc(studyPlanTemplates.durationWeeks));
}

export async function getAllTemplates() {
  const db = await getDb();
  if (!db) return [];
  const { studyPlanTemplates } = await import("../drizzle/schema");
  return db.select().from(studyPlanTemplates).orderBy(asc(studyPlanTemplates.durationWeeks));
}

export async function getTemplateWithTasks(templateId: number) {
  const db = await getDb();
  if (!db) return null;
  const { studyPlanTemplates, studyPlanTemplateTasks } = await import("../drizzle/schema");
  const template = await db.select().from(studyPlanTemplates).where(eq(studyPlanTemplates.id, templateId)).limit(1);
  if (!template[0]) return null;
  const tasks = await db.select().from(studyPlanTemplateTasks).where(eq(studyPlanTemplateTasks.templateId, templateId)).orderBy(asc(studyPlanTemplateTasks.dayOffset), asc(studyPlanTemplateTasks.sortOrder));
  return { ...template[0], tasks };
}

export async function createTemplate(adminUserId: number, data: { name: string; description?: string; durationWeeks: number }) {
  const db = await getDb();
  if (!db) return null;
  const { studyPlanTemplates } = await import("../drizzle/schema");
  const result = await db.insert(studyPlanTemplates).values({ ...data, createdBy: adminUserId, isPublished: false });
  return result[0];
}

export async function publishTemplate(templateId: number, publish: boolean) {
  const db = await getDb();
  if (!db) return;
  const { studyPlanTemplates } = await import("../drizzle/schema");
  await db.update(studyPlanTemplates).set({ isPublished: publish }).where(eq(studyPlanTemplates.id, templateId));
}

export async function addTemplateTask(templateId: number, task: { dayOffset: number; taskType: string; contentLabel: string; topicId?: number; subjectId?: number; sortOrder?: number }) {
  const db = await getDb();
  if (!db) return;
  const { studyPlanTemplateTasks } = await import("../drizzle/schema");
  await db.insert(studyPlanTemplateTasks).values({ templateId, ...task } as typeof studyPlanTemplateTasks.$inferInsert);
}

export async function cloneTemplateToUserPlan(userId: number, templateId: number, startDate: string) {
  const db = await getDb();
  if (!db) return null;
  const templateData = await getTemplateWithTasks(templateId);
  if (!templateData) return null;
  const { studyPlans, studyPlanTasks } = await import("../drizzle/schema");
  // Create a new plan — studyPlans requires examDate and targetScore
  const endDate = (() => {
    const d = new Date(startDate);
    d.setDate(d.getDate() + templateData.durationWeeks * 7);
    return d.toISOString().split("T")[0];
  })();
  const planResult = await db.insert(studyPlans).values({
    userId,
    examDate: endDate,
    targetScore: 515,
    diagnosticResults: "{}",
    userAvailability: JSON.stringify({ hoursPerDay: 2, days: ["Mon","Tue","Wed","Thu","Fri"] }),
    isActive: true,
  });
  const planId = (planResult as unknown as { insertId: number }).insertId;
  if (!planId) return null;
  // Create tasks from template
  const start = new Date(startDate);
  for (const task of templateData.tasks) {
    const taskDate = new Date(start);
    taskDate.setDate(taskDate.getDate() + task.dayOffset);
    // Map template taskType to studyPlanTasks taskType enum
    const mappedType = (["topic","practice_exam","review","feynman"] as const).includes(task.taskType as "topic"|"practice_exam"|"review"|"feynman")
      ? (task.taskType as "topic"|"practice_exam"|"review"|"feynman")
      : "topic";
    await db.insert(studyPlanTasks).values({
      planId,
      scheduledDate: taskDate.toISOString().split("T")[0],
      taskType: mappedType,
      contentId: task.topicId ? String(task.topicId) : "template",
      contentLabel: task.contentLabel,
      status: "pending",
    });
  }
  return planId;
}

// ─── Calendar: rest days + study sessions ────────────────────────────────────
export async function getRestDaysForMonth(userId: number, year: number, month: number) {
  const db = await getDb();
  if (!db) return [];
  const { restDays } = await import("../drizzle/schema");
  const prefix = `${year}-${String(month).padStart(2, "0")}`;
  return db.select().from(restDays)
    .where(and(eq(restDays.userId, userId), sql`${restDays.date} LIKE ${prefix + "-%"}`));
}

export async function getStudySessionsForMonth(userId: number, year: number, month: number) {
  const db = await getDb();
  if (!db) return [];
  const { studySessions, topics } = await import("../drizzle/schema");
  const prefix = `${year}-${String(month).padStart(2, "0")}`;
  return db
    .select({
      id: studySessions.id,
      sessionDate: studySessions.sessionDate,
      durationMinutes: studySessions.durationMinutes,
      activityType: studySessions.activityType,
      topicName: topics.name,
    })
    .from(studySessions)
    .leftJoin(topics, eq(studySessions.topicId, topics.id))
    .where(and(eq(studySessions.userId, userId), sql`${studySessions.sessionDate} LIKE ${prefix + "-%"}`));
}

// ─── Next Action Engine ───────────────────────────────────────────────────────
export type NextAction =
  | { type: "srs_review"; dueCount: number; url: string; label: string; sublabel: string; emoji: string; color: string }
  | { type: "daily_challenge"; topicName: string; url: string; label: string; sublabel: string; emoji: string; color: string }
  | { type: "plan_task"; taskType: string; contentLabel: string; url: string; label: string; sublabel: string; emoji: string; color: string }
  | { type: "continue_topic"; topicName: string; subjectName: string; url: string; label: string; sublabel: string; emoji: string; color: string }
  | { type: "start_studying"; url: string; label: string; sublabel: string; emoji: string; color: string };

export async function getNextAction(userId: number): Promise<NextAction> {
  const db = await getDb();

  // Priority 1: SRS cards due
  if (db) {
    const now = new Date();
    const dueRows = await db
      .select({ id: spacedRepetitionCards.id })
      .from(spacedRepetitionCards)
      .where(and(eq(spacedRepetitionCards.userId, userId), lte(spacedRepetitionCards.nextReviewAt, now)))
      .limit(100);
    if (dueRows.length > 0) {
      return {
        type: "srs_review",
        dueCount: dueRows.length,
        url: "/review",
        label: `Review ${dueRows.length} due card${dueRows.length !== 1 ? "s" : ""}`,
        sublabel: "Your spaced repetition queue is ready — review now to lock in your memory.",
        emoji: "🧠",
        color: "indigo",
      };
    }
  }

  // Priority 2: Daily challenge not yet completed today
  if (db) {
    const today = new Date().toISOString().split("T")[0];
    const attempt = await getDailyChallengeAttempt(userId, today);
    if (!attempt) {
      const seed = await getTodaysDailyChallengeSeed();
      const topicRow = seed ? await getTopicById(seed.topicId) : null;
      const topicName = topicRow?.name ?? "Today's Topic";
      return {
        type: "daily_challenge",
        topicName,
        url: "/daily-challenge",
        label: "Take today's Daily Challenge",
        sublabel: `10 questions on ${topicName} · 1.5x XP bonus on every correct answer.`,
        emoji: "⚡",
        color: "violet",
      };
    }
  }

  // Priority 3: Pending study plan task for today
  if (db) {
    const plans = await db.select().from(studyPlans).where(and(eq(studyPlans.userId, userId), eq(studyPlans.isActive, true))).limit(1);
    if (plans[0]) {
      const today = new Date().toISOString().split("T")[0];
      const pendingTasks = await db.select().from(studyPlanTasks)
        .where(and(
          eq(studyPlanTasks.planId, plans[0].id),
          eq(studyPlanTasks.scheduledDate, today),
          eq(studyPlanTasks.status, "pending")
        ))
        .orderBy(studyPlanTasks.sortOrder)
        .limit(1);
      if (pendingTasks[0]) {
        const task = pendingTasks[0];
        const typeMap: Record<string, { emoji: string; color: string }> = {
          flashcards: { emoji: "📚", color: "teal" },
          quiz: { emoji: "✏️", color: "blue" },
          practice_exam: { emoji: "📝", color: "orange" },
          passages: { emoji: "📖", color: "green" },
          feynman: { emoji: "🎓", color: "purple" },
          review: { emoji: "🔁", color: "slate" },
          rest: { emoji: "😴", color: "slate" },
        };
        const meta = typeMap[task.taskType] ?? { emoji: "📋", color: "teal" };
        const topicIdNum = parseInt(task.contentId, 10);
        let url = "/study-plan";
        if (task.taskType === "practice_exam") url = "/practice-exams";
        const label = task.contentLabel ?? task.taskType;
        return {
          type: "plan_task",
          taskType: task.taskType,
          contentLabel: label,
          url,
          label: `Study Plan: ${label}`,
          sublabel: `Today's scheduled study session — stay on track with your plan.`,
          emoji: meta.emoji,
          color: meta.color,
        };
      }
    }
  }

  // Priority 4: Continue last studied topic
  const lastTopic = await getLastStudiedTopic(userId);
  if (lastTopic) {
    const url = `/exam/${lastTopic.examSlug}/subject/${lastTopic.subjectSlug}/topic/${lastTopic.topicId}/flashcards`;
    return {
      type: "continue_topic",
      topicName: lastTopic.topicName,
      subjectName: lastTopic.subjectName,
      url,
      label: `Continue: ${lastTopic.topicName}`,
      sublabel: `Pick up where you left off in ${lastTopic.subjectName}.`,
      emoji: "▶️",
      color: "teal",
    };
  }

  // Fallback: Start studying
  return {
    type: "start_studying",
    url: "/exam/mcat",
    label: "Start your first study session",
    sublabel: "Choose a subject and begin earning XP. Your journey starts here.",
    emoji: "🚀",
    color: "teal",
  };
}

export async function markTourSeen(userId: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ tourSeen: true }).where(eq(users.id, userId));
}

// ─── Cohort / Institutional Mode ─────────────────────────────────────────────
export async function createCohort(adminId: number, name: string, institution: string | null) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  const { cohorts } = await import("../drizzle/schema");
  const code = Math.random().toString(36).substring(2, 8).toUpperCase() + Math.random().toString(36).substring(2, 6).toUpperCase();
  await db.insert(cohorts).values({ code, name, institution, adminId });
  const [row] = await db.select().from(cohorts).where(eq(cohorts.code, code)).limit(1);
  return row ?? null;
}

export async function getCohortByCode(code: string) {
  const db = await getDb();
  if (!db) return null;
  const { cohorts } = await import("../drizzle/schema");
  const [row] = await db.select().from(cohorts).where(eq(cohorts.code, code)).limit(1);
  return row ?? null;
}

export async function getCohortMembers(code: string) {
  const db = await getDb();
  if (!db) return [];
  const { users: usersTable, cohorts } = await import("../drizzle/schema");
  const cohortRow = await getCohortByCode(code);
  if (!cohortRow) return [];
  const members = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      avatarUrl: usersTable.avatarUrl,
      xp: usersTable.xp,
      level: usersTable.level,
      streakDays: usersTable.streakDays,
      examDate: usersTable.examDate,
      goalScore: usersTable.goalScore,
      lastActiveAt: usersTable.lastActiveAt,
    })
    .from(usersTable)
    .where(eq(usersTable.cohortCode, code));
  return members;
}

export async function joinCohort(userId: number, code: string) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  const { users: usersTable } = await import("../drizzle/schema");
  const cohort = await getCohortByCode(code);
  if (!cohort) throw new Error("Cohort not found");
  await db.update(usersTable).set({ cohortCode: code }).where(eq(usersTable.id, userId));
  return cohort;
}

export async function leaveCohort(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  const { users: usersTable } = await import("../drizzle/schema");
  await db.update(usersTable).set({ cohortCode: null }).where(eq(usersTable.id, userId));
  return { ok: true };
}

export async function getMyCohort(userId: number) {
  const db = await getDb();
  if (!db) return null;
  const { users: usersTable, cohorts } = await import("../drizzle/schema");
  const [user] = await db.select({ cohortCode: usersTable.cohortCode }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user?.cohortCode) return null;
  const [cohort] = await db.select().from(cohorts).where(eq(cohorts.code, user.cohortCode)).limit(1);
  return cohort ?? null;
}

// ─── Beta Feedback ─────────────────────────────────────────────────────────────
export async function submitBetaFeedback(data: {
  userId: number | null;
  rating: number;
  category: string;
  message: string;
  page: string | null;
}) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const { betaFeedback } = await import("../drizzle/schema");
  const [row] = await db.insert(betaFeedback).values({
    userId: data.userId ?? undefined,
    rating: data.rating,
    category: data.category,
    message: data.message,
    page: data.page ?? undefined,
  }).$returningId();
  return row;
}

export async function getAllBetaFeedback() {
  const db = await getDb();
  if (!db) return [];
  const { betaFeedback } = await import("../drizzle/schema");
  return db.select().from(betaFeedback).orderBy(desc(betaFeedback.createdAt));
}

export async function updateFeedbackStatus(id: number, status: "new" | "reviewed" | "resolved", adminNote: string | null) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const { betaFeedback } = await import("../drizzle/schema");
  await db.update(betaFeedback).set({ status, adminNote: adminNote ?? undefined }).where(eq(betaFeedback.id, id));
  return { ok: true };
}

// ─── Changelog ────────────────────────────────────────────────────────────────
export async function createChangelogEntry(data: {
  title: string;
  body: string;
  type: "feature" | "improvement" | "fix" | "announcement";
  createdBy: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const { changelog } = await import("../drizzle/schema");
  const [row] = await db.insert(changelog).values(data).$returningId();
  return row;
}

export async function getChangelog(limit = 20) {
  const db = await getDb();
  if (!db) return [];
  const { changelog } = await import("../drizzle/schema");
  return db.select().from(changelog).orderBy(desc(changelog.publishedAt)).limit(limit);
}

export async function getUnreadChangelogCount(userId: number) {
  const db = await getDb();
  if (!db) return 0;
  const { changelog, changelogReads } = await import("../drizzle/schema");
  const [readRow] = await db.select().from(changelogReads).where(eq(changelogReads.userId, userId)).limit(1);
  if (!readRow) {
    const [{ count }] = await db.select({ count: sql<number>`count(*)` }).from(changelog);
    return Number(count);
  }
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(changelog)
    .where(gt(changelog.publishedAt, readRow.lastReadAt));
  return Number(count);
}

export async function markChangelogRead(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const { changelogReads } = await import("../drizzle/schema");
  const [existing] = await db.select().from(changelogReads).where(eq(changelogReads.userId, userId)).limit(1);
  if (existing) {
    await db.update(changelogReads).set({ lastReadAt: new Date() }).where(eq(changelogReads.userId, userId));
  } else {
    await db.insert(changelogReads).values({ userId, lastReadAt: new Date() });
  }
  return { ok: true };
}

// ─── Heatmap → Study Plan Integration ────────────────────────────────────────
export async function addTopicTaskToPlan(
  userId: number,
  topicId: number,
  topicLabel: string,
  scheduledDate: string, // YYYY-MM-DD
): Promise<{ taskId: number; created: boolean }> {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  const plans = await db
    .select()
    .from(studyPlans)
    .where(and(eq(studyPlans.userId, userId), eq(studyPlans.isActive, true)))
    .limit(1);
  if (!plans[0]) throw new Error("No active study plan found");
  const planId = plans[0].id;
  // Avoid duplicate tasks for same topic on same day
  const existing = await db
    .select()
    .from(studyPlanTasks)
    .where(
      and(
        eq(studyPlanTasks.planId, planId),
        eq(studyPlanTasks.scheduledDate, scheduledDate),
        eq(studyPlanTasks.contentId, String(topicId)),
      ),
    )
    .limit(1);
  if (existing[0]) {
    return { taskId: existing[0].id, created: false };
  }
  // Get current max sortOrder for that day
  const maxRows = await db
    .select({ maxSort: sql<number>`coalesce(max(sort_order), 0)` })
    .from(studyPlanTasks)
    .where(and(eq(studyPlanTasks.planId, planId), eq(studyPlanTasks.scheduledDate, scheduledDate)));
  const nextSort = Number(maxRows[0]?.maxSort ?? 0) + 1;
  const [inserted] = await db
    .insert(studyPlanTasks)
    .values({
      planId,
      scheduledDate,
      taskType: "topic",
      contentId: String(topicId),
      contentLabel: topicLabel,
      status: "pending",
      sortOrder: nextSort,
    })
    .$returningId();
  return { taskId: inserted.id, created: true };
}

// ─── Email/Password Auth Helpers ─────────────────────────────────────────────
export async function createEmailUser(params: {
  openId: string;
  name: string;
  email: string;
  passwordHash: string;
}) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  await db.insert(users).values({
    openId: params.openId,
    name: params.name,
    email: params.email,
    passwordHash: params.passwordHash,
    loginMethod: "email",
    role: "user",
  });
  const created = await db.select().from(users).where(eq(users.openId, params.openId)).limit(1);
  return created[0];
}

export async function setUserPasswordHash(userId: number, passwordHash: string) {
  const db = await getDb();
  if (!db) throw new Error("DB unavailable");
  await db.update(users).set({ passwordHash }).where(eq(users.id, userId));
}

// ─── Adaptive Learn Mode (Quizlet-style) ─────────────────────────────────────

/**
 * SM-2 algorithm: compute next review date and updated fields.
 * quality: 0-5 (0-2 = fail, 3-5 = pass)
 */
function computeSM2(card: { easeFactor: number; interval: number; repetitions: number }, quality: number) {
  let { easeFactor, interval, repetitions } = card;
  if (quality >= 3) {
    if (repetitions === 0) interval = 1;
    else if (repetitions === 1) interval = 6;
    else interval = Math.round(interval * easeFactor);
    repetitions += 1;
    easeFactor = Math.max(1.3, easeFactor + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  } else {
    repetitions = 0;
    interval = 1;
    easeFactor = Math.max(1.3, easeFactor - 0.2);
  }
  const nextReviewAt = new Date();
  nextReviewAt.setDate(nextReviewAt.getDate() + interval);
  let cardStatus: "NEW" | "LEARNING" | "REVIEW" | "MASTERED";
  if (quality < 3) {
    cardStatus = "LEARNING";
  } else if (repetitions >= 5 && interval >= 21) {
    cardStatus = "MASTERED";
  } else {
    cardStatus = "REVIEW";
  }
  return { easeFactor, interval, repetitions, nextReviewAt, cardStatus };
}

/**
 * Get a batch of cards for a Learn Mode session on a custom deck.
 * Priority: REVIEW overdue → LEARNING → NEW (max 5 new per session)
 * Cap: batchSize (default 10, max 15)
 */
export async function getLearnSessionBatch(userId: number, deckId: number, batchSize = 10) {
  const db = await getDb();
  if (!db) return { cards: [] as Array<{ id: number; deckId: number; front: string; back: string; frontImageUrl: string | null; backImageUrl: string | null; sortOrder: number; createdAt: Date; isNew: boolean; srsStatus: string }>, totalInDeck: 0 };

  const allCards = await db
    .select()
    .from(customDeckCards)
    .where(eq(customDeckCards.deckId, deckId))
    .orderBy(asc(customDeckCards.sortOrder));

  if (allCards.length === 0) return { cards: [], totalInDeck: 0 };

  const cardIds = allCards.map((c) => c.id);

  const srRecords = await db
    .select()
    .from(spacedRepetitionCards)
    .where(and(eq(spacedRepetitionCards.userId, userId), inArray(spacedRepetitionCards.customDeckCardId, cardIds)));

  const srMap = new Map(srRecords.map((r) => [r.customDeckCardId!, r]));
  const now = new Date();

  const overdueBucket: typeof allCards = [];
  const learningBucket: typeof allCards = [];
  const newBucket: typeof allCards = [];

  for (const card of allCards) {
    const sr = srMap.get(card.id);
    if (!sr || sr.cardStatus === "NEW") {
      newBucket.push(card);
    } else if (sr.cardStatus === "LEARNING") {
      learningBucket.push(card);
    } else if (sr.cardStatus === "MASTERED") {
      if (sr.nextReviewAt <= now) overdueBucket.push(card);
    } else {
      if (sr.nextReviewAt <= now) overdueBucket.push(card);
    }
  }

  // Quizlet-style: load ALL cards in the deck — no per-session caps.
  // Priority: overdue (due for review) → learning → new
  const batch: Array<typeof allCards[0] & { isNew: boolean; srsStatus: string }> = [];

  for (const c of overdueBucket) {
    batch.push({ ...c, isNew: false, srsStatus: srMap.get(c.id)?.cardStatus ?? "REVIEW" });
  }
  for (const c of learningBucket) {
    batch.push({ ...c, isNew: false, srsStatus: "LEARNING" });
  }
  for (const c of newBucket) {
    batch.push({ ...c, isNew: true, srsStatus: "NEW" });
  }

  if (batch.length === 0) {
    // All mastered and nothing due — return ALL cards for a full refresher
    const mastered = allCards.filter((c) => srMap.get(c.id)?.cardStatus === "MASTERED");
    for (const c of mastered) {
      batch.push({ ...c, isNew: false, srsStatus: "MASTERED" });
    }
    if (batch.length === 0) {
      // Brand new deck — return all cards
      for (const c of newBucket) {
        batch.push({ ...c, isNew: true, srsStatus: "NEW" });
      }
    }
  }

  return { cards: batch, totalInDeck: allCards.length };
}

/**
 * Update a card's SM-2 fields after a Learn Mode answer.
 */
export async function updateLearnModeCard(userId: number, customDeckCardId: number, correct: boolean) {
  const db = await getDb();
  if (!db) return { newStatus: "LEARNING" as const, interval: 1, nextReviewAt: new Date() };

  const card = await getOrCreateCustomDeckSRCard(userId, customDeckCardId);
  if (!card) return { newStatus: "LEARNING" as const, interval: 1, nextReviewAt: new Date() };

  const quality = correct ? 4 : 1;
  const { easeFactor, interval, repetitions, nextReviewAt, cardStatus } = computeSM2(card, quality);

  await db
    .update(spacedRepetitionCards)
    .set({ easeFactor, interval, repetitions, nextReviewAt, lastReviewedAt: new Date(), cardStatus })
    .where(and(eq(spacedRepetitionCards.userId, userId), eq(spacedRepetitionCards.customDeckCardId, customDeckCardId)));

  return { newStatus: cardStatus, interval, nextReviewAt };
}

/**
 * Get Learn Mode stats for a deck: due, new, learning, mastered counts.
 */
export async function getLearnDeckStats(userId: number, deckId: number) {
  const db = await getDb();
  if (!db) return { dueCount: 0, newCount: 0, masteredCount: 0, learningCount: 0, totalCards: 0 };

  const allCards = await db
    .select({ id: customDeckCards.id })
    .from(customDeckCards)
    .where(eq(customDeckCards.deckId, deckId));

  if (allCards.length === 0) return { dueCount: 0, newCount: 0, masteredCount: 0, learningCount: 0, totalCards: 0 };

  const cardIds = allCards.map((c) => c.id);
  const srRecords = await db
    .select()
    .from(spacedRepetitionCards)
    .where(and(eq(spacedRepetitionCards.userId, userId), inArray(spacedRepetitionCards.customDeckCardId, cardIds)));

  const srMap = new Map(srRecords.map((r) => [r.customDeckCardId!, r]));
  const now = new Date();

  let dueCount = 0, newCount = 0, masteredCount = 0, learningCount = 0;

  for (const card of allCards) {
    const sr = srMap.get(card.id);
    if (!sr || sr.cardStatus === "NEW") {
      newCount++;
    } else if (sr.cardStatus === "MASTERED") {
      masteredCount++;
      if (sr.nextReviewAt <= now) dueCount++;
    } else if (sr.cardStatus === "LEARNING") {
      learningCount++;
      dueCount++;
    } else {
      if (sr.nextReviewAt <= now) dueCount++;
    }
  }

  return { dueCount, newCount, masteredCount, learningCount, totalCards: allCards.length };
}

// Get due counts for ALL custom decks owned by a user (for deck list badges)
export async function getLearnAllDeckDueCounts(userId: number): Promise<Record<number, number>> {
  const db = await getDb();
  if (!db) return {};
  const now = new Date();

  // Get all custom decks for this user
  const userDecks = await db
    .select({ id: customDecks.id })
    .from(customDecks)
    .where(eq(customDecks.userId, userId));

  if (userDecks.length === 0) return {};

  const deckIds = userDecks.map((d) => d.id);

  // Get all cards for these decks
  const allCards = await db
    .select({ id: customDeckCards.id, deckId: customDeckCards.deckId })
    .from(customDeckCards)
    .where(inArray(customDeckCards.deckId, deckIds));

  if (allCards.length === 0) return {};

  const cardIds = allCards.map((c) => c.id);

  // Get all SRS records for these cards
  const srRecords = await db
    .select({
      customDeckCardId: spacedRepetitionCards.customDeckCardId,
      cardStatus: spacedRepetitionCards.cardStatus,
      nextReviewAt: spacedRepetitionCards.nextReviewAt,
    })
    .from(spacedRepetitionCards)
    .where(
      and(
        eq(spacedRepetitionCards.userId, userId),
        inArray(spacedRepetitionCards.customDeckCardId, cardIds)
      )
    );

  // Build a map: cardId → SR record
  const srMap = new Map(srRecords.map((r) => [r.customDeckCardId!, r]));

  // Count due cards per deck
  const result: Record<number, number> = {};
  for (const card of allCards) {
    const sr = srMap.get(card.id);
    let isDue = false;
    if (!sr || sr.cardStatus === "NEW") {
      isDue = true; // New cards are always "due"
    } else if (sr.cardStatus === "LEARNING") {
      isDue = true;
    } else if (sr.nextReviewAt && sr.nextReviewAt <= now) {
      isDue = true;
    }
    if (isDue) {
      result[card.deckId!] = (result[card.deckId!] ?? 0) + 1;
    }
  }
  return result;
}

// ─── Daily Study Goal ─────────────────────────────────────────────────────────

export async function getDailyGoalProgress(userId: number, goal: number) {
  const db = await getDb();
  if (!db) return { cardsToday: 0, goal, completed: false };

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  // Count SRS cards reviewed today (both MCAT and custom deck cards)
  const result = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(spacedRepetitionCards)
    .where(
      and(
        eq(spacedRepetitionCards.userId, userId),
        gte(spacedRepetitionCards.lastReviewedAt, todayStart),
        lte(spacedRepetitionCards.lastReviewedAt, todayEnd)
      )
    );

  const cardsToday = result[0]?.count ?? 0;
  return { cardsToday, goal, completed: cardsToday >= goal };
}

export async function setUserDailyCardGoal(userId: number, goal: number) {
  const db = await getDb();
  if (!db) return;
  await db.update(users).set({ dailyCardGoal: goal }).where(eq(users.id, userId));
}

// We use userActivity to track if the daily goal bonus was claimed today
export async function checkDailyGoalBonusClaimed(userId: number): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const today = new Date().toISOString().slice(0, 10);
  const result = await db
    .select({ id: userActivity.id })
    .from(userActivity)
    .where(
      and(
        eq(userActivity.userId, userId),
        eq(userActivity.type, "daily_goal_bonus"),
        sql`DATE(${userActivity.createdAt}) = ${today}`
      )
    )
    .limit(1);
  return result.length > 0;
}

export async function markDailyGoalBonusClaimed(userId: number) {
  const db = await getDb();
  if (!db) return;
  await db.insert(userActivity).values({
    userId,
    type: "daily_goal_bonus",
    payload: { xp: 25 },
    createdAt: new Date(),
  });
}

// ─── AI Study Plan Generator ──────────────────────────────────────────────────

export async function generateDeckStudyPlan(
  userId: number,
  deckId: number,
  examDate: string,
  dailyMinutes: number
): Promise<{ days: Array<{ date: string; focus: string; tasks: string[]; cardCount: number }> }> {
  const db = await getDb();
  if (!db) return { days: [] };

  // Get deck info
  const deck = await db
    .select({ title: customDecks.title, examName: customDecks.examName, cardCount: sql<number>`COUNT(${customDeckCards.id})` })
    .from(customDecks)
    .leftJoin(customDeckCards, eq(customDeckCards.deckId, customDecks.id))
    .where(and(eq(customDecks.id, deckId), eq(customDecks.userId, userId)))
    .groupBy(customDecks.id)
    .limit(1);

  if (!deck[0]) return { days: [] };

  // Get weak spots (cards with lowest ease factor)
  const weakCards = await db
    .select({
      front: customDeckCards.front,
      easeFactor: spacedRepetitionCards.easeFactor,
      cardStatus: spacedRepetitionCards.cardStatus,
    })
    .from(customDeckCards)
    .leftJoin(
      spacedRepetitionCards,
      and(
        eq(spacedRepetitionCards.customDeckCardId, customDeckCards.id),
        eq(spacedRepetitionCards.userId, userId)
      )
    )
    .where(eq(customDeckCards.deckId, deckId))
    .orderBy(asc(spacedRepetitionCards.easeFactor))
    .limit(10);

  const today = new Date();
  const exam = new Date(examDate + "T00:00:00");
  const daysLeft = Math.max(1, Math.ceil((exam.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)));

  const deckInfo = deck[0];
  const weakSpots = weakCards
    .filter((c) => c.front)
    .slice(0, 5)
    .map((c) => c.front)
    .join(", ");

  const { invokeLLM } = await import("./_core/llm");
  const prompt = `You are a medical study coach. Create a concise day-by-day study plan for a student preparing for their ${deckInfo.examName || deckInfo.title} exam.

Details:
- Exam date: ${examDate} (${daysLeft} days away)
- Total cards in deck: ${deckInfo.cardCount}
- Daily study time available: ${dailyMinutes} minutes
- Weak areas to prioritize: ${weakSpots || "none identified yet"}

Generate a study plan for the next ${Math.min(daysLeft, 14)} days. For each day, provide:
1. A focus theme (e.g., "Review weak spots", "New material", "Mixed practice", "Light review")
2. 2-3 specific tasks
3. Estimated card count to study that day

Respond with JSON matching this exact schema:
{
  "days": [
    {
      "date": "YYYY-MM-DD",
      "focus": "string",
      "tasks": ["task1", "task2"],
      "cardCount": number
    }
  ]
}`;

  try {
    const response = await invokeLLM({
      messages: [
        { role: "system", content: "You are a medical study coach. Always respond with valid JSON only." },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" } as any,
    });

    const content = response.choices?.[0]?.message?.content;
    if (!content) return { days: [] };

    const parsed = JSON.parse(content as string);
    // Fill in actual dates if LLM used placeholders
    const days = (parsed.days || []).map((d: any, i: number) => {
      const date = new Date(today);
      date.setDate(date.getDate() + i);
      return {
        date: d.date || date.toISOString().slice(0, 10),
        focus: d.focus || "Study session",
        tasks: Array.isArray(d.tasks) ? d.tasks : [],
        cardCount: d.cardCount || Math.ceil(deckInfo.cardCount / daysLeft),
      };
    });

    return { days };
  } catch {
    return { days: [] };
  }
}

// ─── Confidence Calibration ───────────────────────────────────────────────────
export type TopicCalibration = {
  topicId: number;
  topicName: string;
  avgConfidence: number;  // 1–5 scale
  avgAccuracy: number;    // 0–100 percentage
  delta: number;          // avgConfidence - (avgAccuracy / 20), positive = overconfident
  reviewCount: number;
};

/**
 * Returns per-topic confidence calibration for a user, filtered to the last 30 days.
 * Only includes topics with >= 5 reviews that have at least one confidence rating.
 * delta > 0 means the user is overconfident (confidence > accuracy).
 * Sorted by delta descending (most overconfident first).
 */
export async function getConfidenceCalibrationByTopic(userId: number, examSlug: string): Promise<TopicCalibration[]> {
  const db = await getDb();
  if (!db) return [];

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  // Get the exam row for the given slug
  const examRow = await db.select({ id: exams.id }).from(exams).where(eq(exams.slug, examSlug)).limit(1);
  if (!examRow.length) return [];
  const examId = examRow[0].id;

  // Get all subject IDs for this exam
  const subjectRows = await db.select({ id: subjects.id }).from(subjects).where(eq(subjects.examId, examId));
  if (!subjectRows.length) return [];
  const subjectIds = subjectRows.map((s) => s.id);

  // Get all topic IDs for those subjects
  const topicRows = await db.select({ id: topics.id, name: topics.name }).from(topics).where(inArray(topics.subjectId, subjectIds));
  if (!topicRows.length) return [];
  const topicIdToName = new Map(topicRows.map((t) => [t.id, t.name]));
  const topicIds = topicRows.map((t) => t.id);

  // Get SRS cards for this user, filtered to the last 30 days, for flashcards in those topics
  // Join: spaced_repetition_cards → flashcards (on flashcardId) to get topicId
  const cardRows = await db
    .select({
      topicId: flashcards.topicId,
      quality: spacedRepetitionCards.repetitions, // we use quality via a workaround — see below
      confidenceRating: spacedRepetitionCards.confidenceRating,
      // quality >= 3 means pass; we use easeFactor > 1.3 as a proxy for "passed" since quality isn't stored
      // Instead we use: repetitions > 0 means at least one pass (quality >= 3 was required to increment)
      repetitions: spacedRepetitionCards.repetitions,
      easeFactor: spacedRepetitionCards.easeFactor,
    })
    .from(spacedRepetitionCards)
    .innerJoin(flashcards, eq(spacedRepetitionCards.flashcardId, flashcards.id))
    .where(
      and(
        eq(spacedRepetitionCards.userId, userId),
        isNotNull(spacedRepetitionCards.lastReviewedAt),
        gte(spacedRepetitionCards.lastReviewedAt, thirtyDaysAgo),
        inArray(flashcards.topicId, topicIds),
        isNotNull(spacedRepetitionCards.flashcardId),
      )
    );

  if (!cardRows.length) return [];

  // Group by topicId
  const topicMap = new Map<number, { confidenceSum: number; confidenceCount: number; passCount: number; totalCount: number }>();
  for (const row of cardRows) {
    const tid = row.topicId;
    if (!topicMap.has(tid)) topicMap.set(tid, { confidenceSum: 0, confidenceCount: 0, passCount: 0, totalCount: 0 });
    const entry = topicMap.get(tid)!;
    entry.totalCount += 1;
    // A card that has repetitions > 0 was passed at least once (SM-2 only increments on quality >= 3)
    // We use easeFactor > 1.3 as a proxy for "has been passed at least once"
    if (row.repetitions > 0) entry.passCount += 1;
    if (row.confidenceRating !== null && row.confidenceRating !== undefined) {
      entry.confidenceSum += row.confidenceRating;
      entry.confidenceCount += 1;
    }
  }

  const results: TopicCalibration[] = [];
  for (const [topicId, entry] of Array.from(topicMap.entries())) {
    // Exclude topics with < 5 total reviews
    if (entry.totalCount < 5) continue;
    // Exclude topics with no confidence ratings
    if (entry.confidenceCount === 0) continue;
    const avgConfidence = entry.confidenceSum / entry.confidenceCount;
    const avgAccuracy = entry.totalCount > 0 ? (entry.passCount / entry.totalCount) * 100 : 0;
    // Normalize accuracy to 1–5 scale (same as confidence) for delta calculation
    const accuracyNormalized = avgAccuracy / 20;
    const delta = avgConfidence - accuracyNormalized;
    results.push({
      topicId,
      topicName: topicIdToName.get(topicId) ?? "Unknown",
      avgConfidence: Math.round(avgConfidence * 10) / 10,
      avgAccuracy: Math.round(avgAccuracy),
      delta: Math.round(delta * 10) / 10,
      reviewCount: entry.totalCount,
    });
  }

  // Sort by delta descending (most overconfident first)
  results.sort((a, b) => b.delta - a.delta);
  return results;
}

// ── Phase 5: Marketplace Helpers ─────────────────────────────────────────────

export interface MarketplaceFilters {
  examTag?: string;
  subjectTag?: string;
  sort: "top" | "newest" | "most_cloned";
  limit: number;
  offset: number;
}

export async function browseMarketplace(filters: MarketplaceFilters) {
  const db = await getDb();
  if (!db) return [];

  let query = db
    .select({
      id: sharedDecks.id,
      shareToken: sharedDecks.shareToken,
      title: sharedDecks.title,
      description: sharedDecks.description,
      cardCount: sharedDecks.cardCount,
      importCount: sharedDecks.importCount,
      cloneCount: sharedDecks.cloneCount,
      avgRating: sharedDecks.avgRating,
      ratingCount: sharedDecks.ratingCount,
      subjectTag: sharedDecks.subjectTag,
      examTag: sharedDecks.examTag,
      createdAt: sharedDecks.createdAt,
      creatorId: sharedDecks.creatorId,
      creatorName: users.name,
    })
    .from(sharedDecks)
    .leftJoin(users, eq(sharedDecks.creatorId, users.id))
    .$dynamic();

  // Base filter: only public custom-deck shares
  const conditions = [
    eq(sharedDecks.isPublic, true),
    isNotNull(sharedDecks.customDeckId),
  ];
  if (filters.examTag && filters.examTag !== "all") {
    conditions.push(eq(sharedDecks.examTag, filters.examTag as "mcat" | "step1" | "step2" | "premed" | "other"));
  }
  if (filters.subjectTag) {
    conditions.push(sql`${sharedDecks.subjectTag} LIKE ${`%${filters.subjectTag}%`}`);
  }
  query = query.where(and(...conditions));

  // Sorting
  if (filters.sort === "top") {
    query = query.orderBy(desc(sharedDecks.avgRating), desc(sharedDecks.ratingCount));
  } else if (filters.sort === "most_cloned") {
    query = query.orderBy(desc(sharedDecks.cloneCount));
  } else {
    query = query.orderBy(desc(sharedDecks.createdAt));
  }

  return query.limit(filters.limit).offset(filters.offset);
}

export async function cloneSharedDeck(userId: number, sharedDeckId: number): Promise<number | null> {
  const db = await getDb();
  if (!db) return null;

  // Fetch the shared deck
  const [shared] = await db
    .select()
    .from(sharedDecks)
    .where(and(eq(sharedDecks.id, sharedDeckId), eq(sharedDecks.isPublic, true), isNotNull(sharedDecks.customDeckId)))
    .limit(1);
  if (!shared || !shared.customDeckId) return null;

  // Fetch source cards
  const sourceCards = await db
    .select({
      front: customDeckCards.front,
      back: customDeckCards.back,
      frontImageUrl: customDeckCards.frontImageUrl,
      backImageUrl: customDeckCards.backImageUrl,
      cardType: customDeckCards.cardType,
      sortOrder: customDeckCards.sortOrder,
    })
    .from(customDeckCards)
    .where(eq(customDeckCards.deckId, shared.customDeckId))
    .orderBy(asc(customDeckCards.sortOrder));

  // Create a new deck for the user
  const [newDeck] = await db
    .insert(customDecks)
    .values({
      userId,
      title: shared.title,
      description: shared.description ?? undefined,
      clonedFromId: sharedDeckId,
    })
    .$returningId();
  const newDeckId = newDeck.id;

  // Copy cards preserving cardType
  if (sourceCards.length > 0) {
    await db.insert(customDeckCards).values(
      sourceCards.map((c, i) => ({
        deckId: newDeckId,
        front: c.front,
        back: c.back,
        frontImageUrl: c.frontImageUrl ?? undefined,
        backImageUrl: c.backImageUrl ?? undefined,
        cardType: c.cardType,
        sortOrder: c.sortOrder ?? i,
      }))
    );
  }

  // Increment cloneCount
  await db
    .update(sharedDecks)
    .set({ cloneCount: shared.cloneCount + 1 })
    .where(eq(sharedDecks.id, sharedDeckId));

  return newDeckId;
}

export async function rateSharedDeck(
  userId: number,
  sharedDeckId: number,
  rating: number,
  reviewText?: string,
): Promise<void> {
  const db = await getDb();
  if (!db) return;

  // Upsert: check if user already rated this deck
  const [existing] = await db
    .select({ id: deckRatings.id })
    .from(deckRatings)
    .where(and(eq(deckRatings.sharedDeckId, sharedDeckId), eq(deckRatings.userId, userId)))
    .limit(1);

  if (existing) {
    await db
      .update(deckRatings)
      .set({ rating, reviewText: reviewText ?? null, createdAt: new Date() })
      .where(eq(deckRatings.id, existing.id));
  } else {
    await db.insert(deckRatings).values({ sharedDeckId, userId, rating, reviewText: reviewText ?? null });
  }

  // Recalculate avgRating and ratingCount
  const [stats] = await db
    .select({
      avg: sql<number>`AVG(${deckRatings.rating})`,
      count: sql<number>`COUNT(*)`,
    })
    .from(deckRatings)
    .where(eq(deckRatings.sharedDeckId, sharedDeckId));

  await db
    .update(sharedDecks)
    .set({
      avgRating: stats?.avg ?? null,
      ratingCount: stats?.count ?? 0,
    })
    .where(eq(sharedDecks.id, sharedDeckId));
}

export async function getMarketplaceDeckSampleCards(sharedDeckId: number) {
  const db = await getDb();
  if (!db) return [];
  const [shared] = await db
    .select({ customDeckId: sharedDecks.customDeckId })
    .from(sharedDecks)
    .where(eq(sharedDecks.id, sharedDeckId))
    .limit(1);
  if (!shared?.customDeckId) return [];
  return db
    .select({ front: customDeckCards.front, back: customDeckCards.back, cardType: customDeckCards.cardType })
    .from(customDeckCards)
    .where(eq(customDeckCards.deckId, shared.customDeckId))
    .orderBy(asc(customDeckCards.sortOrder))
    .limit(3);
}

export async function getMarketplaceDeckRatings(sharedDeckId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      id: deckRatings.id,
      rating: deckRatings.rating,
      reviewText: deckRatings.reviewText,
      createdAt: deckRatings.createdAt,
      reviewerName: users.name,
    })
    .from(deckRatings)
    .leftJoin(users, eq(deckRatings.userId, users.id))
    .where(eq(deckRatings.sharedDeckId, sharedDeckId))
    .orderBy(desc(deckRatings.createdAt))
    .limit(20);
}


// ─── Anki Import ─────────────────────────────────────────────────────────────

/**
 * Import parsed Anki cards into a new custom deck for the given user.
 * Inserts the deck and all cards in a single batch (matching cloneSharedDeck pattern).
 * Returns the new deck ID, or null on failure.
 */
export async function importAnkiDeck(
  userId: number,
  title: string,
  description: string,
  cards: Array<{
    front: string;
    back: string;
    cardType: "basic" | "cloze";
    frontImageUrl?: string;
    backImageUrl?: string;
  }>
): Promise<number | null> {
  const db = await getDb();
  if (!db) return null;

  // Create the deck
  const [newDeck] = await db
    .insert(customDecks)
    .values({ userId, title, description })
    .$returningId();
  const deckId = newDeck.id;

  // Batch insert cards (in chunks of 500 to avoid MySQL max_allowed_packet issues)
  if (cards.length > 0) {
    const CHUNK_SIZE = 500;
    for (let i = 0; i < cards.length; i += CHUNK_SIZE) {
      const chunk = cards.slice(i, i + CHUNK_SIZE);
      await db.insert(customDeckCards).values(
        chunk.map((c, idx) => ({
          deckId,
          front: c.front,
          back: c.back,
          cardType: c.cardType,
          frontImageUrl: c.frontImageUrl ?? null,
          backImageUrl: c.backImageUrl ?? null,
          sortOrder: i + idx,
        }))
      );
    }
  }

  return deckId;
}
