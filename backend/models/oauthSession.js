const { randomUUID } = require('crypto');

function getSession(db, id) {
  return db.prepare('SELECT * FROM oauth_sessions WHERE id = ?').get(id) || null;
}

function createSession(db, { accessToken, refreshToken, expiresAt, patientId, environment }) {
  const id = randomUUID();
  db.prepare(
    `INSERT INTO oauth_sessions (id, access_token, refresh_token, expires_at, patient_id, environment)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, accessToken, refreshToken || null, expiresAt, patientId, environment || 'sandbox');
  return getSession(db, id);
}

function updateSession(db, id, { accessToken, refreshToken, expiresAt }) {
  db.prepare(
    `UPDATE oauth_sessions SET access_token = ?, refresh_token = ?, expires_at = ? WHERE id = ?`
  ).run(accessToken, refreshToken || null, expiresAt, id);
  return getSession(db, id);
}

function deleteSession(db, id) {
  db.prepare('DELETE FROM oauth_sessions WHERE id = ?').run(id);
}

function savePkceState(db, state, codeVerifier, environment) {
  db.prepare(
    `INSERT OR REPLACE INTO pkce_states (state, code_verifier, environment) VALUES (?, ?, ?)`
  ).run(state, codeVerifier, environment || 'sandbox');
}

function getPkceState(db, state) {
  const row = db.prepare('SELECT * FROM pkce_states WHERE state = ?').get(state);
  if (row) db.prepare('DELETE FROM pkce_states WHERE state = ?').run(state);
  return row || null;
}

module.exports = { getSession, createSession, updateSession, deleteSession, savePkceState, getPkceState };
