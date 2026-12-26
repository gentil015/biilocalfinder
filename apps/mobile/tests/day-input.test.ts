import { dayInput, dayToIso } from '@/src/utils/day-input';

it('adds the slashes while typing', () => {
  expect(['3', '31', '311', '31122028', '31/12/20289'].map(dayInput)).toEqual(['3', '31', '31/1', '31/12/2028', '31/12/2028']);
});

it('refuses days that do not exist', () => {
  expect(dayToIso('31/12/2028')).toBe('2028-12-31');
  for (const wrong of ['', '31/12', '31/02/2028', '12/31/2028']) expect(dayToIso(wrong)).toBeNull();
});
