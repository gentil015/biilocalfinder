'use client';
import { useEffect, useState } from 'react';
import { API_URL } from '@/lib/api';

export default function AdminGrowthPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setError(null);
    (async () => {
      try {
        const res = await fetch(`${API_URL}/api/analytics-events/admin/summary?days=30`, { credentials: 'include' });
        if (!res.ok) throw new Error(`Failed (${res.status})`);
        const json = await res.json();
        if (!cancelled) setData(json);
      } catch (e: any) {
        if (!cancelled) setError(e?.message || 'Failed');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink-950">Growth / Global Expansion</h1>
        <p className="text-sm text-ink-500">Analytics events summary. Feature flags are env-controlled (default off in production).</p>
      </div>
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="btn-secondary btn-sm mt-2"
          >
            Try again
          </button>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-ink-200 bg-white p-5"><div className="text-xs uppercase tracking-wide text-ink-400">Events (30d)</div><div className="mt-2 text-3xl font-bold">{data?.total ?? '—'}</div></div>
        <div className="rounded-2xl border border-ink-200 bg-white p-5"><div className="text-xs uppercase tracking-wide text-ink-400">Live region</div><div className="mt-2 text-3xl font-bold">RW</div><p className="mt-1 text-xs text-ink-500">Others waitlist via LaunchRegion config</p></div>
        <div className="rounded-2xl border border-ink-200 bg-white p-5"><div className="text-xs uppercase tracking-wide text-ink-400">Flags (env)</div><div className="mt-2 text-sm text-ink-700">FEATURE_GLOBAL_REGISTRATION<br/>FEATURE_NEARBY_DISCOVERY<br/>FEATURE_GLOBAL_LANDING<br/>FEATURE_REFERRALS</div></div>
      </div>
      <div className="rounded-2xl border border-ink-200 bg-white p-5">
        <h2 className="font-semibold">Events by name</h2>
        <div className="mt-3 space-y-2 text-sm">{(data?.byName||[]).map((r:any)=><div key={r.name} className="flex justify-between border-b border-ink-100 py-1"><span>{r.name}</span><span className="font-medium">{r._count?._all ?? 0}</span></div>)}{(!data?.byName?.length) && <p className="text-ink-400">No events yet.</p>}</div>
      </div>
      <div className="rounded-2xl border border-ink-200 bg-white p-5">
        <h2 className="font-semibold">Events by country</h2>
        <div className="mt-3 space-y-2 text-sm">{(data?.byCountry||[]).map((r:any,i:number)=><div key={i} className="flex justify-between border-b border-ink-100 py-1"><span>{r.countryCode || 'Unknown'}</span><span className="font-medium">{r._count?._all ?? 0}</span></div>)}{(!data?.byCountry?.length) && <p className="text-ink-400">No country data yet.</p>}</div>
      </div>
      <div className="rounded-2xl border border-ink-200 bg-white p-5">
        <h2 className="font-semibold">Seed a City (manual playbook)</h2>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-ink-700">
          <li>Pick a target city/country (waitlist demand + referrals).</li>
          <li>Set LaunchRegion status to <code>waitlist</code> (default) while collecting providers.</li>
          <li>Onboard 5-10 verified providers in the same category/city.</li>
          <li>Flip region to <code>live</code> in <code>apps/api/src/common/launch-regions.ts</code> and deploy.</li>
          <li>Enable flags as needed; monitor analytics/waitlist conversion.</li>
        </ol>
      </div>
    </div>
  );
}
