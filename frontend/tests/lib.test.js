import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { canAccess, homeFor } from '../src/context/AuthContext.jsx';
import { ApiError, api, tokenStore } from '../src/lib/api.js';
import { DEFAULT_FILTERS, activeFilterCount, buildJobQuery, filtersFromParams, paramsFromFilters } from '../src/lib/filters.js';
import { formatSalary, pageWindow, parseSkills, timeAgo } from '../src/lib/format.js';

describe('formatSalary', () => {
  it('formats ranges, one-sided ranges and symbols', () => {
    expect(formatSalary(80000, 110000)).toBe('$80k – $110k');
    expect(formatSalary(50000, undefined)).toBe('From $50k');
    expect(formatSalary(undefined, 70000, 'EUR')).toBe('Up to €70k');
    expect(formatSalary(62500, 62500)).toBe('$62.5k');
    expect(formatSalary(500, 900, 'CHF')).toBe('CHF 500 – CHF 900');
  });
  it('returns an empty string when no salary is listed', () => {
    expect(formatSalary(undefined, undefined)).toBe('');
    expect(formatSalary(null, null)).toBe('');
  });
});

describe('timeAgo', () => {
  const now = new Date('2025-03-10T12:00:00Z').getTime();
  const ago = (seconds) => new Date(now - seconds * 1000).toISOString();
  it('uses readable relative units with correct plurals', () => {
    expect(timeAgo(ago(5), now)).toBe('just now');
    expect(timeAgo(ago(60), now)).toBe('1 min ago');
    expect(timeAgo(ago(5 * 60), now)).toBe('5 mins ago');
    expect(timeAgo(ago(3600), now)).toBe('1 hour ago');
    expect(timeAgo(ago(26 * 3600), now)).toBe('1 day ago');
    expect(timeAgo(ago(3 * 86400), now)).toBe('3 days ago');
    expect(timeAgo(ago(14 * 86400), now)).toBe('2 weeks ago');
  });
  it('falls back to a date for old posts and never shows the future as negative', () => {
    expect(timeAgo(ago(90 * 86400), now)).toBe('2024-12-10');
    expect(timeAgo(new Date(now + 60000).toISOString(), now)).toBe('just now');
  });
});

describe('parseSkills and pageWindow', () => {
  it('cleans, lowercases and de-duplicates skills', () => {
    expect(parseSkills(' React, node.js ,, REACT , MongoDB ')).toEqual(['react', 'node.js', 'mongodb']);
    expect(parseSkills('')).toEqual([]);
  });
  it('builds a pager window with gaps', () => {
    expect(pageWindow(1, 1)).toEqual([1]);
    expect(pageWindow(1, 5)).toEqual([1, 2, null, 5]);
    expect(pageWindow(5, 10)).toEqual([1, null, 4, 5, 6, null, 10]);
    expect(pageWindow(3, 4)).toEqual([1, 2, 3, 4]);
  });
});

describe('search filters <-> URL', () => {
  it('round-trips through URL params and omits defaults', () => {
    const f = { q: 'react', location: 'Berlin', type: ['full-time', 'contract'], remote: 'true', salaryMin: '60000', sort: 'salary', page: 3 };
    expect(filtersFromParams(paramsFromFilters(f))).toEqual(f);
    expect(paramsFromFilters(DEFAULT_FILTERS).toString()).toBe('');
  });
  it('ignores invalid values from a hand-edited URL', () => {
    const f = filtersFromParams(new URLSearchParams('type=full-time,bogus&remote=maybe&salaryMin=-5&sort=random&page=abc&q=' + 'x'.repeat(300)));
    expect(f.type).toEqual(['full-time']);
    expect(f.remote).toBe('');
    expect(f.salaryMin).toBe('');
    expect(f.sort).toBe('newest');
    expect(f.page).toBe(1);
    expect(f.q).toHaveLength(100);
  });
  it('adds the page size to the API query and counts active filters', () => {
    expect(buildJobQuery({ ...DEFAULT_FILTERS, q: 'c++' })).toBe('q=c%2B%2B&limit=10');
    expect(activeFilterCount(DEFAULT_FILTERS)).toBe(0);
    expect(activeFilterCount({ ...DEFAULT_FILTERS, q: 'x', type: ['contract'], remote: 'false' })).toBe(3);
  });
});

describe('auth helpers', () => {
  it('decides who may see a page and where they land', () => {
    expect(canAccess(null, 'seeker')).toBe(false);
    expect(canAccess({ role: 'seeker' }, 'seeker')).toBe(true);
    expect(canAccess({ role: 'seeker' }, 'employer')).toBe(false);
    expect(canAccess({ role: 'employer' })).toBe(true);
    expect(homeFor({ role: 'employer' })).toBe('/employer');
    expect(homeFor({ role: 'seeker' })).toBe('/');
  });
});

describe('api client', () => {
  let store;
  beforeEach(() => {
    store = {};
    vi.stubGlobal('localStorage', { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } });
  });
  afterEach(() => vi.unstubAllGlobals());

  const respond = (status, body) => vi.fn().mockResolvedValue({ ok: status < 400, status, statusText: 'Status', json: async () => body });

  it('sends the stored token and JSON bodies', async () => {
    tokenStore.set('abc123');
    const fetchMock = respond(200, { ok: true });
    vi.stubGlobal('fetch', fetchMock);
    await api.apply('42', 'hello');
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/jobs/42/apply');
    expect(options.method).toBe('POST');
    expect(options.headers.Authorization).toBe('Bearer abc123');
    expect(options.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(options.body)).toEqual({ coverLetter: 'hello' });
  });

  it('sends no Authorization header when signed out', async () => {
    const fetchMock = respond(200, { items: [] });
    vi.stubGlobal('fetch', fetchMock);
    await api.searchJobs({ ...DEFAULT_FILTERS, q: 'react' });
    expect(fetchMock.mock.calls[0][0]).toBe('/api/jobs?q=react&limit=10');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  it('returns null for 204 responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 204 }));
    expect(await api.unsave('1')).toBeNull();
  });

  it('turns backend errors into ApiError with field messages', async () => {
    vi.stubGlobal('fetch', respond(400, { error: 'Please check the highlighted fields.', fields: { email: 'Enter a valid email address.' } }));
    const err = await api.register({}).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(400);
    expect(err.fields.email).toBe('Enter a valid email address.');
  });

  it('explains an unreachable server and tolerates non-JSON error bodies', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('down')));
    expect((await api.me().catch((e) => e)).message).toMatch(/Cannot reach the server/);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 502, statusText: 'Bad Gateway', json: async () => { throw new Error('html'); } }));
    expect((await api.me().catch((e) => e)).message).toBe('Bad Gateway');
  });

  it('survives unavailable storage', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } });
    expect(tokenStore.get()).toBeNull();
    expect(() => tokenStore.set('x')).not.toThrow();
    expect(() => tokenStore.clear()).not.toThrow();
  });
});
