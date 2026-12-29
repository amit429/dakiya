import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LiveResearch } from '@/features/research/live-research';

export const metadata: Metadata = { title: 'Research' };

export default function ResearchPage() {
  return (
    <Suspense>
      <LiveResearch />
    </Suspense>
  );
}
