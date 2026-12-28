import { formatRwDate } from '@/src/i18n/rw-dates';

it('writes days and months in Kinyarwanda, whatever the phone knows', () => {
  const day = new Date(2026, 11, 31, 14, 5);
  expect(formatRwDate(day, { month: 'long', year: 'numeric' })).toBe('Ukuboza 2026');
  expect(formatRwDate(day, { weekday: 'short', day: 'numeric', month: 'short' })).toMatch(/^kane,? 31 Uku\.$/);
  expect(formatRwDate(day, { dateStyle: 'full' })).toMatch(/^Ku wa kane,? 31 Ukuboza 2026$/);
  expect(formatRwDate(new Date(2027, 4, 3), { month: 'long' })).toBe('Gicurasi');
  expect(formatRwDate(new Date(2027, 8, 3), { month: 'short' })).toBe('Nze.');
  expect(formatRwDate(day, { dateStyle: 'medium', timeStyle: 'short' })).toMatch(/^31 Uku\. 2026,? 14:05$/);
});
