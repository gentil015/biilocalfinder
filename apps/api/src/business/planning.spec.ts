import { CalendarJob, csvCell, markClashes } from './planning.service';
import { kigaliDay, monthRange, monthStart } from './kigali-time';
import { pdfText } from './documents.service';

const job = (id: string, start: string, minutes: number, person = 'p1'): CalendarJob => ({
  id, kind: 'BOOKING', bookingId: id, title: id, status: 'CONFIRMED', startsAt: new Date(start), timeKnown: true, minutes, minutesAreGuess: false,
  person: { id: person, name: person }, branchId: null, place: null, clash: false,
});
const clashing = (jobs: CalendarJob[]) => markClashes(jobs).filter((item) => item.clash).map((item) => item.id).sort();

describe('calendar clashes', () => {
  it('finds overlapping jobs of one person only', () => {
    expect(clashing([job('a', '2026-12-01T08:00Z', 120), job('b', '2026-12-01T09:00Z', 60), job('c', '2026-12-01T09:00Z', 60, 'p2')])).toEqual(['a', 'b']);
  });
  it('does not count back-to-back jobs', () => {
    expect(clashing([job('a', '2026-12-01T08:00Z', 60), job('b', '2026-12-01T09:00Z', 60)])).toEqual([]);
  });
  it('sees a short job inside a long one, even after another job', () => {
    expect(clashing([job('long', '2026-12-01T08:00Z', 600), job('x', '2026-12-01T09:00Z', 30), job('y', '2026-12-01T12:00Z', 30)])).toEqual(['long', 'x', 'y']);
  });
  it('does not guess a clash when only the day is known, unless the job takes whole days', () => {
    const day = (id: string, minutes: number) => ({ ...job(id, '2026-12-01T00:00Z', minutes), timeKnown: false });
    expect(clashing([day('a', 120), day('b', 120)])).toEqual([]);
    expect(clashing([day('a', 2880), job('b', '2026-12-02T08:00Z', 60)])).toEqual(['a', 'b']);
  });
  it('ignores jobs nobody was given', () => {
    const a = { ...job('a', '2026-12-01T08:00Z', 60), person: null };
    expect(clashing([a, { ...a, id: 'b' }])).toEqual([]);
  });
});

describe('Kigali time', () => {
  it('starts a month at midnight in Kigali, which is 22:00 UTC the day before', () => {
    expect(monthStart(new Date('2026-11-30T22:30:00Z')).toISOString()).toBe('2026-11-30T22:00:00.000Z');
    expect(kigaliDay(new Date('2026-11-30T22:30:00Z'))).toBe('2026-12-01');
  });
  it('covers December into the next year and refuses nonsense', () => {
    expect(monthRange('2026-12')?.to.toISOString()).toBe('2026-12-31T22:00:00.000Z');
    for (const bad of ['2026-13', '2026-1', '', 'x']) expect(monthRange(bad)).toBeNull();
  });
});

describe('exported text', () => {
  it('stops a name from running as a spreadsheet formula', () => {
    expect(csvCell('=1+1')).toBe("'=1+1");
    expect(csvCell('@cmd,"x"')).toBe('"\'@cmd,""x"""');
    expect(csvCell(-5)).toBe('-5');
  });
  it('keeps accents and drops what the PDF font cannot draw', () => {
    expect(pdfText('Écran à 5€ – ok 😀✓')).toBe('Écran à 5€ – ok ');
  });
});
