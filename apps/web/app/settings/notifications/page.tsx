'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, AlertCircle, BellRing, MessageSquare, Mail, MessageCircle, Smartphone } from 'lucide-react';
import { notificationsApi, ApiError } from '@/lib/api';
import { PushSubscribeButton } from '@/components/push-subscribe-button';
import { useI18n } from '@/components/locale-provider';
import { PageHeader, Panel, LoadingBlock } from '@/components/ui/page';

// Column headings. These stay English in both locales for now: they are three
// single words used as column labels, and translating them would widen the
// columns without telling the reader anything the switches below don't.
const CHANNELS = [
  { key: 'inApp', label: 'In-app', icon: MessageSquare },
  { key: 'push', label: 'Push', icon: BellRing },
  { key: 'email', label: 'Email', icon: Mail },
  { key: 'sms', label: 'SMS', icon: Smartphone },
  { key: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
] as const;

type ChannelKey = (typeof CHANNELS)[number]['key'];

function ChannelSwitch({
  checked,
  label,
  onClick,
  disabled,
}: {
  checked: boolean;
  label: string;
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-10 w-11 shrink-0 items-center justify-center rounded-full transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/20 disabled:opacity-50"
    >
      <span
        aria-hidden="true"
        className={`flex h-6 w-11 items-center rounded-full transition-colors ${
          checked ? 'bg-brand-600' : 'bg-ink-200'
        }`}
      >
        <span
          className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-[22px]' : 'translate-x-0.5'
          }`}
        />
      </span>
    </button>
  );
}

export default function NotificationSettingsPage() {
  const { t, translateMessage: tr } = useI18n();
  const [prefs, setPrefs] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    setError(null);
    Promise.all([notificationsApi.getPreferences(), notificationsApi.getSettings()])
      .then(([nextPrefs, nextSettings]) => {
        setPrefs(nextPrefs);
        setSettings(nextSettings);
      })
      .catch(() => setError(t('notifications.error')))
      .finally(() => setLoading(false));
  }, [t, reloadKey]);

  async function toggle(category: string, channel: ChannelKey) {
    const current = prefs.find((p) => p.category === category);
    if (!current) return;
    if ((channel === 'sms' && !current.smsAvailable) || (channel === 'whatsapp' && !current.whatsappAvailable)) return;
    const next = { ...current, [channel]: !current[channel] };
    setPrefs((prev) => prev.map((p) => (p.category === category ? next : p)));
    setSavingKey(`${category}:${channel}`);
    setError(null);
    try {
      await notificationsApi.updatePreference({
        category,
        inApp: next.inApp,
        push: next.push,
        email: next.email,
        sms: next.sms,
        whatsapp: next.whatsapp,
      });
    } catch (err) {
      setPrefs((prev) => prev.map((p) => (p.category === category ? current : p))); // revert
      setError(err instanceof ApiError ? err.message : t('notifications.error'));
    } finally {
      setSavingKey(null);
    }
  }

  async function saveSettings(next: Record<string, unknown>) {
    setSavingSettings(true);
    setError(null);
    const previous = settings;
    setSettings((current: any) => ({ ...current, ...next }));
    try {
      setSettings(await notificationsApi.updateSettings(next));
    } catch (err) {
      setSettings(previous);
      setError(err instanceof ApiError ? err.message : t('notifications.error'));
    } finally {
      setSavingSettings(false);
    }
  }

  function channelDisabled(preference: any, key: ChannelKey) {
    if (savingKey === `${preference.category}:${key}`) return true;
    if (key === 'sms' && !preference.smsAvailable) return true;
    if (key === 'whatsapp' && !preference.whatsappAvailable) return true;
    return false;
  }

  if (loading) {
    return (
      <main className="page-narrow py-6 md:py-8">
        <LoadingBlock label={t('notifications.loading')} />
      </main>
    );
  }

  return (
    <main className="page-narrow py-6 md:py-8">
      <PageHeader
        title={t('notifications.title')}
        description={t('notifications.description')}
      />

      {error && (
        <div className="alert alert-error mb-4" role="alert">
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p>{error}</p>
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="btn-secondary btn-sm mt-2"
            >
              {tr('Try again')}
            </button>
          </div>
        </div>
      )}

      <Panel
        title={t('notifications.thisDevice')}
        description={t('notifications.thisDeviceDescription')}
        className="mb-6"
      >
        <PushSubscribeButton />
      </Panel>

      <Panel
        title={t('notifications.quietHours')}
        description={t('notifications.quietHoursDescription')}
        className="mb-6"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <ChannelSwitch
            checked={!!settings?.quietHoursEnabled}
            label={t('notifications.quietHours')}
            onClick={() =>
              void saveSettings({
                quietHoursEnabled: !settings?.quietHoursEnabled,
                // Night-time means night where this person's device is.
                notificationTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
              })
            }
            disabled={savingSettings}
          />
          <input
            type="time"
            aria-label={t('notifications.quietStart')}
            value={settings?.quietHoursStart ?? '22:00'}
            onChange={(event) => void saveSettings({ quietHoursStart: event.target.value })}
            disabled={!settings?.quietHoursEnabled || savingSettings}
            className="h-10 rounded-xl border border-ink-200 bg-surface px-3 text-sm"
          />
          <input
            type="time"
            aria-label={t('notifications.quietEnd')}
            value={settings?.quietHoursEnd ?? '07:00'}
            onChange={(event) => void saveSettings({ quietHoursEnd: event.target.value })}
            disabled={!settings?.quietHoursEnabled || savingSettings}
            className="h-10 rounded-xl border border-ink-200 bg-surface px-3 text-sm"
          />
        </div>
      </Panel>

      <Panel
        title={t('notifications.deliveryChannels')}
        description={t('notifications.deliveryChannelsDescription')}
        bodyClassName="p-0"
      >
        <ul className="divide-y divide-ink-100">
          {prefs.map((p) => {
            const channels = CHANNELS.filter(
              ({ key }) => (key !== 'sms' || p.smsAvailable) && (key !== 'whatsapp' || p.whatsappAvailable),
            );
            const active = channels.filter(({ key }) => p[key]).map(({ label }) => tr(label));
            return (
              <li key={p.category}>
                <details className="group">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-5 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold text-ink-900">{tr(p.label)}</span>
                      <span className="block truncate text-sm text-ink-500">{active.join(', ') || tr('Off')}</span>
                    </span>
                    <ChevronDown className="h-4 w-4 shrink-0 text-ink-400 transition group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <div className="px-5 pb-4">
                    <p className="text-sm text-ink-600">{tr(p.description)}</p>
                    <ul className="mt-2">
                      {channels.map(({ key, label, icon: Icon }) => (
                        <li key={key} className="flex min-h-12 items-center gap-3">
                          <Icon className="h-4 w-4 text-ink-400" aria-hidden="true" />
                          <span className="flex-1 text-sm font-medium text-ink-900">{tr(label)}</span>
                          <ChannelSwitch
                            checked={!!p[key]}
                            label={`${tr(label)}: ${tr(p.label)}`}
                            onClick={() => toggle(p.category, key)}
                            disabled={channelDisabled(p, key)}
                          />
                        </li>
                      ))}
                    </ul>
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      </Panel>
    </main>
  );
}
