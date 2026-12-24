'use client';

import { useI18n } from '@/components/locale-provider';
import { useEffect, useState } from 'react';
import { AlertCircle, Clock, Trash2 } from 'lucide-react';
import { availabilityApi, ApiError } from '@/lib/api';
import { PageHeader, Panel, LoadingBlock, EmptyState } from '@/components/ui/page';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

interface DayRow {
  dayOfWeek: number;
  isActive: boolean;
  startTime: string;
  endTime: string;
}

const DEFAULT_ROWS: DayRow[] = DAYS.map((_, i) => ({
  dayOfWeek: i,
  isActive: false,
  startTime: '09:00',
  endTime: '17:00',
}));

const STATUS_LABEL: Record<'AVAILABLE' | 'BUSY' | 'UNAVAILABLE', string> = {
  AVAILABLE: 'Open for work',
  BUSY: 'Busy',
  UNAVAILABLE: 'Paused',
};

export default function ProviderAvailabilityPage() {
  const { translateMessage: tr, formats } = useI18n();
  const [rows, setRows] = useState<DayRow[]>(DEFAULT_ROWS);
  const [baseline, setBaseline] = useState<DayRow[]>(() => DEFAULT_ROWS.map((r) => ({ ...r })));
  const [status, setStatus] = useState<'AVAILABLE' | 'BUSY' | 'UNAVAILABLE'>('AVAILABLE');
  const [exceptions, setExceptions] = useState<any[]>([]);
  const [exceptionDate, setExceptionDate] = useState('');
  const [exceptionNote, setExceptionNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const load = () => {
    setLoadError(null);
    return availabilityApi
      .mine()
      .then((data) => {
        setStatus(data.status);
        setExceptions(data.exceptions);
        const next = DAYS.map((_, i) => {
          const existing = data.raw.find((r: any) => r.dayOfWeek === i);
          return existing
            ? { dayOfWeek: i, isActive: existing.isActive, startTime: existing.startTime, endTime: existing.endTime }
            : { dayOfWeek: i, isActive: false, startTime: '09:00', endTime: '17:00' };
        });
        setRows(next);
        setBaseline(next);
      })
      .catch((err: unknown) =>
        setLoadError(err instanceof ApiError ? err.message : 'Could not load your schedule'),
      )
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  // Derived, not stored: any edit to a day row compared to the last
  // thing we loaded or saved is an unsaved change.
  const dirty = rows.some(
    (r, i) =>
      r.isActive !== baseline[i]?.isActive ||
      r.startTime !== baseline[i]?.startTime ||
      r.endTime !== baseline[i]?.endTime,
  );
  const activeDayCount = rows.filter((row) => row.isActive).length;

  function useWeekdayHours() {
    setRows((prev) =>
      prev.map((row) => ({
        ...row,
        isActive: row.dayOfWeek >= 1 && row.dayOfWeek <= 5,
        startTime: '09:00',
        endTime: '17:00',
      })),
    );
  }

  function updateRow(dayOfWeek: number, patch: Partial<DayRow>) {
    setRows((prev) => prev.map((r) => (r.dayOfWeek === dayOfWeek ? { ...r, ...patch } : r)));
  }

  async function saveWeekly() {
    setSaving(true);
    setError(null);
    try {
      const days = rows
        .filter((r) => r.isActive)
        .map((r) => ({ dayOfWeek: r.dayOfWeek, startTime: r.startTime, endTime: r.endTime, isActive: true }));
      await availabilityApi.setWeekly(days);
      setBaseline(rows);
      setSavedAt(Date.now());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save your schedule');
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(next: 'AVAILABLE' | 'BUSY' | 'UNAVAILABLE') {
    setStatus(next);
    try {
      await availabilityApi.setStatus(next);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update status');
    }
  }

  async function addException(isAvailable: boolean) {
    if (!exceptionDate) return;
    setError(null);
    try {
      await availabilityApi.addException({ date: exceptionDate, isAvailable, note: exceptionNote || undefined });
      setExceptionDate('');
      setExceptionNote('');
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add that date');
    }
  }

  async function removeException(id: string) {
    try {
      await availabilityApi.removeException(id);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not remove that date');
    }
  }

  if (loading)
    return (
      <main className="page-narrow py-6 md:py-10">
        <LoadingBlock label={tr("Loading your schedule…")} />
      </main>
    );

  if (loadError)
    return (
      <main className="page-narrow py-6 md:py-10">
        <EmptyState
          icon={AlertCircle}
          title={tr("We couldn’t load your schedule")}
          body={tr("Check your connection and try again.")}
          action={
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void load();
              }}
              className="btn-primary btn-sm"
            >
              {tr("Try again")}
            </button>
          }
        />
      </main>
    );

  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader
        title={tr("Working hours")}
        description={tr("Clients see these hours on your page.")}
      />

      <Panel title={tr("Status")} className="mb-6">
        <div
          className="grid grid-cols-3 gap-1 rounded-lg border border-ink-200 bg-ink-100/70 p-1"
          role="group"
          aria-label={tr("Availability status")}
        >
          {(['AVAILABLE', 'BUSY', 'UNAVAILABLE'] as const).map((s) => (
            <button
              key={s}
              onClick={() => changeStatus(s)}
              aria-pressed={status === s}
              className={`min-h-11 rounded-md px-1 text-md font-semibold ${
                status === s ? 'bg-surface text-ink-950 shadow-xs' : 'text-ink-600 hover:text-ink-900'
              }`}
            >
              {tr(STATUS_LABEL[s])}
            </button>
          ))}
        </div>
        {status === 'UNAVAILABLE' && (
          <p className="mt-3 rounded-lg bg-warning-50 px-3 py-2 text-sm font-medium text-warning-800">
            {tr("While paused, you won't show as available on any day — even ones marked open below.")}
          </p>
        )}
      </Panel>

      <Panel
        className="mb-6"
        title={tr("Weekly hours")}
        description={tr("Tick the days you work.")}
        actions={
          dirty ? (
            <span className="badge badge-warning">
              <span className="h-1.5 w-1.5 rounded-full bg-warning-600" aria-hidden="true" />
              {tr("Unsaved changes")}
            </span>
          ) : savedAt ? (
            <span className="badge badge-success">{tr("Saved")}</span>
          ) : null
        }
      >
        {activeDayCount === 0 && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warning-50 px-3.5 py-3 text-sm text-warning-800">
            <span className="flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              {tr("No working days selected yet. Tick at least one day so clients know when to book you.")}
            </span>
            <button type="button" onClick={useWeekdayHours} className="btn-secondary btn-sm shrink-0">
              {tr("Use Mon–Fri, 9–5")}
            </button>
          </div>
        )}

        <div className="divide-y divide-ink-200 rounded-lg border border-ink-200">
          {rows.map((row) => (
            <div
              key={row.dayOfWeek}
              className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 sm:px-4 ${
                row.isActive ? '' : 'opacity-70'
              }`}
            >
              <label className="flex min-h-11 w-full cursor-pointer items-center gap-3 text-md font-medium text-ink-900 sm:w-40 sm:shrink-0">
                <input
                  type="checkbox"
                  checked={row.isActive}
                  onChange={(e) => updateRow(row.dayOfWeek, { isActive: e.target.checked })}
                />
                {tr(DAYS[row.dayOfWeek])}
              </label>
              {row.isActive ? (
                <div className="flex w-full items-center gap-2 pb-1 sm:w-auto sm:flex-1 sm:pb-0">
                  <input
                    type="time"
                    value={row.startTime}
                    onChange={(e) => updateRow(row.dayOfWeek, { startTime: e.target.value })}
                    aria-label={`${tr(DAYS[row.dayOfWeek])} ${tr('start time')}`}
                    className="tabular min-w-0 flex-1 !px-2.5 sm:max-w-36"
                  />
                  <span className="text-sm text-ink-500" aria-hidden="true">
                    –
                  </span>
                  <input
                    type="time"
                    value={row.endTime}
                    onChange={(e) => updateRow(row.dayOfWeek, { endTime: e.target.value })}
                    aria-label={`${tr(DAYS[row.dayOfWeek])} ${tr('end time')}`}
                    className="tabular min-w-0 flex-1 !px-2.5 sm:max-w-36"
                  />
                </div>
              ) : (
                <span className="flex-1 text-sm font-medium text-ink-500">{tr("Unavailable")}</span>
              )}
            </div>
          ))}
        </div>

        {error && <p className="error-text mt-3">{tr(error)}</p>}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button onClick={saveWeekly} disabled={saving || !dirty} className="btn-primary">
            <Clock className="h-4 w-4" aria-hidden="true" />
            {tr(saving ? 'Saving…' : 'Save weekly hours')}
          </button>
          {savedAt && !dirty && <p className="text-sm text-success-600">{tr("Changes saved.")}</p>}
        </div>
      </Panel>

      <Panel title={tr("Special days")} description={tr("Close a day when you are away or already booked, or open a day you normally rest.")}>
        <div className="mb-5 grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-end">
          <div className="field min-w-0">
            <label htmlFor="override-date" className="label">
              {tr("Date")}
            </label>
            <input
              id="override-date"
              type="date"
              value={exceptionDate}
              onChange={(e) => setExceptionDate(e.target.value)}
              
            />
          </div>
          <div className="field min-w-0 flex-1">
            <label htmlFor="override-note" className="label">
              {tr("Note")} <span className="font-normal text-ink-500">{tr("(optional)")}</span>
            </label>
            <input
              id="override-note"
              placeholder={tr("e.g. booked for a wedding")}
              value={exceptionNote}
              onChange={(e) => setExceptionNote(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button
              onClick={() => addException(false)}
              disabled={!exceptionDate}
              className="btn-secondary"
            >
              {tr("Close this day")}
            </button>
            <button
              onClick={() => addException(true)}
              disabled={!exceptionDate}
              className="btn-ghost"
            >
              {tr("Open this day")}
            </button>
          </div>
        </div>

        {exceptions.length === 0 ? (
          <p className="text-sm text-ink-600">{tr("No special days yet.")}</p>
        ) : (
          <ul className="divide-y divide-ink-200">
            {exceptions.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5 text-sm">
                  <span className="font-semibold tabular text-ink-900">
                    {formats.date(e.date)}
                  </span>
                  <span
                    className={`badge ${e.isAvailable ? 'badge-success' : 'badge-danger'}`}
                  >
                    {e.isAvailable ? tr('Open') : tr('Blocked')}
                  </span>
                  {e.note && <span className="text-sm text-ink-600">{e.note}</span>}
                </span>
                <button
                  onClick={() => removeException(e.id)}
                  className="icon-btn"
                  aria-label={`${tr('Remove')} ${formats.date(e.date)}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </main>
  );
}