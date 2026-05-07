function createTables(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS oauth_sessions (
      id TEXT PRIMARY KEY,
      access_token TEXT NOT NULL,
      refresh_token TEXT,
      expires_at INTEGER NOT NULL,
      patient_id TEXT NOT NULL,
      environment TEXT DEFAULT 'sandbox',
      created_at INTEGER DEFAULT (strftime('%s', 'now'))
    );

    CREATE TABLE IF NOT EXISTS pkce_states (
      state TEXT PRIMARY KEY,
      code_verifier TEXT NOT NULL,
      environment TEXT DEFAULT 'sandbox',
      created_at INTEGER DEFAULT (strftime('%s', 'now'))
    );

    CREATE TABLE IF NOT EXISTS patient_summaries (
      id TEXT PRIMARY KEY,
      fhir_id TEXT NOT NULL UNIQUE,
      mrn TEXT,
      full_name TEXT NOT NULL,
      dob TEXT,
      gender TEXT,
      phone TEXT,
      email TEXT
    );

    CREATE TABLE IF NOT EXISTS appointment_items (
      id TEXT PRIMARY KEY,
      fhir_id TEXT NOT NULL UNIQUE,
      patient_id TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      status TEXT NOT NULL,
      service_type TEXT,
      provider TEXT,
      location TEXT
    );
  `);
}

module.exports = { createTables };
