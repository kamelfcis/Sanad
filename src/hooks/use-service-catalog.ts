'use client';

import { useQuery } from '@tanstack/react-query';

export interface CatalogCategory {
  id: string;
  slug: string;
  name_ar: string;
  name_en: string;
  icon: string | null;
  icon_type: 'preset' | 'upload' | null;
  services: { id: string; name_ar: string; name_en: string }[];
}

export function useServiceCatalog(enabled = true) {
  return useQuery<CatalogCategory[]>({
    queryKey: ['registration-catalog'],
    enabled,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 15000,
    queryFn: async () => {
      const response = await fetch('/api/services/registration-catalog', { cache: 'no-store' });
      if (!response.ok) throw new Error('تعذر تحميل التصنيفات والخدمات');
      return response.json();
    },
  });
}
