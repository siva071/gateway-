const SCHEMA = `
CREATE TABLE IF NOT EXISTS flats (
  id SERIAL PRIMARY KEY,
  number TEXT NOT NULL,
  resident TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE UNIQUE INDEX IF NOT EXISTS flats_active_number ON flats (number) WHERE active;
CREATE TABLE IF NOT EXISTS visits (
  id SERIAL PRIMARY KEY,
  flat_id INTEGER NOT NULL REFERENCES flats(id),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  purpose TEXT NOT NULL,
  photo TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','denied','cancelled')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  in_at TIMESTAMPTZ,
  out_at TIMESTAMPTZ
);
ALTER TABLE visits ADD COLUMN IF NOT EXISTS id_photo TEXT;
ALTER TABLE visits ADD COLUMN IF NOT EXISTS id_taken BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS visits_flat ON visits (flat_id, requested_at DESC);
CREATE INDEX IF NOT EXISTS visits_time ON visits (requested_at DESC);
CREATE INDEX IF NOT EXISTS visits_inside ON visits (phone) WHERE in_at IS NOT NULL AND out_at IS NULL;
ALTER TABLE visits ADD COLUMN IF NOT EXISTS audio TEXT;
ALTER TABLE visits ADD COLUMN IF NOT EXISTS by_pass BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TABLE IF NOT EXISTS passes (
  id SERIAL PRIMARY KEY,
  flat_id INTEGER NOT NULL REFERENCES flats(id),
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  valid_until TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS blocked (phone TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS login_locks (key TEXT PRIMARY KEY, n INTEGER NOT NULL, until TIMESTAMPTZ NOT NULL);
`;

async function connect() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (url) {
    // Same strict certificate check as today, spelled the way pg asks for.
    const strict = url.replace(/sslmode=(require|prefer|verify-ca)\b/, 'sslmode=verify-full');
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({ connectionString: strict, max: 5 });
    // The lock stops two servers starting together from creating the tables at once.
    await pool.query(`SELECT pg_advisory_xact_lock(7321);${SCHEMA}`);
    return pool;
  }
  if (process.env.VERCEL) throw new Error('DATABASE_URL is missing. Connect a PostgreSQL database to this Vercel project.');
  const { PGlite } = await import('@electric-sql/pglite');
  const db = new PGlite('./.data');
  await db.exec(SCHEMA);
  return db;
}

// Kept on globalThis so every route shares one connection.
export async function q(text, params = []) {
  globalThis.__db ??= connect().catch((e) => { globalThis.__db = null; throw e; });
  return (await (await globalThis.__db).query(text, params)).rows;
}

// Photos of ID cards and voice recordings are removed after this many days. The register still says that a card was shown.
export const ID_DAYS = 30;
export async function forgetIds() {
  if (Date.now() - (globalThis.__forgot ?? 0) < 36e5) return;
  globalThis.__forgot = Date.now();
  await q(`UPDATE visits SET id_photo=NULL, audio=NULL WHERE (id_photo IS NOT NULL OR audio IS NOT NULL) AND requested_at < now() - $1::int * interval '1 day'`, [ID_DAYS]);
}

// A request nobody answers within 5 minutes expires.
export const STATUS = `CASE WHEN v.status='pending' AND v.requested_at < now() - interval '5 minutes' THEN 'expired' ELSE v.status END`;
