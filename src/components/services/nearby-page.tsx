import { Suspense } from 'react';
import { Navbar } from '@/components/layout/navbar';
import { FooterSection } from '@/components/landing/footer';
import { NearbyView } from './nearby-view';

export function NearbyPage({ suppliers = false }: { suppliers?: boolean }) {
  return <>
    <Navbar />
    <main id="main-content" className="min-h-screen bg-background pt-20 md:pt-24">
      <Suspense fallback={<p role="status">جارٍ التحميل…</p>}>
        <NearbyView initialKind={suppliers ? 'supplier' : 'all'} />
      </Suspense>
    </main>
    <FooterSection />
  </>;
}
