import type { Metadata } from 'next';
import { RecentSearches } from '@/features/history/recent-searches';

export const metadata: Metadata = { title: 'History' };

export default function HistoryPage() {
  return (
    <div className="flex max-w-4xl flex-col gap-10">
      <div className="flex flex-col gap-2">
        <h1 className="m-0 text-[clamp(32px,4.4vw,56px)] leading-[1.02] font-bold tracking-[-0.05em]">
          Your searches
        </h1>
        <p className="m-0 text-lg text-slate">
          Kept in this browser only. Nobody else, including us, can see them.
        </p>
      </div>
      <RecentSearches manage />
    </div>
  );
}
