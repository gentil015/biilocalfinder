/** By the first three letters of the English name: the full word, then the short one. */
const NAMES: Record<string, [string, string]> = {
  Jan: ['Mutarama', 'Mut.'], Feb: ['Gashyantare', 'Gas.'], Mar: ['Werurwe', 'Wer.'], Apr: ['Mata', 'Mata'],
  May: ['Gicurasi', 'Gic.'], Jun: ['Kamena', 'Kam.'], Jul: ['Nyakanga', 'Nya.'], Aug: ['Kanama', 'Kan.'],
  Sep: ['Nzeri', 'Nze.'], Oct: ['Ukwakira', 'Ukwa.'], Nov: ['Ugushyingo', 'Ugu.'], Dec: ['Ukuboza', 'Uku.'],
  Mon: ['Ku wa mbere', 'mbe.'], Tue: ['Ku wa kabiri', 'kab.'], Wed: ['Ku wa gatatu', 'gtu.'], Thu: ['Ku wa kane', 'kane'],
  Fri: ['Ku wa gatanu', 'gnu.'], Sat: ['Ku wa gatandatu', 'gnd.'], Sun: ['Ku cyumweru', 'cyu.'],
};

/** Many browsers do not know Kinyarwanda dates and write "2026 M12", so the names are ours. */
export function formatRwDate(date: Date, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('en-GB', options)
    .formatToParts(date)
    .map(({ type, value }) => {
      const names = type === 'month' || type === 'weekday' ? NAMES[value.slice(0, 3)] : undefined;
      // "May" is as short as a short name; only a style that asks for it is long.
      const long = value.length > 4 || (options.month === 'long' && type === 'month') || /^(full|long)$/.test(options.dateStyle ?? '');
      return names ? names[long ? 0 : 1] : value === ' at ' ? ', ' : value;
    })
    .join('');
}
