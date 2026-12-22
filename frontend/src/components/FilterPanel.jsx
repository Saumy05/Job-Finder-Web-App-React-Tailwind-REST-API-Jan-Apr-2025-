import { useEffect, useState } from 'react';
import { JOB_TYPES, TYPE_LABELS } from '../lib/format.js';
import { DEFAULT_FILTERS, activeFilterCount } from '../lib/filters.js';
import { btn, inputClass } from './ui.jsx';

/** Search box plus filters. Text fields apply on submit; checkboxes and selects apply immediately. */
export default function FilterPanel({ filters, onChange }) {
  const [q, setQ] = useState(filters.q);
  const [location, setLocation] = useState(filters.location);
  useEffect(() => { setQ(filters.q); setLocation(filters.location); }, [filters.q, filters.location]);

  const set = (patch) => onChange({ ...filters, ...patch, page: 1 });
  const toggleType = (t) => set({ type: filters.type.includes(t) ? filters.type.filter((x) => x !== t) : [...filters.type, t] });
  const count = activeFilterCount(filters);

  return (
    <aside aria-label="Search and filters" className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <form onSubmit={(e) => { e.preventDefault(); set({ q: q.trim(), location: location.trim() }); }} className="space-y-3">
        <div>
          <label htmlFor="q" className="block text-sm font-medium text-slate-700">Job title, company or skill</label>
          <input id="q" type="search" value={q} maxLength={100} onChange={(e) => setQ(e.target.value)} className={inputClass()} placeholder="e.g. React" />
        </div>
        <div>
          <label htmlFor="location" className="block text-sm font-medium text-slate-700">Location</label>
          <input id="location" value={location} maxLength={100} onChange={(e) => setLocation(e.target.value)} className={inputClass()} placeholder="City or country" />
        </div>
        <button type="submit" className={`${btn.primary} w-full`}>Search</button>
      </form>

      <fieldset>
        <legend className="text-sm font-medium text-slate-700">Job type</legend>
        <div className="mt-2 space-y-1">
          {JOB_TYPES.map((t) => (
            <label key={t} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={filters.type.includes(t)} onChange={() => toggleType(t)} /> {TYPE_LABELS[t]}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="remote" className="block text-sm font-medium text-slate-700">Work style</label>
        <select id="remote" value={filters.remote} onChange={(e) => set({ remote: e.target.value })} className={inputClass()}>
          <option value="">Any</option>
          <option value="true">Remote friendly</option>
          <option value="false">On-site</option>
        </select>
      </div>

      <div>
        <label htmlFor="salaryMin" className="block text-sm font-medium text-slate-700">Minimum salary (per year)</label>
        <input id="salaryMin" type="number" min="0" step="1000" value={filters.salaryMin} onChange={(e) => set({ salaryMin: e.target.value })} className={inputClass()} placeholder="e.g. 60000" />
      </div>

      <div>
        <label htmlFor="sort" className="block text-sm font-medium text-slate-700">Sort by</label>
        <select id="sort" value={filters.sort} onChange={(e) => set({ sort: e.target.value })} className={inputClass()}>
          <option value="newest">Newest</option>
          <option value="salary">Highest salary</option>
        </select>
      </div>

      {count > 0 && (
        <button type="button" className={`${btn.secondary} w-full`} onClick={() => onChange({ ...DEFAULT_FILTERS })}>
          Clear {count} filter{count === 1 ? '' : 's'}
        </button>
      )}
    </aside>
  );
}
