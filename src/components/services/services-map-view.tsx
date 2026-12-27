'use client';

import { TECHNICIAN_SPECIALTIES } from '@/lib/constants/technician-registration';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { List, LocateFixed, Map } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/shared/error-state';
import { useBrowseTechnicians } from '@/hooks/use-browse-technicians';
import { useUserLocation } from '@/hooks/use-user-location';
import {
  ServicesBrowseFilters,
  type ServicesBrowseFiltersState,
} from '@/components/services/services-browse-filters';
import { TechniciansMap, toMarkers } from '@/components/maps/technicians-map';
import { CAIRO_DEFAULT } from '@/lib/geo';

const DEFAULT_FILTERS: ServicesBrowseFiltersState = {
  specialty: null,
  providerRole: null,
  contractorKind: null,
  capacityTier: null,
  teamSize: null,
  governorate: null,
  sort: 'distance',
  maxPrice: 500,
  availableOnly: false,
};

function buildMapQuery(
  filters: ServicesBrowseFiltersState,
  search: string,
  lat?: number,
  lng?: number,
): string {
  const params = new URLSearchParams();
  if (filters.specialty) params.set('category', filters.specialty);
  if (filters.serviceId) params.set('serviceId', filters.serviceId);
  if (filters.providerRole) params.set('providerRole', filters.providerRole);
  if (filters.radiusKm) params.set('radiusKm', String(filters.radiusKm));
  if (filters.governorate) params.set('governorate', filters.governorate);
  if (filters.sort !== 'distance') params.set('sort', filters.sort);
  if (filters.maxPrice !== 500) params.set('maxPrice', String(filters.maxPrice));
  if (filters.availableOnly) params.set('availableOnly', 'true');
  if (search.trim()) params.set('q', search.trim());
  if (lat != null && lng != null) {
    params.set('lat', String(lat));
    params.set('lng', String(lng));
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}

export function ServicesMapView() {
  const searchParams = useSearchParams();
  const legacy = searchParams.get('specialty');
  const urlSpecialty = searchParams.get('category') ?? TECHNICIAN_SPECIALTIES.find(s => s.value === legacy)?.categorySlug ?? legacy;
  const urlGovernorate = searchParams.get('governorate');
  const urlSearch = searchParams.get('q') ?? searchParams.get('search') ?? '';
  const urlLat = searchParams.get('lat');
  const urlLng = searchParams.get('lng');

  const { location, loading: geoLoading, error: geoError, refresh, isFallback } =
    useUserLocation();

  const [searchQuery, setSearchQuery] = useState(urlSearch);
  const [filters, setFilters] = useState<ServicesBrowseFiltersState>(() => ({
    ...DEFAULT_FILTERS,
    specialty: urlSpecialty,
    serviceId: searchParams.get('serviceId'),
    providerRole: searchParams.get('providerRole'),
    radiusKm: [5, 10, 25, 50, 100].includes(Number(searchParams.get('radiusKm'))) ? Number(searchParams.get('radiusKm')) : null,
    governorate: urlGovernorate,
    sort: 'distance',
  }));

  const urlLocation = useMemo(() => {
    if (urlLat && urlLng) {
      const lat = Number.parseFloat(urlLat);
      const lng = Number.parseFloat(urlLng);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        return { lat, lng };
      }
    }
    return null;
  }, [urlLat, urlLng]);

  const userLocation = urlLocation ?? location;
  const distanceOrigin = urlLocation ?? (isFallback ? undefined : location);

  const queryFilters = useMemo(
    () => ({
      search: (searchQuery.trim() || urlSearch.trim()) || undefined,
      category: filters.specialty ?? undefined,
      serviceId: filters.serviceId ?? undefined,
      providerRole: filters.providerRole ?? undefined,
      contractorKind: filters.contractorKind ?? undefined,
      teamSize: filters.teamSize ?? undefined,
      capacityTier: filters.capacityTier ?? undefined,
      governorate: filters.governorate ?? urlGovernorate ?? undefined,
      sort: filters.sort,
      maxPrice: filters.maxPrice,
      availableOnly: filters.availableOnly || undefined,
      lat: distanceOrigin?.lat,
      lng: distanceOrigin?.lng,
      radiusKm: distanceOrigin ? filters.radiusKm ?? undefined : undefined,
      limit: 100,
    }),
    [distanceOrigin, filters, searchQuery, urlGovernorate, urlSearch, urlSpecialty],
  );

  const { data, isLoading, error, refetch } = useBrowseTechnicians(queryFilters);
  const markers = useMemo(() => toMarkers(data?.technicians ?? []), [data?.technicians]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  function selectFromList(id: string) {
    setSelectedId(id);
    if (window.matchMedia('(max-width: 1023px)').matches) {
      mapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  const listHref = `/services${buildMapQuery(filters, searchQuery, distanceOrigin?.lat, distanceOrigin?.lng)}`;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 md:px-6 lg:px-8" dir="rtl">
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1
            className="text-3xl font-bold text-text-primary md:text-4xl"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            الصنايعية على الخريطة
          </h1>
          <p className="mt-2 max-w-2xl text-base text-text-secondary md:text-lg">
            شوف أقرب الصنايعية الموثّقين حواليك واختار اللي يناسبك.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" className="gap-2" onClick={refresh}>
            <LocateFixed className="h-4 w-4" />
            موقعي
          </Button>
          <Button asChild variant="outline" className="gap-2">
            <Link href={listHref}>
              <List className="h-4 w-4" />
              عرض القائمة
            </Link>
          </Button>
        </div>
      </div>

      {geoError && isFallback && (
        <p className="mb-4 rounded-xl border border-border bg-muted/40 px-4 py-2 text-sm text-text-secondary">
          {geoError}
        </p>
      )}

      <ServicesBrowseFilters filters={filters} onChange={(patch) => setFilters((c) => ({ ...c, ...patch }))} />

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-medium text-text-secondary md:text-base">
          {isLoading || geoLoading
            ? '...'
            : `${markers.length} مزود خدمة نشط على الخريطة`}
        </p>
        <div className="relative w-full sm:max-w-sm">
          <Map className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <input
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="ابحث عن صنايعي أو منطقة..."
            className="h-11 w-full rounded-xl border border-border bg-background px-4 pr-10 text-sm"
          />
        </div>
      </div>

      {isLoading || geoLoading ? (
        <Skeleton className="mt-6 h-[480px] w-full rounded-2xl" />
      ) : error ? (
        <div className="mt-6">
          <ErrorState
            title="تعذّر تحميل الخريطة"
            description={error.message}
            onRetry={() => refetch()}
          />
        </div>
      ) : markers.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-border bg-muted/30 px-6 py-16 text-center">
          <p className="text-lg font-semibold text-text-primary">مفيش صنايعي على الخريطة</p>
          <p className="mt-2 text-sm text-text-secondary">
            جرّب تغيّر الفلاتر أو نطاق البحث.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid min-w-0 gap-4 lg:grid-cols-[minmax(240px,320px)_minmax(0,1fr)]">
          <aside className="order-2 min-w-0 overflow-hidden rounded-2xl border border-border bg-background lg:order-1">
            <div className="border-b border-border p-4">
              <h2 className="font-bold text-text-primary">المتاحون على الخريطة</h2>
              <p className="mt-1 text-sm text-text-secondary">{markers.length} مزود خدمة نشط</p>
            </div>
            <ul className="max-h-80 overflow-y-auto overscroll-contain lg:max-h-[540px]">
              {markers.map((tech) => (
                <li key={tech.id} className="border-b border-border last:border-b-0">
                  <button
                    type="button"
                    aria-pressed={selectedId === tech.id}
                    onClick={() => selectFromList(tech.id)}
                    className={`w-full p-4 text-right transition-colors hover:bg-muted/60 ${selectedId === tech.id ? 'bg-muted' : ''}`}
                  >
                    <span className="block font-semibold text-text-primary">{tech.name}</span>
                    <span className="mt-1 block text-sm text-text-secondary">{tech.specialty}</span>
                    {tech.distanceKm != null && (
                      <span className="mt-1 block text-xs text-text-secondary">
                        {tech.approximate ? 'الموقع تقريبي · ' : ''}{tech.distanceKm.toLocaleString('ar-EG')} كم
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </aside>
          <div ref={mapRef} className="order-1 min-w-0 lg:order-2">
            <TechniciansMap
              technicians={markers}
              center={userLocation ?? CAIRO_DEFAULT}
              selectedId={selectedId}
              onSelect={setSelectedId}
              className="h-[360px] w-full overflow-hidden rounded-2xl border border-border sm:h-[460px] lg:h-[600px]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
