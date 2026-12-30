'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from '@/components/link';
import { FileDown } from 'lucide-react';
import { bookingsApi, workspacesApi, type WorkspaceMembershipSummary } from '@/lib/api';
import { businessApi, type Branch, type ManagedProvider, type PassedJob } from '@/lib/business-api';
import { formatCurrency } from '@/lib/format';
import { useI18n } from '@/components/locale-provider';
import { LimitLine, useAction, useBusinessRules } from '@/components/business/use-business';
import { FieldLabel } from '@/components/ui/field-label';
import { Panel } from '@/components/ui/page';
import { Switch } from '@/components/ui/switch';

const LENGTHS = [30, 60, 90, 120, 180, 240, 360, 480, 1440, 2880, 4320, 7200, 10080];

export function DownloadPdf({ label, download }: { label: string; download: () => Promise<void> }) {
  const { translateMessage: tr } = useI18n();
  const { busy, run, alert } = useAction();
  return (
    <div className="space-y-2">
      <button type="button" className="btn-secondary" disabled={!!busy} onClick={() => void run('pdf', download)}>
        <FileDown className="h-4 w-4" aria-hidden="true" />{tr(label)}
      </button>
      {alert}
    </div>
  );
}

/** Planning, payment record and passing the job on. Only for owners and managers of the business that owns the booking. */
export function BookingTools({ booking, onChanged }: { booking: any; onChanged: () => void }) {
  const [membership, setMembership] = useState<WorkspaceMembershipSummary | null>(null);
  useEffect(() => {
    workspacesApi
      .listMine()
      .then((all) => setMembership(all.find((item) => item.status === 'ACTIVE' && item.workspace.provider?.id === booking.providerId) ?? null))
      .catch(() => setMembership(null));
  }, [booking.providerId]);
  if (!membership || membership.role === 'MEMBER' || booking.status === 'CANCELLED') return null;
  const workspaceId = membership.workspace.id;
  return (
    <>
      <PlanJob booking={booking} workspaceId={workspaceId} business={membership.workspace.type === 'BUSINESS'} onChanged={onChanged} />
      {membership.workspace.type === 'AGENCY' && <PassOn booking={booking} workspaceId={workspaceId} />}
    </>
  );
}

const pad = (value: number) => String(value).padStart(2, '0');

function PlanJob({ booking, workspaceId, business, onChanged }: { booking: any; workspaceId: string; business: boolean; onChanged: () => void }) {
  const { translateMessage: tr } = useI18n();
  const { busy, run, alert } = useAction();
  const [branches, setBranches] = useState<Branch[]>([]);
  const at = booking.scheduledAt ? new Date(booking.scheduledAt) : null;
  // Only a day was agreed when the time is midnight UTC; do not show that as 02:00.
  const timed = at !== null && at.getTime() % 86_400_000 !== 0;
  const [day, setDay] = useState(at ? `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}` : '');
  const [time, setTime] = useState(timed ? `${pad(at.getHours())}:${pad(at.getMinutes())}` : '');
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (business) businessApi.branches(workspaceId).then(setBranches).catch(() => setBranches([]));
  }, [business, workspaceId]);

  const plan = async (key: string, data: Parameters<typeof businessApi.planBooking>[2]) => {
    if (await run(key, () => businessApi.planBooking(workspaceId, booking.id, data))) onChanged();
  };
  async function saveTime(event: React.FormEvent) {
    event.preventDefault();
    setSaved(false);
    if (await run('time', () => bookingsApi.reschedule(booking.id, new Date(`${day}T${time}`).toISOString()))) {
      setSaved(true);
      onChanged();
    }
  }
  const finished = booking.status === 'COMPLETED';
  const length = (minutes: number) =>
    minutes < 60 ? `${minutes} min` : minutes < 1440 ? `${minutes / 60} ${tr(minutes === 60 ? 'hour' : 'hours')}` : `${minutes / 1440} ${tr(minutes === 1440 ? 'day' : 'days')}`;
  const lengths = booking.expectedMinutes && !LENGTHS.includes(booking.expectedMinutes) ? [...LENGTHS, booking.expectedMinutes].sort((a, b) => a - b) : LENGTHS;

  return (
    <Panel title="Plan this job" description="Used for your calendar and report." className="mt-6">
      <div className="space-y-5">
        {alert}
        {booking.status === 'CONFIRMED' ? (
          <form onSubmit={saveTime}>
            <div className="grid gap-4 sm:grid-cols-[1fr_9rem_auto] sm:items-end">
              <div className="field">
                <label className="label" htmlFor="job-day">{tr('Date')}</label>
                <input id="job-day" type="date" required value={day} onChange={(e) => setDay(e.target.value)} />
              </div>
              <div className="field">
                <label className="label" htmlFor="job-time">{tr('Start time')}</label>
                <input id="job-time" type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
              </div>
              <button className="btn-secondary" disabled={!!busy}>{tr('Save date and time')}</button>
            </div>
            <p className="hint mt-2" role="status">{tr(saved ? 'Saved. We told the client.' : 'The client gets a message when you change this.')}</p>
          </form>
        ) : (
          booking.status === 'ACCEPTED' && <p className="hint">{tr('You can set the time after the booking is confirmed.')}</p>
        )}
        {(!finished || branches.length > 0) && (
          <div className="grid gap-4 sm:grid-cols-2">
            {!finished && (
              <div className="field">
                <label className="label" htmlFor="job-length">{tr('How long will it take?')}</label>
                <select id="job-length" disabled={!!busy} value={booking.expectedMinutes ?? ''} onChange={(e) => void plan('length', { expectedMinutes: e.target.value ? Number(e.target.value) : null })}>
                  <option value="">{tr('Not set (we count 2 hours)')}</option>
                  {lengths.map((minutes) => <option key={minutes} value={minutes}>{length(minutes)}</option>)}
                </select>
              </div>
            )}
            {branches.length > 0 && (
              <div className="field">
                <label className="label" htmlFor="job-branch">{tr('Branch')}</label>
                <select id="job-branch" disabled={!!busy} value={booking.branchId ?? ''} onChange={(e) => void plan('branch', { branchId: e.target.value || null })}>
                  <option value="">{tr('No branch')}</option>
                  {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
                </select>
              </div>
            )}
          </div>
        )}
        <div className={`flex items-center justify-between gap-4 ${finished && branches.length === 0 ? '' : 'border-t border-ink-200 pt-4'}`}>
          <div>
            <p className="font-semibold text-ink-950">{tr('The client has paid me')}</p>
            <p className="text-sm text-ink-600">{tr('For your records. It also turns the job summary into a receipt.')}</p>
          </div>
          <Switch checked={!!booking.clientPaidAt} label={tr('The client has paid me')} disabled={!!busy} onClick={() => void plan('paid', { clientPaid: !booking.clientPaidAt })} />
        </div>
      </div>
    </Panel>
  );
}

const PASSED: Record<PassedJob['status'], { label: string; tone: string }> = {
  PENDING: { label: 'Waiting for an answer', tone: 'badge-warning' },
  ACCEPTED: { label: 'Accepted', tone: 'badge-success' },
  DECLINED: { label: 'Said no', tone: 'badge-danger' },
  CANCELLED: { label: 'Taken back', tone: 'badge-neutral' },
};

function PassOn({ booking, workspaceId }: { booking: any; workspaceId: string }) {
  const { translateMessage: tr, formats } = useI18n();
  const rules = useBusinessRules(workspaceId);
  const { busy, run, alert } = useAction();
  const [jobs, setJobs] = useState<PassedJob[] | null>(null);
  const [providers, setProviders] = useState<ManagedProvider[]>([]);
  const [to, setTo] = useState('');
  const [share, setShare] = useState('');
  const [note, setNote] = useState('');
  const total = Number(booking.agreedPrice);

  const load = useCallback(async () => {
    const [passed, managed] = await Promise.all([
      businessApi.passedJobs(workspaceId, booking.id).catch(() => null),
      businessApi.managedProviders(workspaceId).catch(() => ({ items: [] as ManagedProvider[] })),
    ]);
    setJobs(passed);
    setProviders(managed.items.filter((item) => item.state === 'CONNECTED'));
  }, [workspaceId, booking.id]);
  useEffect(() => void load(), [load]);

  const act = async (key: string, action: () => Promise<unknown>) => {
    const ok = await run(key, action);
    await Promise.all([load(), rules.reload()]);
    return ok;
  };
  const current = jobs?.find((job) => job.status === 'PENDING' || job.status === 'ACCEPTED');
  const canPass = jobs !== null && !current && ['ACCEPTED', 'CONFIRMED', 'IN_PROGRESS'].includes(booking.status);
  const kept = share === '' ? null : total - Number(share);
  if (jobs !== null && jobs.length === 0 && !canPass) return null;

  return (
    <Panel title="Pass this job to a provider" description="You stay responsible to the client. The provider sees their share, never the client's price or phone number." className="mt-6">
      <div className="space-y-5">
        {alert}
        {jobs === null && <p className="text-sm text-ink-600">{tr('Loading…')}</p>}
        {jobs && jobs.length > 0 && (
          <ul className="divide-y divide-ink-200">
            {jobs.map((job) => (
              <li key={job.id} className="py-3 first:pt-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-ink-950">{job.provider.businessName}</p>
                  <span className={`badge ${PASSED[job.status].tone}`}>{tr(job.finishedAt ? 'Finished' : PASSED[job.status].label)}</span>
                </div>
                <p className="mt-0.5 text-sm text-ink-700">
                  {job.providerShare === null ? tr('No share written') : `${tr('Their share')}: ${formatCurrency(job.providerShare, booking.currency)}, ${tr('you keep')} ${formatCurrency(total - job.providerShare, booking.currency)}`}
                </p>
                {job.declineReason && <p className="wrap-anywhere mt-1 text-sm text-ink-700">{tr('Reason')}: {job.declineReason}</p>}
                {job === current && (
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    {job.provider.phone && job.status === 'ACCEPTED' && <a className="btn-secondary btn-sm" href={`tel:${job.provider.phone.replace(/\s+/g, '')}`}>{tr('Call')}</a>}
                    {!job.finishedAt && <button type="button" className="btn-ghost btn-sm !text-danger-700" disabled={!!busy} onClick={() => void act('back', () => businessApi.takeBack(workspaceId, job.id))}>{tr('Take the job back')}</button>}
                    {job.status === 'ACCEPTED' && job.providerShare !== null && rules.can('commissions') && (
                      <span className="flex items-center gap-1 text-sm text-ink-800 sm:ml-auto">
                        {job.providerPaidAt ? `${tr('Paid to the provider on')} ${formats.date(job.providerPaidAt)}` : tr('I paid the provider')}
                        <Switch checked={!!job.providerPaidAt} label={tr('I paid the provider')} disabled={!!busy} onClick={() => void act('paid', () => businessApi.setProviderPaid(workspaceId, job.id, !job.providerPaidAt))} />
                      </span>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {canPass &&
          (providers.length === 0 ? (
            <p className="text-md text-ink-800">
              {tr('Nobody to pass it to yet.')} <Link className="text-link" href={`/dashboard/${workspaceId}/managed-providers`}>{tr('Invite a provider')}</Link>
            </p>
          ) : (
            <form
              className="space-y-4"
              onSubmit={async (event) => {
                event.preventDefault();
                const ok = await act('pass', () => businessApi.passJob(workspaceId, booking.id, { managedProviderId: to, providerShare: share === '' ? undefined : Number(share), note: note || undefined }));
                if (ok) {
                  setTo('');
                  setShare('');
                  setNote('');
                }
              }}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="field">
                  <FieldLabel htmlFor="pass-to" label={tr('Provider')} required />
                  <select id="pass-to" required value={to} onChange={(e) => setTo(e.target.value)}>
                    <option value="">{tr('Choose…')}</option>
                    {providers.map((item) => <option key={item.id} value={item.id}>{item.name} ({tr('open jobs')}: {item.openJobs})</option>)}
                  </select>
                </div>
                <div className="field">
                  <FieldLabel htmlFor="pass-share" label={`${tr('Their share')} (${booking.currency})`} optional />
                  <input id="pass-share" type="number" min={0} max={total} inputMode="decimal" value={share} onChange={(e) => setShare(e.target.value)} />
                  {kept !== null && kept >= 0 && <p className="hint">{tr('You keep')} {formatCurrency(kept, booking.currency)}</p>}
                </div>
              </div>
              <div className="field">
                <FieldLabel htmlFor="pass-note" label={tr('Message to the provider')} optional />
                <textarea id="pass-note" rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
              </div>
              <LimitLine workspaceId={workspaceId} rules={rules} feature="jobs_passed_per_month" />
              <button className="btn-primary" disabled={!!busy || rules.full('jobs_passed_per_month')}>{tr('Send the job')}</button>
            </form>
          ))}
      </div>
    </Panel>
  );
}
