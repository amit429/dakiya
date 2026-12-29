import { HabitToy } from '@/components/landing/habit-toy';
import { Hero, Ticker } from '@/components/landing/hero';
import { HowItWorks } from '@/components/landing/how-it-works';
import { FreeBand } from '@/components/landing/free-band';
import { SampleRun } from '@/components/landing/sample-run';
import { SiteFooter } from '@/components/landing/site-footer';

export default function LandingPage() {
  return (
    <div className="bg-sun text-ink">
      <Hero />
      <Ticker />
      <HowItWorks />
      <SampleRun />
      <HabitToy />
      <FreeBand />
      <SiteFooter />
    </div>
  );
}
