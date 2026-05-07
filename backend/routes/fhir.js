const express = require('express');
const { getSession } = require('../models/oauthSession');
const { getByFhirId, upsert: upsertPatient } = require('../models/patientSummary');
const { getByPatient, upsert: upsertAppt } = require('../models/appointmentItem');

const router = express.Router();

const FHIR_BASES = {
  sandbox: 'https://fhir.epic.com/interconnect-fhir-oauth/api/FHIR/R4',
  production: process.env.EPIC_PROD_FHIR_BASE || 'https://fhir.epic.com/interconnect-fhir-oauth/api/FHIR/R4',
};

const DEMO_SESSION_ID = 'demo-session-001';

function resolveSession(db, sessionId) {
  const id = sessionId || DEMO_SESSION_ID;
  return getSession(db, id);
}

function extractMrn(patient) {
  const identifiers = patient.identifier || [];
  const mrnId = identifiers.find(
    (i) => i.type?.coding?.some((c) => c.code === 'MR') || i.system?.includes('mrn')
  );
  return mrnId?.value || null;
}

function extractPhone(patient) {
  const telecoms = patient.telecom || [];
  const phone = telecoms.find((t) => t.system === 'phone');
  return phone?.value || null;
}

function extractEmail(patient) {
  const telecoms = patient.telecom || [];
  const email = telecoms.find((t) => t.system === 'email');
  return email?.value || null;
}

function extractName(patient) {
  const names = patient.name || [];
  const official = names.find((n) => n.use === 'official') || names[0];
  if (!official) return 'Unknown';
  const given = (official.given || []).join(' ');
  return `${given} ${official.family || ''}`.trim();
}

function extractServiceType(appt) {
  const st = appt.serviceType?.[0];
  return st?.coding?.[0]?.display || st?.text || 'General Visit';
}

function extractProvider(appt) {
  const participant = (appt.participant || []).find(
    (p) => p.actor?.reference?.startsWith('Practitioner')
  );
  return participant?.actor?.display || null;
}

function extractLocation(appt) {
  const participant = (appt.participant || []).find(
    (p) => p.actor?.reference?.startsWith('Location')
  );
  return participant?.actor?.display || null;
}

// GET /api/patient?sessionId=xxx
router.get('/patient', async (req, res) => {
  try {
    const db = req.app.locals.db;
    const session = resolveSession(db, req.query.sessionId);
    if (!session) return res.status(401).json({ error: 'No active session' });

    // If demo session, return from DB directly
    if (session.id === DEMO_SESSION_ID || session.access_token.startsWith('demo-')) {
      const patient = getByFhirId(db, session.patient_id);
      if (!patient) return res.status(404).json({ error: 'Patient not found' });
      return res.json({ data: patient, source: 'demo' });
    }

    const fhirBase = FHIR_BASES[session.environment] || FHIR_BASES.sandbox;
    const fhirRes = await fetch(`${fhirBase}/Patient/${session.patient_id}`, {
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        Accept: 'application/fhir+json',
      },
    });

    if (!fhirRes.ok) {
      if (fhirRes.status === 401) return res.status(401).json({ error: 'Token expired — please refresh' });
      return res.status(fhirRes.status).json({ error: 'FHIR request failed' });
    }

    const fhirPatient = await fhirRes.json();
    const patientData = {
      fhirId: fhirPatient.id,
      mrn: extractMrn(fhirPatient),
      fullName: extractName(fhirPatient),
      dob: fhirPatient.birthDate || null,
      gender: fhirPatient.gender || null,
      phone: extractPhone(fhirPatient),
      email: extractEmail(fhirPatient),
    };

    const saved = upsertPatient(db, patientData);
    res.json({ data: saved, source: 'fhir' });
  } catch (err) {
    console.error('patient error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/appointments?sessionId=xxx
router.get('/appointments', async (req, res) => {
  try {
    const db = req.app.locals.db;
    const session = resolveSession(db, req.query.sessionId);
    if (!session) return res.status(401).json({ error: 'No active session' });

    if (session.id === DEMO_SESSION_ID || session.access_token.startsWith('demo-')) {
      const appointments = getByPatient(db, session.patient_id);
      return res.json({ data: appointments, source: 'demo' });
    }

    const fhirBase = FHIR_BASES[session.environment] || FHIR_BASES.sandbox;
    const fhirRes = await fetch(
      `${fhirBase}/Appointment?patient=${session.patient_id}&_count=25&_sort=date`,
      {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          Accept: 'application/fhir+json',
        },
      }
    );

    if (!fhirRes.ok) {
      if (fhirRes.status === 401) return res.status(401).json({ error: 'Token expired — please refresh' });
      return res.status(fhirRes.status).json({ error: 'FHIR request failed' });
    }

    const bundle = await fhirRes.json();
    const entries = bundle.entry || [];

    for (const entry of entries) {
      const appt = entry.resource;
      if (!appt?.id) continue;
      upsertAppt(db, {
        fhirId: appt.id,
        patientId: session.patient_id,
        startTime: appt.start,
        endTime: appt.end,
        status: appt.status,
        serviceType: extractServiceType(appt),
        provider: extractProvider(appt),
        location: extractLocation(appt),
      });
    }

    const appointments = getByPatient(db, session.patient_id);
    res.json({ data: appointments, source: 'fhir' });
  } catch (err) {
    console.error('appointments error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
