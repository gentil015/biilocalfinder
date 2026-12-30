'use client';

import { use, useCallback, useEffect, useMemo, useState } from 'react';
import Link from '@/components/link';
import { AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react';
import { businessApi, type CalendarJob, type TeamCalendar } from '@/lib/business-api';
import { useI18n } from '@/components/locale-provider';
import { FeatureGate, useBusinessRules } from '@/components/business/use-business';
import { ErrorState, LoadingBlock, PageHeader, Panel } from '@/components/ui/page';

/** Monday 00:00 of the week `date` is in. */
function weekStart(date: Date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}
const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const dayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export default function CalendarPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = use(params);
  const rules = useBusinessRules(workspaceId);
  const alone = rules.data?.type === 'INDIVIDUAL';
  return (
    <main className="page-workspace space-y-5 py-6 md:py-8">
      <PageHeader title="Calendar" description={alone ? 'Your jobs, day by day.' : 'Who works where and when. We warn you when one person has two jobs at the same time.'} />
      <FeatureGate workspaceId={workspaceId} rules={rules} feature="team_calendar" about="See who works where and when for the whole team, and get a warning when one person has two jobs at the same time.">
        <Week workspaceId={workspaceId} alone={alone} />
      </FeatureGate>
    </main>
  );
}

function Week({ workspaceId, alone }: { workspaceId: string; alone: boolean }) {
  const { translateMessage: tr, formats } = useI18n();
  const [start, setStart] = useState(() => weekStart(new Date()));
  const [data, setData] = useState<TeamCalendar | null>(null);
  const [failed, setFailed] = useState(false);
  const [branchId, setBranchId] = useState('');

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setData(await businessApi.calendar(workspaceId, start, addDays(start, 7)));
    } catch {
      setFailed(true);
    }
  }, [workspaceId, start]);
  useEffect(() => void load(), [load]);

  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(start, index)), [start]);
  const today = dayKey(new Date());
  const shown = useMemo(() => (data?.jobs ?? []).filter((job) => !branchId || job.branchId === branchId), [data, branchId]);

  const onDay = (job: CalendarJob, day: Date) => {
    const from = new Date(job.startsAt!).getTime();
    const to = from + job.minutes * 60_000;
    return from < addDays(day, 1).getTime() && to > day.getTime();
  };
  const people = useMemo(() => {
    const team = (data?.people ?? []).filter((person) => !branchId || person.branchId === branchId || shown.some((job) => job.person?.id === person.id));
    const others = shown.flatMap((job) => (job.person && !data?.people.some((person) => person.id === job.person!.id) ? [job.person] : []));
    return [...team, ...others.filter((person, index) => others.findIndex((item) => item.id === person.id) === index)];
  }, [data, shown, branchId]);
  const nobody = shown.filter((job) => !job.person);
  const clashes = shown.filter((job) => job.clash).length;

  if (failed) return <ErrorState title="We could not load the calendar." onRetry={() => void load()} />;
  if (!data) return <LoadingBlock />;

  const time = (job: CalendarJob, day: Date) => {
    const begin = new Date(job.startsAt!);
    if (dayKey(begin) !== dayKey(day)) return tr('Continues');
    if (!job.timeKnown) return tr('No time set');
    return begin.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  };
  const card = (job: CalendarJob, day: Date, showPerson: boolean) => (
    <JobCard key={job.id} workspaceId={workspaceId} job={job} time={time(job, day)} person={showPerson ? (job.person?.name ?? tr('Nobody yet')) : null} />
  );
  const heading = (day: Date) => formats.date(day, { weekday: 'short', day: 'numeric', month: 'short' });

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-secondary !px-3" aria-label={tr('Previous week')} onClick={() => setStart(addDays(start, -7))}>
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <button type="button" className="btn-secondary" onClick={() => setStart(weekStart(new Date()))}>{tr('This week')}</button>
        <button type="button" className="btn-secondary !px-3" aria-label={tr('Next week')} onClick={() => setStart(addDays(start, 7))}>
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
        <p className="px-1 font-semibold text-ink-950" aria-live="polite">{heading(days[0])} – {heading(days[6])}</p>
        {data.branches.length > 0 && (
          <select aria-label={tr('Branch')} value={branchId} onChange={(e) => setBranchId(e.target.value)} className="!w-auto sm:ml-auto">
            <option value="">{tr('All branches')}</option>
            {data.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
          </select>
        )}
      </div>

      {clashes > 0 && (
        <div className="alert alert-warning" role="status">
          <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{tr('Someone has two jobs at the same time. Look for the warning sign, then change the time or the person.')}</span>
        </div>
      )}

      {/* Phone and tablet, and anyone working alone: a list for each day. */}
      <ol className={`space-y-4 ${alone ? '' : 'xl:hidden'}`}>
        {days.map((day) => {
          const jobs = shown.filter((job) => onDay(job, day));
          const closed = data.closedDays.includes(dayKey(day));
          return (
            <li key={dayKey(day)}>
              <h2 className={`flex items-center gap-2 text-md font-semibold ${dayKey(day) === today ? 'text-brand-700' : 'text-ink-950'}`}>
                {heading(day)}
                {dayKey(day) === today && <span className="badge badge-brand">{tr('Today')}</span>}
                {closed && <span className="badge badge-neutral">{tr('Closed')}</span>}
              </h2>
              {jobs.length === 0 ? (
                <p className="mt-1 text-sm text-ink-600">{tr('No jobs')}</p>
              ) : (
                <div className="mt-2 grid gap-2 md:grid-cols-2">{jobs.map((job) => card(job, day, !alone))}</div>
              )}
            </li>
          );
        })}
      </ol>

      {/* Wide screens: one row for each person, so free days are easy to see. */}
      {!alone && (
        <div className="surface-card hidden overflow-hidden xl:block">
          <table className="w-full table-fixed border-collapse text-left">
            <thead>
              <tr className="border-b border-ink-200 bg-ink-50">
                <th scope="col" className="w-36 px-3 py-2.5 text-sm font-semibold text-ink-700">{tr('Person')}</th>
                {days.map((day) => (
                  <th key={dayKey(day)} scope="col" className={`px-2 py-2.5 text-sm font-semibold ${dayKey(day) === today ? 'text-brand-700' : 'text-ink-700'}`}>
                    {heading(day)}
                    {data.closedDays.includes(dayKey(day)) && <span className="block font-normal text-ink-600">{tr('Closed')}</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...people.map((person) => ({ id: person.id, name: person.name, jobs: shown.filter((job) => job.person?.id === person.id) })),
                ...(nobody.length ? [{ id: 'nobody', name: tr('Nobody yet'), jobs: nobody }] : [])].map((row) => (
                <tr key={row.id} className="border-b border-ink-200 align-top last:border-0">
                  <th scope="row" className="wrap-anywhere px-3 py-3 text-sm font-semibold text-ink-950">{row.name}</th>
                  {days.map((day) => (
                    <td key={dayKey(day)} className="space-y-1.5 border-l border-ink-200 p-1.5">
                      {row.jobs.filter((job) => onDay(job, day)).map((job) => card(job, day, false))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data.withoutDate.length > 0 && (
        <Panel title="Jobs without a date" description="Open a job to choose a date and a person.">
          <div className="grid gap-2 md:grid-cols-2">
            {data.withoutDate.map((job) => (
              <JobCard key={job.id} workspaceId={workspaceId} job={job} time={tr('No date yet')} person={alone ? null : (job.person?.name ?? tr('Nobody yet'))} />
            ))}
          </div>
        </Panel>
      )}
    </>
  );
}

function JobCard({ workspaceId, job, time, person }: { workspaceId: string; job: CalendarJob; time: string; person: string | null }) {
  const { translateMessage: tr } = useI18n();
  const done = job.status === 'COMPLETED';
  return (
    <Link
      href={job.bookingId ? `/bookings/${job.bookingId}` : `/dashboard/${workspaceId}/agency-jobs`}
      className={`block min-h-11 rounded-lg border px-3 py-2 text-sm ${
        job.clash ? 'border-warning-600 bg-warning-50' : done ? 'border-ink-200 bg-ink-50' : 'border-brand-200 bg-brand-50'
      }`}
    >
      <span className="flex items-center gap-1.5 font-semibold text-ink-950">
        {job.clash && <AlertTriangle className="h-4 w-4 shrink-0 text-warning-700" aria-label={tr('Two jobs at the same time')} />}
        <span className="tabular">{time}</span>
        {done && <span className="font-normal text-ink-600">{tr('Done')}</span>}
      </span>
      <span className="wrap-anywhere mt-0.5 block text-ink-900">{job.title}</span>
      {(person || job.place) && <span className="wrap-anywhere mt-0.5 block text-ink-600">{[person, job.place].filter(Boolean).join(', ')}</span>}
    </Link>
  );
}
