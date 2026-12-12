'use client';

import { useEffect, useRef } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/**
 * Keyboard and screen-reader behaviour for a custom modal / bottom sheet.
 *
 * The app deliberately does not ship a dialog library, so every sheet used to
 * re-implement (or forget) the same four things. This hook makes them
 * consistent without changing any markup:
 *
 *   - Escape closes the sheet, from anywhere inside it;
 *   - Tab / Shift+Tab stay inside the sheet (a real focus trap);
 *   - the page behind the sheet cannot scroll;
 *   - focus moves into the sheet on open and returns to the trigger on close.
 *
 * Attach the returned ref to the dialog panel (the element that already has
 * `role="dialog"`), give that panel `tabIndex={-1}` so it can receive initial
 * focus, and keep the `aria-modal="true"` attribute on it.
 */
export function useDialogA11y<T extends HTMLElement = HTMLDivElement>(open: boolean, onClose: () => void) {
  const ref = useRef<T>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const container = ref.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';

    // Move focus into the dialog itself, not its first button: screen readers
    // then announce the dialog's accessible name before the controls.
    const focusTimer = window.setTimeout(() => {
      if (container && !container.contains(document.activeElement)) {
        container.focus();
      }
    }, 0);

    const focusables = () =>
      container
        ? Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
            (el) => el.tabIndex !== -1 && (el.offsetParent !== null || el === document.activeElement),
          )
        : [];

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab') return;

      const list = focusables();
      if (list.length === 0) {
        event.preventDefault();
        container?.focus();
        return;
      }

      const first = list[0];
      const last = list[list.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (event.shiftKey) {
        if (!active || active === first || !container?.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (!active || active === last || !container?.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown, true);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown, true);
      document.body.style.overflow = previousOverflow;
      // Returning focus to the trigger matters for keyboard users: without it
      // the next Tab press starts from the top of the document.
      previouslyFocused?.focus?.();
    };
  }, [open]);

  return ref;
}
