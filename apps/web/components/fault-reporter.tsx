'use client';

import { useEffect } from 'react';
import { reportFault } from '@/lib/faults';

/** Catches what breaks outside a page's own error screen. */
export function FaultReporter() {
  useEffect(() => {
    const onError = (event: ErrorEvent) => reportFault(event.error ?? event.message);
    const onRejection = (event: PromiseRejectionEvent) => {
      // An answer such as "wrong password" is not a fault; the server counts its own.
      if (event.reason?.name !== 'ApiError' && !('status' in Object(event.reason))) reportFault(event.reason);
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);
  return null;
}
