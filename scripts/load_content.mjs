import { readFileSync } from 'fs';
import { createConnection } from 'mysql2/promise';

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error('DATABASE_URL not set');
  process.exit(1);
}

const conn = await createConnection(DATABASE_URL);

const files = [
  'fc_chunk_1.sql',
  'fc_chunk_2.sql',
  'fc_chunk_3.sql',
  'quiz_chunk_1.sql',
  'quiz_chunk_2.sql',
  'quiz_chunk_3.sql',
];

for (const file of files) {
  const sql = readFileSync(`/home/ubuntu/medpass/scripts/${file}`, 'utf8');
  console.log(`Executing ${file} (${sql.length} chars)...`);
  try {
    const [result] = await conn.query(sql);
    console.log(`  -> ${result.affectedRows} rows affected`);
  } catch (err) {
    console.error(`  ERROR: ${err.message}`);
    process.exit(1);
  }
}

await conn.end();
console.log('Done!');
