import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Alert, Field, btn, inputClass } from '../components/ui.jsx';
import { homeFor, useAuth } from '../context/AuthContext.jsx';

function useAuthForm(action) {
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const [busy, setBusy] = useState(false);

  async function submit(body) {
    setBusy(true);
    setError('');
    setFields({});
    try {
      const user = await action(body);
      navigate(location.state?.from || homeFor(user), { replace: true });
    } catch (e) {
      setError(e.message);
      setFields(e.fields || {});
    } finally {
      setBusy(false);
    }
  }
  return { submit, error, fields, busy };
}

const Shell = ({ title, children, footer }) => (
  <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
    <h1 className="mb-4 text-2xl font-bold">{title}</h1>
    {children}
    <p className="mt-4 text-center text-sm text-slate-600">{footer}</p>
  </div>
);

export function LoginPage() {
  const { user, login } = useAuth();
  const { submit, error, fields, busy } = useAuthForm(login);
  const [form, setForm] = useState({ email: '', password: '' });
  if (user) return <Navigate to={homeFor(user)} replace />;
  const bind = (name) => ({ id: name, value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });

  return (
    <Shell title="Sign in" footer={<>New here? <Link className="text-indigo-700 underline" to="/register">Create an account</Link></>}>
      <form onSubmit={(e) => { e.preventDefault(); submit(form); }} className="space-y-4">
        <Field label="Email" htmlFor="email" error={fields.email}>
          <input type="email" autoComplete="email" required className={inputClass(fields.email)} {...bind('email')} />
        </Field>
        <Field label="Password" htmlFor="password" error={fields.password}>
          <input type="password" autoComplete="current-password" required className={inputClass(fields.password)} {...bind('password')} />
        </Field>
        {error && <Alert>{error}</Alert>}
        <button className={`${btn.primary} w-full`} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </Shell>
  );
}

export function RegisterPage() {
  const { user, register } = useAuth();
  const { submit, error, fields, busy } = useAuthForm(register);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'seeker', company: '' });
  if (user) return <Navigate to={homeFor(user)} replace />;
  const bind = (name) => ({ id: name, value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });

  return (
    <Shell title="Create your account" footer={<>Already registered? <Link className="text-indigo-700 underline" to="/login">Sign in</Link></>}>
      <form
        onSubmit={(e) => { e.preventDefault(); const { company, ...rest } = form; submit(form.role === 'employer' ? form : rest); }}
        className="space-y-4"
      >
        <fieldset>
          <legend className="text-sm font-medium text-slate-700">I am…</legend>
          <div className="mt-1 flex gap-4 text-sm">
            {[['seeker', 'Looking for a job'], ['employer', 'Hiring']].map(([value, label]) => (
              <label key={value} className="flex items-center gap-2">
                <input type="radio" name="role" value={value} checked={form.role === value} onChange={() => setForm({ ...form, role: value })} /> {label}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Full name" htmlFor="name" error={fields.name}>
          <input autoComplete="name" required minLength={2} className={inputClass(fields.name)} {...bind('name')} />
        </Field>
        {form.role === 'employer' && (
          <Field label="Company" htmlFor="company" error={fields.company}>
            <input required minLength={2} className={inputClass(fields.company)} {...bind('company')} />
          </Field>
        )}
        <Field label="Email" htmlFor="email" error={fields.email}>
          <input type="email" autoComplete="email" required className={inputClass(fields.email)} {...bind('email')} />
        </Field>
        <Field label="Password" htmlFor="password" error={fields.password} hint="At least 8 characters.">
          <input type="password" autoComplete="new-password" required minLength={8} maxLength={72} className={inputClass(fields.password)} {...bind('password')} />
        </Field>
        {error && <Alert>{error}</Alert>}
        <button className={`${btn.primary} w-full`} disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
      </form>
    </Shell>
  );
}
