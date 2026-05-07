const { randomUUID } = require('crypto');

function seedDatabase(db) {
  const patientCount = db.prepare('SELECT COUNT(*) as count FROM patient_summaries').get();
  if (patientCount.count > 0) return;

  const patients = [
    {
      id: randomUUID(),
      fhir_id: 'eD3kR2mL9pQ4nX7vY1tU5sW',
      mrn: 'MRN-2847561',
      full_name: 'James A. Hartwell',
      dob: '1968-03-14',
      gender: 'male',
      phone: '(614) 555-0182',
      email: 'j.hartwell@email.com',
    },
    {
      id: randomUUID(),
      fhir_id: 'eK8bF1jN6wA3cP0hV2rT9yM',
      mrn: 'MRN-3910284',
      full_name: 'Maria Elena Vásquez',
      dob: '1982-07-29',
      gender: 'female',
      phone: '(614) 555-0247',
      email: 'm.vasquez@email.com',
    },
    {
      id: randomUUID(),
      fhir_id: 'eQ5xZ2nG7lB4dJ8mW0kR6pH',
      mrn: 'MRN-4502739',
      full_name: 'Robert Chen',
      dob: '1955-11-02',
      gender: 'male',
      phone: '(614) 555-0319',
      email: 'r.chen@email.com',
    },
  ];

  const insertPatient = db.prepare(
    `INSERT OR IGNORE INTO patient_summaries (id, fhir_id, mrn, full_name, dob, gender, phone, email)
     VALUES (@id, @fhir_id, @mrn, @full_name, @dob, @gender, @phone, @email)`
  );
  for (const p of patients) insertPatient.run(p);

  const now = new Date();
  const future = (daysFromNow, hour = 9, minute = 0) => {
    const d = new Date(now);
    d.setDate(d.getDate() + daysFromNow);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };
  const past = (daysAgo, hour = 14, minute = 30) => {
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };

  const appointments = [
    {
      id: randomUUID(),
      fhir_id: 'appt-001',
      patient_id: 'eD3kR2mL9pQ4nX7vY1tU5sW',
      start_time: future(3, 10, 0),
      end_time: future(3, 10, 30),
      status: 'booked',
      service_type: 'Primary Care Follow-up',
      provider: 'Dr. Sarah Mitchell, MD',
      location: 'OhioHealth Primary Care – Columbus',
    },
    {
      id: randomUUID(),
      fhir_id: 'appt-002',
      patient_id: 'eD3kR2mL9pQ4nX7vY1tU5sW',
      start_time: future(10, 14, 15),
      end_time: future(10, 14, 45),
      status: 'booked',
      service_type: 'Cardiology Consultation',
      provider: 'Dr. Michael Torres, MD',
      location: 'OhioHealth Heart & Vascular – Dublin',
    },
    {
      id: randomUUID(),
      fhir_id: 'appt-003',
      patient_id: 'eD3kR2mL9pQ4nX7vY1tU5sW',
      start_time: future(21, 9, 0),
      end_time: future(21, 9, 20),
      status: 'booked',
      service_type: 'Lab Draw – Lipid Panel',
      provider: 'OhioHealth Lab Services',
      location: 'OhioHealth Westerville Medical Campus',
    },
    {
      id: randomUUID(),
      fhir_id: 'appt-004',
      patient_id: 'eD3kR2mL9pQ4nX7vY1tU5sW',
      start_time: past(14, 11, 0),
      end_time: past(14, 11, 30),
      status: 'fulfilled',
      service_type: 'Annual Physical Exam',
      provider: 'Dr. Sarah Mitchell, MD',
      location: 'OhioHealth Primary Care – Columbus',
    },
    {
      id: randomUUID(),
      fhir_id: 'appt-005',
      patient_id: 'eD3kR2mL9pQ4nX7vY1tU5sW',
      start_time: past(45, 9, 30),
      end_time: past(45, 10, 0),
      status: 'fulfilled',
      service_type: 'Hypertension Management',
      provider: 'Dr. Sarah Mitchell, MD',
      location: 'OhioHealth Primary Care – Columbus',
    },
    {
      id: randomUUID(),
      fhir_id: 'appt-006',
      patient_id: 'eK8bF1jN6wA3cP0hV2rT9yM',
      start_time: future(5, 13, 0),
      end_time: future(5, 13, 30),
      status: 'booked',
      service_type: 'OB/GYN Routine Visit',
      provider: 'Dr. Jennifer Park, MD',
      location: 'OhioHealth Women\'s Health – Polaris',
    },
    {
      id: randomUUID(),
      fhir_id: 'appt-007',
      patient_id: 'eK8bF1jN6wA3cP0hV2rT9yM',
      start_time: future(12, 8, 30),
      end_time: future(12, 9, 0),
      status: 'booked',
      service_type: 'Ultrasound – Abdominal',
      provider: 'OhioHealth Radiology',
      location: 'OhioHealth Imaging – Westerville',
    },
    {
      id: randomUUID(),
      fhir_id: 'appt-008',
      patient_id: 'eQ5xZ2nG7lB4dJ8mW0kR6pH',
      start_time: future(7, 15, 0),
      end_time: future(7, 15, 45),
      status: 'booked',
      service_type: 'Orthopedic Consultation',
      provider: 'Dr. Alan Brooks, MD',
      location: 'OhioHealth Orthopedics – Pickerington',
    },
    {
      id: randomUUID(),
      fhir_id: 'appt-009',
      patient_id: 'eQ5xZ2nG7lB4dJ8mW0kR6pH',
      start_time: past(7, 10, 0),
      end_time: past(7, 10, 30),
      status: 'fulfilled',
      service_type: 'Diabetes Management',
      provider: 'Dr. Priya Nair, MD',
      location: 'OhioHealth Endocrinology – Columbus',
    },
    {
      id: randomUUID(),
      fhir_id: 'appt-010',
      patient_id: 'eD3kR2mL9pQ4nX7vY1tU5sW',
      start_time: past(3, 16, 0),
      end_time: past(3, 16, 30),
      status: 'cancelled',
      service_type: 'Sleep Study Consultation',
      provider: 'Dr. Kevin Walsh, MD',
      location: 'OhioHealth Sleep Center – Gahanna',
    },
  ];

  const insertAppt = db.prepare(
    `INSERT OR IGNORE INTO appointment_items
       (id, fhir_id, patient_id, start_time, end_time, status, service_type, provider, location)
     VALUES (@id, @fhir_id, @patient_id, @start_time, @end_time, @status, @service_type, @provider, @location)`
  );
  for (const a of appointments) insertAppt.run(a);

  // Seed a demo OAuth session pointing at the first patient
  const demoSession = {
    id: 'demo-session-001',
    access_token: 'demo-access-token-sandbox',
    refresh_token: 'demo-refresh-token-sandbox',
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    patient_id: 'eD3kR2mL9pQ4nX7vY1tU5sW',
    environment: 'sandbox',
  };
  db.prepare(
    `INSERT OR IGNORE INTO oauth_sessions (id, access_token, refresh_token, expires_at, patient_id, environment)
     VALUES (@id, @access_token, @refresh_token, @expires_at, @patient_id, @environment)`
  ).run(demoSession);
}

module.exports = { seedDatabase };
