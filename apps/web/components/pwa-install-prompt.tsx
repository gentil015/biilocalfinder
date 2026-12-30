'use client';

import { useEffect, useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { forgetInstallEvent, installEvent, isIos, onAskToInstall, useInstallState } from '@/lib/install';
import { useDialogA11y } from '@/components/ui/use-dialog-a11y';

const DISMISS_KEY = 'bii-install-dismissed-at';
const DISMISS_DAYS = 14;
const SHOW_DELAY_MS = 3000;

const isPhone = () => isIos() || /android|mobile/i.test(navigator.userAgent);

/** A first visit is for looking around; the question comes with the second. */
function cameBack() {
  try {
    if (!window.sessionStorage.getItem('bii-visit')) {
      window.sessionStorage.setItem('bii-visit', '1');
      window.localStorage.setItem('bii-visits', String(Number(window.localStorage.getItem('bii-visits')) + 1));
    }
    return Number(window.localStorage.getItem('bii-visits')) > 1;
  } catch {
    return false;
  }
}

function rememberAsked() {
  try {
    window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    // Without storage it asks again on another visit.
  }
}

function wasRecentlyDismissed() {
  try {
    const raw = window.localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const dismissedAt = Number(raw);
    return Number.isFinite(dismissedAt) && Date.now() - dismissedAt < DISMISS_DAYS * 86_400_000;
  } catch {
    return false;
  }
}

/**
 * Offers to put the website on the home screen: by itself on a phone, from the
 * second visit, and any time from "App and data". Chrome has an install
 * question we can open; an iPhone has not, so it shows the two steps.
 */
export function PwaInstallPrompt() {
  const { translateMessage: tr } = useI18n();
  const [visible, setVisible] = useState(false);
  const state = useInstallState();
  const ios = state === 'ios';
  const dialogRef = useDialogA11y<HTMLDivElement>(visible, dismiss);

  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/service-worker.js').catch(() => {});
    }
    return onAskToInstall(() => setVisible(true));
  }, []);

  useEffect(() => {
    if (state === 'installed') return setVisible(false);
    if (!cameBack() || state === 'no' || !isPhone() || wasRecentlyDismissed()) return;
    const timer = window.setTimeout(() => setVisible(true), SHOW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [state]);

  function dismiss() {
    setVisible(false);
    rememberAsked();
  }

  async function install() {
    const event = installEvent();
    if (!event) return;
    await event.prompt();
    await event.userChoice;
    // The browser lets us ask one time only.
    dismiss();
    forgetInstallEvent();
  }

  if (!visible) return null;

  const canInstall = state === 'ready';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-home-forest/60 p-4 sm:items-center"
      onClick={dismiss}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-app-title"
        className="w-full max-w-sm surface-card p-5 shadow-2xl outline-none"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
            <Smartphone className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="install-app-title" className="card-title">
              {tr('Install BII on your phone')}
            </h2>
            <p className="mt-1 text-sm text-ink-600">
              {ios
                ? tr('Add BII to your home screen for one-tap access.')
                : tr('Get the app for faster access and notifications.')}
            </p>
          </div>
          <button
            onClick={dismiss}
            aria-label={tr('Not now')}
            className="icon-btn -mr-1 -mt-1"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {ios && (
          <div className="mt-4 space-y-2 rounded-lg bg-ink-50 p-3 text-sm text-ink-700">
            <p className="flex items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface text-brand-700 shadow-xs">
                <Share className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              {tr('Tap the Share button in Safari.')}
            </p>
            <p className="flex items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface text-brand-700 shadow-xs">
                <PlusSquare className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              {tr('Choose “Add to Home Screen”.')}
            </p>
          </div>
        )}

        <div className="mt-5 flex gap-2">
          {canInstall && (
            <button onClick={install} className="btn-primary flex-1">
              <Download className="h-4 w-4" aria-hidden="true" />
              {tr('Install app')}
            </button>
          )}
          <button
            onClick={dismiss}
            className={canInstall ? 'btn-secondary flex-1' : 'btn-primary w-full'}
          >
            {ios ? tr('Got it') : tr('Not now')}
          </button>
        </div>
      </div>
    </div>
  );
}
