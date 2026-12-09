import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireAuth, requireAdmin } from '@/lib/api/auth';
import { parseJsonBody } from '@/lib/api/validate';
import { adminEntityIdSchema } from '@/lib/validations/admin';
import { updateCategorySchema } from '@/lib/validations/categories';
import { deleteCategoryIconByUrl } from '@/lib/storage/category-icons';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const rawParams = await params;
  const idParsed = adminEntityIdSchema.safeParse(rawParams);
  if (!idParsed.success) {
    return NextResponse.json({ error: 'Invalid category ID' }, { status: 400 });
  }
  const { id } = idParsed.data;

  const supabase = await createServerSupabaseClient();
  const auth = await requireAuth(supabase);
  if ('response' in auth) return auth.response;

  const admin = await requireAdmin(supabase, auth.user);
  if ('response' in admin) return admin.response;

  const parsed = await parseJsonBody(request, updateCategorySchema);
  if ('response' in parsed) return parsed.response;

  const { data: existing } = await supabase
    .from('service_categories')
    .select('icon, icon_type')
    .eq('id', id)
    .single();

  const { data, error } = await supabase
    .from('service_categories')
    .update(parsed.data)
    .eq('id', id)
    .select()
    .single();

  if (!error && existing?.icon_type === 'upload' && existing.icon) {
    const nextIcon = parsed.data.icon === undefined ? existing.icon : parsed.data.icon;
    const nextType = parsed.data.icon_type ?? existing.icon_type;
    if (nextType !== 'upload' || nextIcon !== existing.icon) {
      await deleteCategoryIconByUrl(existing.icon);
    }
  }

  if (error?.code === '23505') {
    return NextResponse.json({ error: 'ADMIN_CATEGORY_DUPLICATE_SLUG' }, { status: 409 });
  }
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await supabase.from('audit_logs').insert({
    admin_id: auth.user.id,
    action: 'category_update',
    entity_type: 'category',
    entity_id: id,
    metadata: parsed.data,
  });

  return NextResponse.json(data);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const rawParams = await params;
  const idParsed = adminEntityIdSchema.safeParse(rawParams);
  if (!idParsed.success) {
    return NextResponse.json({ error: 'Invalid category ID' }, { status: 400 });
  }
  const { id } = idParsed.data;

  const supabase = await createServerSupabaseClient();
  const auth = await requireAuth(supabase);
  if ('response' in auth) return auth.response;

  const admin = await requireAdmin(supabase, auth.user);
  if ('response' in admin) return admin.response;

  const { data, error } = await supabase
    .from('service_categories')
    .update({ is_active: false })
    .eq('id', id)
    .select('id')
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'Record not found' }, { status: 404 });

  await supabase.from('audit_logs').insert({
    admin_id: auth.user.id,
    action: 'category_delete',
    entity_type: 'category',
    entity_id: id,
    metadata: { soft_delete: true },
  });

  return NextResponse.json({ success: true });
}
