/**
 * Smart Dedup Seed Runner
 * Re-seeds only the topics that had true duplicates removed.
 */
import mysql from 'mysql2/promise';
import { readFileSync } from 'fs';

const data = JSON.parse(readFileSync('/home/ubuntu/mcat_content_smart_deduped.json', 'utf8'));

// Only topics that had true duplicates removed
const affectedTopics = [30003, 30004, 30021, 30024, 30045, 30046, 60006];

const conn = await mysql.createConnection(process.env.DATABASE_URL);
console.log(`Connected. Re-seeding ${affectedTopics.length} topics with smart dedup...`);

let errors = 0;

for (const topicId of affectedTopics) {
  const topicData = data[String(topicId)];
  if (!topicData) { console.log(`  - Topic ${topicId}: not found, skipping`); continue; }
  const { flashcards, quiz_questions } = topicData;

  try {
    await conn.beginTransaction();
    await conn.execute('DELETE FROM flashcards WHERE topicId = ?', [topicId]);
    await conn.execute('DELETE FROM quiz_questions WHERE topicId = ?', [topicId]);

    if (flashcards.length > 0) {
      for (let i = 0; i < flashcards.length; i += 100) {
        const chunk = flashcards.slice(i, i + 100);
        const ph = chunk.map(() => '(?, ?, ?)').join(', ');
        await conn.execute(
          `INSERT INTO flashcards (topicId, front, back) VALUES ${ph}`,
          chunk.flatMap(fc => [topicId, fc.front, fc.back])
        );
      }
    }

    if (quiz_questions.length > 0) {
      for (let i = 0; i < quiz_questions.length; i += 50) {
        const chunk = quiz_questions.slice(i, i + 50);
        const ph = chunk.map(() => '(?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
        await conn.execute(
          `INSERT INTO quiz_questions (topicId, question, optionA, optionB, optionC, optionD, correctOption, explanation) VALUES ${ph}`,
          chunk.flatMap(q => [topicId, q.question, q.optionA, q.optionB, q.optionC, q.optionD, q.correctOption, q.explanation || ''])
        );
      }
    }

    await conn.commit();
    console.log(`  ✓ Topic ${topicId}: ${flashcards.length} flashcards, ${quiz_questions.length} quiz questions`);
  } catch (err) {
    await conn.rollback();
    console.error(`  ✗ Topic ${topicId} FAILED: ${err.message}`);
    errors++;
  }
}

await conn.end();
console.log(`\n=== DONE === Errors: ${errors}`);
if (errors > 0) process.exit(1);
