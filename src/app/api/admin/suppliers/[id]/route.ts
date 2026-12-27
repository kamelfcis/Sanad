import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireAdmin, requireAuth } from '@/lib/api/auth';
import { supplierSchema } from '@/lib/supplies/schema';

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: 'معرف غير صالح' }, { status: 400 });
  const db = await createServerSupabaseClient();
  const auth = await requireAuth(db);
  if ('response' in auth) return auth.response;
  const admin = await requireAdmin(db, auth.user);
  if ('response' in admin) return admin.response;
  const parsed = supplierSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'راجع بيانات المورد والموقع' }, { status: 400 });
  const { data, error } = await db.from('suppliers').update({ ...parsed.data, updated_at: new Date().toISOString() })
    .eq('id', id).select().maybeSingle();
  if (error) return NextResponse.json({ error: 'تعذر حفظ المورد' }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'المورد غير موجود' }, { status: 404 });
  return NextResponse.json(data);
}

