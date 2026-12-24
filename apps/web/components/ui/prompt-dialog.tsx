'use client';

import { useI18n } from '@/components/locale-provider';
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useDialogA11y } from '@/components/ui/use-dialog-a11y';

export interface PromptOptions {
  title: string;
  body?: string;
  label: string;
  placeholder?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Require at least `minLength` characters (default 1) before confirming. */
  minLength?: number;
  /** Render a textarea instead of a single-line input. */
  multiline?: boolean;
}

/**
 * Text-entry dialog for flows that used `window.prompt` (an admin writing a
 * reason, a moderator leaving a note). Shares the focus trap, Escape handling
 * and focus restore of every other dialog, and can explain why the text is
 * needed instead of showing a browser prompt.
 *
 *   const { prompt, dialog } = usePrompt();
 *   const reason = await prompt({ title: 'Remove verification?', label: 'Reason', minLength: 5 });
 *   if (!reason) return;
 */
export function PromptDialog({
  open,
  title,
  body,
  label,
  placeholder,
  confirmLabel = 'Save',
  cancelLabel = 'Cancel',
  minLength = 1,
  multiline = false,
  onSubmit,
  onCancel,
}: PromptOptions & {
  open: boolean;
  minLength?: number;
  multiline?: boolean;
  onSubmit: (value: string) => void;
  onCancel: () => void;
}) {
  const { translateMessage: tr } = useI18n();
  const titleId = useId();
  const bodyId = useId();
  const inputId = useId();
  const panelRef = useDialogA11y<HTMLFormElement>(open, onCancel);
  const [value, setValue] = useState('');

  useEffect(() => {
    if (!open) setValue('');
  }, [open]);

  if (!open) return null;

  const trimmed = value.trim();
  const valid = trimmed.length >= Math.max(1, minLength);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (valid) onSubmit(trimmed);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-home-forest/60 sm:items-center sm:p-4"
      onClick={onCancel}
    >
      <form
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={body ? bodyId : undefined}
        onSubmit={submit}
        className="animate-slide-up-sheet w-full rounded-t-3xl bg-surface p-5 shadow-2xl outline-none sm:max-w-md sm:rounded-3xl sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id={titleId} className="card-title">
          {title}
        </h2>
        {body && (
          <p id={bodyId} className="body-text mt-1.5">
            {body}
          </p>
        )}

        <div className="mt-4">
          <label htmlFor={inputId} className="label">
            {label}
          </label>
          {multiline ? (
            <textarea
              id={inputId}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder={placeholder}
              rows={4}
              className="input"
            />
          ) : (
            <input
              id={inputId}
              type="text"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder={placeholder}
              autoComplete="off"
              className="input"
            />
          )}
          {minLength > 1 && (
            <p className="mt-1 text-xs text-ink-500">{tr('At least')}{' '}{minLength}{' '}{tr('characters.')}</p>
          )}
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onCancel} className="btn-secondary">
            {cancelLabel}
          </button>
          <button type="submit" disabled={!valid} className="btn-primary">
            {confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}

export function usePrompt() {
  const [state, setState] = useState<PromptOptions | null>(null);
  const resolverRef = useRef<((value: string | null) => void) | null>(null);

  const prompt = useCallback((options: PromptOptions) => {
    resolverRef.current?.(null);
    setState(options);
    return new Promise<string | null>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const close = useCallback((value: string | null) => {
    resolverRef.current?.(value);
    resolverRef.current = null;
    setState(null);
  }, []);

  const dialog: ReactNode = (
    <PromptDialog
      open={state !== null}
      title={state?.title ?? ''}
      body={state?.body}
      label={state?.label ?? ''}
      placeholder={state?.placeholder}
      confirmLabel={state?.confirmLabel}
      cancelLabel={state?.cancelLabel}
      minLength={state?.minLength}
      multiline={state?.multiline}
      onSubmit={(value) => close(value)}
      onCancel={() => close(null)}
    />
  );

  return { prompt, dialog };
}
