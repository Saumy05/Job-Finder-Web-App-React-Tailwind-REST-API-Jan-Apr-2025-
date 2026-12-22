import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert, Field, Spinner, StatusBadge, btn, inputClass } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { JOB_TYPES, STATUS_LABELS, TYPE_LABELS, parseSkills, timeAgo } from '../lib/format.js';

export function EmployerDashboard() {
  const [state, setState] = useState({ loading: true, error: '', items: [] });
  const [confirming, setConfirming] = useState(null);

  useEffect(() => {
    api.myJobs().then(({ items }) => setState({ loading: false, error: '', items }))
      .catch((e) => setState({ loading: false, error: e.message, items: [] }));
  }, []);

  const patch = (id, fn) => setState((s) => ({ ...s, items: s.items.map((j) => (j._id === id ? fn(j) : j)) }));

  async function toggleActive(job) {
    try {
      await api.updateJob(job._id, { active: !job.active });
      patch(job._id, (j) => ({ ...j, active: !j.active }));
    } catch (e) { setState((s) => ({ ...s, error: e.message })); }
  }

  async function remove(job) {
    try {
      await api.deleteJob(job._id);
      setState((s) => ({ ...s, items: s.items.filter((j) => j._id !== job._id) }));
    } catch (e) { setState((s) => ({ ...s, error: e.message })); }
    setConfirming(null);
  }

  const { loading, error, items } = state;
  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Your listings</h1>
        <Link className={btn.primary} to="/employer/jobs/new">Post a job</Link>
      </div>
      {loading && <Spinner />}
      {error && <Alert>{error}</Alert>}
      {!loading && items.length === 0 && !error && (
        <p className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-600">You haven't posted any jobs yet.</p>
      )}
      <ul className="space-y-3">
        {items.map((job) => (
          <li key={job._id} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <Link to={`/jobs/${job._id}`} className="font-semibold hover:text-indigo-700">{job.title}</Link>
                <p className="text-sm text-slate-600">{TYPE_LABELS[job.type]} · {job.location} · posted {timeAgo(job.createdAt)}</p>
                <p className="mt-1 text-sm">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${job.active ? 'bg-green-100 text-green-800' : 'bg-slate-200 text-slate-700'}`}>{job.active ? 'Open' : 'Closed'}</span>
                  <span className="ml-2 text-slate-600">{job.applicationCount} applicant{job.applicationCount === 1 ? '' : 's'}</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link className={btn.secondary} to={`/employer/jobs/${job._id}/applicants`}>Applicants</Link>
                <Link className={btn.secondary} to={`/employer/jobs/${job._id}/edit`}>Edit</Link>
                <button className={btn.secondary} onClick={() => toggleActive(job)}>{job.active ? 'Close' : 'Reopen'}</button>
                {confirming === job._id ? (
                  <>
                    <button className={btn.danger} onClick={() => remove(job)}>Confirm delete</button>
                    <button className={btn.secondary} onClick={() => setConfirming(null)}>Cancel</button>
                  </>
                ) : <button className={btn.secondary} onClick={() => setConfirming(job._id)}>Delete</button>}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

const EMPTY = { title: '', company: '', location: '', type: 'full-time', remote: false, salaryMin: '', salaryMax: '', description: '', skills: '' };

export function JobFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ ...EMPTY, company: user?.company || '' });
  const [loading, setLoading] = useState(editing);
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!editing) return;
    api.getJob(id).then(({ job }) => setForm({
      ...EMPTY, ...job, salaryMin: job.salaryMin ?? '', salaryMax: job.salaryMax ?? '', skills: job.skills.join(', '),
    })).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [id, editing]);

  const bind = (name) => ({ id: name, value: form[name], onChange: (e) => setForm({ ...form, [name]: e.target.value }) });
  const num = (v) => (v === '' ? undefined : Number(v));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setFields({});
    const body = {
      title: form.title, company: form.company, location: form.location, type: form.type, remote: form.remote,
      salaryMin: num(form.salaryMin), salaryMax: num(form.salaryMax),
      description: form.description, skills: parseSkills(form.skills),
    };
    try {
      const { job } = editing ? await api.updateJob(id, body) : await api.createJob(body);
      navigate(`/jobs/${job._id}`);
    } catch (err) {
      setError(err.message);
      setFields(err.fields || {});
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Spinner />;
  return (
    <form onSubmit={submit} className="mx-auto max-w-2xl space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-bold">{editing ? 'Edit listing' : 'Post a job'}</h1>
      <Field label="Job title" htmlFor="title" error={fields.title}><input required minLength={3} maxLength={120} className={inputClass(fields.title)} {...bind('title')} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Company" htmlFor="company" error={fields.company}><input required className={inputClass(fields.company)} {...bind('company')} /></Field>
        <Field label="Location" htmlFor="location" error={fields.location}><input required placeholder="City, Country or Remote" className={inputClass(fields.location)} {...bind('location')} /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Job type" htmlFor="type" error={fields.type}>
          <select className={inputClass(fields.type)} {...bind('type')}>{JOB_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}</select>
        </Field>
        <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" checked={form.remote} onChange={(e) => setForm({ ...form, remote: e.target.checked })} /> Remote friendly</label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Minimum salary / year" htmlFor="salaryMin" error={fields.salaryMin}><input type="number" min="0" step="1000" className={inputClass(fields.salaryMin)} {...bind('salaryMin')} /></Field>
        <Field label="Maximum salary / year" htmlFor="salaryMax" error={fields.salaryMax}><input type="number" min="0" step="1000" className={inputClass(fields.salaryMax)} {...bind('salaryMax')} /></Field>
      </div>
      <Field label="Skills" htmlFor="skills" error={fields.skills} hint="Comma-separated, e.g. react, node.js, mongodb"><input className={inputClass(fields.skills)} {...bind('skills')} /></Field>
      <Field label="Description" htmlFor="description" error={fields.description} hint="At least 20 characters.">
        <textarea rows={8} required className={inputClass(fields.description)} {...bind('description')} />
      </Field>
      {error && <Alert>{error}</Alert>}
      <div className="flex gap-3">
        <button className={btn.primary} disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Publish job'}</button>
        <Link className={btn.secondary} to="/employer">Cancel</Link>
      </div>
    </form>
  );
}

export function ApplicantsPage() {
  const { id } = useParams();
  const [state, setState] = useState({ loading: true, error: '', items: [] });

  useEffect(() => {
    api.applicants(id).then(({ items }) => setState({ loading: false, error: '', items }))
      .catch((e) => setState({ loading: false, error: e.message, items: [] }));
  }, [id]);

  async function changeStatus(application, status) {
    const previous = application.status;
    setState((s) => ({ ...s, error: '', items: s.items.map((a) => (a._id === application._id ? { ...a, status } : a)) }));
    try {
      await api.setStatus(application._id, status);
    } catch (e) { // roll back the optimistic update
      setState((s) => ({ ...s, error: e.message, items: s.items.map((a) => (a._id === application._id ? { ...a, status: previous } : a)) }));
    }
  }

  const { loading, error, items } = state;
  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/employer" className="text-sm text-indigo-700 hover:underline">← Your listings</Link>
      <h1 className="my-3 text-2xl font-bold">Applicants</h1>
      {loading && <Spinner />}
      {error && <Alert>{error}</Alert>}
      {!loading && !error && items.length === 0 && <p className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-600">No applications yet.</p>}
      <ul className="space-y-3">
        {items.map((a) => (
          <li key={a._id} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{a.applicant.name}</p>
                <a className="text-sm text-indigo-700 hover:underline" href={`mailto:${a.applicant.email}`}>{a.applicant.email}</a>
                <p className="text-xs text-slate-500">Applied {timeAgo(a.createdAt)}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={a.status} />
                <label className="sr-only" htmlFor={`status-${a._id}`}>Change status for {a.applicant.name}</label>
                <select id={`status-${a._id}`} value={a.status} onChange={(e) => changeStatus(a, e.target.value)} className="rounded-lg border border-slate-300 px-2 py-1 text-sm">
                  {Object.entries(STATUS_LABELS).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                </select>
              </div>
            </div>
            {a.coverLetter && <p className="mt-3 whitespace-pre-line rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{a.coverLetter}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
