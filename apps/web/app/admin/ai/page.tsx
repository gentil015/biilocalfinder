'use client';

import { useCallback, useEffect, useState } from 'react';
import { aiApi } from '@/lib/api';
import { ErrorState, LoadingBlock, PageHeader, Panel, StatCard } from '@/components/ui/page';
import { Switch } from '@/components/ui/switch';

const FEATURES: Record<string, string> = {
  assistant_chat: 'Help chat',
  search_parse: 'Understand search sentences',
  request_assist: 'Help clients write a request',
  booking_assist: 'Help with bookings',
  provider_description: 'Write a business description',
  provider_profile_tips: 'Profile advice',
  provider_reply: 'Draft replies to clients',
  quote_draft: 'Draft offers',
  business_insights: 'Business advice',
  translation: 'Translation',
  support_answer: 'Support answers',
  ai_assistant: 'Assistant',
  ai_voice: 'Voice',
};

export default function AdminAiPage() {
  const [settings, setSettings] = useState<any>(null);
  const [usage, setUsage] = useState<any>(null);
  const [error, setError] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError(false);
    try {
      const [nextSettings, nextUsage] = await Promise.all([aiApi.adminSettings(), aiApi.adminUsage(30)]);
      setSettings(nextSettings);
      setUsage(nextUsage);
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async (key: string) => {
    if (!settings?.settings) return;
    setSaving(true);
    setSaveError(false);
    try {
      const next = { ...settings.settings, features: { ...settings.settings.features, [key]: !settings.settings.features[key] } };
      const saved = await aiApi.adminUpdateSettings(next);
      setSettings((current: any) => ({ ...current, settings: saved.settings, providers: saved.providers }));
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };

  const services: any[] = settings?.providers ?? [];
  const connected = services.filter((service) => service.configured);
  const errors = usage?.errors ?? 0;

  return (
    <main className="page-workspace py-6 md:py-8">
      <PageHeader title="AI tools" description="Turn each AI tool on or off. The rest of the site works without them." />
      {error && <ErrorState title="We could not load the AI settings" onRetry={() => void load()} />}
      {!settings && !error && <LoadingBlock label="Loading AI settings…" />}
      {settings && (
        <>
          <section className="stat-strip" aria-label="AI overview">
            <StatCard label="AI tools" value={settings.settings.enabled ? 'On' : 'Off'} />
            <StatCard label="Used in 30 days" value={(usage?.total ?? 0).toLocaleString()} sub={`${errors} failed`} tone={errors > 0 ? 'warning' : 'neutral'} />
            <StatCard
              label="AI services connected"
              value={`${connected.length} of ${services.length}`}
              sub={connected.length ? connected.map((service) => service.name).join(', ') : 'Add a key on the server to connect one'}
              tone={connected.length ? 'neutral' : 'warning'}
            />
          </section>
          {saveError && <p className="alert alert-error mb-5" role="alert">The change was not saved. Try again.</p>}
          <Panel title="Tools" bodyClassName="p-0">
            <ul className="divide-y divide-ink-200">
              {Object.entries(settings.settings.features ?? {}).map(([key, enabled]) => {
                const label = FEATURES[key] ?? key.replaceAll('_', ' ');
                return (
                  <li key={key} className="flex items-center justify-between gap-4 px-5 py-2">
                    <span className="text-md font-medium text-ink-950">{label}</span>
                    <Switch checked={Boolean(enabled)} label={label} disabled={saving} onClick={() => void toggle(key)} />
                  </li>
                );
              })}
            </ul>
          </Panel>
        </>
      )}
    </main>
  );
}
