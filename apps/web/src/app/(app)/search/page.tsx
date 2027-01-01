import type { Metadata } from 'next';
import { connection } from 'next/server';
import { SearchForm } from '@/features/research/search-form';
import { RecentSearches } from '@/features/history/recent-searches';
import { getEngine } from '@/server/engine';

export const metadata: Metadata = { title: 'Search' };

export default async function SearchPage() {
  // The keys are set at runtime by the host, so read them per request, not at build time.
  await connection();
  const { status } = getEngine();
  return (
    <div className="flex flex-col gap-14">
      <SearchForm canFindEmployer={status.gemini} />
      <div className="mx-auto w-full max-w-[760px]">
        <RecentSearches limit={3} />
      </div>
    </div>
  );
}
