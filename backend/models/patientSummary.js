const { randomUUID } = require('crypto');

function getByFhirId(db, fhirId) {
  return db.prepare('SELECT * FROM patient_summaries WHERE fhir_id = ?').get(fhirId) || null;
}

function getAll(db) {
  return db.prepare('SELECT * FROM patient_summaries').all();
}

function upsert(db, { fhirId, mrn, fullName, dob, gender, phone, email }) {
  const existing = getByFhirId(db, fhirId);
  if (existing) {
    db.prepare(
      `UPDATE patient_summaries SET mrn=?, full_name=?, dob=?, gender=?, phone=?, email=? WHERE fhir_id=?`
    ).run(mrn || null, fullName, dob || null, gender || null, phone || null, email || null, fhirId);
    return getByFhirId(db, fhirId);
  }
  const id = randomUUID();
  db.prepare(
    `INSERT INTO patient_summaries (id, fhir_id, mrn, full_name, dob, gender, phone, email)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, fhirId, mrn || null, fullName, dob || null, gender || null, phone || null, email || null);
  return getByFhirId(db, fhirId);
}

module.exports = { getByFhirId, getAll, upsert };
