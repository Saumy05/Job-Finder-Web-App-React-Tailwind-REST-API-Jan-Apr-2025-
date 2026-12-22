import { buildJobQuery } from './filters.js';

// In dev, Vite proxies /api to the backend; in production set VITE_API_URL to its origin.
const BASE = import.meta.env?.VITE_API_URL ?? '';
const TOKEN_KEY = 'jobfinder.token';

export const tokenStore = {
  get: () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set: (t) => { try { localStorage.setItem(TOKEN_KEY, t); } catch { /* storage unavailable */ } },
  clear: () => { try { localStorage.removeItem(TOKEN_KEY); } catch { /* storage unavailable */ } },
};

export class ApiError extends Error {
  constructor(message, status, fields = {}) {
    super(message);
    this.status = status;
    this.fields = fields; // field-level validation messages from the backend
  }
}

async function request(path, { method = 'GET', body } = {}) {
  const headers = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
  }
  if (res.status === 204) return null;
  let data = null;
  try { data = await res.json(); } catch { /* empty or non-JSON body */ }
  if (!res.ok) throw new ApiError(data?.error || res.statusText || 'Request failed.', res.status, data?.fields);
  return data;
}

export const api = {
  register: (body) => request('/api/auth/register', { method: 'POST', body }),
  login: (body) => request('/api/auth/login', { method: 'POST', body }),
  me: () => request('/api/auth/me'),

  searchJobs: (filters) => request(`/api/jobs?${buildJobQuery(filters)}`),
  getJob: (id) => request(`/api/jobs/${id}`),
  createJob: (body) => request('/api/jobs', { method: 'POST', body }),
  updateJob: (id, body) => request(`/api/jobs/${id}`, { method: 'PUT', body }),
  deleteJob: (id) => request(`/api/jobs/${id}`, { method: 'DELETE' }),

  apply: (id, coverLetter) => request(`/api/jobs/${id}/apply`, { method: 'POST', body: { coverLetter } }),
  myApplications: () => request('/api/applications/mine'),
  saved: () => request('/api/saved'),
  save: (id) => request(`/api/jobs/${id}/save`, { method: 'POST', body: {} }),
  unsave: (id) => request(`/api/jobs/${id}/save`, { method: 'DELETE' }),

  myJobs: () => request('/api/employer/jobs'),
  applicants: (id) => request(`/api/jobs/${id}/applications`),
  setStatus: (applicationId, status) => request(`/api/applications/${applicationId}/status`, { method: 'PATCH', body: { status } }),
};
