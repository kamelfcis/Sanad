'use client';

import { useEffect } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { configureLeafletIcons, getDefaultLeafletIcon } from '@/lib/geo/leaflet-setup';
import type { GeoPoint } from '@/lib/geo';
import { toTelHref } from '@/lib/utils/phone';

export interface NearbyPlace {
  id: string;
  name: string;
  kind: 'technician' | 'contractor' | 'supplier';
  label: string;
  address?: string;
  phone?: string | null;
  avatar?: string | null;
  approximate?: boolean;
  position: GeoPoint;
  distanceKm?: number;
  href?: string;
}

function FitPlaces({ places, center }: { places: NearbyPlace[]; center: GeoPoint }) {
  const map = useMap();
  useEffect(() => {
    const points = [center, ...places.map(place => place.position)];
    map.fitBounds(points.map(point => [point.lat, point.lng] as [number, number]), { maxZoom: 13, padding: [24, 24] });
  }, [map, places, center]);
  return null;
}

export function NearbyMapInner({ places, center }: { places: NearbyPlace[]; center: GeoPoint }) {
  configureLeafletIcons();
  const icon = getDefaultLeafletIcon();
  if (!icon) return null;
  return <div className="h-[480px] w-full overflow-hidden rounded-xl border" dir="ltr">
    <MapContainer center={[center.lat, center.lng]} zoom={12} className="h-full w-full">
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <FitPlaces places={places} center={center} />
      {places.map(place => <Marker key={place.kind + place.id} icon={icon}
        position={[place.position.lat, place.position.lng]}>
        <Popup><div dir="rtl" className="space-y-2 text-right">
          <strong>{place.name}</strong><p>{place.label}</p>
          {place.address && <p>{place.address}</p>}
          {place.distanceKm != null && <p>{place.approximate ? 'حوالي ' : ''}{place.distanceKm.toFixed(1)} كم</p>}
          {place.phone && <a className="block underline" href={toTelHref(place.phone)}>اتصل الآن</a>}
          {place.href && <a className="block underline" href={place.href}>عرض التفاصيل</a>}
        </div></Popup>
      </Marker>)}
    </MapContainer>
  </div>;
}
