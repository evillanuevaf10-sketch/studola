import { createConnection } from 'mysql2/promise';
import { readFileSync } from 'fs';

const data = JSON.parse(readFileSync('/home/ubuntu/medpass/scripts/weeks7_8_parsed.json', 'utf8'));

// Map topic names to subject IDs
const SUBJECT_MAP = {
  "Physics - Light and Sound":                                        5, // Physics
  "Organic Chemistry - Separations and Purifications":               4, // Organic Chemistry
  "Social Inequality":                                                6, // Psychology & Sociology
  "General Chemistry - Atoms, Nuclear Decay, and Electronic Structure": 3, // General Chemistry
  "General Chemistry - Chemical Thermodynamics and Kinetics":        3, // General Chemistry
  "CARS - Advanced Strategy and Timed Practice":                     7, // CARS
  "MCAT Weeks 1-7 Cross-Topic Integration Review":                   1, // Biology (cross-topic)
};

// Slug generator
const toSlug = (name) => name.toLowerCase()
  .replace(/[^a-z0-9\s-]/g, '')
  .replace(/\s+/g, '-')
  .replace(/-+/g, '-')
  .trim();

const conn = await createConnection(process.env.DATABASE_URL);

// Delete existing weeks 7-8 topics to avoid duplicates
const topicNames = Object.keys(data);
for (const name of topicNames) {
  const slug = toSlug(name);
  const [existing] = await conn.query('SELECT id FROM topics WHERE slug = ?', [slug]);
  if (existing.length > 0) {
    const topicId = existing[0].id;
    await conn.query('DELETE FROM flashcards WHERE topicId = ?', [topicId]);
    await conn.query('DELETE FROM quiz_questions WHERE topicId = ?', [topicId]);
    await conn.query('DELETE FROM topics WHERE id = ?', [topicId]);
    console.log(`Deleted existing topic: ${name}`);
  }
}

// Insert topics and content
for (const [name, content] of Object.entries(data)) {
  const subjectId = SUBJECT_MAP[name];
  if (!subjectId) {
    console.warn(`No subject mapping for: ${name}`);
    continue;
  }
  const slug = toSlug(name);

  // Insert topic
  const [result] = await conn.query(
    'INSERT INTO topics (subjectId, name, slug, description, sortOrder) VALUES (?, ?, ?, ?, ?)',
    [subjectId, name, slug, `${name} — MCAT Weeks 7-8`, 99]
  );
  const topicId = result.insertId;
  console.log(`Created topic: ${name} (id=${topicId}, subject=${subjectId})`);

  // Insert flashcards in batches of 50
  const cards = content.flashcards;
  for (let i = 0; i < cards.length; i += 50) {
    const batch = cards.slice(i, i + 50);
    if (batch.length === 0) continue;
    const values = batch.map((c, idx) => [topicId, c.front, c.back, i + idx + 1]);
    await conn.query(
      'INSERT INTO flashcards (topicId, front, back, sortOrder) VALUES ?',
      [values]
    );
  }
  console.log(`  Loaded ${cards.length} flashcards`);

  // Insert quiz questions in batches of 50
  const questions = content.quiz;
  for (let i = 0; i < questions.length; i += 50) {
    const batch = questions.slice(i, i + 50);
    if (batch.length === 0) continue;
    const values = batch.map((q, idx) => [
      topicId,
      q.question,
      q.optionA,
      q.optionB,
      q.optionC,
      q.optionD,
      q.correctOption,
      q.explanation,
      i + idx + 1
    ]);
    await conn.query(
      'INSERT INTO quiz_questions (topicId, question, optionA, optionB, optionC, optionD, correctOption, explanation, sortOrder) VALUES ?',
      [values]
    );
  }
  console.log(`  Loaded ${questions.length} quiz questions`);
}

// Summary
const [fcCount] = await conn.query('SELECT COUNT(*) as cnt FROM flashcards');
const [qqCount] = await conn.query('SELECT COUNT(*) as cnt FROM quiz_questions');
const [tCount] = await conn.query('SELECT COUNT(*) as cnt FROM topics');
console.log(`\nDatabase totals:`);
console.log(`  Topics: ${tCount[0].cnt}`);
console.log(`  Flashcards: ${fcCount[0].cnt}`);
console.log(`  Quiz questions: ${qqCount[0].cnt}`);

await conn.end();
console.log('\nDone!');
