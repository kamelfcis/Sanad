import { NextResponse } from 'next/server';
import { EGYPT_GOVERNORATE_CENTROIDS } from '@/lib/geo/centroids';

export function GET() {
  return NextResponse.json(Object.entries(EGYPT_GOVERNORATE_CENTROIDS).map(([name, point]) => ({
    name, ...point,
  })), { headers: { 'Cache-Control': 'public, max-age=86400' } });
}
