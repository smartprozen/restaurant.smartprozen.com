import type { Metadata } from 'next';
import { JetBrains_Mono, Manrope, Playfair_Display } from 'next/font/google';
import { getSettings } from '@/lib/queries';
import { getStoreScope } from '@/lib/tenant';
import './globals.css';

const display = Playfair_Display({
  subsets: ['latin'],
  variable: '--font-display',
  weight: ['500', '600', '700', '800'],
  display: 'swap',
});

const sans = Manrope({
  subsets: ['latin'],
  variable: '--font-sans',
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
});

const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  weight: ['400', '500', '600'],
  display: 'swap',
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export async function generateMetadata(): Promise<Metadata> {
  const scope = await getStoreScope();
  const settings = getSettings(scope?.tenantId ?? 1);
  return {
    metadataBase: new URL(siteUrl),
    title: `${settings.restaurant_name} — ${settings.tagline}`,
    description: settings.hero_subtitle,
    openGraph: {
      title: settings.restaurant_name,
      description: settings.tagline,
      type: 'website',
      siteName: settings.restaurant_name,
    },
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
