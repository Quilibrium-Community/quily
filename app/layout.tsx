import type { Metadata, Viewport } from 'next';
import { Poppins } from 'next/font/google';
import localFont from 'next/font/local';
import { ThemeProvider } from '@/src/components/providers/ThemeProvider';
import { ThemeColorSync } from '@/src/components/providers/ThemeColorSync';
import { AppLayout } from '@/src/components/layout/AppLayout';
import { TooltipProvider } from '@/src/components/ui/Tooltip';
import './globals.css';

const poppins = Poppins({
  subsets: ['latin'],
  display: 'swap',
  weight: ['600', '700'],
  variable: '--font-poppins',
});

const geistSans = localFont({
  src: './fonts/Geist[wght].woff2',
  display: 'swap',
  variable: '--font-geist-sans',
});

const geistMono = localFont({
  src: './fonts/GeistMono[wght].woff2',
  display: 'swap',
  variable: '--font-geist-mono',
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Extends the layout under the notch / home bar; safe-area padding is handled
  // per-component.
  viewportFit: 'cover',
  // Android Chrome 108+: when the keyboard appears the layout viewport shrinks,
  // so the chat input stays visible above it. iOS ignores this directive, where
  // useVisualViewportSync takes over instead.
  interactiveWidget: 'resizes-content',
  // Dark is the default theme; ThemeColorSync updates this when the theme changes.
  themeColor: '#1a1f2e',
};

export const metadata: Metadata = {
  other: { 'text-scale': 'scale' },
  title: 'Quily Chat',
  description: 'Get instant, accurate answers about Quilibrium from official sources',
  metadataBase: new URL('https://quily.quilibrium.one'),
  manifest: '/manifest.webmanifest',
  openGraph: {
    title: 'Quily Chat',
    description: 'Get instant, accurate answers about Quilibrium from official sources',
    url: 'https://quily.quilibrium.one',
    siteName: 'Quily Chat',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Quily Chat',
      },
    ],
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Quily Chat',
    description: 'Get instant, accurate answers about Quilibrium from official sources',
    images: ['/og-image.png'],
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '32x32' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
    ],
    apple: '/apple-touch-icon.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${poppins.variable} ${geistSans.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body className="font-sans antialiased">
        <ThemeProvider>
          <ThemeColorSync />
          <TooltipProvider delayDuration={200}>
            <AppLayout>{children}</AppLayout>
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
