import { NextResponse } from 'next/server';
import { createServiceRoleClient, isServiceRoleConfigured } from '@/lib/supabase/admin';
import { phoneToTechnicianEmail } from '@/lib/constants/technician-registration';
import { supplierAccountRegisterSchema } from '@/lib/supplies/account-schema';

export async function POST(request: Request) {
  if (!isServiceRoleConfigured()) return NextResponse.json({ error: 'التسجيل غير متاح حالياً' }, { status: 503 });
  const parsed = supplierAccountRegisterSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'راجع بيانات المورد والمحافظات والأصناف' }, { status: 400 });
  const { password, serviceGovernorates, ...supplier } = parsed.data;
  const db = createServiceRoleClient();
  const email = phoneToTechnicianEmail(supplier.phone);
  const { data: existing, error: lookupError } = await db.from('profiles').select('id').eq('phone', supplier.phone).maybeSingle();
  if (lookupError) return NextResponse.json({ error: 'تعذر التحقق من الرقم' }, { status: 503 });
  if (existing) return NextResponse.json({ error: 'رقم الموبايل مسجل بالفعل' }, { status: 409 });
  const { data: auth, error: authError } = await db.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { full_name: supplier.name, role: 'customer', phone: supplier.phone },
  });
  if (authError || !auth.user) return NextResponse.json({ error: 'تعذر إنشاء الحساب. تأكد أن الرقم غير مسجل.' }, { status: 400 });
  const id = auth.user.id;
  const { error: profileError } = await db.from('profiles').upsert({
    id, email, full_name: supplier.name, phone: supplier.phone, role: 'supplier',
  });
  const { error: supplierError } = profileError ? { error: profileError } : await db.from('suppliers').insert({
    ...supplier, owner_id: id, service_governorates: serviceGovernorates, is_active: false,
  });
  if (supplierError) {
    await db.auth.admin.deleteUser(id);
    return NextResponse.json({ error: 'تعذر حفظ حساب المورد' }, { status: 500 });
  }
  return NextResponse.json({ success: true }, { status: 201 });
}
