import { dictionaries, en } from '@/src/i18n/messages';

/**
 * Status codes were once kept as translations and compared with API values.
 * In French, Swahili and Spanish the comparison could never match, so providers
 * could not complete a job. Codes are not text: they do not belong here.
 */
it('keeps API codes out of the translations', () => {
  const codes = Object.entries(en).filter(([, text]) => /^[A-Z]+(_[A-Z]+)+$/.test(text));
  expect(codes).toEqual([]);
  expect(Object.keys(dictionaries)).toHaveLength(5);
});
