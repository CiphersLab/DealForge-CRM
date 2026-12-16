import type { Metadata, Viewport } from 'next';
import { AuthProvider } from '@/components/auth/AuthProvider';
import '../index.css';

export const metadata: Metadata = {
  title: 'DealForge CRM - AI Sales & Lead Management',
  description:
    'Enterprise-ready Sales CRM and AI Lead Management workspace with intelligent assistant, conversation workflows, follow-up automation, meeting transcription, and proposal generator.',
  openGraph: {
    title: 'DealForge CRM - AI Sales & Lead Management',
    description:
      'Enterprise-ready Sales CRM and AI Lead Management workspace with intelligent assistant, conversation workflows, follow-up automation, meeting transcription, and proposal generator.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DealForge CRM - AI Sales & Lead Management',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
