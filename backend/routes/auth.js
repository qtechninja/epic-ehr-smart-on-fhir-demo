const express = require('express');
const crypto = require('crypto');
const { savePkceState, getPkceState, createSession, getSession, updateSession } = require('../models/oauthSession');

const router = express.Router();

const EPIC_ENDPOINTS = {
  sandbox: {
    authUrl: 'https://fhir.epic.com/interconnect-fhir-oauth/oauth2/authorize',
    tokenUrl: 'https://fhir.epic.com/interconnect-fhir-oauth/oauth2/token',
    fhirBase: 'https://fhir.epic.com/interconnect-fhir-oauth/api/FHIR/R4',
  },
  production: {
    authUrl: process.env.EPIC_PROD_AUTH_URL || 'https://fhir.epic.com/interconnect-fhir-oauth/oauth2/authorize',
    tokenUrl: process.env.EPIC_PROD_TOKEN_URL || 'https://fhir.epic.com/interconnect-fhir-oauth/oauth2/token',
    fhirBase: process.env.EPIC_PROD_FHIR_BASE || 'https://fhir.epic.com/interconnect-fhir-oauth/api/FHIR/R4',
  },
};

function base64url(buffer) {
  return buffer.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

function generatePkce() {
  const verifier = base64url(crypto.randomBytes(48));
  const challenge = base64url(crypto.createHash('sha256').update(verifier).digest());
  return { verifier, challenge };
}

// GET /authorize — initiate SMART on FHIR OAuth with PKCE
router.get('/authorize', (req, res) => {
  try {
    const db = req.app.locals.db;
    const environment = req.query.env === 'production' ? 'production' : 'sandbox';
    const clientId = environment === 'production'
      ? (process.env.EPIC_PROD_CLIENT_ID || process.env.EPIC_CLIENT_ID)
      : (process.env.EPIC_SANDBOX_CLIENT_ID || process.env.EPIC_CLIENT_ID || 'e7ad3498-f1f0-4eb3-85bb-f2e883440faf');

    const redirectUri = process.env.REDIRECT_URI || `${req.protocol}://${req.get('host')}/callback`;
    const { verifier, challenge } = generatePkce();
    const state = base64url(crypto.randomBytes(16));

    savePkceState(db, state, verifier, environment);

    const endpoints = EPIC_ENDPOINTS[environment];
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: 'openid fhirUser patient/Patient.read patient/Appointment.read offline_access',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      aud: endpoints.fhirBase,
    });

    res.redirect(`${endpoints.authUrl}?${params}`);
  } catch (err) {
    console.error('authorize error:', err);
    res.status(500).json({ error: 'Failed to initiate authorization' });
  }
});

// GET /callback — exchange code for token
router.get('/callback', async (req, res) => {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  try {
    const db = req.app.locals.db;
    const { code, state, error } = req.query;

    if (error) {
      return res.redirect(`${frontendUrl}?error=${encodeURIComponent(error)}`);
    }
    if (!code || !state) {
      return res.redirect(`${frontendUrl}?error=missing_params`);
    }

    const pkce = getPkceState(db, state);
    if (!pkce) {
      return res.redirect(`${frontendUrl}?error=invalid_state`);
    }

    const environment = pkce.environment || 'sandbox';
    const clientId = environment === 'production'
      ? (process.env.EPIC_PROD_CLIENT_ID || process.env.EPIC_CLIENT_ID)
      : (process.env.EPIC_SANDBOX_CLIENT_ID || process.env.EPIC_CLIENT_ID || 'e7ad3498-f1f0-4eb3-85bb-f2e883440faf');
    const redirectUri = process.env.REDIRECT_URI || `${req.protocol}://${req.get('host')}/callback`;
    const endpoints = EPIC_ENDPOINTS[environment];

    const tokenRes = await fetch(endpoints.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
        client_id: clientId,
        code_verifier: pkce.code_verifier,
      }),
    });

    if (!tokenRes.ok) {
      const errBody = await tokenRes.text();
      console.error('Token exchange failed:', errBody);
      return res.redirect(`${frontendUrl}?error=token_exchange_failed`);
    }

    const tokenData = await tokenRes.json();
    const expiresAt = Math.floor(Date.now() / 1000) + (tokenData.expires_in || 3600);
    const patientId = tokenData.patient || 'unknown';

    const session = createSession(db, {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token || null,
      expiresAt,
      patientId,
      environment,
    });

    res.redirect(`${frontendUrl}?session=${session.id}`);
  } catch (err) {
    console.error('callback error:', err);
    res.redirect(`${frontendUrl}?error=server_error`);
  }
});

// GET /api/session/:id — get session status
router.get('/api/session/:id', (req, res) => {
  try {
    const db = req.app.locals.db;
    const session = getSession(db, req.params.id);
    if (!session) return res.status(404).json({ error: 'Session not found' });
    const isExpired = session.expires_at < Math.floor(Date.now() / 1000);
    res.json({
      data: {
        id: session.id,
        patientId: session.patient_id,
        environment: session.environment,
        expiresAt: session.expires_at,
        isExpired,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/refresh — refresh access token
router.post('/api/refresh', async (req, res) => {
  try {
    const db = req.app.locals.db;
    const { sessionId } = req.body;
    if (!sessionId) return res.status(400).json({ error: 'sessionId required' });

    const session = getSession(db, sessionId);
    if (!session) return res.status(404).json({ error: 'Session not found' });
    if (!session.refresh_token) return res.status(400).json({ error: 'No refresh token available' });

    const environment = session.environment || 'sandbox';
    const clientId = environment === 'production'
      ? (process.env.EPIC_PROD_CLIENT_ID || process.env.EPIC_CLIENT_ID)
      : (process.env.EPIC_SANDBOX_CLIENT_ID || process.env.EPIC_CLIENT_ID || 'e7ad3498-f1f0-4eb3-85bb-f2e883440faf');
    const endpoints = EPIC_ENDPOINTS[environment];

    const tokenRes = await fetch(endpoints.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: session.refresh_token,
        client_id: clientId,
      }),
    });

    if (!tokenRes.ok) {
      const errBody = await tokenRes.text();
      console.error('Refresh failed:', errBody);
      return res.status(401).json({ error: 'Token refresh failed — re-authentication required' });
    }

    const tokenData = await tokenRes.json();
    const expiresAt = Math.floor(Date.now() / 1000) + (tokenData.expires_in || 3600);

    const updated = updateSession(db, sessionId, {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token || session.refresh_token,
      expiresAt,
    });

    res.json({ data: { sessionId, expiresAt: updated.expires_at } });
  } catch (err) {
    console.error('refresh error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
