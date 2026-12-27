'use client';

import { useDeferredValue, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { LocateFixed } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useBrowseTechnicians } from '@/hooks/use-browse-technicians';
import { useServiceCatalog } from '@/hooks/use-service-catalog';
import { useUserLocation } from '@/hooks/use-user-location';
import { getGovernorateCentroid } from '@/lib/geo/centroids';
import { haversineDistanceKm } from '@/lib/geo/haversine';
import { SUPPLY_CATEGORIES, supplyCategoryLabel, type Supplier } from '@/lib/supplies/catalog';
import { NearbyMap } from '@/components/maps/nearby-map';
import type { NearbyPlace } from '@/components/maps/nearby-map-inner';
import { toTelHref } from '@/lib/utils/phone';
import { Button } from '@/components/ui/button';
import { TechnicianPhoto } from '@/components/shared/technician-photo';

type Kind = 'all' | 'technician' | 'contractor' | 'supplier';
const kinds: { id: Kind; label: string }[] = [
  { id: 'all', label: 'الكل' }, { id: 'technician', label: 'صنايعي' },
  { id: 'contractor', label: 'مقاول' }, { id: 'supplier', label: 'مورد' },
];

export function NearbyView({ initialKind = 'all' }: { initialKind?: Kind }) {
  const params = useSearchParams();
  const [kind, setKind] = useState<Kind>(initialKind);
  const [category, setCategory] = useState(() => initialKind === 'supplier' && SUPPLY_CATEGORIES.some(item => item.id === params.get('category')) ? params.get('category') ?? '' : '');
  const [search, setSearch] = useState('');
  const [radius, setRadius] = useState(25);
  const deferredSearch = useDeferredValue(search.trim());
  const { location, isFallback, error: locationError, refresh } = useUserLocation();
  const catalog = useServiceCatalog(kind === 'technician' || kind === 'contractor');
  const technicians = useBrowseTechnicians({
    search: deferredSearch || undefined,
    providerRole: kind === 'technician' || kind === 'contractor' ? kind : undefined,
    category: kind === 'technician' || kind === 'contractor' ? category || undefined : undefined,
    lat: isFallback ? undefined : location.lat, lng: isFallback ? undefined : location.lng,
    sort: 'distance', limit: 100,
  }, undefined, kind !== 'supplier');
  const suppliers = useQuery<Supplier[]>({
    queryKey: ['suppliers', kind === 'supplier' ? category : ''],
    enabled: kind === 'all' || kind === 'supplier',
    queryFn: async () => {
      const params = kind === 'supplier' && category ? '?category=' + encodeURIComponent(category) : '';
      const response = await fetch('/api/suppliers' + params);
      if (!response.ok) throw new Error('تعذر تحميل الموردين');
      return response.json();
    },
  });
  const places = useMemo(() => {
    const result: NearbyPlace[] = [];
    if (kind !== 'supplier') for (const tech of technicians.data?.technicians ?? []) {
      const exact = tech.location_lat != null && tech.location_lng != null;
      const point = exact ? { lat: tech.location_lat!, lng: tech.location_lng! } : getGovernorateCentroid(tech.governorate);
      if (!point) continue;
      result.push({
        id: tech.id, name: tech.full_name ?? 'صنايعي', kind: tech.provider_role ?? 'technician',
        label: tech.specialty_label, address: [tech.area, tech.governorate].filter(Boolean).join('، '),
        phone: tech.phone, avatar: tech.avatar_url, position: point, approximate: !exact || tech.location_is_estimated,
        distanceKm: isFallback ? undefined : haversineDistanceKm(location.lat, location.lng, point.lat, point.lng),
        href: '/technicians/' + tech.id,
      });
    }
    if (kind === 'all' || kind === 'supplier') for (const supplier of suppliers.data ?? []) {
      result.push({
        id: supplier.id, name: supplier.name, kind: 'supplier',
        label: supplier.categories.map(supplyCategoryLabel).join('، '),
        address: supplier.address, phone: supplier.phone,
        position: { lat: supplier.lat, lng: supplier.lng },
        distanceKm: isFallback ? undefined : haversineDistanceKm(location.lat, location.lng, supplier.lat, supplier.lng),
      });
    }
    const term = search.trim().toLocaleLowerCase();
    return result.filter(place => (isFallback || radius === 0 || (place.distanceKm ?? Infinity) <= radius) &&
      (place.kind !== 'supplier' || !term || [place.name, place.label, place.address].some(value => value?.toLocaleLowerCase().includes(term))))
      .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
  }, [kind, technicians.data, suppliers.data, location, isFallback, search, radius]);
  const loading = (kind !== 'supplier' && technicians.isLoading) || ((kind === 'all' || kind === 'supplier') && suppliers.isLoading);
  const errors = [kind !== 'supplier' ? technicians.error?.message : null,
    kind === 'all' || kind === 'supplier' ? suppliers.error?.message : null].filter(Boolean);

  return <div className="mx-auto max-w-6xl space-y-5 px-4 py-8" dir="rtl">
    <h1 className="text-3xl font-bold">{initialKind === 'supplier' ? 'التوريدات والموردون' : 'ابحث على الخريطة'}</h1>
    <p>اختار نوع الخدمة أو التوريد وشوف الأماكن القريبة منك على الخريطة.</p>
    <div className="flex flex-wrap gap-2" aria-label="نوع مقدم الخدمة">
      {kinds.map(item => <Button key={item.id} type="button" variant={kind === item.id ? 'default' : 'outline'}
        aria-pressed={kind === item.id} onClick={() => { setKind(item.id); setCategory(''); }}>{item.label}</Button>)}
    </div>
    {kind === 'supplier' && <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
      <Button variant={!category ? 'default' : 'outline'} onClick={() => setCategory('')}>كل التوريدات</Button>
      {SUPPLY_CATEGORIES.map(item => <Button key={item.id} variant={category === item.id ? 'default' : 'outline'}
        aria-pressed={category === item.id} onClick={() => setCategory(item.id)} className="h-auto whitespace-normal">{item.label}</Button>)}
    </div>}
    {(kind === 'technician' || kind === 'contractor') && <label className="block">
      التخصص
      <select className="mt-1 block w-full rounded-lg border bg-background p-2" value={category} onChange={event => setCategory(event.target.value)}>
        <option value="">كل التخصصات</option>
        {catalog.data?.map(item => <option key={item.id} value={item.slug}>{item.name_ar}</option>)}
      </select>
    </label>}
    <div className="flex flex-wrap gap-2">
      <input value={search} onChange={event => setSearch(event.target.value)} placeholder="ابحث بالاسم أو الصنف أو المنطقة"
        aria-label="البحث" className="min-w-48 flex-1 rounded-lg border bg-background px-3 py-2" />
      <Button variant="outline" onClick={refresh}><LocateFixed className="h-4 w-4" /> موقعي</Button>
    </div>
    {!isFallback && <label className="block">نطاق البحث
      <select className="ms-2 rounded-lg border bg-background p-2" value={radius} onChange={event => setRadius(Number(event.target.value))}>
        <option value={5}>5 كم</option><option value={10}>10 كم</option><option value={25}>25 كم</option>
        <option value={50}>50 كم</option><option value={0}>كل المسافات</option>
      </select>
    </label>}
    {isFallback && <p role="status" className="text-sm">الموقع غير محدد، الخريطة تبدأ من القاهرة. {locationError}</p>}
    {errors.length > 0 && <p role="alert">{errors.join(' · ')}</p>}
    {loading && <p role="status">جارٍ تحميل الأماكن…</p>}
    <NearbyMap places={places} center={location} />
    {!loading && places.length === 0 && <p>لا توجد أماكن مطابقة حاليًا.</p>}
    <div className="grid gap-3 md:grid-cols-2">
      {places.map(place => <article key={place.kind + place.id} className="rounded-xl border p-4">
        {place.kind !== 'supplier' && <TechnicianPhoto src={place.avatar} name={place.name} />}
        <h2 className="font-bold">{place.name}</h2>
        <p>{kinds.find(item => item.id === place.kind)?.label} · {place.label}</p>
        {place.address && <p>{place.address}</p>}
        {place.approximate && <p className="text-sm">الموقع تقريبي حسب المحافظة</p>}
        {place.distanceKm != null && <p>{place.approximate ? 'حوالي ' : ''}{place.distanceKm.toFixed(1)} كم من موقعك</p>}
        <div className="mt-2 flex gap-4">
          {place.phone && <a className="underline" href={toTelHref(place.phone)}>اتصل الآن</a>}
          {place.href && <Link className="underline" href={place.href}>عرض التفاصيل</Link>}
        </div>
      </article>)}
    </div>
  </div>;
}
