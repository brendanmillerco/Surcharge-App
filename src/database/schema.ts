import Database, { Database as DatabaseType } from 'better-sqlite3';
import path from 'path';

const dbPath = process.env.DB_PATH || path.join(__dirname, '../../data/surcharge.db');
const db: DatabaseType = new Database(dbPath);

// Enable foreign keys
db.pragma('foreign_keys = ON');

// Create tables
db.exec(`
  -- Merchants table
  CREATE TABLE IF NOT EXISTS merchants (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    business_name TEXT NOT NULL,
    country TEXT NOT NULL DEFAULT 'US',
    jurisdiction TEXT NOT NULL,
    mdr_pct REAL NOT NULL,
    surcharge_pct REAL,
    surcharge_enabled INTEGER DEFAULT 0,
    accepted_brands TEXT NOT NULL DEFAULT '["VISA","MASTERCARD"]',
    amex_override INTEGER DEFAULT 0,
    discover_override INTEGER DEFAULT 0,
    api_key TEXT UNIQUE,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  -- Transactions table for tracking
  CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    merchant_id TEXT NOT NULL,
    transaction_date TEXT DEFAULT CURRENT_TIMESTAMP,
    base_amount REAL NOT NULL,
    surcharge_amount REAL NOT NULL,
    total_amount REAL NOT NULL,
    surcharge_pct REAL NOT NULL,
    card_brand TEXT NOT NULL,
    card_type TEXT NOT NULL,
    is_ecommerce INTEGER DEFAULT 0,
    was_allowed INTEGER DEFAULT 1,
    block_reason TEXT,
    FOREIGN KEY (merchant_id) REFERENCES merchants(id)
  );

  -- Compliance events table
  CREATE TABLE IF NOT EXISTS compliance_events (
    id TEXT PRIMARY KEY,
    merchant_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    event_date TEXT DEFAULT CURRENT_TIMESTAMP,
    details TEXT,
    resolved INTEGER DEFAULT 0,
    resolved_at TEXT,
    FOREIGN KEY (merchant_id) REFERENCES merchants(id)
  );

  -- Create indexes
  CREATE INDEX IF NOT EXISTS idx_transactions_merchant ON transactions(merchant_id);
  CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(transaction_date);
  CREATE INDEX IF NOT EXISTS idx_compliance_merchant ON compliance_events(merchant_id);
  CREATE INDEX IF NOT EXISTS idx_merchants_api_key ON merchants(api_key);
`);

export default db;
