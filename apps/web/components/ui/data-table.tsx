'use client';

import type { ReactNode } from 'react';
import { useI18n } from '@/components/locale-provider';
import { EmptyState, ErrorState } from '@/components/ui/page';

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  /** The name of the record. Leads the row on a phone and has no label there. */
  primary?: boolean;
  /** Numbers line up on the right. */
  align?: 'right';
  /** Row buttons; full width on a phone. */
  actions?: boolean;
  className?: string;
}

/**
 * Compact rows on a computer; on a phone every row becomes a labelled block, so
 * nobody scrolls sideways. Loading, failed and empty are part of the table.
 */
export function DataTable<T>({
  label,
  columns,
  rows,
  rowKey,
  error,
  onRetry,
  empty,
}: {
  label: string;
  columns: Column<T>[];
  /** null while loading. */
  rows: T[] | null;
  rowKey: (row: T) => string;
  error?: string | null;
  onRetry?: () => void;
  empty: { title: string; body?: string; action?: ReactNode };
}) {
  const { translateMessage: tr } = useI18n();
  if (error) return <ErrorState title={error} onRetry={onRetry} />;
  if (rows?.length === 0) return <EmptyState {...empty} />;

  return (
    <div className="surface-card overflow-hidden">
      <div className="md:overflow-x-auto">
        <table role="table" aria-label={tr(label)} aria-busy={!rows} className="table data-table">
          <thead role="rowgroup">
            <tr role="row">
              {columns.map((column) => (
                <th key={column.header} role="columnheader" scope="col" className={column.align === 'right' ? '!text-right' : undefined}>
                  {column.actions ? <span className="sr-only">{tr(column.header)}</span> : tr(column.header)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {rows
              ? rows.map((row) => (
                  <tr key={rowKey(row)} role="row">
                    {columns.map((column) => (
                      <td
                        key={column.header}
                        role="cell"
                        data-label={column.primary || column.actions ? undefined : tr(column.header)}
                        className={`${column.primary ? 'is-primary' : ''} ${column.actions ? 'is-actions' : ''} ${
                          column.align === 'right' ? 'md:text-right' : ''
                        } ${column.className ?? ''}`}
                      >
                        {column.cell(row)}
                      </td>
                    ))}
                  </tr>
                ))
              : Array.from({ length: 6 }, (_, index) => (
                  <tr key={index} role="row">
                    {columns.map((column, cell) => (
                      <td key={column.header} role="cell" className={cell > 1 ? 'max-md:hidden' : undefined}>
                        <div className={`skeleton h-4 ${cell === 0 ? 'w-40' : 'w-20'}`} />
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      {!rows && (
        <p role="status" className="sr-only">
          {tr('Loading…')}
        </p>
      )}
    </div>
  );
}
