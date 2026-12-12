'use client';

import { useEffect, useState } from 'react';
import { aiApi } from '@/lib/api';
import { PageHeader, Panel, StatCard, Skeleton } from '@/components/ui/page';
import { Activity, Bot, Shield } from 'lucide-react';

export default function AdminAiPage() {
  const [settings, setSettings] = useState<any>(null);
  const [usage, setUsage] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const [s, u] = await Promise.all([aiApi.adminSettings(), aiApi.adminUsage(30)]);
      setSettings(s); setUsage(u);
    } catch (e: any) { setError(e?.message || 'Failed to load AI settings'); }
  };
  useEffect(() => { load(); }, []);

  const toggle = async (key: string) => {
    if (!settings?.settings) return;
    setSaving(true);
    try {
      const next = { ...settings.settings, features: { ...settings.settings.features, [key]: !settings.settings.features[key] } };
      const res = await aiApi.adminUpdateSettings(next);
      setSettings((p: any) => ({ ...p, settings: res.settings, providers: res.providers }));
    } finally { setSaving(false); }
  };

  return (
    <main className="page-workspace py-6 md:py-8">
      <PageHeader eyebrow="Admin" title="AI management" description="Control BII AI features, provider availability, and usage. Existing marketplace features continue working even when AI is disabled." />
      {error && <div className="alert alert-error mb-6" role="alert"><span>{error}</span></div>}
      {!settings ? <div className="grid gap-3 sm:grid-cols-3">{Array.from({length:3},(_,i)=><Skeleton key={i} className="h-24 rounded-xl" />)}</div> : (
        <>
          <section className="grid gap-3 sm:grid-cols-3 mb-6">
            <StatCard icon={Bot} label="AI enabled" value={settings.settings.enabled ? 'Yes' : 'No'} sub={`Default provider: ${settings.settings.defaultProvider}`} />
            <StatCard icon={Activity} label="AI requests (30d)" value={String(usage?.total ?? 0)} sub={`${usage?.errors ?? 0} errors`} tone={(usage?.errors ?? 0) > 0 ? 'warning' : 'neutral'} />
            <StatCard icon={Shield} label="Configured providers" value={String((settings.providers||[]).filter((p:any)=>p.configured).length)} sub={(settings.providers||[]).map((p:any)=>`${p.name}:${p.configured?'on':'off'}`).join(' · ')} />
          </section>
          <Panel title="Feature controls">
            <div className="grid gap-2 sm:grid-cols-2">
              {Object.entries(settings.settings.features || {}).map(([key, enabled]: any) => (
                <label key={key} className="flex items-center justify-between rounded-lg border border-ink-200 px-3 py-2 text-sm">
                  <span className="text-ink-800">{key.replaceAll('_',' ')}</span>
                  <button disabled={saving} onClick={() => toggle(key)} className={`rounded-full px-3 py-1 text-xs font-semibold ${enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-ink-100 text-ink-600'}`}>{enabled ? 'Enabled' : 'Disabled'}</button>
                </label>
              ))}
            </div>
            <p className="mt-4 text-xs text-ink-500">Provider keys are configured via server environment variables and are never exposed to the browser. Model/provider routing uses configured providers with automatic fallback.</p>
          </Panel>
        </>
      )}
    </main>
  );
}
