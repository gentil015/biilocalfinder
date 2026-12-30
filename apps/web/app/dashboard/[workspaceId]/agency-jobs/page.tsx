'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from '@/components/link';
import { CalendarDays, MapPin, Phone } from 'lucide-react';
import { getActiveWorkspaceRole } from '@/lib/api';
import { businessApi, type AgencyJob, type AgencyJobs } from '@/lib/business-api';
import { formatCurrency } from '@/lib/format';
import { useI18n } from '@/components/locale-provider';
import { useAction } from '@/components/business/use-business';
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from '@/components/ui/page';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { usePrompt } from '@/components/ui/prompt-dialog';

/** Jobs an agency sends to this provider. */
export default function AgencyJobsPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = use(params);
  const { translateMessage: tr } = useI18n();
  const { busy, run, alert } = useAction();
  const { confirm, dialog } = useConfirm();
  const { prompt, dialog: promptDialog } = usePrompt();
  const [data, setData] = useState<AgencyJobs | null>(null);
  const [failed, setFailed] = useState(false);
  const owner = getActiveWorkspaceRole() === 'OWNER';

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setData(await businessApi.agencyJobs(workspaceId));
    } catch {
      setFailed(true);
    }
  }, [workspaceId]);
  useEffect(() => void load(), [load]);
  const act = async (key: string, action: () => Promise<unknown>) => {
    await run(key, action);
    // Reload after a refusal too: the job may have been taken back meanwhile.
    await load();
  };

  if (failed) return <main className="page-narrow py-6 md:py-8"><ErrorState title="We could not load your agency jobs." onRetry={() => void load()} /></main>;
  if (!data) return <main className="page-narrow py-6 md:py-8"><LoadingBlock /></main>;

  const sayNo = async (job: AgencyJob) => {
    const reason = await prompt({
      title: tr('Say no to this job?'),
      label: tr('Tell the agency why'),
      placeholder: tr('e.g. I am busy that day'),
      confirmLabel: tr('Say no'),
      cancelLabel: tr('Cancel'),
    });
    if (reason) await act(job.id, () => businessApi.answerJob(workspaceId, job.id, false, reason.slice(0, 500)));
  };
  const leave = async () => {
    const ok = await confirm({
      title: `${tr('Stop working with')} ${data.agency?.name}?`,
      body: tr('They can no longer send you jobs. Your own account and clients do not change.'),
      confirmLabel: tr('Leave the agency'),
      cancelLabel: tr('Cancel'),
      destructive: true,
    });
    if (ok) await act('leave', () => businessApi.leaveAgency(workspaceId));
  };

  const waiting = data.jobs.filter((job) => job.status === 'PENDING' && open(job));
  const active = data.jobs.filter((job) => job.status === 'ACCEPTED' && !job.finishedAt && open(job));
  const past = data.jobs.filter((job) => !waiting.includes(job) && !active.includes(job));

  return (
    <main className="page-narrow space-y-6 py-6 md:py-8">
      <PageHeader title="Agency jobs" description="Jobs an agency sends you. You decide on each one, and the agency pays you your share." />
      {alert}

      {data.invitations.map((invitation) => (
        <section key={invitation.id} className="surface-card p-5 ring-2 ring-brand-700" aria-label={`${tr('Invitation from')} ${invitation.agencyName}`}>
          <h2 className="card-title">{invitation.agencyName} {tr('wants to work with you')}</h2>
          <ul className="body-text mt-2 list-disc space-y-1 pl-5">
            <li>{tr('They can send you jobs. You can say no to any of them.')}</li>
            <li>{tr('You keep your own account, clients and prices.')}</li>
            <li>{tr('Agree with them how and when they pay you. BII LocalFinder does not handle that money.')}</li>
          </ul>
          <p className="mt-2 text-sm"><Link href={`/providers/${invitation.agencyId}`} className="text-link">{tr('See their profile')}</Link></p>
          {!owner ? (
            <p className="hint mt-3">{tr('Only the owner can answer this.')}</p>
          ) : !data.emailVerified ? (
            <p className="alert alert-warning mt-4">
              <span>{tr('Verify your email address first, so we know this invitation is for you.')} <Link className="text-link" href="/account/verification">{tr('Verify now')}</Link></span>
            </p>
          ) : (
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="btn-primary" disabled={!!busy || !!data.agency} onClick={() => void act(invitation.id, () => businessApi.answerInvitation(workspaceId, invitation.id, true))}>{tr('Accept')}</button>
              <button type="button" className="btn-secondary" disabled={!!busy} onClick={() => void act(invitation.id, () => businessApi.answerInvitation(workspaceId, invitation.id, false))}>{tr('No, thank you')}</button>
              {data.agency && <p className="hint w-full">{tr('You can work with one agency at a time. Leave the current one first.')}</p>}
            </div>
          )}
        </section>
      ))}

      {data.agency && (
        <div className="surface-panel flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-md text-ink-900">
            {tr('You work with')} <strong>{data.agency.name}</strong>
            {data.agency.phone && <>{', '}<a className="text-link" href={`tel:${data.agency.phone.replace(/\s+/g, '')}`}>{data.agency.phone}</a></>}
          </p>
          {owner && <button type="button" className="btn-ghost btn-sm !text-danger-700" disabled={!!busy} onClick={() => void leave()}>{tr('Leave the agency')}</button>}
        </div>
      )}

      {data.jobs.length === 0 && data.invitations.length === 0 && (
        <EmptyState title={data.agency ? 'No jobs from the agency yet' : 'You do not work with an agency'} body={data.agency ? 'We will tell you when they send one.' : 'When an agency invites the email address of your account, the invitation appears here.'} />
      )}

      {waiting.length > 0 && (
        <Group title="Waiting for your answer">
          {waiting.map((job) => (
            <JobCard key={job.id} job={job}>
              <button type="button" className="btn-primary" disabled={!!busy} onClick={() => void act(job.id, () => businessApi.answerJob(workspaceId, job.id, true))}>{tr('Accept the job')}</button>
              <button type="button" className="btn-secondary" disabled={!!busy} onClick={() => void sayNo(job)}>{tr('Say no')}</button>
            </JobCard>
          ))}
        </Group>
      )}
      {active.length > 0 && (
        <Group title="Jobs to do">
          {active.map((job) => (
            <JobCard key={job.id} job={job}>
              <button type="button" className="btn-primary" disabled={!!busy} onClick={() => void act(job.id, () => businessApi.finishJob(workspaceId, job.id))}>{tr('I finished this job')}</button>
            </JobCard>
          ))}
        </Group>
      )}
      {past.length > 0 && (
        <Group title="Earlier jobs">
          {past.map((job) => <JobCard key={job.id} job={job} />)}
        </Group>
      )}
      {dialog}
      {promptDialog}
    </main>
  );
}

const open = (job: AgencyJob) => !['COMPLETED', 'CANCELLED'].includes(job.bookingStatus);

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const { translateMessage: tr } = useI18n();
  return (
    <section className="space-y-3">
      <h2 className="section-title">{tr(title)}</h2>
      {children}
    </section>
  );
}

function JobCard({ job, children }: { job: AgencyJob; children?: React.ReactNode }) {
  const { translateMessage: tr, formats } = useI18n();
  const map = job.address?.latitude != null && job.address.longitude != null ? `https://www.google.com/maps/search/?api=1&query=${job.address.latitude},${job.address.longitude}` : null;
  const place = [job.address?.line, job.address?.note].filter(Boolean).join(', ') || job.city;
  // Midnight UTC means only a day was agreed.
  const timed = !!job.scheduledAt && new Date(job.scheduledAt).getTime() % 86_400_000 !== 0;
  const state =
    job.status === 'DECLINED' ? tr('You said no') : job.paidAt ? `${tr('The agency marked your share as paid on')} ${formats.date(job.paidAt)}` : job.finishedAt ? tr('Finished. The agency has not marked your share as paid.') : null;
  return (
    <article className="surface-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <h3 className="card-title wrap-anywhere">{job.title}</h3>
          <p className="text-sm text-ink-600">{job.service}, {tr('from')} {job.agencyName}</p>
        </div>
        <p className="sm:text-right">
          <span className="block text-sm text-ink-600">{tr('Your share')}</span>
          <span className="tabular font-semibold text-ink-950">{job.share === null ? tr('Ask the agency') : formatCurrency(job.share, job.currency)}</span>
        </p>
      </div>
      <p className="wrap-anywhere mt-3 whitespace-pre-line text-ink-800">{job.description}</p>
      {job.note && <p className="wrap-anywhere mt-3 border-l-2 border-brand-700 pl-3 text-ink-800">{job.note}</p>}
      <div className="mt-3 space-y-1.5 text-md text-ink-800">
        <p className="flex gap-2"><CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-ink-500" aria-hidden="true" />{job.scheduledAt ? formats.date(job.scheduledAt, { weekday: 'short', day: 'numeric', month: 'short', ...(timed ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}) }) : tr('No date yet')}{job.preferredTime ? `, ${job.preferredTime}` : ''}</p>
        {place && (
          <p className="flex gap-2">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-ink-500" aria-hidden="true" />
            <span>{place}{map && <>{', '}<a className="text-link" href={map} target="_blank" rel="noreferrer">{tr('Open map')}</a></>}</span>
          </p>
        )}
        {job.agencyPhone && <p className="flex gap-2"><Phone className="mt-0.5 h-5 w-5 shrink-0 text-ink-500" aria-hidden="true" /><a className="text-link" href={`tel:${job.agencyPhone.replace(/\s+/g, '')}`}>{tr('Call the agency')}</a></p>}
        {job.clientFirstName && <p>{tr('Client')}: {job.clientFirstName}</p>}
      </div>
      {job.status === 'PENDING' && <p className="hint mt-3">{tr('You see the exact address after you accept.')}</p>}
      {state && <p className="mt-3 text-sm font-medium text-ink-700">{state}</p>}
      {children && <div className="mt-4 flex flex-wrap gap-2">{children}</div>}
    </article>
  );
}
