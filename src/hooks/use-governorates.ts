'use client';

import { useQuery } from '@tanstack/react-query';

export function useGovernorates() {
  return useQuery<{ name: string; lat: number; lng: number }[]>({
    queryKey: ['governorates'],
    queryFn: async () => {
      const response = await fetch('/api/governorates');
      if (!response.ok) throw new Error('تعذر تحميل المحافظات');
      return response.json();
    },
    staleTime: 86400000,
  });
}
