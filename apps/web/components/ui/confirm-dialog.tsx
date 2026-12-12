'use client';

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useDialogA11y } from '@/components/ui/use-dialog-a11y';

export interface ConfirmOptions {
  title: string;
  body?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Tints the confirm button red. Use for destructive or irreversible actions. */
  destructive?: boolean;
  /**
   * Typed confirmation for irreversible actions: the confirm button stays
   * disabled until the user types exactly `expected` (e.g. an account email).
   */
  requireText?: {
    label: string;
    expected: string;
    hint?: string;
  };
}

type ConfirmState = ConfirmOptions;

/**
 * One confirmation surface for destructive actions, replacing
 * `window.confirm`. It uses the same focus trap / Escape / focus-restore
 * behaviour as every other dialog, and the copy can explain consequences
 * instead of squeezing them into a browser prompt.
 */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  requireText,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  requireText?: ConfirmOptions['requireText'];
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const titleId = useId();
  const bodyId = useId();
  const inputId = useId();
  const panelRef = useDialogA11y<HTMLDivElement>(open, onCancel);
  const [typed, setTyped] = useState('');
  const expected = requireText?.expected;

  useEffect(() => {
    if (!open) setTyped('');
  }, [open, expected]);

  if (!open) return null;

  const typedMatches = !requireText || typed === requireText.expected;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-home-night/40 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onCancel}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={body ? bodyId : undefined}
        className="animate-slide-up-sheet w-full rounded-t-3xl border border-ink-200 bg-surface p-5 shadow-2xl outline-none sm:max-w-md sm:rounded-3xl sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          {destructive && (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-danger-50 text-danger-600">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            <h2 id={titleId} className="font-display text-lg font-bold text-ink-950">
              {title}
            </h2>
            {body && (
              <p id={bodyId} className="mt-1.5 text-sm leading-relaxed text-ink-600">
                {body}
              </p>
            )}
          </div>
        </div>

        {requireText && (
          <div className="mt-4">
            <label htmlFor={inputId} className="label">
              {requireText.label}
            </label>
            <input
              id={inputId}
              type="text"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              className="input"
            />
            {requireText.hint && <p className="mt-1 text-xs text-ink-500">{requireText.hint}</p>}
          </div>
        )}

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onCancel} className="btn-secondary">
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!typedMatches}
            className={destructive ? 'btn-primary bg-danger-600 hover:bg-danger-700' : 'btn-primary'}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Promise-based wrapper so existing guarded flows keep their shape:
 *
 *   const { confirm, dialog } = useConfirm();
 *   if (!(await confirm({ title: 'Suspend this account?' }))) return;
 *   ...
 *   return <>{dialog} ...</>;
 */
export function useConfirm() {
  const [state, setState] = useState<ConfirmState | null>(null);
  const resolverRef = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback((options: ConfirmOptions) => {
    // If a prompt is somehow already open, treat it as cancelled before
    // replacing it, so its awaiter never hangs.
    resolverRef.current?.(false);
    setState(options);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const close = useCallback((value: boolean) => {
    resolverRef.current?.(value);
    resolverRef.current = null;
    setState(null);
  }, []);

  const dialog: ReactNode = (
    <ConfirmDialog
      open={state !== null}
      title={state?.title ?? ''}
      body={state?.body}
      confirmLabel={state?.confirmLabel}
      cancelLabel={state?.cancelLabel}
      destructive={state?.destructive}
      requireText={state?.requireText}
      onConfirm={() => close(true)}
      onCancel={() => close(false)}
    />
  );

  return { confirm, dialog };
}
