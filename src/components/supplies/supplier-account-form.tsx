'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MapPicker } from '@/components/maps/map-picker';
import { Button } from '@/components/ui/button';
import { EGYPT_GOVERNORATES } from '@/lib/constants/technician-registration';
import { CAIRO_DEFAULT } from '@/lib/geo/centroids';
import { SUPPLY_CATEGORIES } from '@/lib/supplies/catalog';
import { supplierAccountProfileSchema, supplierAccountRegisterSchema } from '@/lib/supplies/account-schema';

const empty = {
  name: '', phone: '', address: '', categories: [] as string[],
  serviceGovernorates: [] as string[], ...CAIRO_DEFAULT, password: '',
};

export function SupplierAccountForm({ editing = false }: { editing?: boolean }) {
  const router = useRouter();
  const [form, setForm] = useState(empty);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [active, setActive] = useState(false);
  useEffect(() => {
    if (!editing) return;
    let cancelled = false;
    fetch('/api/supplier/profile').then(async res => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'تعذر تحميل الحساب');
      if (!cancelled) {
        setForm({ ...empty, name: data.name, phone: data.phone, address: data.address,
          categories: data.categories, serviceGovernorates: data.service_governorates,
          lat: data.lat, lng: data.lng });
        setActive(data.is_active);
      }
    }).catch(error => { if (!cancelled) setMessage(error.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [editing]);

  function toggle(field: 'categories' | 'serviceGovernorates', value: string, checked: boolean) {
    setForm(current => ({ ...current, [field]: checked
      ? [...current[field], value] : current[field].filter(item => item !== value) }));
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setMessage('');
    const parsed = (editing ? supplierAccountProfileSchema : supplierAccountRegisterSchema).safeParse(form);
    if (!parsed.success) {
      setMessage('راجع الاسم والموبايل والعنوان واختر صنف توريد ومحافظة واحدة على الأقل وكلمة مرور للتسجيل.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(editing ? '/api/supplier/profile' : '/api/auth/register-supplier', {
        method: editing ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(parsed.data),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'تعذر الحفظ');
      if (editing) { setActive(false); setMessage('تم الحفظ وإرسال البيانات للمراجعة.'); }
      else router.push('/auth/login?registered=supplier');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'تعذر الحفظ'); }
    finally { setSaving(false); }
  }
  if (loading) return <p>جارٍ تحميل الحساب...</p>;
  return <form dir="rtl" onSubmit={submit} className="space-y-5">
    {editing && <p role="status">{active ? 'حسابك ظاهر للعملاء' : 'الحساب في انتظار موافقة الإدارة'}</p>}
    {(['name', 'phone', 'address'] as const).map((field, index) => <label key={field} className="block">
      {['اسم المورد أو الشركة', 'رقم الموبايل', 'عنوان المورد'][index]}
      <input required readOnly={editing && field === 'phone'} value={form[field]}
        type={field === 'phone' ? 'tel' : 'text'} onChange={event => setForm({ ...form, [field]: event.target.value })}
        className="mt-1 block w-full rounded-xl border border-border bg-background p-3" />
    </label>)}
    {!editing && <label className="block">كلمة المرور
      <input required minLength={8} type="password" autoComplete="new-password" value={form.password}
        onChange={event => setForm({ ...form, password: event.target.value })}
        className="mt-1 block w-full rounded-xl border border-border bg-background p-3" />
    </label>}
    <fieldset><legend className="font-bold">أصناف التوريد</legend>
      <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-3">
        {SUPPLY_CATEGORIES.map(item => <label key={item.id} className="flex items-center gap-2 rounded-lg border border-border p-2">
          <input type="checkbox" checked={form.categories.includes(item.id)}
            onChange={event => toggle('categories', item.id, event.target.checked)} />{item.label}
        </label>)}
      </div>
    </fieldset>
    <fieldset><legend className="font-bold">المحافظات اللي بتورد فيها</legend>
      <p className="text-sm text-text-secondary">علّم على محافظة واحدة أو أكتر.</p>
      <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-3">
        {EGYPT_GOVERNORATES.map(gov => <label key={gov} className="flex items-center gap-2 rounded-lg border border-border p-2">
          <input type="checkbox" checked={form.serviceGovernorates.includes(gov)}
            onChange={event => toggle('serviceGovernorates', gov, event.target.checked)} />{gov}
        </label>)}
      </div>
    </fieldset>
    <div><p className="mb-2 font-bold">حدد موقع المورد على الخريطة</p>
      <MapPicker value={{ lat: form.lat, lng: form.lng }} onChange={point => setForm(current => ({ ...current, ...point }))} />
    </div>
    {message && <p role="status">{message}</p>}
    <Button type="submit" disabled={saving}>{editing ? 'حفظ البيانات' : 'إنشاء حساب مورد'}</Button>
    {!editing && <Link href="/auth/login" className="block text-primary">لديك حساب؟ تسجيل الدخول</Link>}
  </form>;
}
