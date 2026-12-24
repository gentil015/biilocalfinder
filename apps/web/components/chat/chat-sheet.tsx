'use client';

import type { ReactNode } from 'react';

export { Sheet as ChatSheet } from '@/components/ui/sheet';

export function SheetRow({
  icon,
  label,
  hint,
  danger,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  hint?: string;
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-[3.25rem] w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-ink-50 ${
        danger ? 'text-danger-700' : 'text-ink-900'
      }`}
    >
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
          danger ? 'bg-danger-50' : 'bg-brand-50 text-brand-700'
        }`}
        aria-hidden="true"
      >
        {icon}
      </span>
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="block text-xs text-ink-500">{hint}</span>}
      </span>
    </button>
  );
}
