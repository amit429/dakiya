import type { Metadata } from 'next';
import { SavedResult } from '@/features/history/saved-result';

export const metadata: Metadata = { title: 'Saved search' };

export default async function SavedResultPage({ params }: PageProps<'/history/[id]'>) {
  const { id } = await params;
  return <SavedResult id={id} />;
}
