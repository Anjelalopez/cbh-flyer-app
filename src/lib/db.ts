// Postgres-backed data layer (replaces the original better-sqlite3 version).
//
// Why: Vercel Functions run on ephemeral, often read-only filesystems, so a
// local SQLite file can't persist between requests (or even within the same
// request on some routes). This module uses `pg` against Vercel's standard
// `DATABASE_URL` env var (populated automatically once a Postgres
// integration, e.g. Neon, is added to the Vercel project).
//
// All call sites now use async query helpers instead of better-sqlite3's
// synchronous `db.prepare(...).get()/.all()/.run()` API.

import { Pool, types, type QueryResultRow } from "pg";

// By default node-postgres parses DATE columns into a JS Date object (at
// local-timezone midnight), which is easy to get wrong across timezones and
// doesn't match what the rest of this app expects (a plain "YYYY-MM-DD"
// string, same as what <input type="date"> uses). Keep DATE columns as the
// raw string Postgres sends instead.
types.setTypeParser(1082 /* date */, (value: string) => value);

declare global {
  // eslint-disable-next-line no-var
  var __cbhPgPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __cbhSchemaReady: Promise<void> | undefined;
}

function getPool(): Pool {
  if (!global.__cbhPgPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error(
        "DATABASE_URL is not set. Add a Postgres integration (e.g. Neon) to this Vercel project, " +
          "or set DATABASE_URL in .env.local for local development."
      );
    }
    global.__cbhPgPool = new Pool({
      connectionString,
      // Most hosted Postgres providers (Neon, Supabase, etc.) require SSL.
      // `sslmode=require` in the connection string already handles this for
      // Neon, but we set it defensively in case a different provider is used.
      ssl: connectionString.includes("sslmode=disable")
        ? false
        : { rejectUnauthorized: false },
    });
  }
  return global.__cbhPgPool;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS admin (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS canva_tokens (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  access_token TEXT NOT NULL,
  refresh_token TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  scope TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS agents (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  label TEXT DEFAULT 'call or text',
  headshot_path TEXT,
  headshot_asset_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS listings (
  id SERIAL PRIMARY KEY,
  agent_id INTEGER REFERENCES agents(id),
  address TEXT NOT NULL,
  new_price TEXT,
  old_price TEXT,
  beds INTEGER,
  baths REAL,
  cars INTEGER,
  feature_highlight TEXT,
  status_banner TEXT DEFAULT 'For Sale',
  bilingual_tagline TEXT,
  open_house_time TEXT,
  language TEXT DEFAULT 'bilingual',
  canva_design_id TEXT,
  canva_export_url TEXT,
  last_generated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS listing_photos (
  id SERIAL PRIMARY KEY,
  listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  slot TEXT NOT NULL, -- main_photo | small_photo_1 | small_photo_2 | small_photo_3
  original_path TEXT NOT NULL,
  cropped_path TEXT,
  crop_x REAL, crop_y REAL, crop_width REAL, crop_height REAL, -- crop box in ORIGINAL image pixels
  auto_cropped INTEGER DEFAULT 1, -- 1 = system auto-crop accepted, 0 = user manually adjusted
  canva_asset_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_listing_photo_slot ON listing_photos(listing_id, slot);

-- Added for agent spotlight flyers, birthday/anniversary/welcome automation.
ALTER TABLE agents ADD COLUMN IF NOT EXISTS birthday DATE;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS hire_date DATE;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS bio TEXT;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS welcome_flyer_done BOOLEAN NOT NULL DEFAULT FALSE;

-- Added for sale-congratulations automation.
ALTER TABLE listings ADD COLUMN IF NOT EXISTS sold_at TIMESTAMPTZ;

-- Recurring company dates (holidays, etc.) that can trigger a company promo flyer.
CREATE TABLE IF NOT EXISTS company_events (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
  day INTEGER NOT NULL CHECK (day BETWEEN 1 AND 31),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Optional link to a pre-made Canva template (e.g. a Coldwell Banker
-- corporate holiday post from CBdesk) to use for this date once the
-- automation is built out. Left blank until that's set up. These change
-- every year (CB puts out a new design each season), so we track when the
-- link was last updated to flag ones that are probably stale.
ALTER TABLE company_events ADD COLUMN IF NOT EXISTS canva_template_url TEXT;
ALTER TABLE company_events ADD COLUMN IF NOT EXISTS canva_template_updated_at TIMESTAMPTZ;

-- A unified library for every flyer in the system, whether it was generated
-- through a Canva template or uploaded by hand. Every flyer -- auto-generated
-- or manually uploaded -- goes through this table so there is one place to
-- review, approve, download (image) and print (PDF) any flyer.
CREATE TABLE IF NOT EXISTS flyers (
  id SERIAL PRIMARY KEY,
  flyer_type TEXT NOT NULL, -- listing | agent_spotlight | company_promo | team_promo | birthday | anniversary | welcome | holiday | sale_congrats | custom
  title TEXT NOT NULL,
  subject_type TEXT, -- agent | listing | company | team (nullable for fully custom uploads)
  subject_id INTEGER, -- agents.id or listings.id, depending on subject_type
  source TEXT NOT NULL DEFAULT 'uploaded', -- 'generated' (via Canva) or 'uploaded' (manual file)
  status TEXT NOT NULL DEFAULT 'approved', -- 'pending_review' or 'approved'
  canva_design_id TEXT,
  image_path TEXT, -- shareable PNG/JPG, for downloading/posting to private groups
  pdf_path TEXT, -- print-quality PDF
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  approved_at TIMESTAMPTZ
);

-- Scheduling / auto-post: lets ANY flyer in the library (generated or
-- uploaded, any flyer_type) be approved ahead of time and posted
-- automatically on a future date, instead of being shared by hand.
-- Not holiday-specific -- a listing flyer, a birthday flyer, a company promo,
-- anything here can be scheduled this way.
ALTER TABLE flyers ADD COLUMN IF NOT EXISTS scheduled_for DATE;
ALTER TABLE flyers ADD COLUMN IF NOT EXISTS auto_post_platforms TEXT[]; -- e.g. {facebook,instagram}
ALTER TABLE flyers ADD COLUMN IF NOT EXISTS posted_at TIMESTAMPTZ;
ALTER TABLE flyers ADD COLUMN IF NOT EXISTS post_result TEXT; -- success note or error message from the last post attempt
`;

// Seeded once, only if the company_events table is empty, so Anjela's own
// edits (including deleting one of these) are never overwritten on restart.
const DEFAULT_COMPANY_EVENTS: Array<[string, number, number]> = [
  ["New Year's Day", 1, 1],
  ["Valentine's Day", 2, 14],
  ["Independence Day", 7, 4],
  ["Veterans Day", 11, 11],
  ["Christmas Eve", 12, 24],
  ["Christmas Day", 12, 25],
  ["New Year's Eve", 12, 31],
];

async function seedDefaultCompanyEvents(): Promise<void> {
  const { rows } = await getPool().query<{ c: string }>("SELECT COUNT(*) as c FROM company_events");
  if (Number(rows[0]?.c ?? 0) > 0) return;
  for (const [name, month, day] of DEFAULT_COMPANY_EVENTS) {
    await getPool().query(
      "INSERT INTO company_events (name, month, day) VALUES ($1, $2, $3)",
      [name, month, day]
    );
  }
}

function ensureSchema(): Promise<void> {
  if (!global.__cbhSchemaReady) {
    global.__cbhSchemaReady = getPool()
      .query(SCHEMA_SQL)
      .then(() => seedDefaultCompanyEvents());
  }
  return global.__cbhSchemaReady;
}

/** Run a query, returning all rows. */
export async function queryAll<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  await ensureSchema();
  const result = await getPool().query<T>(text, params);
  return result.rows;
}

/** Run a query, returning the first row (or undefined). */
export async function queryOne<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<T | undefined> {
  const rows = await queryAll<T>(text, params);
  return rows[0];
}

/** Run a query for its side effects (INSERT/UPDATE/DELETE). Returns rowCount. */
export async function run(
  text: string,
  params: unknown[] = []
): Promise<number> {
  await ensureSchema();
  const result = await getPool().query(text, params);
  return result.rowCount ?? 0;
}

/**
 * Run an INSERT/UPDATE and return the affected row via RETURNING *.
 * Postgres equivalent of better-sqlite3's `lastInsertRowid` pattern.
 */
export async function runReturning<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<T | undefined> {
  await ensureSchema();
  const result = await getPool().query<T>(text, params);
  return result.rows[0];
}
