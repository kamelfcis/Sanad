'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPicker } from '@/components/maps/map-picker';
import { Button } from '@/components/ui/button';
import { SUPPLY_CATEGORIES, supplyCategoryLabel, type Supplier } from '@/lib/supplies/catalog';
import { CAIRO_DEFAULT } from '@/lib/geo/centroids';

const empty = { name: '', phone: '', address: '', categories: [] as string[], ...CAIRO_DEFAULT, is_active: false };

export default function AdminSuppliersPage() {
  const client = useQueryClient();
  const [form, setForm] = useState(empty);
  const [id, setId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const list = useQuery<Supplier[]>({
    queryKey: ['admin-suppliers'],
    queryFn: async () => {
      const res = await fetch('/api/admin/suppliers');
      if (!res.ok) throw new Error('تعذر تحميل الموردين');
      return res.json();
    },
  });
  const save = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/admin/suppliers' + (id ? '/' + id : ''), {
        method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'تعذر الحفظ');
    },
    onSuccess: () => {
      setForm(empty); setId(null); setMessage('تم حفظ المورد');
      void client.invalidateQueries({ queryKey: ['admin-suppliers'] });
    },
    onError: error => setMessage(error.message),
  });
  return <div dir="rtl" className="mx-auto max-w-4xl space-y-6 p-4 md:p-8">
    <h1 className="text-2xl font-bold">إدارة الموردين</h1>
    <form className="space-y-4 rounded-xl border bg-white p-4 text-slate-900" onSubmit={event => {
      event.preventDefault(); setMessage(''); save.mutate();
    }}>
      <h2 className="font-bold">{id ? 'تعديل المورد' : 'إضافة مورد'}</h2>
      {(['name', 'phone', 'address'] as const).map((field, index) => <label key={field} className="block">
        {['اسم المورد', 'رقم التواصل', 'العنوان'][index]}
        <input required value={form[field]} onChange={event => setForm({ ...form, [field]: event.target.value })}
          className="mt-1 block w-full rounded border p-2" />
      </label>)}
      <fieldset><legend className="font-semibold">أصناف التوريد</legend>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
          {SUPPLY_CATEGORIES.map(item => <label key={item.id} className="flex gap-2">
            <input type="checkbox" checked={form.categories.includes(item.id)} onChange={event => setForm({
              ...form, categories: event.target.checked ? [...form.categories, item.id] : form.categories.filter(c => c !== item.id),
            })} />{item.label}
          </label>)}
        </div>
      </fieldset>
      <p>حدد موقع المورد بالضغط على الخريطة أو سحب العلامة.</p>
      <MapPicker value={{ lat: form.lat, lng: form.lng }} onChange={point => setForm(current => ({ ...current, ...point }))} />
      <div className="flex gap-3" dir="ltr">
        {(['lat', 'lng'] as const).map(field => <label key={field}>{field}
          <input type="number" step="any" required value={form[field]}
            onChange={event => setForm({ ...form, [field]: Number(event.target.value) })} className="block w-full rounded border p-2" />
        </label>)}
      </div>
      <label className="flex gap-2"><input type="checkbox" checked={form.is_active}
        onChange={event => setForm({ ...form, is_active: event.target.checked })} /> إظهار المورد للعملاء</label>
      <Button type="submit" disabled={save.isPending || form.categories.length === 0}>حفظ</Button>
      {id && <Button type="button" variant="outline" onClick={() => { setId(null); setForm(empty); }}>إلغاء التعديل</Button>}
      {message && <p role="status">{message}</p>}
    </form>
    {list.error && <p role="alert">{list.error.message}</p>}
    {list.data?.map(item => <article key={item.id} className="rounded-xl border p-4">
      <h2 className="font-bold">{item.name} · {item.is_active ? 'ظاهر' : 'مخفي'}</h2>
      <p>{item.categories.map(supplyCategoryLabel).join('، ')}</p>
      <Button type="button" variant="outline" onClick={() => {
        setId(item.id); setForm({ name: item.name, phone: item.phone, address: item.address,
          categories: item.categories, lat: item.lat, lng: item.lng, is_active: item.is_active });
        setMessage(''); window.scrollTo({ top: 0, behavior: 'smooth' });
      }}>تعديل</Button>
    </article>)}
  </div>;
}
