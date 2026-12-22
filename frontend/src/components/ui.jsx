import { STATUS_LABELS } from '../lib/format.js';

export const btn = {
  primary: 'inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600',
  secondary: 'inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600',
  danger: 'inline-flex items-center justify-center rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600',
};

export const inputClass = (error) =>
  `mt-1 block w-full rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-2 focus:outline-indigo-600 ${error ? 'border-red-500' : 'border-slate-300'}`;

/** Labelled form control with an inline, accessible error message. */
export function Field({ label, error, hint, htmlFor, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-slate-700">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p id={`${htmlFor}-error`} className="mt-1 text-xs text-red-600" role="alert">{error}</p>}
    </div>
  );
}

export function Alert({ kind = 'error', children }) {
  const styles = kind === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-green-200 bg-green-50 text-green-800';
  return <div role={kind === 'error' ? 'alert' : 'status'} className={`rounded-lg border px-4 py-3 text-sm ${styles}`}>{children}</div>;
}

export const Spinner = ({ label = 'Loading…' }) => (
  <p role="status" className="py-10 text-center text-slate-500">{label}</p>
);

const STATUS_STYLES = {
  applied: 'bg-slate-100 text-slate-700', reviewing: 'bg-amber-100 text-amber-800',
  interview: 'bg-blue-100 text-blue-800', offer: 'bg-green-100 text-green-800', rejected: 'bg-red-100 text-red-800',
};

export const StatusBadge = ({ status }) => (
  <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[status] ?? STATUS_STYLES.applied}`}>
    {STATUS_LABELS[status] ?? status}
  </span>
);

export const Chip = ({ children }) => (
  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">{children}</span>
);
