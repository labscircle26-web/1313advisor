const { Pool } = require("pg");

let pool;

function getPool() {
  if (pool) return pool;
  const connectionString =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.NEON_DATABASE_URL ||
    process.env.POSTGRES_URL_NON_POOLING;

  if (!connectionString) {
    const error = new Error("Neon database connection is not configured.");
    error.code = "DATABASE_NOT_CONFIGURED";
    throw error;
  }

  pool = new Pool({
    connectionString,
    max: 3,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 8000
  });

  pool.on("error", (error) => {
    console.error("Neon pool error:", error.message);
  });

  return pool;
}

let schemaReady;
async function ensureSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      const db = getPool();
      await db.query(
        "CREATE TABLE IF NOT EXISTS lic_premium_reminders (" +
        "id UUID PRIMARY KEY DEFAULT gen_random_uuid()," +
        "customer_name VARCHAR(80) NOT NULL," +
        "phone_e164 VARCHAR(16) NOT NULL," +
        "due_date DATE NOT NULL," +
        "reminder_days SMALLINT NOT NULL CHECK (reminder_days IN (3, 7))," +
        "consent_text TEXT NOT NULL," +
        "consent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()," +
        "unsubscribe_token CHAR(64) NOT NULL UNIQUE," +
        "status VARCHAR(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active','processing','sent','failed'))," +
        "attempt_count SMALLINT NOT NULL DEFAULT 0," +
        "next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW()," +
        "processing_at TIMESTAMPTZ," +
        "sent_at TIMESTAMPTZ," +
        "last_error TEXT," +
        "created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()" +
        ")"
      );
      await db.query("ALTER TABLE lic_premium_reminders ADD COLUMN IF NOT EXISTS request_hash CHAR(64)");
      await db.query(
        "CREATE UNIQUE INDEX IF NOT EXISTS lic_premium_reminders_phone_due_active_idx " +
        "ON lic_premium_reminders (phone_e164, due_date) WHERE status IN ('active','processing')"
      );
      await db.query(
        "CREATE INDEX IF NOT EXISTS lic_premium_reminders_request_hash_idx " +
        "ON lic_premium_reminders (request_hash, created_at)"
      );
      await db.query(
        "CREATE INDEX IF NOT EXISTS lic_premium_reminders_due_idx " +
        "ON lic_premium_reminders (status, due_date, next_attempt_at)"
      );
      await db.query(
        "CREATE INDEX IF NOT EXISTS lic_premium_reminders_phone_idx " +
        "ON lic_premium_reminders (phone_e164, status)"
      );
    })().catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  await schemaReady;
  return getPool();
}

module.exports = { getPool, ensureSchema };
