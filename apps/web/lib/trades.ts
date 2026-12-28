const picture = (name: string) => `/images/trades/${name}.webp`;

/** The same list as the app's `src/theme/trades.ts`; keep the two alike. */
const TRADES: [RegExp, string][] = [
  // The narrow ones first: "Music video filming" is a film, not music.
  [/account|bookkeep|\btax\b|audit|payroll|financ|budget/i, picture('accounts')],
  [/business (advice|plan|regis)|advis|consult|proposal|market research|\bhr\b|staff/i, picture('advice')],
  [/film making|filming|videograph|documentary|live stream/i, picture('film')],
  [/video|film|subtitle|motion graphic/i, picture('video')],
  [/music production|recording|beat making|mastering|jingle/i, picture('studio')],
  [/web ?(site )?(re)?design|online shop|app screen/i, picture('webdesign')],
  [/graphic|logo|poster|flyer|business card|invitation|packaging/i, picture('graphic')],
  [/marketing|social media|adverts|search ranking|content writing/i, picture('marketing')],
  [/wi-?fi|cctv|network/i, picture('network')],
  [/computer (and|repair|setup)|phone|laptop|printer|data recovery/i, picture('repair')],
  [/clean|laundry/i, picture('cleaning')],
  [/plumb|pipe|leak|water|tap|toilet|drain/i, picture('plumbing')],
  [/electric|wiring|solar|cctv|socket|breaker/i, picture('electrical')],
  [/paint/i, picture('painting')],
  [/photo/i, picture('photography')],
  [/cater|food|cook|chef|buffet/i, picture('catering')],
  [/\bdj\b/i, picture('dj')],
  [/\bmc\b|\bband\b|live music|singer|choir|dance/i, picture('stage')],
  [/music|sound/i, picture('dj')],
  [/decor|balloon|flower/i, picture('decoration')],
  [/event|wedding|party|conference|birthday/i, picture('planning')],
  [/hair|beauty|barber|salon|make-?up/i, picture('hair')],
  [/garden|landscap/i, picture('garden')],
  [/\bcar\b|mechanic|vehicle|driv/i, picture('car')],
  [/computer|software|website|\bweb\b|hosting|\bapi\b|\bapp\b|\bit\b|phone/i, picture('computer')],
  [/teach|tutor|lesson|school/i, picture('teaching')],
];
const OTHER = picture('other');

/** Our own 3D picture of a trade. The first text that names a trade wins, so pass the surest one first. */
export function tradeFor(...words: (string | null | undefined)[]): string {
  for (const text of words) {
    const match = text && TRADES.find(([pattern]) => pattern.test(text));
    if (match) return match[1];
  }
  return OTHER;
}

const PEOPLE = ['#8A5A1C', '#2F5F55', '#A34A2A', '#4C5058', '#6B4668', '#2F5A78', '#5F6B2E', '#8C3F46'];

/** The same name always gets the same colour. */
export function colorForName(name: string): string {
  let sum = 0;
  for (const letter of name) sum = (sum * 31 + letter.charCodeAt(0)) % 9973;
  return PEOPLE[sum % PEOPLE.length];
}
