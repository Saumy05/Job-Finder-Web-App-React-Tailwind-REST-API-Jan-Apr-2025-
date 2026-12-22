import { pageWindow } from '../lib/format.js';
import { btn } from './ui.jsx';

export default function Pagination({ page, pages, onPage }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-6 flex flex-wrap items-center justify-center gap-1">
      <button className={btn.secondary} disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      {pageWindow(page, pages).map((p, i) => (p === null
        ? <span key={`gap-${i}`} className="px-2 text-slate-500" aria-hidden="true">…</span>
        : (
          <button
            key={p}
            onClick={() => onPage(p)}
            aria-current={p === page ? 'page' : undefined}
            className={p === page ? btn.primary : btn.secondary}
          >{p}</button>
        )))}
      <button className={btn.secondary} disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </nav>
  );
}
