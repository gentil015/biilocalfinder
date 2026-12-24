import { redirect } from 'next/navigation';

/** Older links and bookmarks; the page itself lives at /saved. */
export default function FavoritesPage() {
  redirect('/saved');
}
