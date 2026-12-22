import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import JobCard from '../components/JobCard.jsx';
import { Alert, Spinner, StatusBadge } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { timeAgo } from '../lib/format.js';

function useLoad(loader) {
  const [state, setState] = useState({ loading: true, error: '', items: [] });
  useEffect(() => {
    let stale = false;
    loader().then(({ items }) => !stale && setState({ loading: false, error: '', items }))
      .catch((e) => !stale && setState({ loading: false, error: e.message, items: [] }));
    return () => { stale = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return [state, setState];
}

export function SavedPage() {
  const [{ loading, error, items }] = useLoad(api.saved);
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-4 text-2xl font-bold">Saved jobs</h1>
      {loading && <Spinner />}
      {error && <Alert>{error}</Alert>}
      {!loading && !error && items.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-600">
          Nothing saved yet. Press ☆ Save on a job to keep it here. <Link className="text-indigo-700 underline" to="/">Browse jobs</Link>
        </p>
      )}
      <div className="space-y-4">{items.map((job) => <JobCard key={job._id} job={job} />)}</div>
    </div>
  );
}

export function ApplicationsPage() {
  const [{ loading, error, items }] = useLoad(api.myApplications);
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-4 text-2xl font-bold">My applications</h1>
      {loading && <Spinner />}
      {error && <Alert>{error}</Alert>}
      {!loading && !error && items.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-600">
          You haven't applied to anything yet. <Link className="text-indigo-700 underline" to="/">Find a job</Link>
        </p>
      )}
      <ul className="space-y-3">
        {items.map((a) => (
          <li key={a._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4">
            <div>
              {a.job
                ? <Link to={`/jobs/${a.job._id}`} className="font-semibold hover:text-indigo-700">{a.job.title}</Link>
                : <span className="font-semibold text-slate-500">This listing was removed</span>}
              {a.job && <p className="text-sm text-slate-600">{a.job.company} · {a.job.location}</p>}
              <p className="text-xs text-slate-500">Applied {timeAgo(a.createdAt)}</p>
            </div>
            <StatusBadge status={a.status} />
          </li>
        ))}
      </ul>
    </div>
  );
}
