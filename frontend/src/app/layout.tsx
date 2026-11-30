import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { Navbar } from '@/components/layout/Navbar';
import { Footer } from '@/components/layout/Footer';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';

export const metadata: Metadata = {
  title: 'JubaConnect – One City. One Platform. Every Service.',
  description:
    'The all-in-one Smart City Platform for Juba City, South Sudan. Discover, compare, book, and access local services, transport, healthcare, accommodation, and civic information.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="relative min-h-screen bg-juba-canvas font-sans text-juba-ink">
        {/* Subtle Ambient Juba City Aerial Watermark Layer */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 select-none bg-cover bg-center bg-no-repeat opacity-[0.09] mix-blend-multiply"
          style={{ backgroundImage: "url('/images/juba-city-watermark.jpg')" }}
        />
        <div className="relative z-10">
          <AuthProvider>
            <Navbar />
            <main className="min-h-[calc(100vh-4rem)]">{children}</main>
            <Footer />
            <MobileBottomNav />
          </AuthProvider>
        </div>
      </body>
    </html>
  );
}
