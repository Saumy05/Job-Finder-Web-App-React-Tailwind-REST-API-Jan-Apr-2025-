import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import FilterPanel from '../components/FilterPanel.jsx';
import JobCard from '../components/JobCard.jsx';
import Pagination from '../components/Pagination.jsx';
import { Alert, Spinner } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { filtersFromParams, paramsFromFilters } from '../lib/filters.js';

export default function JobsPage() {
  const [params, setParams] = useSearchParams();
  const filters = filtersFromParams(params); // the URL is the source of truth, so searches are shareable
  const key = paramsFromFilters(filters).toString();
  const [state, setState] = useState({ loading: true, error: '', data: null });

  useEffect(() => {
    let stale = false;
    setState((s) => ({ ...s, loading: true, error: '' }));
    api.searchJobs(filters)
      .then((data) => !stale && setState({ loading: false, error: '', data }))
      .catch((e) => !stale && setState({ loading: false, error: e.message, data: null }));
    return () => { stale = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const update = (next) => setParams(paramsFromFilters(next));
  const { loading, error, data } = state;

  return (
    <div className="grid gap-6 md:grid-cols-[280px_1fr]">
      <FilterPanel filters={filters} onChange={update} />
      <section aria-live="polite" aria-busy={loading}>
        <h1 className="mb-4 text-2xl font-bold">
          {data ? `${data.total} job${data.total === 1 ? '' : 's'} found` : 'Find your next job'}
        </h1>
        {error && <Alert>{error}</Alert>}
        {loading && !data && <Spinner />}
        {data && data.items.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-600">
            No jobs match your search. Try removing a filter or searching for something broader.
          </div>
        )}
        <div className={`space-y-4 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          {data?.items.map((job) => <JobCard key={job._id} job={job} />)}
        </div>
        {data && <Pagination page={data.page} pages={data.pages} onPage={(page) => { update({ ...filters, page }); window.scrollTo({ top: 0 }); }} />}
      </section>
    </div>
  );
}
