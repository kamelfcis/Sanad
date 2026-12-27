'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { Marker as LeafletMarker } from 'leaflet';
import Link from 'next/link';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { configureLeafletIcons, getDefaultLeafletIcon } from '@/lib/geo/leaflet-setup';
import { formatDistanceKm } from '@/lib/geo';
import type { GeoPoint } from '@/lib/geo';
import { Button } from '@/components/ui/button';
import type { TechnicianMapMarker } from '@/lib/technicians/map-markers';

export type { TechnicianMapMarker };

export interface TechniciansMapInnerProps {
  technicians: TechnicianMapMarker[];
  center: GeoPoint;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  zoom?: number;
  className?: string;
}

function FocusSelectedTechnician({ technicians, selectedId }: Pick<TechniciansMapInnerProps, 'technicians' | 'selectedId'>) {
  const map = useMap();
  useEffect(() => {
    const selected = technicians.find((tech) => tech.id === selectedId);
    if (selected) map.flyTo([selected.position.lat, selected.position.lng], Math.max(map.getZoom(), 14));
  }, [map, selectedId, technicians]);
  return null;
}

function TechnicianPin({ tech, selected, onSelect, icon }: {
  tech: TechnicianMapMarker;
  selected: boolean;
  onSelect?: (id: string) => void;
  icon: import('leaflet').Icon;
}) {
  const markerRef = useRef<LeafletMarker>(null);
  useEffect(() => {
    if (selected) markerRef.current?.openPopup();
  }, [selected]);
  return (
    <Marker ref={markerRef} position={[tech.position.lat, tech.position.lng]} icon={icon}
      eventHandlers={{ click: () => onSelect?.(tech.id) }}>
      <Popup>
        <div className="min-w-[160px] text-right" dir="rtl">
          <p className="font-bold text-text-primary">{tech.name}</p>
          <p className="text-sm text-text-secondary">{tech.specialty}</p>
          {tech.distanceKm != null && (
            <p className="mt-1 text-xs text-text-muted">
              {tech.approximate ? 'حوالي ' : ''}{formatDistanceKm(tech.distanceKm)} من موقعك
            </p>
          )}
          {tech.bookingHref && (
            <Button asChild size="sm" className="mt-2 w-full">
              <Link href={tech.bookingHref}>احجز الآن</Link>
            </Button>
          )}
        </div>
      </Popup>
    </Marker>
  );
}

export function TechniciansMapInner({
  technicians,
  center,
  selectedId,
  onSelect,
  zoom = 11,
  className,
}: TechniciansMapInnerProps) {
  configureLeafletIcons();
  const markerIcon = getDefaultLeafletIcon();

  const bounds = useMemo(() => {
    if (technicians.length === 0) return null;
    const lats = technicians.map((t) => t.position.lat);
    const lngs = technicians.map((t) => t.position.lng);
    return [
      [Math.min(...lats, center.lat), Math.min(...lngs, center.lng)],
      [Math.max(...lats, center.lat), Math.max(...lngs, center.lng)],
    ] as [[number, number], [number, number]];
  }, [technicians, center]);

  if (!markerIcon) return null;

  return (
    <div className={className ?? 'h-[480px] w-full overflow-hidden rounded-2xl border border-border'}>
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={zoom}
        bounds={bounds ?? undefined}
        scrollWheelZoom
        className="h-full w-full"
        aria-label="خريطة الصنايعية"
      >
        <FocusSelectedTechnician technicians={technicians} selectedId={selectedId} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {technicians.map((tech) => (
          <TechnicianPin key={tech.id} tech={tech} selected={selectedId === tech.id} onSelect={onSelect} icon={markerIcon} />
        ))}
      </MapContainer>
    </div>
  );
}
