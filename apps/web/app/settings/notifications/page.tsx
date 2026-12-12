'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, BellRing, MessageSquare, Mail, MessageCircle, Smartphone } from 'lucide-react';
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
        eyebrow={t('common.settings')}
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
        <p className="hint">{t('notifications.smsUnavailable')}</p>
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
            onClick={() => void saveSettings({ quietHoursEnabled: !settings?.quietHoursEnabled })}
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
          <input
            aria-label={t('notifications.timezone')}
            value={settings?.notificationTimezone ?? 'Africa/Kigali'}
            onChange={(event) => void saveSettings({ notificationTimezone: event.target.value })}
            disabled={savingSettings}
            className="h-10 w-full rounded-xl border border-ink-200 bg-surface px-3 text-sm sm:w-56"
          />
        </div>
      </Panel>

      <Panel
        title={t('notifications.deliveryChannels')}
        description={t('notifications.deliveryChannelsDescription')}
        bodyClassName="p-0"
      >
        {/* Phones get one card per category with labelled switches. The matrix
            used on larger screens needs 384px, so it would force a horizontal
            scroll on every phone. */}
        <div className="sm:hidden">
          {prefs.map((p) => (
            <div key={p.category} className="border-b border-ink-100 px-4 py-4 last:border-0">
              <p className="text-sm font-semibold text-ink-900">{p.label}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-500">{p.description}</p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                {CHANNELS.map(({ key, label, icon: Icon }) => (
                  <div
                    key={key}
                    className="flex flex-col items-center gap-1 rounded-xl border border-ink-100 bg-ink-50/50 px-2 py-2.5"
                  >
                    <span className="flex items-center gap-1 text-2xs font-bold uppercase tracking-wide text-ink-500">
                      <Icon className="h-3 w-3" aria-hidden="true" />
                      {label}
                    </span>
                    <ChannelSwitch
                      checked={!!p[key]}
                      label={`${label} for ${p.label}`}
                      onClick={() => toggle(p.category, key)}
                      disabled={channelDisabled(p, key)}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="hidden table-wrap sm:block">
            <div className="min-w-[34rem]">

            <div className="grid grid-cols-[minmax(0,1fr)_repeat(5,4.5rem)] items-center gap-2 border-b border-ink-200 bg-ink-50/60 px-5 py-3">
              <span className="text-2xs font-bold uppercase tracking-wider text-ink-500">
                {t('notifications.updateType')}
              </span>
              {CHANNELS.map((c) => (
                <span
                  key={c.key}
                  className="flex items-center justify-center gap-1.5 text-2xs font-bold uppercase tracking-wider text-ink-500"
                >
                  <c.icon className="h-3 w-3" aria-hidden="true" />
                  {c.label}
                </span>
              ))}
            </div>
            {prefs.map((p) => (
              <div
                key={p.category}
                className="grid grid-cols-[minmax(0,1fr)_repeat(5,4.5rem)] items-center gap-2 border-b border-ink-100 px-5 py-4 last:border-0"
              >
                <div className="min-w-0">
                  {/* Category labels and descriptions are English-only: they
                      come from CATEGORY_LABELS in
                      apps/api/src/notifications/notification-categories.ts, so
                      translating them here would need the API to carry both
                      catalogs. Noted rather than half-done. */}
                  <p className="text-sm font-semibold text-ink-900">{p.label}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-ink-500">{p.description}</p>
                </div>
                {CHANNELS.map(({ key, label }) => (
                  <div key={key} className="flex justify-center">
                    <ChannelSwitch
                      checked={!!p[key]}
                      label={`${label} for ${p.label}`}
                      onClick={() => toggle(p.category, key)}
                      disabled={channelDisabled(p, key)}
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </Panel>
    </main>
  );
}
