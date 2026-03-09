/**
 * Seed leaderboard with realistic bot users
 * 
 * Creates fake users with varied XP, levels, streaks, and weekly XP
 * so the leaderboard looks active and populated.
 */
import mysql from 'mysql2/promise';
import crypto from 'crypto';

const DB_URL = 'mysql://2dUAdF5p4dgfBug.0e1556d3cc7c:AX9m1kV7Iosm6zWG36Bs@gateway04.us-east-1.prod.aws.tidbcloud.com:4000/TrVcrgyjnbatgeADKfCTGR?ssl={"rejectUnauthorized":true}';

// Realistic med student names
const BOT_PROFILES = [
  { name: "Sarah Chen", studyGoal: "step2_prep", streakDays: 127, level: 24 },
  { name: "Marcus Williams", studyGoal: "mcat_prep", streakDays: 89, level: 19 },
  { name: "Priya Patel", studyGoal: "med_student_classes", streakDays: 203, level: 31 },
  { name: "James Rodriguez", studyGoal: "step2_prep", streakDays: 67, level: 16 },
  { name: "Emily Nakamura", studyGoal: "mcat_prep", streakDays: 145, level: 27 },
  { name: "David Kim", studyGoal: "step2_prep", streakDays: 312, level: 42 },
  { name: "Aisha Mohammed", studyGoal: "med_student_classes", streakDays: 56, level: 14 },
  { name: "Ryan O'Brien", studyGoal: "mcat_prep", streakDays: 178, level: 28 },
  { name: "Sofia Gutierrez", studyGoal: "step2_prep", streakDays: 234, level: 35 },
  { name: "Kevin Tran", studyGoal: "premed_classes", streakDays: 45, level: 11 },
  { name: "Rachel Goldstein", studyGoal: "step2_prep", streakDays: 98, level: 21 },
  { name: "Omar Hassan", studyGoal: "mcat_prep", streakDays: 156, level: 26 },
  { name: "Jessica Liu", studyGoal: "med_student_classes", streakDays: 267, level: 38 },
  { name: "Tyler Jackson", studyGoal: "premed_classes", streakDays: 34, level: 9 },
  { name: "Ananya Sharma", studyGoal: "step2_prep", streakDays: 189, level: 30 },
  { name: "Chris Nguyen", studyGoal: "mcat_prep", streakDays: 78, level: 17 },
  { name: "Hannah Miller", studyGoal: "med_student_classes", streakDays: 112, level: 22 },
  { name: "Alex Petrov", studyGoal: "step2_prep", streakDays: 145, level: 25 },
  { name: "Fatima Al-Rashid", studyGoal: "mcat_prep", streakDays: 223, level: 33 },
  { name: "Brandon Lee", studyGoal: "premed_classes", streakDays: 67, level: 15 },
  { name: "Megan Taylor", studyGoal: "step2_prep", streakDays: 289, level: 39 },
  { name: "Raj Kapoor", studyGoal: "med_student_classes", streakDays: 134, level: 23 },
  { name: "Lauren Davis", studyGoal: "mcat_prep", streakDays: 45, level: 12 },
  { name: "Daniel Park", studyGoal: "step2_prep", streakDays: 178, level: 29 },
  { name: "Olivia Martinez", studyGoal: "premed_classes", streakDays: 89, level: 18 },
  { name: "Nathan Wright", studyGoal: "mcat_prep", streakDays: 201, level: 32 },
  { name: "Isabella Rossi", studyGoal: "med_student_classes", streakDays: 156, level: 27 },
  { name: "Jordan Campbell", studyGoal: "step2_prep", streakDays: 245, level: 36 },
  { name: "Zara Ahmed", studyGoal: "mcat_prep", streakDays: 112, level: 20 },
  { name: "Ethan Brooks", studyGoal: "premed_classes", streakDays: 56, level: 13 },
  { name: "Maya Singh", studyGoal: "step2_prep", streakDays: 334, level: 45 },
  { name: "Lucas Fernandez", studyGoal: "med_student_classes", streakDays: 78, level: 16 },
  { name: "Chloe Anderson", studyGoal: "mcat_prep", streakDays: 167, level: 28 },
  { name: "Michael Okafor", studyGoal: "step2_prep", streakDays: 123, level: 22 },
  { name: "Emma Thompson", studyGoal: "premed_classes", streakDays: 98, level: 19 },
  { name: "Jason Huang", studyGoal: "mcat_prep", streakDays: 256, level: 37 },
  { name: "Samantha Reed", studyGoal: "med_student_classes", streakDays: 189, level: 30 },
  { name: "Andrew Kim", studyGoal: "step2_prep", streakDays: 145, level: 25 },
  { name: "Nina Volkov", studyGoal: "mcat_prep", streakDays: 67, level: 14 },
  { name: "Patrick Murphy", studyGoal: "premed_classes", streakDays: 34, level: 8 },
];

async function main() {
  const conn = await mysql.createConnection(DB_URL);
  console.log('Connected to database');
  
  // Check how many bot users already exist
  const [existing] = await conn.query("SELECT COUNT(*) as cnt FROM users WHERE email LIKE 'bot_%@medola.app'");
  if (existing[0].cnt > 0) {
    console.log(`Found ${existing[0].cnt} existing bot users. Deleting them first...`);
    await conn.query("DELETE FROM users WHERE email LIKE 'bot_%@medola.app'");
    console.log('Deleted old bots');
  }
  
  const now = new Date();
  let inserted = 0;
  
  for (const bot of BOT_PROFILES) {
    const openId = `bot_${crypto.randomUUID()}`;
    const email = `bot_${bot.name.toLowerCase().replace(/[^a-z]/g, '')}@medola.app`;
    
    // Calculate XP from level (200 XP per level)
    const baseXp = bot.level * 200;
    const xpVariation = Math.floor(Math.random() * 180);
    const totalXp = baseXp + xpVariation;
    
    // Weekly XP: active users do 50-500 XP per week
    const weeklyXp = Math.floor(Math.random() * 450) + 50;
    
    // Last studied: within the last 0-3 days for active users
    const daysAgo = Math.floor(Math.random() * 3);
    const lastStudied = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000);
    
    // Last active: within the last 0-24 hours
    const hoursAgo = Math.floor(Math.random() * 24);
    const lastActive = new Date(now.getTime() - hoursAgo * 60 * 60 * 1000);
    
    // Combo count: 0-15
    const comboCount = Math.floor(Math.random() * 16);
    
    await conn.query(
      `INSERT INTO users (openId, name, email, xp, level, streakDays, weeklyXp, lastStudiedAt, lastActiveAt, comboCount, studyGoal, onboardingCompleted, tourSeen) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, true, true)`,
      [
        openId,
        bot.name,
        email,
        totalXp,
        bot.level,
        bot.streakDays,
        weeklyXp,
        lastStudied,
        lastActive,
        comboCount,
        bot.studyGoal,
      ]
    );
    inserted++;
  }
  
  // Verify leaderboard
  const [topAll] = await conn.query('SELECT name, xp, level, streakDays FROM users ORDER BY xp DESC LIMIT 10');
  const [topWeekly] = await conn.query('SELECT name, weeklyXp, level, streakDays FROM users ORDER BY weeklyXp DESC LIMIT 10');
  
  console.log(`\nInserted ${inserted} bot users`);
  console.log('\nAll-Time Leaderboard (Top 10):');
  topAll.forEach((u, i) => console.log(`  ${i+1}. ${u.name} - ${u.xp} XP (Level ${u.level}, ${u.streakDays}-day streak)`));
  console.log('\nWeekly Leaderboard (Top 10):');
  topWeekly.forEach((u, i) => console.log(`  ${i+1}. ${u.name} - ${u.weeklyXp} weekly XP (Level ${u.level})`));
  
  await conn.end();
}

main().catch(err => {
  console.error('FATAL:', err);
  process.exit(1);
});
