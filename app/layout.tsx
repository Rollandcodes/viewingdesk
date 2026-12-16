import './globals.css';

export const viewport={width:'device-width',initialScale:1,viewportFit:'cover' as const};

export const metadata = {
  metadataBase: new URL('https://viewingdesk.vercel.app'),
  title: 'ViewingDesk — Every property enquiry deserves a response',
  description:
    'Enquiry-to-viewing operating system for property agencies across Cyprus. EN/TR/RU/EL.',
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/icon', type: 'image/png', sizes: '512x512' },
    ],
    shortcut: '/favicon.svg',
    apple: [{ url: '/apple-icon', type: 'image/png', sizes: '180x180' }],
  },
  openGraph: {
    title: 'ViewingDesk by NorthStay Studio',
    description:
      'Every property enquiry deserves a response. Enquiry-to-viewing workspace for property agencies in Northern and Southern Cyprus.',
    url: 'https://viewingdesk.vercel.app',
    siteName: 'ViewingDesk',
    type: 'website',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'ViewingDesk by NorthStay Studio' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ViewingDesk by NorthStay Studio',
    description: 'Every property enquiry deserves a response.',
    images: ['/twitter-image'],
  },
};

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
