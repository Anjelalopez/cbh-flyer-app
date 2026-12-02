import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

const dataDir = path.join(process.cwd(), "data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, "app.db");
const db = new Database(dbPath);
db.pragma("journal_mode = WAL");

db.exec(`
CREATE TABLE IF NOT EXISTS admin (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS canva_tokens (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  access_token TEXT NOT NULL,
  refresh_token TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  scope TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS agents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  label TEXT DEFAULT 'call or text',
  headshot_path TEXT,
  headshot_asset_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS listings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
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
  last_generated_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS listing_photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  listing_id INTEGER NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  slot TEXT NOT NULL, -- main_photo | small_photo_1 | small_photo_2 | small_photo_3
  original_path TEXT NOT NULL,
  cropped_path TEXT,
  crop_x REAL, crop_y REAL, crop_width REAL, crop_height REAL, -- crop box in ORIGINAL image pixels
  auto_cropped INTEGER DEFAULT 1, -- 1 = system auto-crop accepted, 0 = user manually adjusted
  canva_asset_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_listing_photo_slot ON listing_photos(listing_id, slot);
`);

export default db;
