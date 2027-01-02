import {
  Cake,
  CalendarHeart,
  Camera,
  Car,
  Droplets,
  Film,
  GraduationCap,
  Hammer,
  Laptop,
  Leaf,
  Mic,
  Music,
  PaintRoller,
  PawPrint,
  Pencil,
  Scissors,
  Smartphone,
  Sparkles,
  UtensilsCrossed,
  Video,
  Wrench,
  Zap,
} from '@/src/components/icons';

export interface Trade {
  icon: typeof Wrench;
  /** Our own 3D picture, on nothing. Trades without one show their icon. */
  image?: number;
}

/** Every trade has its own picture, so people recognise it before they read. */
const TRADES: [RegExp, Trade][] = [
  [/\bdriv(er|ers|ing)\b|airport pick-up/i, { icon: Car, image: require('../../assets/trades/car.webp') }],
  [/lesson|tutoring|exam preparation/i, { icon: GraduationCap, image: require('../../assets/trades/teaching.webp') }],
  [/danc|intore|drummer|inanga|\bpoet\b|cultur|family speaker/i, { icon: Music, image: require('../../assets/trades/drum.webp') }],
  [/carpent|furniture|cabinet|wardrobe|bed making|sofa making|door and window fitting|wooden floor/i, { icon: Hammer, image: require('../../assets/trades/carpentry.webp') }],
  [/building and repairs|bricklay|tiling|plaster|roof (install|repair)|paving|weld|metal gate and|aluminium|house repairs/i, { icon: Hammer, image: require('../../assets/trades/building.webp') }],
  [/garden|lawn|grass|\btrees?\b|hedge|flower planting/i, { icon: Leaf, image: require('../../assets/trades/garden.webp') }],
  [/\bhair|dreadlock|beard|beauty|make-up|\bnails?\b|manicure|pedicure|eyelash|eyebrow|henna/i, { icon: Scissors, image: require('../../assets/trades/hair.webp') }],
  [/tailor|dress making|suit making|mushanana|kitenge|uniform|clothes|curtain/i, { icon: Scissors, image: require('../../assets/trades/tailoring.webp') }],
  [/veterinar|animal|livestock|\b(cow|goat|pig|rabbit|dog|cat|pet)s?\b|poultry|deworming|insemination|hoof/i, { icon: PawPrint, image: require('../../assets/trades/vet.webp') }],
  // The narrow ones first: "Music video filming" is a film, not music.
  [/account|bookkeep|\btax\b|audit|payroll|financ|budget|\bvat\b|\bebm\b|social security|year-end|stock counting/i, { icon: Laptop, image: require('../../assets/trades/accounts.webp') }],
  [/business (advice|plan|regis)|advis|consult|proposal|market research|\bhr\b|staff|loan|tender|ngo regis|\bcv\b|translat/i, { icon: Laptop, image: require('../../assets/trades/advice.webp') }],
  [/film making|filming|videograph|documentary|live stream/i, { icon: Film, image: require('../../assets/trades/film.webp') }],
  [/video(?! doorbell)|film|subtitle|motion graphic|podcast edit/i, { icon: Video, image: require('../../assets/trades/video.webp') }],
  [/music production|recording|beat making|mastering|jingle|songwrit|music release/i, { icon: Music, image: require('../../assets/trades/studio.webp') }],
  [/web ?(site )?(re)?design|online shop|app screen/i, { icon: Laptop, image: require('../../assets/trades/webdesign.webp') }],
  [/graphic|logo|poster|flyer|business card|invitation|packaging|brand identity|(post|signboard|t-shirt|menu|magazine|certificate|presentation) design/i, { icon: Pencil, image: require('../../assets/trades/graphic.webp') }],
  [/marketing|social media|adverts|search ranking|content writing|tiktok|google maps|whatsapp business/i, { icon: Laptop, image: require('../../assets/trades/marketing.webp') }],
  [/wi-?fi|cctv|network|alarm|door access|doorbell|decoder/i, { icon: Laptop, image: require('../../assets/trades/network.webp') }],
  [/computer (and|repair|setup)|phone|laptop|printer|data recovery|tablet|virus|windows and office|game console/i, { icon: Smartphone, image: require('../../assets/trades/repair.webp') }],
  [/clean|laundry/i, { icon: Sparkles, image: require('../../assets/trades/cleaning.webp') }],
  [/plumb|pipe|leak|water|tap|toilet|drain|shower and|bathroom/i, { icon: Droplets, image: require('../../assets/trades/plumbing.webp') }],
  [/electric|wiring|solar|cctv|socket|breaker|power fault|security lighting|lighting install|ceiling fan|battery backup|generator/i, { icon: Zap, image: require('../../assets/trades/electrical.webp') }],
  [/paint|varnish|wallpaper/i, { icon: PaintRoller, image: require('../../assets/trades/painting.webp') }],
  [/photo/i, { icon: Camera, image: require('../../assets/trades/photography.webp') }],
  [/cater|food|cook|chef|buffet|cake|snack|bar service|waiter/i, { icon: UtensilsCrossed, image: require('../../assets/trades/catering.webp') }],
  [/\bdj\b|stage lighting|karaoke/i, { icon: Music, image: require('../../assets/trades/dj.webp') }],
  [/\bmc\b|\bband\b|live music|singer|choir|dance|piano|violin|inanga|comedian/i, { icon: Mic, image: require('../../assets/trades/stage.webp') }],
  [/music|sound/i, { icon: Music, image: require('../../assets/trades/dj.webp') }],
  [/decor|balloon|flower|tent and chair/i, { icon: Cake, image: require('../../assets/trades/decoration.webp') }],
  [/event|wedding|party|conference|birthday|baby shower|concert/i, { icon: CalendarHeart, image: require('../../assets/trades/planning.webp') }],
  [/\bhair|beauty|barber|salon|make-?up/i, { icon: Scissors, image: require('../../assets/trades/hair.webp') }],
  [/garden|landscap/i, { icon: Leaf, image: require('../../assets/trades/garden.webp') }],
  [/\bcar\b|mechanic|vehicle|driv/i, { icon: Car, image: require('../../assets/trades/car.webp') }],
  [/computer|software|website|(management|sales|booking|sms) system|database|\bweb\b|hosting|\bapi\b|\bapp\b|\bit\b|phone/i, { icon: Laptop, image: require('../../assets/trades/computer.webp') }],
  [/teach|tutor|lesson|school/i, { icon: GraduationCap, image: require('../../assets/trades/teaching.webp') }],
];
const OTHER: Trade = { icon: Wrench, image: require('../../assets/trades/other.webp') };

export function tradeFor(...words: (string | null | undefined)[]): Trade {
  // The first text that names a trade wins, so pass the surest one first.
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
