/**
 * Server-side scheduler for daily jobs:
 * 1. Daily Challenge Seeder — picks 10 random questions for today at midnight
 * 2. Mastery Decay Job — reduces bestScore by 5pts on topics not reviewed in 7+ days
 *
 * Both jobs run once on server start (to catch up if the server was down at midnight)
 * and then again every day at midnight UTC.
 */
import { seedDailyChallenge, runMasteryDecay } from "./db";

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
  console.log("[Scheduler] Started — daily challenge seeder and mastery decay active");
}
