import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Alert, Chip, Field, Spinner, btn, inputClass } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../lib/api.js';
import { TYPE_LABELS, formatSalary, timeAgo } from '../lib/format.js';

function ApplyBox({ job, onApplied }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.apply(job._id, text);
      onApplied();
    } catch (err) {
      setError(err.fields?.coverLetter || err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-lg font-semibold">Apply for this job</h2>
      <Field label="Cover letter (optional)" htmlFor="cover" hint={`${text.length}/3000`}>
        <textarea id="cover" rows={6} maxLength={3000} value={text} onChange={(e) => setText(e.target.value)} className={inputClass()} placeholder="Tell the employer why you're a good fit." />
      </Field>
      {error && <Alert>{error}</Alert>}
      <button className={btn.primary} disabled={busy}>{busy ? 'Sending…' : 'Submit application'}</button>
    </form>
  );
}

export default function JobDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const location = useLocation();
  const [job, setJob] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let stale = false;
    setJob(null);
    setError('');
    api.getJob(id).then(({ job: j }) => !stale && setJob(j)).catch((e) => !stale && setError(e.message));
    return () => { stale = true; };
  }, [id, user?._id]); // reload when signing in or out so saved/applied flags are right

  async function toggleSave() {
    setSaving(true);
    try {
      await (job.saved ? api.unsave(job._id) : api.save(job._id));
      setJob({ ...job, saved: !job.saved });
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  if (error && !job) return <Alert>{error}</Alert>;
  if (!job) return <Spinner />;

  const salary = formatSalary(job.salaryMin, job.salaryMax, job.currency);
  const isOwner = user && String(job.postedBy?._id) === String(user._id);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to="/" className="text-sm text-indigo-700 hover:underline">← All jobs</Link>
      <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{job.title}</h1>
            <p className="text-slate-600">{job.company} · {job.location}{job.remote ? ' · Remote friendly' : ''}</p>
          </div>
          {user?.role === 'seeker' && (
            <button className={btn.secondary} onClick={toggleSave} disabled={saving} aria-pressed={job.saved}>
              {job.saved ? '★ Saved' : '☆ Save'}
            </button>
          )}
        </div>
        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <div><dt className="text-slate-500">Type</dt><dd className="font-medium">{TYPE_LABELS[job.type]}</dd></div>
          {salary && <div><dt className="text-slate-500">Salary</dt><dd className="font-medium">{salary} / year</dd></div>}
          <div><dt className="text-slate-500">Posted</dt><dd className="font-medium">{timeAgo(job.createdAt)}</dd></div>
        </dl>
        {job.skills.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{job.skills.map((s) => <Chip key={s}>{s}</Chip>)}</div>}
        <h2 className="mt-6 text-lg font-semibold">About the role</h2>
        <p className="mt-2 whitespace-pre-line text-slate-700">{job.description}</p>
        {!job.active && <div className="mt-4"><Alert>This listing is closed. Only you can see it.</Alert></div>}
      </article>

      {error && <Alert>{error}</Alert>}
      {isOwner && (
        <div className="flex gap-3">
          <Link className={btn.primary} to={`/employer/jobs/${job._id}/applicants`}>View applicants</Link>
          <Link className={btn.secondary} to={`/employer/jobs/${job._id}/edit`}>Edit listing</Link>
        </div>
      )}
      {!user && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <Link className={btn.primary} to="/login" state={{ from: location.pathname }}>Sign in to apply</Link>
          <span className="ml-3 text-sm text-slate-600">or <Link className="text-indigo-700 underline" to="/register">create a free account</Link></span>
        </div>
      )}
      {user?.role === 'seeker' && (job.applied
        ? <Alert kind="success">You applied to this job. Track it under <Link className="underline" to="/applications">My applications</Link>.</Alert>
        : job.active && <ApplyBox job={job} onApplied={() => setJob({ ...job, applied: true })} />)}
    </div>
  );
}
