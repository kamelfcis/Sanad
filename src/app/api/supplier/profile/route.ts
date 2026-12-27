import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import { requireAuth } from '@/lib/api/auth';
import { supplierAccountProfileSchema } from '@/lib/supplies/account-schema';

async function authorize() {
  const client = await createServerSupabaseClient();
  const auth = await requireAuth(client);
  if ('response' in auth) return { response: auth.response } as const;
  const { data: profile } = await client.from('profiles').select('role,is_blocked').eq('id', auth.user.id).maybeSingle();
  if (profile?.role !== 'supplier' || profile.is_blocked) {
    return { response: NextResponse.json({ error: 'غير مصرح' }, { status: 403 }) } as const;
  }
  return { id: auth.user.id, db: createServiceRoleClient() } as const;
}

export async function GET() {
  const auth = await authorize();
  if ('response' in auth) return auth.response;
  const { data, error } = await auth.db.from('suppliers').select('*').eq('owner_id', auth.id).maybeSingle();
  if (error || !data) return NextResponse.json({ error: 'تعذر تحميل الحساب' }, { status: 404 });
  return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
}

export async function PUT(request: Request) {
  const auth = await authorize();
  if ('response' in auth) return auth.response;
  const parsed = supplierAccountProfileSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'راجع بيانات المورد' }, { status: 400 });
  // The login phone identifies the account and cannot be changed through this form.
  const { data: current } = await auth.db.from('suppliers').select('phone').eq('owner_id', auth.id).maybeSingle();
  if (!current) return NextResponse.json({ error: 'الحساب غير موجود' }, { status: 404 });
  const { error } = await auth.db.from('suppliers').update({
    ...parsed.data, phone: current.phone, is_active: false, updated_at: new Date().toISOString(),
  }).eq('owner_id', auth.id);
  if (error) return NextResponse.json({ error: 'تعذر حفظ البيانات' }, { status: 500 });
  return NextResponse.json({ success: true });
}
