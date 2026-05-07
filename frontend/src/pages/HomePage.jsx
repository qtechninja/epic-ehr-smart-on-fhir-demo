import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Activity, User, Calendar, Shield, RefreshCw, LogIn,
  Clock, MapPin, Stethoscope, ChevronRight, AlertCircle,
  CheckCircle, XCircle, Info,
} from 'lucide-react';
import { api } from '../lib/api';
import Layout from '../components/Layout';
import { Badge } from '../components/ui/Badge';
import { LoadingSpinner, SkeletonCard, PageLoader } from '../components/ui/Loading';
import { EmptyState } from '../components/ui/EmptyState';
import { ToastProvider, useToast } from '../components/ui/Toast';

// ─── helpers ──────────────────────────────────────────────────────────────────

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

function formatDateTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: 'numeric', minute: '2-digit',
  });
}

function age(dob) {
  if (!dob) return null;
  const diff = Date.now() - new Date(dob).getTime();
  return Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
}

function tokenExpiresIn(expiresAt) {
  if (!expiresAt) return null;
  const secs = expiresAt - Math.floor(Date.now() / 1000);
  if (secs <= 0) return 'Expired';
  if (secs < 60) return `${secs}s`;
  if (secs < 3600) return `${Math.floor(secs / 60)}m`;
  return `${Math.floor(secs / 3600)}h ${Math.floor((secs % 3600) / 60)}m`;
}

const SESSION_KEY = 'fhir_session_id';

// ─── inner dashboard (uses toast) ──────────────────────────────────────────────

function Dashboard() {
  const toast = useToast();

  const [environment, setEnvironment] = useState('sandbox');
  const [sessionId, setSessionId] = useState(() => localStorage.getItem(SESSION_KEY) || null);
  const [sessionInfo, setSessionInfo] = useState(null);

  const [patient, setPatient] = useState(null);
  const [patientLoading, setPatientLoading] = useState(false);
  const [patientError, setPatientError] = useState(null);

  const [appointments, setAppointments] = useState(null);
  const [apptLoading, setApptLoading] = useState(false);
  const [apptError, setApptError] = useState(null);

  const [refreshing, setRefreshing] = useState(false);
  const [launching, setLaunching] = useState(false);

  const refreshTimerRef = useRef(null);

  // On mount: check URL params for session or error from callback
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const cbSession = params.get('session');
    const cbError = params.get('error');
    if (cbSession) {
      localStorage.setItem(SESSION_KEY, cbSession);
      setSessionId(cbSession);
      window.history.replaceState({}, '', '/');
    } else if (cbError) {
      toast(`Authorization failed: ${cbError.replace(/_/g, ' ')}`, 'error');
      window.history.replaceState({}, '', '/');
    }
  }, []);

  // Load session info whenever sessionId changes
  useEffect(() => {
    if (!sessionId) return;
    api.get(`/session/${sessionId}`)
      .then((r) => {
        setSessionInfo(r.data);
        if (r.data.environment) setEnvironment(r.data.environment);
      })
      .catch(() => {
        localStorage.removeItem(SESSION_KEY);
        setSessionId(null);
      });
  }, [sessionId]);

  const fetchPatient = useCallback(() => {
    setPatientLoading(true);
    setPatientError(null);
    const qs = sessionId ? `?sessionId=${sessionId}` : '';
    api.get(`/patient${qs}`)
      .then((r) => setPatient(r.data))
      .catch((e) => setPatientError(e.message))
      .finally(() => setPatientLoading(false));
  }, [sessionId]);

  const fetchAppointments = useCallback(() => {
    setApptLoading(true);
    setApptError(null);
    const qs = sessionId ? `?sessionId=${sessionId}` : '';
    api.get(`/appointments${qs}`)
      .then((r) => setAppointments(r.data))
      .catch((e) => setApptError(e.message))
      .finally(() => setApptLoading(false));
  }, [sessionId]);

  // Auto-load data on mount / session change
  useEffect(() => {
    fetchPatient();
    fetchAppointments();
  }, [fetchPatient, fetchAppointments]);

  // Auto-refresh token before expiry
  useEffect(() => {
    if (!sessionInfo || !sessionId) return;
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    const secsLeft = sessionInfo.expiresAt - Math.floor(Date.now() / 1000);
    const refreshIn = Math.max((secsLeft - 120) * 1000, 5000); // 2 min before expiry
    refreshTimerRef.current = setTimeout(() => silentRefresh(), refreshIn);
    return () => clearTimeout(refreshTimerRef.current);
  }, [sessionInfo]);

  async function silentRefresh() {
    if (!sessionId) return;
    try {
      const r = await api.post('/refresh', { sessionId });
      setSessionInfo((prev) => ({ ...prev, expiresAt: r.data.expiresAt, isExpired: false }));
      toast('Access token refreshed silently');
    } catch {
      // silent fail — user will see expired badge
    }
  }

  async function handleManualRefresh() {
    if (!sessionId || refreshing) return;
    setRefreshing(true);
    try {
      const r = await api.post('/refresh', { sessionId });
      setSessionInfo((prev) => ({ ...prev, expiresAt: r.data.expiresAt, isExpired: false }));
      toast('Token refreshed successfully');
      fetchPatient();
      fetchAppointments();
    } catch (e) {
      toast(e.message || 'Token refresh failed', 'error');
    } finally {
      setRefreshing(false);
    }
  }

  function handleLaunch() {
    setLaunching(true);
    window.location.href = `/authorize?env=${environment}`;
  }

  function handleLogout() {
    localStorage.removeItem(SESSION_KEY);
    setSessionId(null);
    setSessionInfo(null);
    setPatient(null);
    setAppointments(null);
    toast('Signed out');
  }

  function handleToggleEnv(env) {
    setEnvironment(env);
    if (!sessionId) return;
    toast(`Switched to ${env} — re-authenticate to apply`);
  }

  const upcoming = appointments?.filter(
    (a) => a.status === 'booked' && new Date(a.start_time) >= new Date()
  ) || [];
  const past = appointments?.filter(
    (a) => a.status === 'fulfilled' || new Date(a.start_time) < new Date()
  ) || [];

  return (
    <Layout
      session={sessionId}
      environment={environment}
      onToggleEnv={handleToggleEnv}
      onLogout={handleLogout}
    >
      {/* ── Page header ── */}
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Patient Dashboard</h1>
          <p className="mt-1 text-sm text-gray-500">
            SMART on FHIR R4 · Epic{' '}
            <span className={`font-medium ${environment === 'sandbox' ? 'text-amber-600' : 'text-emerald-600'}`}>
              {environment}
            </span>
          </p>
        </div>

        {!sessionId ? (
          <button className="btn-primary gap-2 self-start" onClick={handleLaunch} disabled={launching}>
            {launching ? <LoadingSpinner size="sm" /> : <LogIn className="w-4 h-4" />}
            {launching ? 'Redirecting…' : 'Sign in with Epic'}
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              className="btn-secondary gap-2 text-xs"
              onClick={handleManualRefresh}
              disabled={refreshing}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh token
            </button>
          </div>
        )}
      </div>

      {/* ── OAuth Session Card ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <div className="card">
          <div className="card-body">
            <div className="flex items-center gap-2 mb-4">
              <Shield className="w-4 h-4 text-primary-600" />
              <h2 className="text-sm font-semibold text-gray-900">OAuth Session</h2>
            </div>

            {!sessionId ? (
              <div className="space-y-3">
                <div className="flex items-start gap-2 p-3 bg-amber-50 rounded-lg border border-amber-100">
                  <Info className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-700">
                    No active session. Click <strong>Sign in with Epic</strong> to authorize via SMART on FHIR.
                    A demo session with sample data is preloaded below.
                  </p>
                </div>
                <SessionInfoRow label="Status" value={<span className="badge badge-warning">No session</span>} />
                <SessionInfoRow label="Flow" value="PKCE · OAuth 2.0" />
                <SessionInfoRow label="Scopes" value="Patient.read · Appointment.read" />
              </div>
            ) : (
              <div className="space-y-3">
                <SessionInfoRow
                  label="Status"
                  value={
                    sessionInfo?.isExpired
                      ? <span className="badge-danger">Expired</span>
                      : <span className="badge-success">Active</span>
                  }
                />
                <SessionInfoRow label="Session ID" value={<code className="text-xs bg-gray-100 px-1.5 py-0.5 rounded">{sessionId.slice(0, 16)}…</code>} />
                <SessionInfoRow
                  label="Expires in"
                  value={
                    <span className={sessionInfo?.isExpired ? 'text-red-600 font-medium' : 'text-gray-700'}>
                      {sessionInfo ? tokenExpiresIn(sessionInfo.expiresAt) : '…'}
                    </span>
                  }
                />
                <SessionInfoRow label="Environment" value={<Badge label={environment} variant={environment} />} />
                <SessionInfoRow label="Patient ID" value={
                  <code className="text-xs bg-gray-100 px-1.5 py-0.5 rounded truncate max-w-[140px] block">
                    {sessionInfo?.patientId || '…'}
                  </code>
                } />
              </div>
            )}
          </div>
        </div>

        {/* ── Stats strip ── */}
        <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-4">
          <StatCard
            icon={<User className="w-5 h-5 text-primary-600" />}
            label="Patient"
            value={patient ? patient.full_name?.split(' ')[0] : '—'}
            sub={patient ? `MRN ${patient.mrn || 'N/A'}` : 'Not loaded'}
          />
          <StatCard
            icon={<Calendar className="w-5 h-5 text-emerald-600" />}
            label="Upcoming"
            value={upcoming.length}
            sub="appointments"
          />
          <StatCard
            icon={<Activity className="w-5 h-5 text-amber-600" />}
            label="Past visits"
            value={past.length}
            sub="on record"
          />
        </div>
      </div>

      {/* ── Two-column: Patient + Appointments ── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Patient demographics */}
        <div className="lg:col-span-2 card">
          <div className="card-body">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-primary-600" />
                <h2 className="text-sm font-semibold text-gray-900">Patient Demographics</h2>
              </div>
              {!patientLoading && (
                <button onClick={fetchPatient} className="text-gray-400 hover:text-gray-600 transition-colors">
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {patientLoading ? (
              <SkeletonCard />
            ) : patientError ? (
              <ErrorBlock message={patientError} onRetry={fetchPatient} />
            ) : !patient ? (
              <EmptyState
                icon={User}
                title="No patient data"
                message="Sign in with Epic to load patient information."
              />
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
                  <div className="w-12 h-12 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 font-semibold text-lg">
                    {patient.full_name?.charAt(0) || '?'}
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">{patient.full_name}</p>
                    <p className="text-xs text-gray-500">{patient.fhir_id}</p>
                  </div>
                </div>

                <DemoRow label="Date of Birth" value={`${formatDate(patient.dob)}${patient.dob ? ` (age ${age(patient.dob)})` : ''}`} />
                <DemoRow label="Gender" value={patient.gender ? patient.gender.charAt(0).toUpperCase() + patient.gender.slice(1) : '—'} />
                <DemoRow label="MRN" value={patient.mrn || '—'} mono />
                <DemoRow label="Phone" value={patient.phone || '—'} />
                <DemoRow label="Email" value={patient.email || '—'} />

                <div className="pt-2 flex items-center gap-1.5 text-xs text-gray-400">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                  Data sourced from Epic FHIR R4
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Appointments */}
        <div className="lg:col-span-3 card">
          <div className="card-body">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-primary-600" />
                <h2 className="text-sm font-semibold text-gray-900">Appointments</h2>
              </div>
              {!apptLoading && (
                <button onClick={fetchAppointments} className="text-gray-400 hover:text-gray-600 transition-colors">
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {apptLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => <SkeletonCard key={i} />)}
              </div>
            ) : apptError ? (
              <ErrorBlock message={apptError} onRetry={fetchAppointments} />
            ) : !appointments?.length ? (
              <EmptyState
                icon={Calendar}
                title="No appointments"
                message="No appointments found for this patient."
              />
            ) : (
              <div className="space-y-2">
                {upcoming.length > 0 && (
                  <>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Upcoming</p>
                    {upcoming.map((a) => <AppointmentRow key={a.id} appt={a} />)}
                  </>
                )}
                {past.length > 0 && (
                  <>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mt-4 mb-2">Past</p>
                    {past.map((a) => <AppointmentRow key={a.id} appt={a} />)}
                  </>
                )}
                {appointments.filter(a => !upcoming.includes(a) && !past.includes(a)).map((a) => (
                  <AppointmentRow key={a.id} appt={a} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── FHIR Flow explainer ── */}
      <div className="mt-8 card">
        <div className="card-body">
          <h2 className="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Activity className="w-4 h-4 text-primary-600" />
            SMART on FHIR Authorization Flow
          </h2>
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-0">
            {[
              { step: '1', label: 'Launch', sub: 'PKCE challenge generated' },
              { step: '2', label: 'Epic Auth', sub: 'User grants consent' },
              { step: '3', label: 'Callback', sub: 'Code exchanged for token' },
              { step: '4', label: 'FHIR API', sub: 'Patient & appointments fetched' },
              { step: '5', label: 'Refresh', sub: 'Silent token renewal' },
            ].map((s, i, arr) => (
              <div key={s.step} className="flex items-center">
                <div className="flex flex-col items-center">
                  <div className="w-8 h-8 rounded-full bg-primary-600 text-white text-xs font-bold flex items-center justify-center">
                    {s.step}
                  </div>
                  <p className="text-xs font-medium text-gray-900 mt-1 text-center">{s.label}</p>
                  <p className="text-[10px] text-gray-400 text-center max-w-[80px]">{s.sub}</p>
                </div>
                {i < arr.length - 1 && (
                  <ChevronRight className="w-4 h-4 text-gray-300 mx-2 sm:mx-3 shrink-0 hidden sm:block" />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
}

// ─── small sub-components ──────────────────────────────────────────────────────

function SessionInfoRow({ label, value }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-gray-500">{label}</span>
      <span className="text-gray-900 font-medium">{value}</span>
    </div>
  );
}

function StatCard({ icon, label, value, sub }) {
  return (
    <div className="card card-body">
      <div className="flex items-center gap-2 mb-2">{icon}<span className="text-xs font-medium text-gray-500">{label}</span></div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="text-xs text-gray-400 mt-0.5">{sub}</p>
    </div>
  );
}

function DemoRow({ label, value, mono }) {
  return (
    <div className="flex items-start justify-between gap-4 text-sm">
      <span className="text-gray-500 shrink-0">{label}</span>
      <span className={`text-gray-900 text-right ${mono ? 'font-mono text-xs' : ''}`}>{value}</span>
    </div>
  );
}

function AppointmentRow({ appt }) {
  const isPast = new Date(appt.start_time) < new Date();
  return (
    <div
      className={`flex items-start gap-3 p-3 rounded-lg border transition-colors duration-150 ${
        isPast ? 'bg-gray-50 border-gray-100' : 'bg-white border-gray-200 hover:border-primary-200 hover:bg-primary-50/30'
      }`}
    >
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
        appt.status === 'fulfilled' ? 'bg-emerald-100' :
        appt.status === 'cancelled' ? 'bg-red-100' : 'bg-primary-100'
      }`}>
        <Stethoscope className={`w-4 h-4 ${
          appt.status === 'fulfilled' ? 'text-emerald-600' :
          appt.status === 'cancelled' ? 'text-red-500' : 'text-primary-600'
        }`} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-medium text-gray-900 truncate">{appt.service_type || 'General Visit'}</p>
          <Badge label={appt.status} variant={appt.status} />
        </div>
        {appt.provider && (
          <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1">
            <User className="w-3 h-3" />{appt.provider}
          </p>
        )}
        <div className="flex items-center gap-3 mt-1">
          <p className="text-xs text-gray-400 flex items-center gap-1">
            <Clock className="w-3 h-3" />{formatDateTime(appt.start_time)}
          </p>
          {appt.location && (
            <p className="text-xs text-gray-400 flex items-center gap-1 truncate">
              <MapPin className="w-3 h-3 shrink-0" />{appt.location}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function ErrorBlock({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center gap-3 py-8 text-center">
      <XCircle className="w-8 h-8 text-red-400" />
      <p className="text-sm text-gray-600">{message}</p>
      {onRetry && (
        <button className="btn-secondary text-xs" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

// ─── export wrapped in ToastProvider ──────────────────────────────────────────

export default function HomePage() {
  return (
    <ToastProvider>
      <Dashboard />
    </ToastProvider>
  );
}
