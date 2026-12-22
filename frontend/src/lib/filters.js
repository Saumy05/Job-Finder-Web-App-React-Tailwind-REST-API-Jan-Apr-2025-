import { JOB_TYPES } from './format.js';

export const PAGE_SIZE = 10;
export const DEFAULT_FILTERS = { q: '', location: '', type: [], remote: '', salaryMin: '', sort: 'newest', page: 1 };

/** Read search filters from the URL, ignoring anything invalid so a hand-edited link can't break the page. */
export function filtersFromParams(params) {
  const type = (params.get('type') || '').split(',').filter((t) => JOB_TYPES.includes(t));
  const remote = ['true', 'false'].includes(params.get('remote')) ? params.get('remote') : '';
  const salary = Number(params.get('salaryMin'));
  const page = Number(params.get('page'));
  return {
    q: (params.get('q') || '').slice(0, 100),
    location: (params.get('location') || '').slice(0, 100),
    type,
    remote,
    salaryMin: Number.isInteger(salary) && salary > 0 ? String(salary) : '',
    sort: params.get('sort') === 'salary' ? 'salary' : 'newest',
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

/** Write filters to URL params, leaving out defaults so URLs stay short. */
export function paramsFromFilters(f) {
  const p = new URLSearchParams();
  if (f.q) p.set('q', f.q);
  if (f.location) p.set('location', f.location);
  if (f.type.length) p.set('type', f.type.join(','));
  if (f.remote) p.set('remote', f.remote);
  if (f.salaryMin) p.set('salaryMin', f.salaryMin);
  if (f.sort !== 'newest') p.set('sort', f.sort);
  if (f.page > 1) p.set('page', String(f.page));
  return p;
}

/** Query string for the API (same as the URL params plus the page size). */
export function buildJobQuery(f) {
  const p = paramsFromFilters(f);
  p.set('limit', String(PAGE_SIZE));
  return p.toString();
}

export const activeFilterCount = (f) =>
  [f.q, f.location, f.type.length, f.remote, f.salaryMin].filter(Boolean).length;
