'use client';

import { useSyncExternalStore } from 'react';
import { WifiOff } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';

function subscribe(update: () => void) {
  window.addEventListener('online', update);
  window.addEventListener('offline', update);
  return () => {
    window.removeEventListener('online', update);
    window.removeEventListener('offline', update);
  };
}

/** Says why nothing loads, while the page that was open stays readable. */
export function ConnectionNotice() {
  const { translateMessage: tr } = useI18n();
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  return (
    <div role="status">
      {!online && (
        <p className="flex items-center justify-center gap-2 bg-ink-950 px-4 py-2 text-sm font-semibold text-canvas">
          <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{tr('No internet connection')}</span>
          <a href="/offline.html" className="underline underline-offset-4">{tr('My saved jobs')}</a>
        </p>
      )}
    </div>
  );
}
