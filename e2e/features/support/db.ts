import { readFileSync } from 'node:fs'
import pg from 'pg'

/** すべてのテーブル（Flyway の履歴以外）を空にする */
const TRUNCATE_ALL = `
DO $$
DECLARE t text;
BEGIN
  SELECT string_agg(format('%I.%I', schemaname, tablename), ', ') INTO t
  FROM pg_tables
  WHERE schemaname = 'public' AND tablename <> 'flyway_schema_history';
  EXECUTE 'TRUNCATE ' || t || ' RESTART IDENTITY CASCADE';
END $$;
`

let pool: pg.Pool | null = null
let seedSql: string | null = null

export function connectDb() {
  const seedPath = process.env.SEED_SQL
  if (!process.env.DATABASE_URL || !seedPath) {
    throw new Error('DATABASE_URL と SEED_SQL が必要です。e2e/run.sh から実行してください')
  }
  pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 })
  // pg_dump が出力する psql 専用のコマンド（\restrict など）は取り除く
  seedSql = readFileSync(seedPath, 'utf8')
    .split('\n')
    .filter((line) => !line.startsWith('\\'))
    .join('\n')
}

/** DB をサンプルデータ投入直後の状態に戻す */
export async function resetDb() {
  if (!pool || !seedSql) throw new Error('connectDb() を先に呼んでください')
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(TRUNCATE_ALL)
    await client.query(seedSql)
    await client.query('COMMIT')
  } catch (e) {
    await client.query('ROLLBACK')
    throw e
  } finally {
    // pg_dump の SQL は search_path を書き換えるので、接続を使い回さない
    client.release(true)
  }
}

export async function closeDb() {
  await pool?.end()
}
