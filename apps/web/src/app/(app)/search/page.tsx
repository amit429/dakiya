import type { Metadata } from 'next';
import { SearchForm } from '@/features/research/search-form';
import { RecentSearches } from '@/features/history/recent-searches';

export const metadata: Metadata = { title: 'Search' };

export default function SearchPage() {
  return (
    <div className="flex flex-col gap-[72px]">
      <SearchForm />
      <RecentSearches limit={3} />
    </div>
  );
}
