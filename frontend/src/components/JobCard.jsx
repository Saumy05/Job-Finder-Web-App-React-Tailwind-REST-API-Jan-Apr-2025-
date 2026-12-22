import { Link } from 'react-router-dom';
import { TYPE_LABELS, formatSalary, timeAgo } from '../lib/format.js';
import { Chip } from './ui.jsx';

export default function JobCard({ job, now }) {
  const salary = formatSalary(job.salaryMin, job.salaryMax, job.currency);
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">
            <Link to={`/jobs/${job._id}`} className="hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-indigo-600">{job.title}</Link>
          </h2>
          <p className="text-sm text-slate-600">{job.company} · {job.location}{job.remote && job.location !== 'Remote' ? ' · Remote OK' : ''}</p>
        </div>
        {salary && <p className="text-sm font-semibold text-slate-800">{salary}</p>}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">{TYPE_LABELS[job.type] ?? job.type}</span>
        {job.skills?.slice(0, 5).map((s) => <Chip key={s}>{s}</Chip>)}
        <span className="ml-auto text-xs text-slate-500">{timeAgo(job.createdAt, now)}</span>
      </div>
    </article>
  );
}
