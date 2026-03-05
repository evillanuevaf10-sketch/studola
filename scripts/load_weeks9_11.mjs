import { createConnection } from 'mysql2/promise';
import { readFileSync } from 'fs';

const data = JSON.parse(readFileSync('/home/ubuntu/medpass/scripts/weeks9_11_data.json', 'utf8'));
const conn = await createConnection(process.env.DATABASE_URL);

// Get existing topic names to avoid duplicates
const [existingTopics] = await conn.query('SELECT name FROM topics');
const existingNames = new Set(existingTopics.map(r => r.name));

// Get max sortOrder per subject
const [sortOrders] = await conn.query('SELECT subjectId, MAX(sortOrder) as maxSort FROM topics GROUP BY subjectId');
const sortMap = {};
for (const row of sortOrders) {
  sortMap[row.subjectId] = (row.maxSort || 0);
}

let totalFC = 0, totalQ = 0;

for (const [topicName, topicData] of Object.entries(data)) {
  const { subject_id, flashcards, quiz } = topicData;
  
  // Skip if topic already exists
  if (existingNames.has(topicName)) {
    console.log(`Skipping existing topic: ${topicName}`);
    continue;
  }
  
  // Insert topic
  sortMap[subject_id] = (sortMap[subject_id] || 0) + 1;
  // Generate a slug from the topic name
  const slug = topicName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const [topicResult] = await conn.query(
    'INSERT INTO topics (name, description, subjectId, sortOrder, slug) VALUES (?, ?, ?, ?, ?)',
    [topicName, `MCAT study material: ${topicName}`, subject_id, sortMap[subject_id], slug]
  );
  const topicId = topicResult.insertId;
  console.log(`Created topic: ${topicName} (id=${topicId}, subject_id=${subject_id})`);
  
  // Insert flashcards in batches of 50
  if (flashcards.length > 0) {
    for (let i = 0; i < flashcards.length; i += 50) {
      const batch = flashcards.slice(i, i + 50);
      const values = batch.map((fc, idx) => [topicId, fc.front, fc.back, i + idx + 1]);
      await conn.query(
        'INSERT INTO flashcards (topicId, front, back, sortOrder) VALUES ?',
        [values]
      );
    }
    totalFC += flashcards.length;
    console.log(`  Inserted ${flashcards.length} flashcards`);
  }
  
  // Insert quiz questions in batches of 50
  if (quiz.length > 0) {
    for (let i = 0; i < quiz.length; i += 50) {
      const batch = quiz.slice(i, i + 50);
      const values = batch.map((q, idx) => [
        topicId,
        q.question,
        q.optionA,
        q.optionB,
        q.optionC,
        q.optionD,
        q.correctOption,
        q.explanation || '',
        i + idx + 1
      ]);
      await conn.query(
        'INSERT INTO quiz_questions (topicId, question, optionA, optionB, optionC, optionD, correctOption, explanation, sortOrder) VALUES ?',
        [values]
      );
    }
    totalQ += quiz.length;
    console.log(`  Inserted ${quiz.length} quiz questions`);
  }
}

// Final counts
const [[{ fc_count }]] = await conn.query('SELECT COUNT(*) as fc_count FROM flashcards');
const [[{ q_count }]] = await conn.query('SELECT COUNT(*) as q_count FROM quiz_questions');
const [[{ t_count }]] = await conn.query('SELECT COUNT(*) as t_count FROM topics');

console.log(`\nDone! Added ${totalFC} FC + ${totalQ} Q`);
console.log(`Database totals: ${t_count} topics, ${fc_count} flashcards, ${q_count} quiz questions`);

await conn.end();
