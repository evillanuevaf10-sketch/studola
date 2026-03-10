import {
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
  boolean,
  float,
  json,
  date,
  index,
  bigint,
  smallint,
} from "drizzle-orm/mysql-core";

// ─── Users ────────────────────────────────────────────────────────────────────
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  avatarUrl: text("avatarUrl"),
  // Gamification
  xp: int("xp").default(0).notNull(),
  level: int("level").default(1).notNull(),
  streakDays: int("streakDays").default(0).notNull(),
  lastStudiedAt: timestamp("lastStudiedAt"),
  // New gamification fields
  weeklyXp: int("weeklyXp").default(0).notNull(),
  weeklyXpResetAt: timestamp("weeklyXpResetAt"),
  comboCount: int("comboCount").default(0).notNull(),
  // Username slug
  username: varchar("username", { length: 32 }).unique(),
  // Social links
  instagramHandle: varchar("instagramHandle", { length: 64 }),
  twitterHandle: varchar("twitterHandle", { length: 64 }),
  linkedinHandle: varchar("linkedinHandle", { length: 128 }),
  // Profile extras
  bio: text("bio"),
  profileViews: int("profileViews").default(0).notNull(),
  lastActiveAt: timestamp("lastActiveAt"),
  battleWinStreak: int("battleWinStreak").default(0).notNull(),
  // Email preferences
  emailOptIn: boolean("emailOptIn").default(true).notNull(),
  // Streak recovery
  streakBrokenAt: timestamp("streakBrokenAt"),
  streakBeforeBreak: int("streakBeforeBreak").default(0).notNull(),
  recoveryCardsReviewed: int("recoveryCardsReviewed").default(0).notNull(),
  // Push notifications
  pushSubscription: text("pushSubscription"),
  examDate: varchar("examDate", { length: 10 }),
  goalScore: int("goalScore"),
  myWhy: text("myWhy"),
  onboardingCompleted: boolean("onboardingCompleted").default(false).notNull(),
  tourSeen: boolean("tourSeen").default(false).notNull(),
  // Re-onboarding flag: set to true when user switches study track
  needsReOnboarding: boolean("needsReOnboarding").default(false).notNull(),
  // Study goal / user type (set during onboarding)
  studyGoal: mysqlEnum("studyGoal", ["premed_classes", "mcat_prep", "med_student_classes", "step2_prep"]),
  // Notification tracking
  srsNotifSentAt: timestamp("srsNotifSentAt"),
  examAlertSentAt: timestamp("examAlertSentAt"),
  // Notification preferences
  notifSrsEnabled: boolean("notifSrsEnabled").default(true).notNull(),
  notifExamEnabled: boolean("notifExamEnabled").default(true).notNull(),
  notifSrsThreshold: int("notifSrsThreshold").default(10).notNull(),
  notifExamDaysThreshold: int("notifExamDaysThreshold").default(30).notNull(),
  // Streak freeze
  streakFreezes: int("streakFreezes").default(0).notNull(),
  // Daily study goal
  dailyCardGoal: int("dailyCardGoal").default(20).notNull(),
  // Cohort / institutional mode
  cohortCode: varchar("cohortCode", { length: 32 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
  // Email/password auth
  passwordHash: varchar("passwordHash", { length: 255 }),
  // Break / vacation mode
  breakModeActive: boolean("breakModeActive").default(false).notNull(),
  breakEndDate: bigint("breakEndDate", { mode: "number" }),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
// ─── Cohorts ─────────────────────────────────────────────────────────────────
export const cohorts = mysqlTable("cohorts", {
  id: int("id").autoincrement().primaryKey(),
  code: varchar("code", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 128 }).notNull(),
  institution: varchar("institution", { length: 256 }),
  adminId: int("adminId").notNull(), // references users.id
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type Cohort = typeof cohorts.$inferSelect;

// ─── User Follows ─────────────────────────────────────────────────────────────
export const userFollows = mysqlTable("user_follows", {
  id: int("id").autoincrement().primaryKey(),
  followerId: int("followerId").notNull(),
  followingId: int("followingId").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type UserFollow = typeof userFollows.$inferSelect;

// ─── Study Groups ─────────────────────────────────────────────────────────────
export const studyGroups = mysqlTable("study_groups", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 64 }).notNull(),
  description: text("description"),
  creatorId: int("creatorId").notNull(),
  inviteToken: varchar("inviteToken", { length: 64 }),
  isPublic: boolean("isPublic").default(false).notNull(),
  maxMembers: int("maxMembers").default(10).notNull(),
  pinnedMessage: text("pinnedMessage"),
  pinnedAt: timestamp("pinnedAt"),
  topicOfWeekId: int("topicOfWeekId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type StudyGroup = typeof studyGroups.$inferSelect;
export const groupAnnouncementReactions = mysqlTable("group_announcement_reactions", {
  id: int("id").autoincrement().primaryKey(),
  groupId: int("groupId").notNull(),
  userId: int("userId").notNull(),
  emoji: varchar("emoji", { length: 8 }).notNull(), // 👍 ❤️ 🔥 💪
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type GroupAnnouncementReaction = typeof groupAnnouncementReactions.$inferSelect;
export const groupSessions = mysqlTable("group_sessions", {
  id: int("id").autoincrement().primaryKey(),
  groupId: int("groupId").notNull(),
  startedBy: int("startedBy").notNull(),
  durationMinutes: int("durationMinutes").default(25).notNull(),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  endedAt: timestamp("endedAt"),
});
export type GroupSession = typeof groupSessions.$inferSelect;

export const groupMembers = mysqlTable("group_members", {
  id: int("id").autoincrement().primaryKey(),
  groupId: int("groupId").notNull(),
  userId: int("userId").notNull(),
  role: mysqlEnum("role", ["owner", "member"]).default("member").notNull(),
  joinedAt: timestamp("joinedAt").defaultNow().notNull(),
});
export type GroupMember = typeof groupMembers.$inferSelect;

export const groupMessages = mysqlTable("group_messages", {
  id: int("id").autoincrement().primaryKey(),
  groupId: int("groupId").notNull(),
  userId: int("userId").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type GroupMessage = typeof groupMessages.$inferSelect;

// ─── Group Challenges ────────────────────────────────────────────────────────
export const groupChallenges = mysqlTable("group_challenges", {
  id: int("id").autoincrement().primaryKey(),
  groupId: int("groupId").notNull(),
  topicId: int("topicId").notNull(),
  createdBy: int("createdBy").notNull(),
  questionIds: json("questionIds").notNull(), // number[]
  deadline: timestamp("deadline").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type GroupChallenge = typeof groupChallenges.$inferSelect;
export const groupChallengeAnswers = mysqlTable("group_challenge_answers", {
  id: int("id").autoincrement().primaryKey(),
  challengeId: int("challengeId").notNull(),
  userId: int("userId").notNull(),
  answers: json("answers").notNull(), // number[]
  score: int("score").default(0).notNull(),
  completedAt: timestamp("completedAt").defaultNow().notNull(),
});
export type GroupChallengeAnswer = typeof groupChallengeAnswers.$inferSelect;
// ─── Group XP Pool ────────────────────────────────────────────────────────────
export const groupXp = mysqlTable("group_xp", {
  id: int("id").autoincrement().primaryKey(),
  groupId: int("groupId").notNull().unique(),
  totalXp: int("totalXp").default(0).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),
});
export type GroupXp = typeof groupXp.$inferSelect;
export const groupXpLog = mysqlTable("group_xp_log", {
  id: int("id").autoincrement().primaryKey(),
  groupId: int("groupId").notNull(),
  userId: int("userId").notNull(),
  amount: int("amount").notNull(),
  reason: varchar("reason", { length: 128 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type GroupXpLog = typeof groupXpLog.$inferSelect;
// ─── User Activity ─────────────────────────────────────────────────────────────
export const userActivity = mysqlTable("user_activity", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  type: varchar("type", { length: 64 }).notNull(), // badge_earned, level_up, streak, topic_passed
  payload: json("payload"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type UserActivityEntry = typeof userActivity.$inferSelect;

// ─── Exams ─────────────────────────────────────────────────────────────────────
export const exams = mysqlTable("exams", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 128 }).notNull(),
  description: text("description"),
  icon: varchar("icon", { length: 64 }),
  color: varchar("color", { length: 32 }),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Exam = typeof exams.$inferSelect;

// ─── Subjects ─────────────────────────────────────────────────────────────────
export const subjects = mysqlTable("subjects", {
  id: int("id").autoincrement().primaryKey(),
  examId: int("examId").notNull(),
  slug: varchar("slug", { length: 64 }).notNull(),
  name: varchar("name", { length: 128 }).notNull(),
  description: text("description"),
  icon: varchar("icon", { length: 64 }),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Subject = typeof subjects.$inferSelect;

// ─── Topics ───────────────────────────────────────────────────────────────────
export const topics = mysqlTable("topics", {
  id: int("id").autoincrement().primaryKey(),
  subjectId: int("subjectId").notNull(),
  slug: varchar("slug", { length: 64 }).notNull(),
  name: varchar("name", { length: 128 }).notNull(),
  description: text("description"),
  sortOrder: int("sortOrder").default(0).notNull(),
  xpReward: int("xpReward").default(50).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Topic = typeof topics.$inferSelect;

// ─── Flashcards ───────────────────────────────────────────────────────────────
export const flashcards = mysqlTable("flashcards", {
  id: int("id").autoincrement().primaryKey(),
  topicId: int("topicId").notNull(),
  front: text("front").notNull(),
  back: text("back").notNull(),
  hint: text("hint"),
  tags: json("tags").$type<string[]>(),
  frontImageUrl: text("frontImageUrl"),
  backImageUrl: text("backImageUrl"),
  sortOrder: int("sortOrder").default(0).notNull(),
  yieldTier: int("yieldTier").default(2).notNull(), // 1=high, 2=medium, 3=low
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Flashcard = typeof flashcards.$inferSelect;

// ─── Quiz Questions ───────────────────────────────────────────────────────────
export const quizQuestions = mysqlTable("quiz_questions", {
  id: int("id").autoincrement().primaryKey(),
  topicId: int("topicId").notNull(),
  question: text("question").notNull(),
  optionA: text("optionA").notNull(),
  optionB: text("optionB").notNull(),
  optionC: text("optionC").notNull(),
  optionD: text("optionD").notNull(),
  correctOption: mysqlEnum("correctOption", ["A", "B", "C", "D"]).notNull(),
  explanation: text("explanation"),
  difficulty: mysqlEnum("difficulty", ["easy", "medium", "hard"]).default("medium").notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  yieldTier: int("yieldTier").default(2).notNull(), // 1=high, 2=medium, 3=low
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type QuizQuestion = typeof quizQuestions.$inferSelect;

// ─── User Topic Progress ──────────────────────────────────────────────────────
export const userTopicProgress = mysqlTable("user_topic_progress", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  topicId: int("topicId").notNull(),
  status: mysqlEnum("status", ["locked", "unlocked", "in_progress", "passed"]).default("locked").notNull(),
  flashcardsCompleted: int("flashcardsCompleted").default(0).notNull(),
  quizAttempts: int("quizAttempts").default(0).notNull(),
  bestScore: float("bestScore").default(0).notNull(),
  lastScore: float("lastScore").default(0).notNull(),
  lastCardIndex: int("lastCardIndex").default(0).notNull(),
  passedAt: timestamp("passedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type UserTopicProgress = typeof userTopicProgress.$inferSelect;

// ─── Spaced Repetition Cards ──────────────────────────────────────────────────
export const spacedRepetitionCards = mysqlTable("spaced_repetition_cards", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  flashcardId: int("flashcardId"),
  customDeckCardId: int("customDeckCardId"),
  // SM-2 algorithm fields
  cardStatus: mysqlEnum("cardStatus", ["NEW", "LEARNING", "REVIEW", "MASTERED"]).default("NEW").notNull(),
  easeFactor: float("easeFactor").default(2.5).notNull(),
  interval: int("interval").default(1).notNull(), // days
  repetitions: int("repetitions").default(0).notNull(),
  nextReviewAt: timestamp("nextReviewAt").defaultNow().notNull(),
  lastReviewedAt: timestamp("lastReviewedAt"),
  confidenceRating: smallint("confidenceRating"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type SpacedRepetitionCard = typeof spacedRepetitionCards.$inferSelect;

// ─── Quiz Attempts ────────────────────────────────────────────────────────────
export const quizAttempts = mysqlTable("quiz_attempts", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  topicId: int("topicId").notNull(),
  score: float("score").notNull(), // 0-100
  passed: boolean("passed").notNull(),
  answers: json("answers").$type<{ questionId: number; selected: string; correct: boolean }[]>(),
  completedAt: timestamp("completedAt").defaultNow().notNull(),
});

export type QuizAttempt = typeof quizAttempts.$inferSelect;

// ─── Badges ───────────────────────────────────────────────────────────────────
export const badges = mysqlTable("badges", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 128 }).notNull(),
  description: text("description"),
  icon: varchar("icon", { length: 64 }),
  color: varchar("color", { length: 32 }),
  condition: varchar("condition", { length: 256 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Badge = typeof badges.$inferSelect;

// ─── User Badges ──────────────────────────────────────────────────────────────
export const userBadges = mysqlTable("user_badges", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  badgeId: int("badgeId").notNull(),
  earnedAt: timestamp("earnedAt").defaultNow().notNull(),
});

export type UserBadge = typeof userBadges.$inferSelect;

// ─── Chat Messages ────────────────────────────────────────────────────────────
export const chatMessages = mysqlTable("chat_messages", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  role: mysqlEnum("role", ["user", "assistant"]).notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ChatMessage = typeof chatMessages.$inferSelect;

// ─── Audio Recordings ─────────────────────────────────────────────────────────
export const audioRecordings = mysqlTable("audio_recordings", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  flashcardId: int("flashcardId").notNull(),
  audioUrl: text("audioUrl").notNull(),
  transcription: text("transcription"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type AudioRecording = typeof audioRecordings.$inferSelect;

// ─── Daily Challenge Attempts ─────────────────────────────────────────────────
export const dailyChallengeAttempts = mysqlTable("daily_challenge_attempts", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  challengeDate: varchar("challengeDate", { length: 10 }).notNull(),
  topicId: int("topicId").notNull(),
  score: float("score").notNull(),
  xpEarned: int("xpEarned").default(0).notNull(),
  answers: json("answers").$type<{ questionId: number; selected: string; correct: boolean }[]>(),
  completedAt: timestamp("completedAt").defaultNow().notNull(),
});

export type DailyChallengeAttempt = typeof dailyChallengeAttempts.$inferSelect;

// ─── Boss Battle Attempts ─────────────────────────────────────────────────────
export const bossBattleAttempts = mysqlTable("boss_battle_attempts", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  subjectId: int("subjectId").notNull(),
  score: float("score").notNull(),
  passed: boolean("passed").notNull(),
  xpEarned: int("xpEarned").default(0).notNull(),
  answers: json("answers").$type<{ questionId: number; selected: string; correct: boolean }[]>(),
  completedAt: timestamp("completedAt").defaultNow().notNull(),
});

export type BossBattleAttempt = typeof bossBattleAttempts.$inferSelect;

// ─── Study Battles ────────────────────────────────────────────────────────────
export const battleRooms = mysqlTable("battle_rooms", {
  id: int("id").autoincrement().primaryKey(),
  code: varchar("code", { length: 8 }).notNull().unique(), // short invite code
  challengerId: int("challengerId").notNull(),   // user who created
  challengedId: int("challengedId"),              // user who joined (null = open)
  topicId: int("topicId").notNull(),
  xpWager: int("xpWager").default(50).notNull(),
  status: mysqlEnum("status", ["waiting", "active", "finished", "expired"]).default("waiting").notNull(),
  questionIds: json("questionIds").$type<number[]>(),  // 10 shared question IDs
  winnerId: int("winnerId"),
  challengerScore: float("challengerScore"),
  challengedScore: float("challengedScore"),
  xpTransferred: int("xpTransferred").default(0).notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  startedAt: timestamp("startedAt"),
   finishedAt: timestamp("finishedAt"),
  isAsync: boolean("isAsync").default(false).notNull(), // async mode: opponent has 24h to complete
  asyncDeadline: timestamp("asyncDeadline"),            // deadline for opponent to finish
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type BattleRoom = typeof battleRooms.$inferSelect;

export const battleAnswers = mysqlTable("battle_answers", {
  id: int("id").autoincrement().primaryKey(),
  battleId: int("battleId").notNull(),
  userId: int("userId").notNull(),
  questionId: int("questionId").notNull(),
  selected: varchar("selected", { length: 1 }).notNull(),
  correct: boolean("correct").notNull(),
  answeredAt: timestamp("answeredAt").defaultNow().notNull(),
});

export type BattleAnswer = typeof battleAnswers.$inferSelect;
// ─── Daily Challenge Seeds ────────────────────────────────────────────────────
export const dailyChallengeSeeds = mysqlTable("daily_challenge_seeds", {
  id: int("id").autoincrement().primaryKey(),
  challengeDate: varchar("challengeDate", { length: 10 }).notNull().unique(), // YYYY-MM-DD
  topicId: int("topicId").notNull(),
  questionIds: json("questionIds").$type<number[]>().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type DailyChallengeSeed = typeof dailyChallengeSeeds.$inferSelect;
// ─── Mastery Decay Log ────────────────────────────────────────────────────────
export const masteryDecayLog = mysqlTable("mastery_decay_log", {
  id: int("id").autoincrement().primaryKey(),
  runDate: varchar("runDate", { length: 10 }).notNull(), // YYYY-MM-DD
  usersAffected: int("usersAffected").default(0).notNull(),
  topicsDecayed: int("topicsDecayed").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type MasteryDecayLog = typeof masteryDecayLog.$inferSelect;

// ─── Passages ─────────────────────────────────────────────────────────────────
export const passages = mysqlTable("passages", {
  id: int("id").autoincrement().primaryKey(),
  topicId: int("topicId").notNull(),
  difficulty: mysqlEnum("difficulty", ["easy", "medium", "hard"]).notNull(),
  passageText: text("passageText").notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type Passage = typeof passages.$inferSelect;

// ─── Passage Questions ────────────────────────────────────────────────────────
export const passageQuestions = mysqlTable("passage_questions", {
  id: int("id").autoincrement().primaryKey(),
  passageId: int("passageId").notNull(),
  question: text("question").notNull(),
  optionA: text("optionA").notNull(),
  optionB: text("optionB").notNull(),
  optionC: text("optionC").notNull(),
  optionD: text("optionD").notNull(),
  correctOption: varchar("correctOption", { length: 1 }).notNull(),
  explanation: text("explanation"),
  sortOrder: int("sortOrder").default(0).notNull(),
});
export type PassageQuestion = typeof passageQuestions.$inferSelect;

// ─── Passage Attempts ─────────────────────────────────────────────────────────
export const passageAttempts = mysqlTable("passage_attempts", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  passageId: int("passageId").notNull(),
  score: int("score").notNull(),         // number of correct answers
  total: int("total").notNull(),          // total questions in passage
  xpEarned: int("xpEarned").default(0).notNull(),
  completedAt: timestamp("completedAt").defaultNow().notNull(),
});
export type PassageAttempt = typeof passageAttempts.$inferSelect;
// ─── Passage Ratings ─────────────────────────────────────────────────────────
export const passageRatings = mysqlTable("passage_ratings", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  passageId: int("passageId").notNull(),
  rating: mysqlEnum("rating", ["easy", "medium", "hard"]).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type PassageRating = typeof passageRatings.$inferSelect;
// ─── Bookmarks ────────────────────────────────────────────────────────────────
export const bookmarks = mysqlTable("bookmarks", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  type: mysqlEnum("type", ["flashcard", "question"]).notNull(),
  itemId: int("itemId").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type Bookmark = typeof bookmarks.$inferSelect;
// ─── Flashcard Notes ─────────────────────────────────────────────────────────
export const flashcardNotes = mysqlTable("flashcard_notes", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  flashcardId: int("flashcardId").notNull(),
  note: text("note").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type FlashcardNote = typeof flashcardNotes.$inferSelect;
// ─── Endorsements ────────────────────────────────────────────────────────────
export const endorsements = mysqlTable("endorsements", {
  id: int("id").autoincrement().primaryKey(),
  fromUserId: int("fromUserId").notNull(),
  toUserId: int("toUserId").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type Endorsement = typeof endorsements.$inferSelect;
// ─── Boss Battle Scores ───────────────────────────────────────────────────────
export const bossBattleScores = mysqlTable("boss_battle_scores", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  subjectId: int("subjectId").notNull(),
  score: int("score").notNull(),
  total: int("total").notNull(),
  timeTakenSeconds: int("timeTakenSeconds"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type BossBattleScore = typeof bossBattleScores.$inferSelect;
// ─── Feed Kudos ───────────────────────────────────────────────────────────────
// Kudos given on user_activity feed items (like Strava kudos)
export const feedKudos = mysqlTable("feed_kudos", {
  id: int("id").autoincrement().primaryKey(),
  activityId: int("activityId").notNull(), // references user_activity.id
  fromUserId: int("fromUserId").notNull(),
  reaction: mysqlEnum("reaction", ["fire", "strong", "brain"]).default("fire").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type FeedKudo = typeof feedKudos.$inferSelect;
// ─── Topic Segment Leaderboard ────────────────────────────────────────────────
// Weekly per-topic accuracy leaderboard (auto-updated on quiz completion)
export const topicSegmentScores = mysqlTable("topic_segment_scores", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  topicId: int("topicId").notNull(),
  weekStart: varchar("weekStart", { length: 10 }).notNull(), // YYYY-MM-DD (Monday)
  totalQuestions: int("totalQuestions").default(0).notNull(),
  correctAnswers: int("correctAnswers").default(0).notNull(),
  accuracy: float("accuracy").default(0).notNull(), // 0-100
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type TopicSegmentScore = typeof topicSegmentScores.$inferSelect;
// ─── Subject Mastery Crowns ───────────────────────────────────────────────────
// Tracks per-subject mastery crown (≥80% accuracy over ≥50 questions)
export const subjectMasteryCrowns = mysqlTable("subject_mastery_crowns", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  subjectId: int("subjectId").notNull(),
  totalQuestions: int("totalQuestions").default(0).notNull(),
  correctAnswers: int("correctAnswers").default(0).notNull(),
  accuracy: float("accuracy").default(0).notNull(),
  crowned: boolean("crowned").default(false).notNull(), // true when ≥80% over ≥50 q
  crownedAt: timestamp("crownedAt"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type SubjectMasteryCrown = typeof subjectMasteryCrowns.$inferSelect;
// ─── Question Quality Ratings ─────────────────────────────────────────────────
export const questionQualityRatings = mysqlTable("question_quality_ratings", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  questionId: int("questionId").notNull(),
  rating: mysqlEnum("rating", ["up", "down"]).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type QuestionQualityRating = typeof questionQualityRatings.$inferSelect;
// ─── Community Question Submissions ──────────────────────────────────────────
export const communityQuestions = mysqlTable("community_questions", {
  id: int("id").autoincrement().primaryKey(),
  submittedBy: int("submittedBy").notNull(),
  topicId: int("topicId").notNull(),
  question: text("question").notNull(),
  optionA: text("optionA").notNull(),
  optionB: text("optionB").notNull(),
  optionC: text("optionC").notNull(),
  optionD: text("optionD").notNull(),
  correctOption: mysqlEnum("correctOption", ["A", "B", "C", "D"]).notNull(),
  explanation: text("explanation"),
  upvotes: int("upvotes").default(0).notNull(),
  downvotes: int("downvotes").default(0).notNull(),
  status: mysqlEnum("status", ["pending", "approved", "rejected"]).default("pending").notNull(),
  promotedToOfficial: boolean("promotedToOfficial").default(false).notNull(),
  promotedAt: timestamp("promotedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type CommunityQuestion = typeof communityQuestions.$inferSelect;
export const communityQuestionVotes = mysqlTable("community_question_votes", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  questionId: int("questionId").notNull(),
  vote: mysqlEnum("vote", ["up", "down"]).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type CommunityQuestionVote = typeof communityQuestionVotes.$inferSelect;
// ─── Personal Best per Topic ──────────────────────────────────────────────────
// Already tracked in userTopicProgress.bestScore — no new table needed.
// ─── Spin-the-Wheel Attempts ─────────────────────────────────────────────────
export const spinWheelAttempts = mysqlTable("spin_wheel_attempts", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  topicId: int("topicId").notNull(),
  attemptDate: varchar("attemptDate", { length: 10 }).notNull(), // YYYY-MM-DD
  score: int("score").default(0).notNull(),
  total: int("total").default(5).notNull(),
  xpEarned: int("xpEarned").default(0).notNull(),
  completedAt: timestamp("completedAt").defaultNow().notNull(),
});
export type SpinWheelAttempt = typeof spinWheelAttempts.$inferSelect;
// ─── Async Battle Mode ────────────────────────────────────────────────────────
// Extends battleRooms with async deadline; existing battleRooms.expiresAt is repurposed.
// Add asyncDeadline column to battleRooms via migration.
// ─── Monthly Wrapped ─────────────────────────────────────────────────────────
// Cached monthly report cards (generated on demand or monthly cron)
export const monthlyWrapped = mysqlTable("monthly_wrapped", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  month: varchar("month", { length: 7 }).notNull(), // YYYY-MM
  totalQuestions: int("totalQuestions").default(0).notNull(),
  totalFlashcards: int("totalFlashcards").default(0).notNull(),
  totalXpEarned: int("totalXpEarned").default(0).notNull(),
  totalBattles: int("totalBattles").default(0).notNull(),
  battlesWon: int("battlesWon").default(0).notNull(),
  badgesEarned: int("badgesEarned").default(0).notNull(),
  longestStreak: int("longestStreak").default(0).notNull(),
  subjectAccuracy: json("subjectAccuracy").$type<Record<string, number>>(),
  topSubject: varchar("topSubject", { length: 128 }),
  generatedAt: timestamp("generatedAt").defaultNow().notNull(),
});
export type MonthlyWrapped = typeof monthlyWrapped.$inferSelect;

// ─── Shared Flashcard Decks ───────────────────────────────────────────────────
export const sharedDecks = mysqlTable("shared_decks", {
  id: int("id").autoincrement().primaryKey(),
  topicId: int("topicId"),          // null for custom-deck shares
  customDeckId: int("customDeckId"), // null for topic-based shares
  creatorId: int("creatorId").notNull(),
  shareToken: varchar("shareToken", { length: 32 }).notNull().unique(),
  title: varchar("title", { length: 128 }).notNull(),
  description: text("description"),
  cardCount: int("cardCount").default(0).notNull(),
  importCount: int("importCount").default(0).notNull(),
  isPublic: boolean("isPublic").default(false).notNull(),
  cloneCount: int("cloneCount").default(0).notNull(),
  avgRating: float("avgRating"),
  ratingCount: int("ratingCount").default(0).notNull(),
  subjectTag: varchar("subjectTag", { length: 64 }),
  examTag: mysqlEnum("examTag", ["mcat", "step1", "step2", "premed", "other"]),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type SharedDeck = typeof sharedDecks.$inferSelect;

// ─── Deck Ratings ─────────────────────────────────────────────────────────────
export const deckRatings = mysqlTable("deck_ratings", {
  id: int("id").autoincrement().primaryKey(),
  sharedDeckId: int("sharedDeckId").notNull(),
  userId: int("userId").notNull(),
  rating: int("rating").notNull(), // 1–5
  reviewText: text("reviewText"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type DeckRating = typeof deckRatings.$inferSelect;

// ─── Score Prediction Snapshots ───────────────────────────────────────────────
export const scorePredictionSnapshots = mysqlTable("score_prediction_snapshots", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  snapshotDate: varchar("snapshotDate", { length: 10 }).notNull(), // YYYY-MM-DD
  composite: int("composite").notNull(),
  bandLow: int("bandLow").notNull(),
  bandHigh: int("bandHigh").notNull(),
  sectionName: varchar("sectionName", { length: 16 }), // null = composite, "bb"/"cp"/"ps"/"cars" = section drill
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type ScorePredictionSnapshot = typeof scorePredictionSnapshots.$inferSelect;


// ─── Custom Decks ─────────────────────────────────────────────────────────────
export const customDecks = mysqlTable("custom_decks", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 128 }).notNull(),
  description: text("description"),
  examName: varchar("examName", { length: 128 }),  // e.g. "Biochemistry Midterm"
  examDate: varchar("examDate", { length: 10 }),   // YYYY-MM-DD
  clonedFromId: int("clonedFromId"),               // sharedDecks.id if cloned from marketplace
  notes: text("notes"),                            // AI-generated study notes
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type CustomDeck = typeof customDecks.$inferSelect;

export const customDeckCards = mysqlTable("custom_deck_cards", {
  id: int("id").autoincrement().primaryKey(),
  deckId: int("deckId").notNull(),
  front: text("front").notNull(),
  back: text("back").notNull(),
  frontImageUrl: text("frontImageUrl"),
  backImageUrl: text("backImageUrl"),
  cardType: mysqlEnum("cardType", ["basic", "cloze", "matching", "image_occlusion"]).default("basic").notNull(),
  occlusionData: text("occlusionData"),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type CustomDeckCard = typeof customDeckCards.$inferSelect;

// ─── Group Study Challenges (SRS-style) ───────────────────────────────────────
export const groupStudyChallenges = mysqlTable("group_study_challenges", {
  id: int("id").autoincrement().primaryKey(),
  groupId: int("groupId").notNull(),
  createdBy: int("createdBy").notNull(),
  title: varchar("title", { length: 128 }).notNull(),
  description: text("description"),
  targetType: mysqlEnum("targetType", ["cards", "quizzes", "xp"]).default("cards").notNull(),
  targetCount: int("targetCount").default(20).notNull(),
  deadline: timestamp("deadline").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type GroupStudyChallenge = typeof groupStudyChallenges.$inferSelect;

export const groupStudyChallengeProgress = mysqlTable("group_study_challenge_progress", {
  id: int("id").autoincrement().primaryKey(),
  challengeId: int("challengeId").notNull(),
  userId: int("userId").notNull(),
  progress: int("progress").default(0).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type GroupStudyChallengeProgress = typeof groupStudyChallengeProgress.$inferSelect;

// Practice Exam Attempts
export const practiceExamAttempts = mysqlTable("practice_exam_attempts", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  examId: varchar("examId", { length: 32 }).notNull(), // e.g. "exam_1" // e.g. "exam_1"
  status: mysqlEnum("status", ["not_started", "in_progress", "completed"]).default("not_started").notNull(),
  currentSectionIndex: int("currentSectionIndex").default(0).notNull(),
  currentQuestionIndex: int("currentQuestionIndex").default(0).notNull(),
  answers: text("answers").default("{}").notNull(), // JSON: { questionId: "A"|"B"|"C"|"D" }
  flaggedQuestions: text("flaggedQuestions").default("[]").notNull(), // JSON: string[]
  sectionTimeRemaining: text("sectionTimeRemaining").default("[]").notNull(), // JSON: number[] (seconds)
  isPaused: boolean("isPaused").default(false).notNull(),
  pausedAt: timestamp("pausedAt"),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  completedAt: timestamp("completedAt"),
  scoreReport: text("scoreReport"), // JSON: full score report object
  xpAwarded: int("xpAwarded").default(0).notNull(),
  testDayMode: boolean("testDayMode").default(false).notNull(),
  pressureReport: text("pressureReport"), // JSON: { firstHalfAccuracy, secondHalfAccuracy, fatigueDropPct }
}, (t) => ({
  idxUserExam: index("idx_pea_user_exam").on(t.userId, t.examId),
  idxUserStatus: index("idx_pea_user_status").on(t.userId, t.status),
}));
export type PracticeExamAttempt = typeof practiceExamAttempts.$inferSelect;

// ─── Study Plans ──────────────────────────────────────────────────────────────
export const studyPlans = mysqlTable("study_plans", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  examDate: varchar("examDate", { length: 10 }).notNull(), // YYYY-MM-DD
  targetScore: int("targetScore").notNull(),
  diagnosticResults: text("diagnosticResults").default("{}").notNull(), // JSON: { CP: 0.4, CARS: 0.2, BB: 0.6, PS: 0.5 }
  userAvailability: text("userAvailability").default("{}").notNull(), // JSON: { hoursPerDay: 2, days: ["Mon","Wed","Fri"] }
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type StudyPlan = typeof studyPlans.$inferSelect;

// ─── Study Plan Tasks ─────────────────────────────────────────────────────────
export const studyPlanTasks = mysqlTable("study_plan_tasks", {
  id: int("id").autoincrement().primaryKey(),
  planId: int("planId").notNull(),
  scheduledDate: varchar("scheduledDate", { length: 10 }).notNull(), // YYYY-MM-DD
  taskType: mysqlEnum("taskType", ["topic", "practice_exam", "review", "feynman"]).notNull(),
  contentId: varchar("contentId", { length: 64 }).notNull(), // topicId (number as string) or examId (e.g. "exam_1")
  contentLabel: varchar("contentLabel", { length: 128 }), // human-readable label
  status: mysqlEnum("status", ["pending", "in_progress", "completed"]).default("pending").notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => ({
  idxPlanDate: index("idx_spt_plan_date").on(t.planId, t.scheduledDate),
  idxPlanStatus: index("idx_spt_plan_status").on(t.planId, t.status),
}));
export type StudyPlanTask = typeof studyPlanTasks.$inferSelect;

// ─── Content Flags ────────────────────────────────────────────────────────────
export const contentFlags = mysqlTable("content_flags", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  contentType: mysqlEnum("contentType", ["flashcard", "question"]).notNull(),
  contentId: int("contentId").notNull(),
  reason: varchar("reason", { length: 255 }).notNull(),
  status: mysqlEnum("status", ["open", "resolved", "dismissed"]).default("open").notNull(),
  adminNote: text("adminNote"),
  resolvedAt: timestamp("resolvedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => ({
  idxStatus: index("idx_cf_status").on(t.status),
  idxUserContent: index("idx_cf_user_content").on(t.userId, t.contentType, t.contentId),
}));
export type ContentFlag = typeof contentFlags.$inferSelect;

// ─── Referrals ────────────────────────────────────────────────────────────────
export const referrals = mysqlTable("referrals", {
  id: int("id").autoincrement().primaryKey(),
  referrerId: int("referrerId").notNull(),
  refereeId: int("refereeId"),
  code: varchar("code", { length: 16 }).notNull().unique(),
  completedAt: timestamp("completedAt"),
  xpAwarded: boolean("xpAwarded").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type Referral = typeof referrals.$inferSelect;

// ─── XP Shop ──────────────────────────────────────────────────────────────────
export const xpShopItems = mysqlTable("xp_shop_items", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 64 }).notNull(),
  description: text("description"),
  itemType: mysqlEnum("itemType", ["profile_theme", "avatar_frame", "badge_frame", "streak_freeze"]).notNull(),
  cost: int("cost").notNull(),
  value: varchar("value", { length: 128 }).notNull(), // CSS class name or theme key
  previewColor: varchar("previewColor", { length: 32 }),
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type XpShopItem = typeof xpShopItems.$inferSelect;

export const xpShopPurchases = mysqlTable("xp_shop_purchases", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  itemId: int("itemId").notNull(),
  equippedAt: timestamp("equippedAt"),
  purchasedAt: timestamp("purchasedAt").defaultNow().notNull(),
});
export type XpShopPurchase = typeof xpShopPurchases.$inferSelect;

// ─── Study Sessions ───────────────────────────────────────────────────────────
export const studySessions = mysqlTable("study_sessions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  sessionDate: varchar("sessionDate", { length: 10 }).notNull(), // YYYY-MM-DD
  durationMinutes: int("durationMinutes").default(0).notNull(),
  activityType: mysqlEnum("activityType", ["flashcards", "quiz", "practice_exam", "passages", "review"]).notNull(),
  topicId: int("topicId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type StudySession = typeof studySessions.$inferSelect;

// ─── Rest Days ────────────────────────────────────────────────────────────────
export const restDays = mysqlTable("rest_days", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  date: varchar("date", { length: 10 }).notNull(), // YYYY-MM-DD
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type RestDay = typeof restDays.$inferSelect;

// ─── Mental Health Check-Ins ──────────────────────────────────────────────────
export const mentalHealthCheckins = mysqlTable("mental_health_checkins", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  energy: int("energy").notNull(),      // 1-5
  motivation: int("motivation").notNull(), // 1-5
  anxiety: int("anxiety").notNull(),    // 1-5
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type MentalHealthCheckin = typeof mentalHealthCheckins.$inferSelect;

// ─── Study Rooms ──────────────────────────────────────────────────────────────
export const studyRooms = mysqlTable("study_rooms", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 128 }).notNull(),
  hostUserId: int("hostUserId").notNull(),
  status: mysqlEnum("status", ["active", "closed"]).default("active").notNull(),
  pomodoroMinutes: int("pomodoroMinutes").default(25).notNull(),
  breakMinutes: int("breakMinutes").default(5).notNull(),
  currentPhase: mysqlEnum("currentPhase", ["idle", "work", "break"]).default("idle").notNull(),
  pomodoroEndsAt: int("pomodoroEndsAt"), // UTC seconds timestamp (Unix epoch)
  pomodoroRound: int("pomodoroRound").default(0).notNull(),
  inviteCode: varchar("inviteCode", { length: 12 }),
  startedAt: timestamp("startedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type StudyRoom = typeof studyRooms.$inferSelect;

export const studyRoomMembers = mysqlTable("study_room_members", {
  id: int("id").autoincrement().primaryKey(),
  roomId: int("roomId").notNull(),
  userId: int("userId").notNull(),
  xpAtJoin: int("xpAtJoin").default(0).notNull(),
  joinedAt: timestamp("joinedAt").defaultNow().notNull(),
});
export type StudyRoomMember = typeof studyRoomMembers.$inferSelect;

// ─── Feynman Attempts ─────────────────────────────────────────────────────────
export const feynmanAttempts = mysqlTable("feynman_attempts", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  topicId: int("topicId").notNull(),
  response: text("response").notNull(),
  aiScore: int("aiScore"),       // 0-100
  aiFeedback: text("aiFeedback"),
  xpAwarded: int("xpAwarded").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type FeynmanAttempt = typeof feynmanAttempts.$inferSelect;

// ─── Study Plan Templates ─────────────────────────────────────────────────────
export const studyPlanTemplates = mysqlTable("study_plan_templates", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 128 }).notNull(),
  description: text("description"),
  durationWeeks: int("durationWeeks").notNull(),
  createdBy: int("createdBy").notNull(), // admin userId
  isPublished: boolean("isPublished").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type StudyPlanTemplate = typeof studyPlanTemplates.$inferSelect;

export const studyPlanTemplateTasks = mysqlTable("study_plan_template_tasks", {
  id: int("id").autoincrement().primaryKey(),
  templateId: int("templateId").notNull(),
  dayOffset: int("dayOffset").notNull(), // days from plan start
  taskType: mysqlEnum("taskType", ["quiz", "flashcards", "practice_exam", "passages", "review", "feynman", "rest"]).notNull(),
  contentLabel: varchar("contentLabel", { length: 128 }).notNull(),
  topicId: int("topicId"),
  subjectId: int("subjectId"),
  sortOrder: int("sortOrder").default(0).notNull(),
});
export type StudyPlanTemplateTask = typeof studyPlanTemplateTasks.$inferSelect;

// ─── Beta Feedback ────────────────────────────────────────────────────────────
export const betaFeedback = mysqlTable("beta_feedback", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId"),           // null = anonymous (not logged in)
  rating: int("rating").notNull(), // 1-5 stars
  category: varchar("category", { length: 64 }).notNull().default("general"),
  message: text("message").notNull(),
  page: varchar("page", { length: 256 }),  // current URL path when submitted
  status: mysqlEnum("status", ["new", "reviewed", "resolved"]).default("new").notNull(),
  adminNote: text("adminNote"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type BetaFeedback = typeof betaFeedback.$inferSelect;

// ─── Changelog ────────────────────────────────────────────────────────────────
export const changelog = mysqlTable("changelog", {
  id: int("id").autoincrement().primaryKey(),
  title: varchar("title", { length: 256 }).notNull(),
  body: text("body").notNull(),
  type: mysqlEnum("type", ["feature", "improvement", "fix", "announcement"]).default("feature").notNull(),
  publishedAt: timestamp("publishedAt").defaultNow().notNull(),
  createdBy: int("createdBy").notNull(),
});
export type Changelog = typeof changelog.$inferSelect;

export const changelogReads = mysqlTable("changelog_reads", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  lastReadAt: timestamp("lastReadAt").defaultNow().notNull(),
});
export type ChangelogRead = typeof changelogReads.$inferSelect;

// ─── Password Reset Tokens ────────────────────────────────────────────────────
export const passwordResetTokens = mysqlTable("password_reset_tokens", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  token: varchar("token", { length: 128 }).notNull().unique(),
  expiresAt: bigint("expiresAt", { mode: "number" }).notNull(),
  usedAt: bigint("usedAt", { mode: "number" }),
  createdAt: bigint("createdAt", { mode: "number" }).notNull(),
});
export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;
// ─── Deck Quiz Results (per-deck stats for Learn/Quiz/Flashcard modes) ────────
export const deckQuizResults = mysqlTable("deck_quiz_results", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  deckId: int("deckId").notNull(),
  mode: mysqlEnum("mode", ["learn", "flashcards", "quiz", "quiz_exam"]).notNull(),
  totalCards: int("totalCards").notNull(),
  masteredCards: int("masteredCards").notNull(),
  score: int("score"),
  durationSeconds: int("durationSeconds").default(0).notNull(),
  completedAt: bigint("completedAt", { mode: "number" }).notNull(),
});
export type DeckQuizResult = typeof deckQuizResults.$inferSelect;
