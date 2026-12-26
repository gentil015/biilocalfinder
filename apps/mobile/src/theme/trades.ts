import {
  Cake,
  CalendarHeart,
  Camera,
  Car,
  Droplets,
  GraduationCap,
  Laptop,
  Leaf,
  Music,
  PaintRoller,
  Scissors,
  Sparkles,
  UtensilsCrossed,
  Wrench,
  Zap,
} from '@/src/components/icons';

export interface Trade {
  icon: typeof Wrench;
  /** Strong colour behind `ink`. */
  color: string;
  ink: string;
}

const WHITE = '#FFFFFF';

/** Every trade has its own colour, so people recognise it before they read. */
const TRADES: [RegExp, Trade][] = [
  [/clean|laundry/i, { icon: Sparkles, color: '#0B7C9E', ink: WHITE }],
  [/plumb|pipe|leak|water|tap|toilet|drain/i, { icon: Droplets, color: '#2257D8', ink: WHITE }],
  [/electric|wiring|solar|cctv|socket|breaker/i, { icon: Zap, color: '#FFB627', ink: '#10243E' }],
  [/paint/i, { icon: PaintRoller, color: '#D8393F', ink: WHITE }],
  [/photo|video|film/i, { icon: Camera, color: '#7440D6', ink: WHITE }],
  [/cater|food|cook|chef|buffet/i, { icon: UtensilsCrossed, color: '#C24E0E', ink: WHITE }],
  [/\bdj\b|music|sound|band/i, { icon: Music, color: '#BC2A78', ink: WHITE }],
  [/decor|balloon|flower/i, { icon: Cake, color: '#95309F', ink: WHITE }],
  [/event|wedding|party|conference|birthday/i, { icon: CalendarHeart, color: '#4A41CC', ink: WHITE }],
  [/hair|beauty|barber|salon|make-?up/i, { icon: Scissors, color: '#B02A5B', ink: WHITE }],
  [/garden|landscap/i, { icon: Leaf, color: '#2F7D32', ink: WHITE }],
  [/\bcar\b|mechanic|vehicle|driv/i, { icon: Car, color: '#3C5470', ink: WHITE }],
  [/computer|software|website|\bapp\b|\bit\b|phone/i, { icon: Laptop, color: '#1C5FA8', ink: WHITE }],
  [/teach|tutor|lesson|school/i, { icon: GraduationCap, color: '#7A5200', ink: WHITE }],
];
const OTHER: Trade = { icon: Wrench, color: '#0B6B57', ink: WHITE };

export function tradeFor(...words: (string | null | undefined)[]): Trade {
  // The first text that names a trade wins, so pass the surest one first.
  for (const text of words) {
    const match = text && TRADES.find(([pattern]) => pattern.test(text));
    if (match) return match[1];
  }
  return OTHER;
}

const PEOPLE = ['#0B6B57', '#2257D8', '#7440D6', '#BC2A78', '#C24E0E', '#0B7C9E', '#95309F', '#3C5470'];

/** The same name always gets the same colour. */
export function colorForName(name: string): string {
  let sum = 0;
  for (const letter of name) sum = (sum * 31 + letter.charCodeAt(0)) % 9973;
  return PEOPLE[sum % PEOPLE.length];
}
