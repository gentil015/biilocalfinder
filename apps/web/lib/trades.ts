const picture = (name: string) => `/images/trades/${name}.webp`;

/** The same list as the app's `src/theme/trades.ts`; keep the two alike. */
const TRADES: [RegExp, string][] = [
  [/\bdriv(er|ers|ing)\b|airport pick-up/i, picture('car')],
  [/lesson|tutoring|exam preparation/i, picture('teaching')],
  [/danc|intore|drummer|inanga|\bpoet\b|cultur|family speaker/i, picture('drum')],
  [/carpent|furniture|cabinet|wardrobe|bed making|sofa making|door and window fitting|wooden floor/i, picture('carpentry')],
  [/building and repairs|bricklay|tiling|plaster|roof (install|repair)|paving|weld|metal gate and|aluminium|house repairs/i, picture('building')],
  [/garden|lawn|grass|\btrees?\b|hedge|flower planting/i, picture('garden')],
  [/\bhair|dreadlock|beard|beauty|make-up|\bnails?\b|manicure|pedicure|eyelash|eyebrow|henna/i, picture('hair')],
  [/tailor|dress making|suit making|mushanana|kitenge|uniform|clothes|curtain/i, picture('tailoring')],
  [/veterinar|animal|livestock|\b(cow|goat|pig|rabbit|dog|cat|pet)s?\b|poultry|deworming|insemination|hoof/i, picture('vet')],
  // The narrow ones first: "Music video filming" is a film, not music.
  [/account|bookkeep|\btax\b|audit|payroll|financ|budget|\bvat\b|\bebm\b|social security|year-end|stock counting/i, picture('accounts')],
  [/business (advice|plan|regis)|advis|consult|proposal|market research|\bhr\b|staff|loan|tender|ngo regis|\bcv\b|translat/i, picture('advice')],
  [/film making|filming|videograph|documentary|live stream/i, picture('film')],
  [/video(?! doorbell)|film|subtitle|motion graphic|podcast edit/i, picture('video')],
  [/music production|recording|beat making|mastering|jingle|songwrit|music release/i, picture('studio')],
  [/web ?(site )?(re)?design|online shop|app screen/i, picture('webdesign')],
  [/graphic|logo|poster|flyer|business card|invitation|packaging|brand identity|(post|signboard|t-shirt|menu|magazine|certificate|presentation) design/i, picture('graphic')],
  [/marketing|social media|adverts|search ranking|content writing|tiktok|google maps|whatsapp business/i, picture('marketing')],
  [/wi-?fi|cctv|network|alarm|door access|doorbell|decoder/i, picture('network')],
  [/computer (and|repair|setup)|phone|laptop|printer|data recovery|tablet|virus|windows and office|game console/i, picture('repair')],
  [/clean|laundry/i, picture('cleaning')],
  [/plumb|pipe|leak|water|tap|toilet|drain|shower and|bathroom/i, picture('plumbing')],
  [/electric|wiring|solar|cctv|socket|breaker|power fault|security lighting|lighting install|ceiling fan|battery backup|generator/i, picture('electrical')],
  [/paint|varnish|wallpaper/i, picture('painting')],
  [/photo/i, picture('photography')],
  [/cater|food|cook|chef|buffet|cake|snack|bar service|waiter/i, picture('catering')],
  [/\bdj\b|stage lighting|karaoke/i, picture('dj')],
  [/\bmc\b|\bband\b|live music|singer|choir|dance|piano|violin|inanga|comedian/i, picture('stage')],
  [/music|sound/i, picture('dj')],
  [/decor|balloon|flower|tent and chair/i, picture('decoration')],
  [/event|wedding|party|conference|birthday|baby shower|concert/i, picture('planning')],
  [/\bhair|beauty|barber|salon|make-?up/i, picture('hair')],
  [/garden|landscap/i, picture('garden')],
  [/\bcar\b|mechanic|vehicle|driv/i, picture('car')],
  [/computer|software|website|(management|sales|booking|sms) system|database|\bweb\b|hosting|\bapi\b|\bapp\b|\bit\b|phone/i, picture('computer')],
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
