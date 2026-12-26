const ID = '[0-9a-f-]{36}';
const SKY = [
  /^\/(welcome|login|register|complete-google|home|requests|profile)$/,
  new RegExp(`^/provider(/(requests|services|profile|${ID}))?$`),
  new RegExp(`^/(provider/)?request/${ID}$`),
];

/** Screens that open with the sky, where the clock and battery must be white. */
export function startsWithSky(pathname: string): boolean {
  return SKY.some((pattern) => pattern.test(pathname));
}
