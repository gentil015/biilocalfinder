/** Where uploaded photos live. Keep in step with `images` in next.config. */
const UPLOADS = 'https://br-odd-butterfly-b43yk9wy.storage.c-6.us-east-2.aws.neon.tech/assets/uploads/';

/** The widths next.config allows. */
export type PhotoWidth = 160 | 480 | 800 | 1200;

/** The address of a small copy of an uploaded photo; any other picture stays as it is. */
export function smallPhoto(url: string, width: PhotoWidth): string {
  if (!url.startsWith(UPLOADS) || url.includes('?')) return url;
  return `/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=75`;
}
