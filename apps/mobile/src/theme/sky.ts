export interface Sky {
  /** From the top edge down to the horizon. White text sits on the first two. */
  colors: [string, string, string, string];
  /** Far, middle, near and front hills. */
  hills: [string, string, string, string];
  /** The sun, or the moon at night. */
  light: string;
  glow: string;
  night: boolean;
}

const DAWN: Sky = {
  colors: ['#15213F', '#443A6B', '#B4587A', '#FFB45C'],
  hills: ['#7A648F', '#4A5C80', '#235762', '#0E3B44'],
  light: '#FFD27A',
  glow: '#FF9A5A',
  night: false,
};
const DAY: Sky = {
  colors: ['#073B4C', '#0B5A66', '#2E8F88', '#FFD98A'],
  hills: ['#62A99B', '#2F8572', '#146350', '#0A4A3D'],
  light: '#FFC94A',
  glow: '#FFE3A0',
  night: false,
};
const DUSK: Sky = {
  colors: ['#1A1B45', '#57295F', '#C04A5C', '#FFB13D'],
  hills: ['#8A4A6B', '#57386A', '#31305C', '#171F42'],
  light: '#FFB627',
  glow: '#FF7A45',
  night: false,
};
const NIGHT: Sky = {
  colors: ['#071222', '#0E2440', '#1B4261', '#2F7078'],
  hills: ['#28566F', '#1B4058', '#122D45', '#0A1D31'],
  light: '#F3F0E2',
  glow: '#8FB7C9',
  night: true,
};

/** The sky as it is outside now. Near the equator, day and night are equal all year. */
export function skyAt(date: Date): Sky {
  const hour = date.getHours();
  if (hour >= 5 && hour < 9) return DAWN;
  if (hour >= 9 && hour < 16) return DAY;
  if (hour >= 16 && hour < 19) return DUSK;
  return NIGHT;
}
