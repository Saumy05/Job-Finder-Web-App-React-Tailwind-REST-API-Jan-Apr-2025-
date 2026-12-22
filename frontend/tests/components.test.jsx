import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import FilterPanel from '../src/components/FilterPanel.jsx';
import JobCard from '../src/components/JobCard.jsx';
import Pagination from '../src/components/Pagination.jsx';
import { Field, StatusBadge } from '../src/components/ui.jsx';
import { DEFAULT_FILTERS } from '../src/lib/filters.js';

// React's server renderer separates adjacent text nodes with <!-- --> markers.
const render = (el) => renderToString(<MemoryRouter>{el}</MemoryRouter>).replaceAll('<!-- -->', '');

const now = new Date('2025-03-10T12:00:00Z').getTime();
const job = {
  _id: 'abc123', title: 'Senior Backend Engineer', company: 'Acme Labs', location: 'Berlin, Germany', type: 'full-time',
  remote: true, salaryMin: 80000, salaryMax: 110000, currency: 'USD', skills: ['node.js', 'mongodb', 'a', 'b', 'c', 'd', 'e'],
  createdAt: new Date(now - 3 * 86400000).toISOString(),
};

describe('JobCard', () => {
  it('shows the essentials and links to the detail page', () => {
    const html = render(<JobCard job={job} now={now} />);
    expect(html).toContain('href="/jobs/abc123"');
    expect(html).toContain('Senior Backend Engineer');
    expect(html).toContain('Acme Labs · Berlin, Germany · Remote OK');
    expect(html).toContain('$80k – $110k');
    expect(html).toContain('Full-time');
    expect(html).toContain('3 days ago');
  });
  it('shows at most five skills and omits the salary when none is listed', () => {
    const html = render(<JobCard job={{ ...job, salaryMin: undefined, salaryMax: undefined }} now={now} />);
    expect(html).not.toMatch(/\$\d/);
    expect((html.match(/rounded-full bg-indigo-50/g) || []).length).toBe(5);
  });
  it('escapes hostile text coming from the API', () => {
    const html = render(<JobCard job={{ ...job, title: '<img src=x onerror=alert(1)>' }} now={now} />);
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img');
  });
});

describe('FilterPanel', () => {
  const noop = () => {};
  it('reflects the current filters', () => {
    const html = render(<FilterPanel filters={{ ...DEFAULT_FILTERS, q: 'react', type: ['contract'], remote: 'true' }} onChange={noop} />);
    expect(html).toContain('value="react"');
    expect(html).toMatch(/<input type="checkbox" checked=""[^>]*\/> Contract/);
    expect(html).not.toMatch(/<input type="checkbox" checked=""[^>]*\/> Full-time/);
    expect(html).toContain('Clear 3 filters');
  });
  it('offers no clear button when nothing is filtered', () => {
    expect(render(<FilterPanel filters={DEFAULT_FILTERS} onChange={noop} />)).not.toContain('Clear');
  });
  it('labels every control for screen readers', () => {
    const html = render(<FilterPanel filters={DEFAULT_FILTERS} onChange={noop} />);
    for (const id of ['q', 'location', 'remote', 'salaryMin', 'sort']) expect(html).toContain(`for="${id}"`);
  });
});

describe('Pagination', () => {
  it('renders nothing for a single page', () => {
    expect(render(<Pagination page={1} pages={1} onPage={() => {}} />)).toBe('');
  });
  it('marks the current page and disables the ends', () => {
    const html = render(<Pagination page={1} pages={5} onPage={() => {}} />);
    expect(html).toContain('aria-current="page"');
    expect(html).toMatch(/disabled=""[^>]*>Previous/);
    expect(html).not.toMatch(/disabled=""[^>]*>Next/);
  });
});

describe('ui primitives', () => {
  it('shows an accessible error beside a field', () => {
    const html = render(<Field label="Email" htmlFor="email" error="Enter a valid email address."><input id="email" /></Field>);
    expect(html).toContain('role="alert"');
    expect(html).toContain('Enter a valid email address.');
  });
  it('maps application statuses to friendly labels', () => {
    expect(render(<StatusBadge status="rejected" />)).toContain('Not selected');
    expect(render(<StatusBadge status="reviewing" />)).toContain('In review');
  });
});
