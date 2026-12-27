'use client';

import { useEffect, useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { ApiError } from '@/lib/api';
import { alertsState, turnOffAlerts, turnOnAlerts, type AlertsState } from '@/lib/push';

export function PushSubscribeButton() {
  const { translateMessage: tr } = useI18n();
  const [state, setState] = useState<AlertsState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    alertsState().then(setState, () => setState('unavailable'));
  }, []);

  async function change() {
    setBusy(true);
    setError(null);
    try {
      if (state === 'on') {
        await turnOffAlerts();
        setState('off');
      } else {
        setState(await turnOnAlerts());
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not change alerts. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (!state) return null;
  if (state === 'unavailable') return <p className="text-sm text-ink-600">{tr('This browser cannot show alerts here. Your messages stay in your list.')}</p>;
  if (state === 'blocked') return <p className="text-sm text-ink-600">{tr('Alerts are blocked in your browser. Allow them in the settings of this site, then come back.')}</p>;

  const on = state === 'on';
  const Icon = on ? BellOff : Bell;
  return (
    <div>
      <button type="button" onClick={() => void change()} disabled={busy} aria-busy={busy} className={`btn w-full ${on ? 'btn-secondary' : 'btn-primary'}`}>
        <Icon className="h-4 w-4" aria-hidden="true" />
        {tr(busy ? 'Working…' : on ? 'Turn off alerts' : 'Turn on alerts')}
      </button>
      {error && (
        <div className="alert alert-error mt-3" role="alert">
          <span>{tr(error)}</span>
        </div>
      )}
      <p className="hint">
        {tr(on ? 'This browser will get a system notification for each update.' : 'Your browser will ask you once before anything is sent.')}
      </p>
    </div>
  );
}
