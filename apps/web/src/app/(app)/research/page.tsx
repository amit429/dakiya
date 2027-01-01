import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { ArrowLeftIcon } from '@/components/ui/icons';
import { LiveResearch } from '@/features/research/live-research';

export const metadata: Metadata = { title: 'Research' };

export default function ResearchPage() {
  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/search"
        className="group -ml-2 inline-flex min-h-10 items-center gap-1.5 self-start rounded-full px-2 text-[15px] font-medium text-slate no-underline transition-colors hover:bg-mist hover:text-ink"
      >
        <ArrowLeftIcon size={18} className="transition-transform group-hover:-translate-x-0.5" />
        Back to search
      </Link>
      <Suspense>
        <LiveResearch />
      </Suspense>
    </div>
  );
}
