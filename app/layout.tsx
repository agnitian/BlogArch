import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import Analytics from '../components/Analytics';
import Header from '../components/Header';
import WebVitalsReporter from '../components/WebVitalsReporter';
import { SITE_DESCRIPTION, SITE_NAME, canonicalUrl } from '../lib/seo';

const googleSiteVerification =
  process.env.GOOGLE_SITE_VERIFICATION || process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined;

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  preload: true,
  variable: '--font-inter'
});

export const metadata: Metadata = {
  metadataBase: new URL(canonicalUrl('/')),
  title: {
    default: SITE_NAME,
    template: `%s | ${SITE_NAME}`
  },
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: canonicalUrl('/')
  },
  robots: {
    index: true,
    follow: true
  },
  verification: googleSiteVerification
    ? {
        google: googleSiteVerification
      }
    : undefined,
  openGraph: {
    type: 'website',
    url: canonicalUrl('/'),
    siteName: SITE_NAME,
    title: SITE_NAME,
    description: SITE_DESCRIPTION
  },
  twitter: {
    card: 'summary',
    title: SITE_NAME,
    description: SITE_DESCRIPTION
  }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${inter.variable} font-sans antialiased`}>
        <Header />
        <main className="mx-auto px-4 sm:px-6 lg:px-8 mt-8">{children}</main>
        <Analytics />
        <WebVitalsReporter />
      </body>
    </html>
  );
}
