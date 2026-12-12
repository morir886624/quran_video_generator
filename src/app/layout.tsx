import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ToastProvider } from '@/components/ToastProvider';

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || 'https://quranvideostudio.app'
  ),
  title: 'Quran Video Studio • Read, Listen & Create HD Quran Reels',
  description:
    'Read the Holy Quran with color-coded Tajweed, word-by-word meanings, and 19+ renowned Qaris — and turn any Ayah into stunning 9:16 Reels, Shorts, TikToks & Quote Cards for free.',
  keywords: [
    'Quran',
    'Quran Video Maker',
    'Quran Reels',
    'Islamic Shorts',
    'Quran Recitation',
    'Tajweed Quran',
    'Ayah Quote Card',
    'Quran Studio',
  ],
  manifest: '/manifest.json',
  openGraph: {
    title: 'Quran Video Studio • Read, Listen & Create HD Quran Reels',
    description:
      'Turn any Quranic verse into synchronized 9:16 Reels, Shorts & Quote Cards — or read with Tajweed, word-by-word meanings & gapless audio. 100% free.',
    type: 'website',
    siteName: 'Quran Video Studio',
    images: [
      {
        url: '/main_logo.png',
        width: 1024,
        height: 1024,
        alt: 'Quran Video Studio',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Quran Video Studio • Read, Listen & Create HD Quran Reels',
    description:
      'Create stunning 9:16 Quran Reels & Quote Cards with synchronized recitation and calligraphy, or read calmly with Tajweed & Tafsir.',
    images: ['/main_logo.png'],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Quran Video Studio',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F8FAFC' },
    { media: '(prefers-color-scheme: dark)', color: '#0B1329' },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var stored = localStorage.getItem('quran_theme');
                  var theme = stored || 'light';
                  if (theme === 'dark') {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }
                  document.documentElement.setAttribute('data-theme', theme);
                } catch (e) {}
              })();
            `,
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
      </head>
      <body className="min-h-full flex flex-col bg-slate-50 dark:bg-[#0B1329] text-slate-900 dark:text-slate-100 antialiased selection:bg-emerald-500 selection:text-white transition-colors duration-200">
        <ToastProvider>
          {children}
        </ToastProvider>
      </body>
    </html>
  );
}
