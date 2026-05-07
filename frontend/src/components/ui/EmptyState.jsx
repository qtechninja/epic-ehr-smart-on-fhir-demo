import { Calendar } from 'lucide-react';

export function EmptyState({ icon: Icon = Calendar, title, message, action, actionLabel }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mb-4">
        <Icon className="w-7 h-7 text-gray-400" />
      </div>
      <h3 className="text-base font-semibold text-gray-900 mb-1">{title}</h3>
      <p className="text-sm text-gray-500 max-w-xs mb-6">{message}</p>
      {action && (
        <button className="btn-primary" onClick={action}>
          {actionLabel || 'Get Started'}
        </button>
      )}
    </div>
  );
}
