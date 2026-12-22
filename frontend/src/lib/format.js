export const TYPE_LABELS = {
  'full-time': 'Full-time', 'part-time': 'Part-time', contract: 'Contract', internship: 'Internship',
};
export const JOB_TYPES = Object.keys(TYPE_LABELS);

export const STATUS_LABELS = {
  applied: 'Applied', reviewing: 'In review', interview: 'Interview', offer: 'Offer', rejected: 'Not selected',
};

const compact = (n) => (n >= 1000 ? `${+(n / 1000).toFixed(1)}k` : String(n));

/** "$80k – $110k", "From $50k", "Up to $70k", or "" when no salary is listed. */
export function formatSalary(min, max, currency = 'USD') {
  const symbol = { USD: '$', EUR: '€', GBP: '£', INR: '₹' }[currency] ?? `${currency} `;
  if (min != null && max != null) return min === max ? `${symbol}${compact(min)}` : `${symbol}${compact(min)} – ${symbol}${compact(max)}`;
  if (min != null) return `From ${symbol}${compact(min)}`;
  if (max != null) return `Up to ${symbol}${compact(max)}`;
  return '';
}

/** Relative time such as "3 days ago". `now` is injectable for tests. */
export function timeAgo(date, now = Date.now()) {
  const seconds = Math.max(0, Math.floor((now - new Date(date).getTime()) / 1000));
  const steps = [[60, 'min', 60], [3600, 'hour', 24], [86400, 'day', 7], [604800, 'week', 5]];
  if (seconds < 60) return 'just now';
  for (const [size, unit, limit] of steps) {
    const n = Math.floor(seconds / size);
    if (n < limit) return `${n} ${unit}${n === 1 ? '' : 's'} ago`;
  }
  return new Date(date).toISOString().slice(0, 10);
}

/** Normalise a comma-separated skills field into a clean, de-duplicated list. */
export const parseSkills = (text) => [...new Set(text.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean))];

/** Pages to show in a pager: always first and last, a window around the current page, gaps as null. */
export function pageWindow(page, pages, span = 1) {
  const keep = new Set([1, pages]);
  for (let p = page - span; p <= page + span; p++) if (p >= 1 && p <= pages) keep.add(p);
  const sorted = [...keep].sort((a, b) => a - b);
  return sorted.flatMap((p, i) => (i && p - sorted[i - 1] > 1 ? [null, p] : [p]));
}
