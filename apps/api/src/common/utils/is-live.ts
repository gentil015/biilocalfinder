/**
 * Whether real people can reach this server. Vercel counts on its own: the
 * protections must not depend on somebody setting NODE_ENV to the right word.
 */
export function isLive(): boolean {
  return process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
}
