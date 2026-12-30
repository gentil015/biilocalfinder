'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from '@/components/link';
import { Star } from 'lucide-react';
import { businessApi, type ManagedProvider } from '@/lib/business-api';
import { useI18n } from '@/components/locale-provider';
import { FeatureGate, LimitLine, PlanLocked, useAction, useBusinessRules } from '@/components/business/use-business';
import { EmptyState, ErrorState, LoadingBlock, PageHeader, Panel } from '@/components/ui/page';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { FieldLabel } from '@/components/ui/field-label';

const STATE = {
  CONNECTED: { label: 'Works with you', tone: 'badge-success' },
  INVITED: { label: 'Waiting for an answer', tone: 'badge-warning' },
  DECLINED: { label: 'Said no or left', tone: 'badge-neutral' },
  NO_EMAIL: { label: 'No email, not invited', tone: 'badge-neutral' },
};

/** Providers an agency can pass jobs to. They keep their own account and clients. */
export default function ManagedProvidersPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = use(params);
  const { translateMessage: tr } = useI18n();
  const rules = useBusinessRules(workspaceId);
  const { confirm, dialog } = useConfirm();
  const { busy, run, alert } = useAction();
  const [data, setData] = useState<{ showResults: boolean; items: ManagedProvider[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [sent, setSent] = useState<string | null>(null);

  const agency = rules.data?.type === 'AGENCY';
  const load = useCallback(async () => {
    setFailed(false);
    try {
      setData(await businessApi.managedProviders(workspaceId));
    } catch {
      setFailed(true);
    }
  }, [workspaceId]);
  useEffect(() => {
    if (agency) void load();
  }, [agency, load]);

  async function invite(to: { email: string; name?: string }) {
    setSent(null);
    let emailSent = false;
    const ok = await run(`invite-${to.email}`, async () => {
      emailSent = (await businessApi.inviteProvider(workspaceId, to)).emailSent;
    });
    if (!ok) return;
    setSent(emailSent ? 'Invitation sent by email.' : 'Added. We could not send the email, so tell them to open "Agency jobs" in their account.');
    setEmail('');
    setName('');
    await Promise.all([load(), rules.reload()]);
  }

  async function remove(item: ManagedProvider) {
    const ok = await confirm({
      title: `${tr('Remove')} ${item.name}?`,
      body: tr('You can no longer pass jobs to them. Finished jobs stay in your report.'),
      confirmLabel: tr('Remove'),
      cancelLabel: tr('Cancel'),
      destructive: true,
    });
    if (ok && (await run(item.id, () => businessApi.removeProvider(workspaceId, item.id)))) await Promise.all([load(), rules.reload()]);
  }

  return (
    <main className="page-narrow space-y-6 py-6 md:py-8">
      <PageHeader title="Managed providers" description="Invite providers, then pass them jobs from a booking page. The client keeps dealing with you." />
      <FeatureGate workspaceId={workspaceId} rules={rules} feature="max_managed_providers" about="Invite providers and pass jobs to them.">
        <div className="space-y-1">
          <LimitLine workspaceId={workspaceId} rules={rules} feature="max_managed_providers" />
          <LimitLine workspaceId={workspaceId} rules={rules} feature="jobs_passed_per_month" />
        </div>
        {alert}
        {sent && <div className="alert alert-success" role="status">{tr(sent)}</div>}
        <Panel title="Invite a provider" description="They must accept before you can send jobs. They keep their own account and clients.">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void invite({ email, name: name || undefined });
            }}
            className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          >
            <div className="field">
              <FieldLabel htmlFor="provider-email" label={tr('Email of their account')} required />
              <input id="provider-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
            </div>
            <div className="field">
              <FieldLabel htmlFor="provider-name" label={tr('Name')} optional />
              <input id="provider-name" maxLength={150} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <button className="btn-primary" disabled={!!busy || rules.full('max_managed_providers')}>{tr('Send invite')}</button>
          </form>
        </Panel>

        {failed ? (
          <ErrorState title="We could not load your providers." onRetry={() => void load()} />
        ) : !data ? (
          <LoadingBlock />
        ) : data.items.length === 0 ? (
          <EmptyState title="No managed providers yet" body="Invite the first one with the email of their account." />
        ) : (
          <ul className="space-y-4">
            {data.items.map((item) => (
              <li key={item.id} className="surface-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="card-title wrap-anywhere">
                      {item.provider ? <Link href={`/providers/${item.provider.id}`} className="hover:underline">{item.name}</Link> : item.name}
                    </h2>
                    <p className="wrap-anywhere mt-0.5 text-sm text-ink-600">{[item.email, item.phone].filter((text) => text && text !== item.name).join(', ')}</p>
                  </div>
                  <span className={`badge ${STATE[item.state].tone}`}>{tr(STATE[item.state].label)}</span>
                </div>
                {item.results && item.state === 'CONNECTED' && (
                  <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-ink-200 pt-4 sm:grid-cols-5">
                    {([
                      ['Jobs passed', item.results.passed],
                      ['Said yes', percent(item.results.acceptedPercent)],
                      ['Finished', item.results.finished],
                      ['On time', percent(item.results.onTimePercent)],
                    ] as const).map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-sm text-ink-600">{tr(label)}</dt>
                        <dd className="tabular mt-0.5 font-semibold text-ink-950">{value}</dd>
                      </div>
                    ))}
                    <div>
                      <dt className="text-sm text-ink-600">{tr('Client rating')}</dt>
                      <dd className="tabular mt-0.5 flex items-center gap-1 font-semibold text-ink-950">
                        {item.results.rating !== null && <Star className="h-4 w-4 fill-rating-400 text-rating-400" aria-hidden="true" />}
                        {item.results.rating ?? '–'}
                      </dd>
                    </div>
                  </dl>
                )}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {item.state === 'CONNECTED' && <p className="mr-auto text-sm text-ink-700">{tr('Open jobs')}: {item.openJobs}</p>}
                  {(item.state === 'INVITED' || item.state === 'DECLINED') && item.email && (
                    <button type="button" className="btn-secondary btn-sm" disabled={!!busy || (item.state === 'DECLINED' && rules.full('max_managed_providers'))} onClick={() => void invite({ email: item.email! })}>
                      {tr('Invite again')}
                    </button>
                  )}
                  <button type="button" className="btn-ghost btn-sm !text-danger-700" disabled={busy === item.id} onClick={() => void remove(item)}>{tr('Remove')}</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {data && !data.showResults && data.items.some((item) => item.state === 'CONNECTED') && (
          <PlanLocked workspaceId={workspaceId} rules={rules} feature="performance">
            {tr('Compare your providers: who says yes, who finishes on time and how clients rate them.')}
          </PlanLocked>
        )}
      </FeatureGate>
      {dialog}
    </main>
  );
}

const percent = (value: number | null) => (value === null ? '–' : `${value}%`);
