'use client';

import { useState } from 'react';
import { BellRing } from 'lucide-react';
import { PageHeader, Panel } from '@/components/ui/page';
import { notificationsApi } from '@/lib/api';

const CHANNELS = ['inApp', 'push', 'email', 'sms', 'whatsapp'] as const;
const PRIORITIES = ['low', 'normal', 'high', 'critical'] as const;
const ROLES = ['', 'CLIENT', 'PROVIDER', 'ADMIN'] as const;
const CATEGORIES = ['', 'SYSTEM', 'ACCOUNT', 'SECURITY', 'PAYMENTS', 'BOOKINGS', 'MESSAGES', 'QUOTES', 'REVIEWS', 'TRUST', 'SUBSCRIPTION', 'DISCOVERY'] as const;

export default function AdminNotificationsPage() {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [role, setRole] = useState<string>('');
  const [category, setCategory] = useState<string>('');
  const [userIds, setUserIds] = useState('');
  const [channels, setChannels] = useState<string[]>(['inApp', 'push', 'email']);
  const [priority, setPriority] = useState<string>('normal');
  const [sendAt, setSendAt] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [reminders, setReminders] = useState<any>(null);

  async function send() {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const response = await notificationsApi.broadcast({
        title,
        body,
        ...(role ? { role } : {}),
        ...(category ? { category } : {}),
        ...(userIds.trim() ? { userIds: userIds.split(',').map((value) => value.trim()).filter(Boolean) } : {}),
        channels,
        priority,
        ...(sendAt ? { sendAt: new Date(sendAt).toISOString() } : {}),
      });
      setResult(sendAt ? `Scheduled for ${response.recipients} recipients.` : `Queued for ${response.recipients} recipients.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Broadcast could not be queued.');
    } finally {
      setBusy(false);
    }
  }

  async function loadAnalytics() {
    try {
      setAnalytics(await notificationsApi.getDeliveries());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delivery analytics could not be loaded.');
    }
  }

  async function loadReminders() {
    try {
      setReminders(await notificationsApi.getReminderMonitoring());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reminder monitoring could not be loaded.');
    }
  }

  return (
    <main className="page-workspace py-6">
      <PageHeader
        eyebrow="Admin"
        title="Notifications"
        description="Send targeted announcements and inspect real provider delivery results."
      />

      {error ? <div className="alert alert-error mb-4" role="alert">{error}</div> : null}
      {result ? <div className="alert alert-success mb-4" role="status">{result}</div> : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Broadcast" description="Every switch respects recipient preferences; security notices remain mandatory.">
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Title
              <input value={title} onChange={(event) => setTitle(event.target.value)} className="h-11 rounded-xl border border-ink-200 px-3" />
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Message
              <textarea value={body} onChange={(event) => setBody(event.target.value)} rows={5} className="rounded-xl border border-ink-200 px-3 py-2" />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs font-semibold">
                Role
                <select value={role} onChange={(event) => setRole(event.target.value)} className="h-11 rounded-xl border border-ink-200 px-3">
                  {ROLES.map((value) => <option key={value} value={value}>{value || 'Any role (requires category)'}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold">
                Category
                <select value={category} onChange={(event) => setCategory(event.target.value)} className="h-11 rounded-xl border border-ink-200 px-3">
                  {CATEGORIES.map((value) => <option key={value} value={value}>{value || 'Default'}</option>)}
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-1 text-xs font-semibold">
              Specific user IDs (comma separated)
              <input value={userIds} onChange={(event) => setUserIds(event.target.value)} className="h-11 rounded-xl border border-ink-200 px-3" />
            </label>
            <fieldset className="flex flex-wrap gap-3">
              {CHANNELS.map((channel) => (
                <label key={channel} className="flex items-center gap-1.5 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={channels.includes(channel)}
                    onChange={(event) =>
                      setChannels((current) =>
                        event.target.checked ? [...current, channel] : current.filter((value) => value !== channel),
                      )
                    }
                  />
                  {channel}
                </label>
              ))}
            </fieldset>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-xs font-semibold">
                Priority
                <select value={priority} onChange={(event) => setPriority(event.target.value)} className="h-11 rounded-xl border border-ink-200 px-3">
                  {PRIORITIES.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold">
                Send at (optional)
                <input type="datetime-local" value={sendAt} onChange={(event) => setSendAt(event.target.value)} className="h-11 rounded-xl border border-ink-200 px-3" />
              </label>
            </div>
            <button
              type="button"
              className="btn-primary w-full"
              disabled={busy || !title.trim() || !body.trim() || (!role && !category && !userIds.trim())}
              onClick={() => void send()}
            >
              <BellRing className="h-4 w-4" aria-hidden="true" />
              {busy ? 'Queueing…' : sendAt ? 'Schedule broadcast' : 'Send broadcast'}
            </button>
          </div>
        </Panel>

        <Panel title="Delivery results" description="Provider acceptance is tracked separately from in-app delivery.">
          <button type="button" className="btn-secondary mb-4" onClick={() => void loadAnalytics()}>Refresh results</button>
          {analytics ? (
            <div className="flex flex-col gap-4">
              <pre className="overflow-auto rounded-xl bg-ink-50 p-3 text-xs">{JSON.stringify({ byStatus: analytics.byStatus, byChannel: analytics.byChannel }, null, 2)}</pre>
              <div className="space-y-2">
                {analytics.recent?.slice(0, 10).map((row: any) => (
                  <div key={row.id} className="rounded-xl border border-ink-100 p-3 text-xs">
                    <p className="font-semibold">{row.channel} · {row.status}</p>
                    <p className="text-ink-500">{row.provider ?? 'in-app'}{row.error ? ` — ${row.error}` : ''}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-ink-500">No delivery data loaded yet.</p>
          )}
        </Panel>
      </div>

      <div className="mt-6">
        <Panel title="Reminder monitoring" description="Reminder windows and delivery/outbox health (last 24h summary)." actions={<button className="btn btn-secondary btn-sm" onClick={() => void loadReminders()}>Refresh</button>}>
          {reminders ? (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-ink-100 p-3"><p className="text-xs text-ink-500">Sent (24h)</p><p className="text-lg font-semibold">{reminders.summary24h?.sent ?? 0}</p></div>
                <div className="rounded-lg border border-ink-100 p-3"><p className="text-xs text-ink-500">Failed (24h)</p><p className="text-lg font-semibold">{reminders.summary24h?.failed ?? 0}</p></div>
                <div className="rounded-lg border border-ink-100 p-3"><p className="text-xs text-ink-500">Cancelled (24h)</p><p className="text-lg font-semibold">{reminders.summary24h?.cancelled ?? 0}</p></div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-ink-100 p-3"><p className="text-xs text-ink-500">Upcoming bookings</p><p className="text-lg font-semibold">{reminders.windows?.upcomingBookings ?? 0}</p></div>
                <div className="rounded-lg border border-ink-100 p-3"><p className="text-xs text-ink-500">Expiring subs (7d)</p><p className="text-lg font-semibold">{reminders.windows?.expiringSubscriptionsWithin7Days ?? 0}</p></div>
                <div className="rounded-lg border border-ink-100 p-3"><p className="text-xs text-ink-500">Pending requests &gt;24h</p><p className="text-lg font-semibold">{reminders.windows?.pendingRequestsOver24h ?? 0}</p></div>
              </div>
              <pre className="overflow-auto rounded-xl bg-ink-50 p-3 text-xs">{JSON.stringify({ outboxCounts: reminders.outboxCounts, deliveries24h: reminders.deliveries24h, recentOutbox: reminders.recentOutbox?.slice?.(0, 10) ?? reminders.recentOutbox }, null, 2)}</pre>
            </div>
          ) : (
            <p className="text-sm text-ink-500">Load reminder monitoring to inspect scheduled/sent/failed/cancelled reminder activity.</p>
          )}
        </Panel>
      </div>
    </main>
  );
}
