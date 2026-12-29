import { SiteHeader } from '@/components/layout/site-header';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-white text-[15px] leading-normal">
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1240px] flex-1 px-5 pt-[clamp(40px,6vw,88px)] pb-16 sm:px-7">
        {children}
      </main>
    </div>
  );
}
