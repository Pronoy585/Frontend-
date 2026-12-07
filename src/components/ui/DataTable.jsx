import { Skeleton, EmptyState, ErrorState, Pagination } from './Display';
import { cx } from '../../utils/format';

/**
 * Responsive table.
 * Desktop: a normal table with a shaded header (like the reference design).
 * Mobile: each row becomes a touch-friendly card — no horizontal page overflow.
 *
 * columns: [{ key, header, render?(row), className?, primary?, hideOnMobile?, align? }]
 *   primary  -> shown as the card title on mobile
 */
export default function DataTable({
  columns, rows, loading, error, onRetry, rowKey = (r) => r._id, onRowClick,
  empty, pagination, skeletonRows = 6, rowClassName,
}) {
  const primary = columns.find((c) => c.primary) || columns[0];
  const rest = columns.filter((c) => c !== primary && !c.hideOnMobile);
  const cell = (c, row) => (c.render ? c.render(row) : row[c.key] ?? '—');

  let body;
  if (error && !rows.length) body = <ErrorState message={error} onRetry={onRetry} />;
  else if (loading && !rows.length) {
    body = (
      <div className="space-y-3 p-4" aria-busy="true" aria-label="Loading">
        {Array.from({ length: skeletonRows }).map((_, i) => <Skeleton key={i} className="h-11 w-full" />)}
      </div>
    );
  } else if (!rows.length) body = empty || <EmptyState />;
  else {
    body = (
      <>
        {/* desktop */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[640px] border-separate border-spacing-0">
            <thead>
              <tr className="bg-ink-100/70">
                {columns.map((c, i) => (
                  <th key={c.key} className={cx('th', i === 0 && 'rounded-l-xl', i === columns.length - 1 && 'rounded-r-xl', c.align === 'right' && 'text-right', c.className)}>{c.header}</th>
                ))}
              </tr>
            </thead>
            <tbody className={cx('transition-opacity', loading && 'opacity-50')}>
              {rows.map((row) => (
                <tr
                  key={rowKey(row)} onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cx('border-b border-ink-100 transition hover:bg-teal-50/60', onRowClick && 'cursor-pointer', rowClassName?.(row))}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={cx('td border-b border-ink-100', c.align === 'right' && 'text-right', c.className)}>{cell(c, row)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {/* mobile */}
        <ul className={cx('divide-y divide-ink-100 md:hidden', loading && 'opacity-50')}>
          {rows.map((row) => (
            <li key={rowKey(row)} onClick={onRowClick ? () => onRowClick(row) : undefined} className={cx('space-y-2 px-4 py-3.5', onRowClick && 'active:bg-teal-50')}>
              <div className="flex items-start justify-between gap-3 font-medium">{cell(primary, row)}</div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                {rest.map((c) => (
                  <div key={c.key} className={cx('min-w-0', c.key === 'actions' && 'col-span-2')}>
                    {c.header && c.key !== 'actions' && <dt className="text-[11px] uppercase tracking-wide text-ink-400">{c.header}</dt>}
                    <dd className="break-words">{cell(c, row)}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      </>
    );
  }

  return (
    <div className="card overflow-hidden">
      {body}
      {pagination && rows.length > 0 && <Pagination {...pagination} shown={rows.length} />}
    </div>
  );
}

export function RowActions({ children }) {
  return <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>{children}</div>;
}

export function IconBtn({ icon: Icon, label, onClick, tone = 'default', disabled }) {
  const tones = { default: 'text-ink-500 hover:bg-teal-50 hover:text-teal-900', danger: 'text-ink-500 hover:bg-bad-soft hover:text-bad' };
  return (
    <button type="button" title={label} aria-label={label} disabled={disabled} onClick={onClick} className={cx('flex h-9 w-9 items-center justify-center rounded-full transition disabled:opacity-40', tones[tone])}>
      <Icon className="h-[18px] w-[18px]" />
    </button>
  );
}
