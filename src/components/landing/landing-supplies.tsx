import Link from 'next/link';
import { MapPin, Package } from 'lucide-react';
import { SUPPLY_CATEGORIES } from '@/lib/supplies/catalog';

export function LandingSupplies() {
  return <section dir="rtl" className="border-b bg-muted/30 px-4 py-8">
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-2xl font-bold"><Package aria-hidden /> التوريدات</h2>
        <Link href="/nearby" className="inline-flex items-center gap-2 rounded-xl border px-4 py-2 font-semibold">
          <MapPin className="h-5 w-5" /> ابحث على الخريطة
        </Link>
      </div>
      <div className="flex flex-wrap gap-2">
        {SUPPLY_CATEGORIES.slice(0, 7).map(item => <Link key={item.id}
          href={'/supplies?category=' + item.id} className="rounded-lg border bg-background px-3 py-2 text-sm hover:border-primary">
          {item.label}
        </Link>)}
        <Link href="/supplies" className="rounded-lg bg-primary px-3 py-2 text-sm text-white">كل التوريدات</Link>
      </div>
    </div>
  </section>;
}
