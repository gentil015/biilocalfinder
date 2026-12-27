'use client';

import { useState } from 'react';
import { BellRing } from 'lucide-react';
import { PageHeader, Panel } from '@/components/ui/page';
import { notificationsApi } from '@/lib/api';

const CHANNELS = ['inApp', 'push', 'email', 'sms', 'whatsapp'] as const;
const PRIORITIES = ['low', 'normal', 'high', 'critical'] as const;
const ROLES = ['', 'CLIENT', 'PROVIDER', 'ADMIN'] as const;
const CATEGORIES = ['', 'SYSTEM', 'ACCOUNT', 'SECURITY', 'PAYMENTS', 'BOOKINGS', 'MESSAGES', 'QUOTES', 'REVIEWS', 'TRUST', 'SUBSCRIPTION', 'DISCOVERY'] as const;

const ROLE_LABEL: Record<string, string> = { '': 'Everyone in a topic', CLIENT: 'Clients', PROVIDER: 'Providers', ADMIN: 'Admins' };
const CHANNEL_LABEL: Record<(typeof CHANNELS)[number], string> = { inApp: 'In the app', push: 'Phone alert', email: 'Email', sms: 'SMS', whatsapp: 'WhatsApp' };

function words(value: string) {
  const text = value.replace(/([a-z])([A-Z])/g, '$1 $2').replaceAll('_', ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function Counts({ title, counts }: { title: string; counts?: Record<string, number | undefined> }) {
  const rows = Object.entries(counts ?? {}).filter(([, count]) => typeof count === 'number');
  return (
    <div>
      <h3 className="label">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-ink-600">Nothing yet.</p>
      ) : (
        <dl className="text-sm">
          {rows.map(([key, count]) => (
            <div key={key} className="flex justify-between gap-3 border-b border-ink-200 py-2">
              <dt className="text-ink-600">{key.includes(' ') ? key : words(key)}</dt>
              <dd className="tabular font-semibold text-ink-950">{count}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

export default function AdminNotificationsPage() {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [role, setRole] = useState<string>('');
  const [category, setCategory] = useState<string>('');
  const [userIds, setUserIds] = useState('');
  const [channels, setChannels] = useState<string[]>(['inApp', 'push', 'email']);
  const [priority, setPriority] = useState<string>('normal');
  const [imageUrl, setImageUrl] = useState('');
  const [link, setLink] = useState('');
  const [sendAt, setSendAt] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [reminders, setReminders] = useState<any>(null);
  const [engagementAnalytics, setEngagementAnalytics] = useState<any>(null);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [campaignDrafts, setCampaignDrafts] = useState<Record<string, any>>({});
  const [campaignBusy, setCampaignBusy] = useState<string | null>(null);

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
        ...(imageUrl.trim() ? { imageUrl: imageUrl.trim() } : {}),
        ...(link.trim() ? { link: link.trim() } : {}),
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

  async function loadCampaigns() {
    try {
      const rows = await notificationsApi.getEngagementCampaigns();
      setCampaigns(rows);
      setCampaignDrafts(Object.fromEntries(rows.map((campaign) => [campaign.key, {
        name: campaign.name,
        enabled: campaign.enabled,
        frequencyDays: campaign.frequencyDays,
        scheduleHour: campaign.scheduleHour,
        titleTemplate: JSON.stringify(campaign.titleTemplate, null, 2),
        bodyTemplate: JSON.stringify(campaign.bodyTemplate, null, 2),
        targetingRules: JSON.stringify(campaign.targetingRules, null, 2),
      }])));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Engagement campaigns could not be loaded.');
    }
  }

  async function loadEngagementAnalytics() {
    try {
      setEngagementAnalytics(await notificationsApi.getEngagementAnalytics());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Engagement analytics could not be loaded.');
    }
  }

  async function saveCampaign(key: string) {
    const draft = campaignDrafts[key];
    if (!draft) return;
    setCampaignBusy(key);
    setError(null);
    setResult(null);
    try {
      await notificationsApi.updateEngagementCampaign(key, {
        name: draft.name,
        enabled: draft.enabled,
        frequencyDays: Number(draft.frequencyDays),
        scheduleHour: Number(draft.scheduleHour),
        titleTemplate: JSON.parse(draft.titleTemplate),
        bodyTemplate: JSON.parse(draft.bodyTemplate),
        targetingRules: JSON.parse(draft.targetingRules),
      });
      setResult('Campaign saved. The new schedule takes effect on its next run.');
      await loadCampaigns();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Campaign settings are invalid or could not be saved.');
    } finally {
      setCampaignBusy(null);
    }
  }

  return (
    <main className="page-workspace py-6 md:py-8">
      <PageHeader
        title="Notifications"
        description="Send a message to many people and check that it arrived."
      />

      {error ? <div className="alert alert-error mb-4" role="alert">{error}</div> : null}
      {result ? <div className="alert alert-success mb-4" role="status">{result}</div> : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Send a message" description="People who turned a channel off do not get it there. Security messages always arrive.">
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Title
              <input value={title} onChange={(event) => setTitle(event.target.value)} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Message
              <textarea value={body} onChange={(event) => setBody(event.target.value)} rows={5} />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Picture address (optional)
                <input value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} placeholder="https://…" inputMode="url" />
              </label>
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Page to open (optional)
                <input value={link} onChange={(event) => setLink(event.target.value)} placeholder="/search" />
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Role
                <select value={role} onChange={(event) => setRole(event.target.value)}>
                  {ROLES.map((value) => <option key={value} value={value}>{ROLE_LABEL[value]}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Topic
                <select value={category} onChange={(event) => setCategory(event.target.value)}>
                  {CATEGORIES.map((value) => <option key={value} value={value}>{value ? words(value) : 'Any'}</option>)}
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Only these user IDs (optional, separated by commas)
              <input value={userIds} onChange={(event) => setUserIds(event.target.value)} />
            </label>
            <fieldset className="flex flex-wrap gap-x-5">
              <legend className="text-sm font-semibold">Send by</legend>
              {CHANNELS.map((channel) => (
                <label key={channel} className="flex min-h-11 items-center gap-2 text-md">
                  <input
                    type="checkbox"
                    checked={channels.includes(channel)}
                    onChange={(event) =>
                      setChannels((current) =>
                        event.target.checked ? [...current, channel] : current.filter((value) => value !== channel),
                      )
                    }
                  />
                  {CHANNEL_LABEL[channel]}
                </label>
              ))}
            </fieldset>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Priority
                <select value={priority} onChange={(event) => setPriority(event.target.value)}>
                  {PRIORITIES.map((value) => <option key={value} value={value}>{words(value)}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Send at (optional)
                <input type="datetime-local" value={sendAt} onChange={(event) => setSendAt(event.target.value)} />
              </label>
            </div>
            <button
              type="button"
              className="btn-primary w-full"
              disabled={busy || !title.trim() || !body.trim() || (!role && !category && !userIds.trim())}
              onClick={() => void send()}
            >
              <BellRing className="h-4 w-4" aria-hidden="true" />
              {busy ? 'Queueing…' : sendAt ? 'Schedule message' : 'Send message'}
            </button>
          </div>
        </Panel>

        <Panel title="Did messages arrive?">
          <button type="button" className="btn-secondary mb-4" onClick={() => void loadAnalytics()}>Load results</button>
          {analytics ? (
            <div className="flex flex-col gap-4">
              {analytics.reach && (
                <>
                  {!analytics.reach.webPushReady && (
                    <div className="alert alert-warning" role="status">
                      Browser alerts are off: the server has no alert keys yet.
                    </div>
                  )}
                  <Counts
                    title="Devices with alerts on"
                    counts={{ Browsers: analytics.reach.browsers, Phones: analytics.reach.phones }}
                  />
                </>
              )}
              <div className="grid gap-5 sm:grid-cols-2">
                <Counts title="Result" counts={analytics.byStatus} />
                <Counts title="Sent by" counts={analytics.byChannel} />
              </div>
              <div className="space-y-2">
                {analytics.recent?.slice(0, 10).map((row: any) => (
                  <div key={row.id} className="rounded-lg border border-ink-200 p-3 text-sm">
                    <p className="font-semibold">{words(row.channel)} · {words(row.status)}</p>
                    <p className="text-ink-600">{row.provider ?? 'in-app'}{row.error ? ` — ${row.error}` : ''}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-ink-600">No delivery data loaded yet.</p>
          )}
        </Panel>
      </div>

      <div className="mt-6">
        <Panel title="Reminders" actions={<button className="btn btn-secondary btn-sm" onClick={() => void loadReminders()}>Load reminders</button>}>
          {reminders ? (
            <div className="grid gap-x-8 gap-y-5 sm:grid-cols-3">
              <Counts title="Reminders, last 24 hours" counts={reminders.summary24h} />
              <Counts
                title="Waiting"
                counts={{
                  'Upcoming bookings': reminders.windows?.upcomingBookings,
                  'Plans ending in 7 days': reminders.windows?.expiringSubscriptionsWithin7Days,
                  'Requests open over 24 hours': reminders.windows?.pendingRequestsOver24h,
                }}
              />
              <Counts title="All messages in the queue" counts={reminders.outboxCounts} />
              {Array.isArray(reminders.recentOutbox) && reminders.recentOutbox.length > 0 && (
                <div className="sm:col-span-3">
                  <h3 className="label">Latest reminders</h3>
                  <ul className="divide-y divide-ink-200 border-y border-ink-200 text-sm">
                    {reminders.recentOutbox.slice(0, 10).map((row: any) => (
                      <li key={row.id} className="flex flex-wrap justify-between gap-x-4 py-2.5">
                        <span className="text-ink-950">{words(row.type)}</span>
                        <span className="text-ink-600">{words(row.status)} · {new Date(row.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-ink-600">Load reminders to see what was sent, what failed and what is waiting.</p>
          )}
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_0.6fr]">
        <Panel
          title="Repeating messages"
          description="Text, who gets it, how often, and the hour it goes out."
          actions={<button type="button" className="btn btn-secondary btn-sm" onClick={() => void loadCampaigns()}>Load campaigns</button>}
        >
          <div className="divide-y divide-ink-200">
            {campaigns.map((campaign) => {
              const draft = campaignDrafts[campaign.key];
              if (!draft) return null;
              const setDraft = (field: string, value: unknown) =>
                setCampaignDrafts((current) => ({ ...current, [campaign.key]: { ...current[campaign.key], [field]: value } }));
              return (
                <article key={campaign.key} className="space-y-3 py-5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-ink-900">{draft.name}</h3>
                      <p className="text-sm text-ink-600">{campaign.key}</p>
                    </div>
                    <label className="flex items-center gap-2 text-sm font-medium">
                      <input type="checkbox" checked={draft.enabled} onChange={(event) => setDraft('enabled', event.target.checked)} />
                      Enabled
                    </label>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="flex flex-col gap-1 text-sm font-semibold">Campaign name
                      <input value={draft.name} onChange={(event) => setDraft('name', event.target.value)} />
                    </label>
                    <label className="flex flex-col gap-1 text-sm font-semibold">Frequency (days)
                      <input type="number" min="1" max="90" value={draft.frequencyDays} onChange={(event) => setDraft('frequencyDays', event.target.value)} />
                    </label>
                    <label className="flex flex-col gap-1 text-sm font-semibold">Send hour (UTC)
                      <input type="number" min="0" max="23" value={draft.scheduleHour} onChange={(event) => setDraft('scheduleHour', event.target.value)} />
                    </label>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="flex flex-col gap-1 text-sm font-semibold">Titles per language (JSON)
                      <textarea rows={4} value={draft.titleTemplate} onChange={(event) => setDraft('titleTemplate', event.target.value)} className="font-mono text-sm" />
                    </label>
                    <label className="flex flex-col gap-1 text-sm font-semibold">Messages per language (JSON)
                      <textarea rows={4} value={draft.bodyTemplate} onChange={(event) => setDraft('bodyTemplate', event.target.value)} className="font-mono text-sm" />
                    </label>
                  </div>
                  <label className="flex flex-col gap-1 text-sm font-semibold">Who gets it (JSON)
                    <textarea rows={3} value={draft.targetingRules} onChange={(event) => setDraft('targetingRules', event.target.value)} className="font-mono text-sm" />
                  </label>
                  <button type="button" className="btn-secondary btn-sm" disabled={campaignBusy === campaign.key} onClick={() => void saveCampaign(campaign.key)}>
                    {campaignBusy === campaign.key ? 'Saving…' : 'Save campaign'}
                  </button>
                </article>
              );
            })}
            {!campaigns.length ? <p className="py-4 text-sm text-ink-600">Load the repeating messages to change them.</p> : null}
          </div>
        </Panel>

        <Panel title="Repeating message results" description="Last 30 days.">
          <button type="button" className="btn btn-secondary btn-sm mb-4" onClick={() => void loadEngagementAnalytics()}>Load results</button>
          {engagementAnalytics ? (
            <div className="space-y-3">
              <p className="text-sm text-ink-600">People who turned suggestions off: {engagementAnalytics.optOuts?.discoveryCategory ?? 0}</p>
              {Object.entries(engagementAnalytics.campaigns ?? {}).map(([key, stats]: [string, any]) => (
                <div key={key} className="border-t border-ink-200 pt-3 text-sm">
                  <p className="font-semibold text-ink-900">{words(key)}</p>
                  <p className="mt-1 text-ink-600">Delivered {stats.delivered} · Opened {stats.opened} · Clicks {stats.clicked} · {Math.round(stats.clickThroughRate * 100)}% clicked</p>
                  <p className="text-ink-600">Returned {stats.returned} · Bookings {stats.bookings}</p>
                </div>
              ))}
              {!Object.keys(engagementAnalytics.campaigns ?? {}).length ? <p className="text-sm text-ink-600">No engagement activity in this period.</p> : null}
            </div>
          ) : (
            <p className="text-sm text-ink-600">Load results to see who opened a message and booked.</p>
          )}
        </Panel>
      </div>
    </main>
  );
}
