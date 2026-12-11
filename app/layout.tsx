import 'server-only';

import type { Metadata } from 'next';
import { ColorSchemeScript } from '@mantine/core';
import { JetBrains_Mono, Outfit } from 'next/font/google';
import { Providers } from './providers';
import { BRAND_DESCRIPTION, BRAND_NAME } from '@/src/shared/constants/brand';
import './globals.css';

const fontSans = Outfit({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const fontMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: BRAND_NAME,
  description: BRAND_DESCRIPTION,
  icons: {
    icon: [{ url: '/favicon-32x32.png', sizes: '32x32' }, { url: '/favicon-16x16.png', sizes: '16x16' }],
    apple: '/apple-touch-icon.png',
  },
  manifest: '/site.webmanifest',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`h-full ${fontSans.variable} ${fontMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <ColorSchemeScript defaultColorScheme="auto" />
      </head>

      <body className="h-dvh flex flex-col font-sans overflow-hidden">
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
