import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireAdmin, requireAuth } from '@/lib/api/auth';
import { supplierSchema } from '@/lib/supplies/schema';

async function authorize() {
  const db = await createServerSupabaseClient();
  const auth = await requireAuth(db);
  if ('response' in auth) return { response: auth.response } as const;
  const admin = await requireAdmin(db, auth.user);
  if ('response' in admin) return { response: admin.response } as const;
  return { db } as const;
}

export async function GET() {
  const auth = await authorize();
  if ('response' in auth) return auth.response;
  const { data, error } = await auth.db.from('suppliers').select('*').order('created_at', { ascending: false });
  if (error) return NextResponse.json({ error: 'تعذر تحميل الموردين' }, { status: 500 });
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const auth = await authorize();
  if ('response' in auth) return auth.response;
  const parsed = supplierSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'راجع بيانات المورد والموقع' }, { status: 400 });
  const { data, error } = await auth.db.from('suppliers').insert(parsed.data).select().single();
  if (error) return NextResponse.json({ error: 'تعذر حفظ المورد' }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}

