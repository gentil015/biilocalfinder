import { IdeasView } from '@/components/ideas-view';
import type { IdeaList } from '@/components/idea-photos';
import { readPublic } from '@/lib/home-data';
import { pageMetadata } from '@/lib/seo';

export const revalidate = 300;

export const metadata = pageMetadata({
  title: 'Ideas from real work in Rwanda',
  description: 'Photos of finished weddings, events and home jobs by providers in Rwanda. Choose a photo and ask the same person for a price.',
  path: '/ideas',
});

export default async function IdeasPage() {
  return <IdeasView first={await readPublic<IdeaList>('/ideas?limit=24')} />;
}
