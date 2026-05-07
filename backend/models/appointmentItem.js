const { randomUUID } = require('crypto');

function getByPatient(db, patientId) {
  return db.prepare(
    'SELECT * FROM appointment_items WHERE patient_id = ? ORDER BY start_time ASC'
  ).all(patientId);
}

function upsert(db, { fhirId, patientId, startTime, endTime, status, serviceType, provider, location }) {
  const existing = db.prepare('SELECT id FROM appointment_items WHERE fhir_id = ?').get(fhirId);
  if (existing) {
    db.prepare(
      `UPDATE appointment_items SET patient_id=?, start_time=?, end_time=?, status=?, service_type=?, provider=?, location=?
       WHERE fhir_id=?`
    ).run(patientId, startTime, endTime, status, serviceType || null, provider || null, location || null, fhirId);
  } else {
    db.prepare(
      `INSERT INTO appointment_items (id, fhir_id, patient_id, start_time, end_time, status, service_type, provider, location)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(randomUUID(), fhirId, patientId, startTime, endTime, status, serviceType || null, provider || null, location || null);
  }
}

module.exports = { getByPatient, upsert };
