'use client';

import { use, useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { businessApi, type MonthlyReport } from '@/lib/business-api';
import { formatCurrency } from '@/lib/format';
import { useI18n } from '@/components/locale-provider';
import { FeatureGate, PlanLocked, useAction, useBusinessRules, type BusinessRulesState } from '@/components/business/use-business';
import { ErrorState, LoadingBlock, PageHeader, Panel } from '@/components/ui/page';

function lastMonths(count: number) {
  const now = new Date();
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - index, 1);
    return { value: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`, date };
  });
}

export default function ReportPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = use(params);
  const rules = useBusinessRules(workspaceId);
  return (
    <main className="page-narrow space-y-6 py-6 md:py-8">
      <PageHeader title="Monthly report" description="Jobs you finished here and what they were worth. Clients pay you directly, so mark each job as paid on its booking page." />
      <FeatureGate workspaceId={workspaceId} rules={rules} feature="monthly_report" about="See every month how many requests you won, what your finished jobs were worth, and who has not paid you yet.">
        <Report workspaceId={workspaceId} rules={rules} />
      </FeatureGate>
    </main>
  );
}

function Report({ workspaceId, rules }: { workspaceId: string; rules: BusinessRulesState }) {
  const { translateMessage: tr, formats } = useI18n();
  const { busy, run, alert } = useAction();
  const [months] = useState(() => lastMonths(12));
  const [month, setMonth] = useState(months[0].value);
  const [report, setReport] = useState<MonthlyReport | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    setReport(null);
    try {
      setReport(await businessApi.report(workspaceId, month));
    } catch {
      setFailed(true);
    }
  }, [workspaceId, month]);
  useEffect(() => void load(), [load]);

  const rwf = (value: number) => formatCurrency(value, 'RWF');
  const agency = rules.data?.type === 'AGENCY';
  const team = rules.rule('performance');

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="field">
          <label className="label" htmlFor="report-month">{tr('Month')}</label>
          <select id="report-month" value={month} onChange={(e) => setMonth(e.target.value)}>
            {months.map((item) => <option key={item.value} value={item.value}>{formats.date(item.date, { month: 'long', year: 'numeric' })}</option>)}
          </select>
        </div>
        {report?.canExport ? (
          <button type="button" className="btn-secondary" disabled={!!busy} onClick={() => void run('csv', () => businessApi.downloadReport(workspaceId, month))}>
            <Download className="h-4 w-4" aria-hidden="true" />{tr('Download for Excel')}
          </button>
        ) : report ? (
          <p className="text-sm text-ink-600">{tr('Your plan does not include the download for Excel.')}</p>
        ) : null}
      </div>
      {alert}
      {failed ? (
        <ErrorState title="We could not load the report." onRetry={() => void load()} />
      ) : !report ? (
        <LoadingBlock />
      ) : (
        <>
          <dl className="surface-card grid divide-y divide-ink-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            {([
              ['Finished jobs', String(report.finished), 'text-ink-950'],
              ['Worth', rwf(report.value), 'text-ink-950'],
              ['Paid to you', rwf(report.paid), 'text-success-700'],
              ['Not marked as paid', rwf(report.waiting), report.waiting ? 'text-warning-700' : 'text-ink-950'],
            ] as const).map(([label, value, tone]) => (
              <div key={label} className="flex items-baseline justify-between gap-3 px-4 py-3 sm:block">
                <dt className="text-sm text-ink-600">{tr(label)}</dt>
                <dd className={`tabular whitespace-nowrap text-lg font-bold sm:mt-0.5 ${tone}`}>{value}</dd>
              </div>
            ))}
          </dl>
          {report.otherCurrencies > 0 && <p className="hint">{tr('Jobs in another currency are counted, but not in the RWF totals:')} {report.otherCurrencies}</p>}

          <Panel title="From request to job">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {([['Requests received', report.requests], ['Offers sent', report.offers], ['Offers accepted', report.accepted], ['Jobs cancelled', report.cancelled]] as const).map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm text-ink-600">{tr(label)}</dt>
                  <dd className="tabular mt-0.5 font-display text-h2 text-ink-950">{value}</dd>
                </div>
              ))}
            </dl>
          </Panel>

          <Table title="By service" rows={report.byService} />
          {report.byBranch && report.byBranch.length > 0 && <Table title="By branch" rows={report.byBranch} />}
          {report.byPerson ? (
            <Table title={agency ? 'By person or managed provider' : 'By person'} rows={report.byPerson} empty="No finished job had a person this month." />
          ) : (
            team && <PlanLocked workspaceId={workspaceId} rules={rules} feature="performance">{tr('See finished jobs and their worth for each person.')}</PlanLocked>
          )}
          {report.commission && (
            <Panel title="Jobs passed to providers" description="A record only. You pay your providers yourself.">
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {([['Clients agreed to pay', report.commission.clientTotal], ['Provider shares', report.commission.providerTotal], ['You keep', report.commission.kept], ['Still to pay providers', report.commission.stillToPay]] as const).map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-sm text-ink-600">{tr(label)}</dt>
                    <dd className="tabular mt-0.5 font-semibold text-ink-950">{rwf(value)}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
          )}
          <p className="hint">{tr('This report helps you follow your work. It is not an RRA (EBM) tax document.')}</p>
        </>
      )}
    </>
  );
}

function Table({ title, rows, empty = 'No finished jobs this month.' }: { title: string; rows: { name: string; jobs: number; value: number }[]; empty?: string }) {
  const { translateMessage: tr } = useI18n();
  const top = Math.max(1, ...rows.map((row) => row.value));
  return (
    <Panel title={title}>
      {rows.length === 0 ? (
        <p className="text-sm text-ink-600">{tr(empty)}</p>
      ) : (
        <ul className="space-y-3.5">
          {rows.map((row) => (
            <li key={row.name}>
              <div className="flex items-baseline justify-between gap-4 text-md">
                <span className="wrap-anywhere text-ink-900">{tr(row.name)} <span className="tabular text-sm text-ink-600">({row.jobs})</span></span>
                <span className="tabular shrink-0 font-semibold text-ink-950">{formatCurrency(row.value, 'RWF')}</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-ink-100" aria-hidden="true">
                <div className="h-1.5 rounded-full bg-brand-700" style={{ width: `${Math.max(2, (row.value / top) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
