'use client';

import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useAuthStore } from '@/store/auth-store';
import { Button } from '@/components/ui/button';

export function SupplierSignOut() {
  const router = useRouter();
  const reset = useAuthStore(state => state.reset);
  return <Button variant="outline" onClick={async () => {
    const { error } = await createClient().auth.signOut();
    if (!error) { reset(); router.replace('/auth/login'); router.refresh(); }
  }}>تسجيل الخروج</Button>;
}
