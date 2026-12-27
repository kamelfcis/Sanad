'use client';

import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/skeleton';
export const NearbyMap = dynamic(
  () => import('./nearby-map-inner').then(module => module.NearbyMapInner),
  { ssr: false, loading: () => <Skeleton className="h-[480px] w-full rounded-xl" /> },
);
