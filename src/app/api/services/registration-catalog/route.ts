import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function GET() {
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('service_categories')
    .select('id, name_ar, services!inner(id, name_ar)')
    .eq('is_active', true)
    .eq('services.is_active', true)
    .order('name_ar')
    .order('name_ar', { referencedTable: 'services' });

  if (error) return NextResponse.json({ error: 'تعذر تحميل التصنيفات والخدمات' }, { status: 503 });
  return NextResponse.json(data ?? [], { headers: { 'Cache-Control': 'no-store' } });
}
