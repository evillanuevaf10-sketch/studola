/**
 * Server-side scheduler for daily jobs:
 * 1. Daily Challenge Seeder — picks 10 random questions for today at midnight
 * 2. Mastery Decay Job — reduces bestScore by 5pts on topics not reviewed in 7+ days
 *
 * Both jobs run once on server start (to catch up if the server was down at midnight)
 * and then again every day at midnight UTC.
 */
import { seedDailyChallenge, runMasteryDecay, getAllOptedInUsers, generateWeeklyDigestForUser, getScorePrediction, getExamDate } from "./db";
import { notifyOwner } from "./_core/notification";

async function runDailySeed() {
  try {
    const result = await seedDailyChallenge();
    if (result) {
      console.log(`[Scheduler] Daily challenge seeded: "${result.topicName}" (${result.questionIds.length} questions)`);
    } else {
      console.log("[Scheduler] Daily challenge seed skipped (no topics with enough questions, or already seeded)");
    }
  } catch (err) {
    console.error("[Scheduler] Daily challenge seed failed:", err);
  }
}

async function runDecay() {
  try {
    const result = await runMasteryDecay();
    if (result.topicsDecayed > 0) {
      console.log(`[Scheduler] Mastery decay: ${result.topicsDecayed} topics decayed across ${result.usersAffected} users`);
    } else {
      console.log("[Scheduler] Mastery decay: nothing to decay today (already ran or no stale topics)");
    }
  } catch (err) {
    console.error("[Scheduler] Mastery decay failed:", err);
  }
}

function msUntilMidnightUTC(): number {
  const now = new Date();
  const midnight = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0));
  return midnight.getTime() - now.getTime();
}

/**
 * Returns ms until next Sunday 8:00 AM UTC.
 * Used to schedule the weekly digest.
 */
function msUntilSundayMorningUTC(): number {
  const now = new Date();
  const day = now.getUTCDay(); // 0=Sun, 1=Mon, ...
  const daysUntilSunday = day === 0 ? (now.getUTCHours() < 8 ? 0 : 7) : (7 - day);
  const nextSunday = new Date(Date.UTC(
    now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysUntilSunday, 8, 0, 0
  ));
  return nextSunday.getTime() - now.getTime();
}

async function runWeeklyDigest() {
  try {
    const users = await getAllOptedInUsers();
    if (users.length === 0) {
      console.log("[Scheduler] Weekly digest: no opted-in users");
      return;
    }
    let sent = 0;
    for (const user of users) {
      try {
        const digest = await generateWeeklyDigestForUser(user.id);
        if (!digest) continue;
        // Enrich with score prediction
        const examDate = await getExamDate(user.id);
        const prediction = await getScorePrediction(user.id, examDate);
        const streakNote = digest.streakDays > 0
          ? `\n🔥 Current streak: ${digest.streakDays} day${digest.streakDays !== 1 ? "s" : ""}`
          : "";
        const dueNote = digest.dueCount > 0
          ? `\n🧠 ${digest.dueCount} flashcard${digest.dueCount !== 1 ? "s" : ""} due for review — don't let your streak slip!`
          : "\n✅ No flashcards due — you're all caught up!";
        const weakNote = digest.weakTopics.length > 0
          ? `\n📉 Top 3 weak areas: ${digest.weakTopics.map((t: { topicName: string }) => t.topicName).join(", ")}`
          : "";
        const scoreNote = prediction?.hasEnoughData
          ? `\n🎯 Projected MCAT range: ${prediction.bandLow}–${prediction.bandHigh} (composite ~${prediction.composite})`
          : "";
        const examNote = examDate ? `\n📅 Days until exam: ${Math.max(0, Math.ceil((new Date(examDate).getTime() - Date.now()) / 86400000))}` : "";
        const content = [
          `Hi ${digest.name}! Here's your MedPass weekly recap:`,
          ``,
          `📊 This week:`,
          `  • XP earned: ${digest.weeklyXp}`,
          `  • Quizzes taken: ${digest.totalQuizzes}${digest.totalQuizzes > 0 ? ` (avg score: ${digest.avgScore}%)` : ""}`,
          `  • Flashcards reviewed: ${digest.totalFlashcards}`,
          `  • Badges earned: ${digest.badgesEarned}`,
          `  • Level: ${digest.level}`,
          streakNote,
          dueNote,
          weakNote,
          scoreNote,
          examNote,
          ``,
          `Keep up the momentum — every card counts! 💪`,
        ].filter(Boolean).join("\n");
        await notifyOwner({ title: `📬 Weekly Recap for ${user.name ?? "Student"}`, content });
        sent++;
      } catch (err) {
        console.error(`[Scheduler] Weekly digest failed for user ${user.id}:`, err);
      }
    }
    console.log(`[Scheduler] Weekly digest sent to ${sent}/${users.length} users`);
  } catch (err) {
    console.error("[Scheduler] Weekly digest job failed:", err);
  }
}

function scheduleDailyAt(fn: () => Promise<void>) {
  const delay = msUntilMidnightUTC();
  setTimeout(() => {
    fn();
    // Then repeat every 24 hours
    setInterval(fn, 24 * 60 * 60 * 1000);
  }, delay);
}

export function startScheduler() {
  // Run immediately on startup (idempotent — won't re-seed or re-decay if already done today)
  runDailySeed();
  runDecay();
  // Schedule for every midnight UTC
  scheduleDailyAt(async () => {
    await runDailySeed();
    await runDecay();
  });
  // Weekly digest — every Sunday 8:00 AM UTC
  const weeklyDelay = msUntilSundayMorningUTC();
  setTimeout(() => {
    runWeeklyDigest();
    setInterval(runWeeklyDigest, 7 * 24 * 60 * 60 * 1000);
  }, weeklyDelay);
  const daysUntil = Math.round(weeklyDelay / (1000 * 60 * 60 * 24));
  console.log(`[Scheduler] Started — daily challenge seeder, mastery decay, and weekly digest (next Sunday in ~${daysUntil}d) active`);
}
