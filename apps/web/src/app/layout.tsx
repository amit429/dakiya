import type { Metadata, Viewport } from 'next';
import { GeistMono } from 'geist/font/mono';
import { GeistSans } from 'geist/font/sans';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Dakiya: reach a person, not info@', template: '%s · Dakiya' },
  description:
    'Name a company and a team. Get the ten people worth writing to, with their most likely work emails. Free and open source.',
};

export const viewport: Viewport = { themeColor: '#FFE14A' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
