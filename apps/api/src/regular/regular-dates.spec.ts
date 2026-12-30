import { visitAfter, visitAt } from './regular-dates';

const at = (iso: string) => new Date(iso);

it('keeps the day and the hour', () => {
  const start = at('2027-01-04T08:00:00Z');
  expect(visitAt(start, 'WEEK', 1)).toEqual(at('2027-01-11T08:00:00Z'));
  expect(visitAt(start, 'TWO_WEEKS', 3)).toEqual(at('2027-02-15T08:00:00Z'));
  expect(visitAt(start, 'MONTH', 2)).toEqual(at('2027-03-04T08:00:00Z'));
});

it('uses the last day of a short month, then the 31st again', () => {
  const start = at('2027-01-31T08:00:00Z');
  expect([1, 2, 3].map((n) => visitAt(start, 'MONTH', n).toISOString().slice(0, 10))).toEqual(['2027-02-28', '2027-03-31', '2027-04-30']);
  // 00:30 on 1 February in Rwanda is still January in UTC.
  expect(visitAt(at('2027-01-31T22:30:00Z'), 'MONTH', 1)).toEqual(at('2027-02-28T22:30:00Z'));
});

it('finds the first visit later than a moment', () => {
  const start = at('2027-01-04T08:00:00Z');
  expect(visitAfter(start, 'WEEK', at('2027-01-01T00:00:00Z'))).toEqual(start);
  expect(visitAfter(start, 'WEEK', start)).toEqual(at('2027-01-11T08:00:00Z'));
});
