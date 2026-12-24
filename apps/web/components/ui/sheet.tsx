'use client';

import { useId, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { useDialogA11y } from '@/components/ui/use-dialog-a11y';

/**
 * The one panel that opens over a page: from the bottom on phones, where a
 * thumb reaches it, and centred on larger screens.
 */
export function Sheet({
  title,
  onClose,
  children,
  footer,
  size = 'md',
  className = '',
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  /** Stays visible while the content scrolls. */
  footer?: ReactNode;
  size?: 'md' | 'lg';
  /** On the backdrop, for example to hide it above a breakpoint. */
  className?: string;
}) {
  const { translateMessage: tr } = useI18n();
  const titleId = useId();
  const ref = useDialogA11y<HTMLDivElement>(true, onClose);
  return (
    <div
      className={`animate-fade-in fixed inset-0 z-50 flex items-end justify-center bg-home-forest/60 md:items-center md:p-6 ${className}`}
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
        className={`animate-slide-up-sheet flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-surface shadow-2xl outline-none md:rounded-3xl ${
          size === 'lg' ? 'md:max-w-2xl' : 'md:max-w-md'
        }`}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-ink-200 py-2 pl-5 pr-2">
          <h2 id={titleId} className="card-title">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label={tr('Close')} className="icon-btn">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          {children}
        </div>
        {footer && (
          <div className="shrink-0 border-t border-ink-200 px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">{footer}</div>
        )}
      </div>
    </div>
  );
}
