import { Activity, LogOut, RefreshCw } from 'lucide-react';

export default function Layout({ children, session, environment, onToggleEnv, onLogout }) {
  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-primary-600 flex items-center justify-center">
                <Activity className="w-4 h-4 text-white" />
              </div>
              <div>
                <span className="font-semibold text-gray-900 text-sm">Epic SMART on FHIR</span>
                <span className="ml-2 text-xs text-gray-400">Demo</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Sandbox / Production toggle */}
              <div className="flex items-center gap-2 bg-gray-100 rounded-lg p-1">
                <button
                  onClick={() => onToggleEnv && onToggleEnv('sandbox')}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors duration-150 ${
                    environment === 'sandbox'
                      ? 'bg-white text-amber-700 shadow-sm border border-amber-200'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  Sandbox
                </button>
                <button
                  onClick={() => onToggleEnv && onToggleEnv('production')}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors duration-150 ${
                    environment === 'production'
                      ? 'bg-white text-emerald-700 shadow-sm border border-emerald-200'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  Production
                </button>
              </div>

              {session && (
                <button
                  onClick={onLogout}
                  className="btn-secondary text-xs gap-1.5"
                  title="Sign out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign out
                </button>
              )}
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}
