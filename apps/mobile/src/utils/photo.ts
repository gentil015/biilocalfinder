import { WEB_URL } from '@/src/constants/config';

/** Where uploaded photos live. */
const UPLOADS = 'https://br-odd-butterfly-b43yk9wy.storage.c-6.us-east-2.aws.neon.tech/assets/uploads/';

/** The widths the website makes (`images` in apps/web/next.config.mjs). */
export type PhotoWidth = 160 | 480 | 800 | 1200;

/** The address of a small copy of an uploaded photo; any other picture stays as it is. */
export function smallPhoto(uri: string, width: PhotoWidth): string {
  if (!uri.startsWith(UPLOADS) || uri.includes('?')) return uri;
  return `${WEB_URL}/_next/image?url=${encodeURIComponent(uri)}&w=${width}&q=75`;
}
