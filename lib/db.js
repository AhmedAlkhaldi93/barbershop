import { neon } from '@neondatabase/serverless';

let sql;
export async function query(text, params = []) {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  sql ||= neon(process.env.DATABASE_URL);
  return sql.query(text, params);
}
