import type { LocaleCode } from '@/lib/locales';

/**
 * Most pages follow the visitor's own language, which only the browser knows,
 * so a search engine reads them in English. The pages below also exist under
 * /rw, where the address itself says the language and the server writes
 * Kinyarwanda. Add a page here only together with its file in app/rw.
 */
const PREFIX = '/rw';

const hasOwnPage = (path: string) => ['/', '/categories', '/promise', '/prices'].includes(path) || path.startsWith('/categories/');

/** The language a page's address asks for, or null when it follows the visitor. */
export const pageLanguage = (pathname: string): LocaleCode | null =>
  pathname === PREFIX || pathname.startsWith(`${PREFIX}/`) ? 'rw' : null;

/** The same address without its language. */
export const plainPath = (pathname: string) => (pageLanguage(pathname) ? pathname.slice(PREFIX.length) || '/' : pathname);

/** The Kinyarwanda address of a page, or null when it has none. Keeps a #part. */
export function kinyarwandaPath(href: string): string | null {
  const [path, part] = href.split('#');
  if (!hasOwnPage(path)) return null;
  return `${PREFIX}${path === '/' ? '' : path}${part ? `#${part}` : ''}`;
}

/** Tells search engines that two addresses are one page in two languages. */
export const languagePair = (path: string) => ({ en: path, rw: kinyarwandaPath(path)!, 'x-default': path });
