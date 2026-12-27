import { NextResponse } from 'next/server';
import { createServiceRoleClient, isServiceRoleConfigured } from '@/lib/supabase/admin';
import { SUPPLY_CATEGORIES } from '@/lib/supplies/catalog';

export async function GET(request: Request) {
  const category = new URL(request.url).searchParams.get('category');
  if (category && !SUPPLY_CATEGORIES.some(item => item.id === category)) {
    return NextResponse.json({ error: 'تصنيف غير صالح' }, { status: 400 });
  }
  if (!isServiceRoleConfigured()) return NextResponse.json({ error: 'خدمة الموردين غير متاحة' }, { status: 503 });
  let query = createServiceRoleClient().from('suppliers')
    .select('id,name,phone,address,categories,lat,lng,is_active').eq('is_active', true).order('name');
  if (category) query = query.contains('categories', [category]);
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: 'تعذر تحميل الموردين' }, { status: 503 });
  return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
}

