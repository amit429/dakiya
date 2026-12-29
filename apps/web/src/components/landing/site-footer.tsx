import Link from 'next/link';
import { LogoMark } from '@/components/ui/logo';

export function SiteFooter() {
  return (
    <footer className="on-dark flex flex-wrap items-center justify-between gap-x-10 gap-y-4 bg-ink px-5 py-8 text-[15px] text-ash sm:px-[clamp(20px,3vw,44px)]">
      <span className="flex items-center gap-2.5 font-semibold text-white">
        <LogoMark className="h-[16px] w-[22px]" />
        Dakiya
      </span>
      <span>Reads public pages only. Respects robots.txt. Never sends an email for you.</span>
      <nav aria-label="Footer" className="flex gap-6">
        <Link href="/search" className="text-white hover:text-sun">
          Search
        </Link>
        <a href="https://github.com/amit429/dakiya" className="text-white hover:text-sun">
          Source on GitHub
        </a>
      </nav>
    </footer>
  );
}
