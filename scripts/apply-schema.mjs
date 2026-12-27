import nextEnv from '@next/env';
import { neon } from '@neondatabase/serverless';
import { readFile } from 'node:fs/promises';

nextEnv.loadEnvConfig(process.cwd());
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is missing');
const sql = neon(process.env.DATABASE_URL);
const schema = await readFile('db/schema.sql', 'utf8');
try {
  await sql.transaction(schema.split(';').map(s => s.trim()).filter(Boolean).map(s => sql.query(s)));
  console.log('Schema applied successfully.');
} catch (error) {
  console.error('Schema application failed.', { code: error.code ?? error.sourceError?.cause?.code ?? 'unknown' });
  process.exitCode = 1;
}
