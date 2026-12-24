'use client';

import { useId, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { useDialogA11y } from '@/components/ui/use-dialog-a11y';

/** A panel that slides over the chat: from the bottom on phones, centred on computers. */
export function ChatSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { translateMessage: tr } = useI18n();
  const titleId = useId();
  const ref = useDialogA11y<HTMLDivElement>(true, onClose);
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-home-night/50 md:items-center md:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-surface p-5 pb-8 shadow-xl outline-none md:rounded-2xl md:pb-5"
      >
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id={titleId} className="card-title">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label={tr('Close')} className="btn-ghost h-11 w-11 !px-0">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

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
