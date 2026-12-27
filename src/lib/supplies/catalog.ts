export const SUPPLY_CATEGORIES = [
  { id: 'electrical', label: 'توريدات تأسيس كهرباء' },
  { id: 'plumbing', label: 'تأسيسات سباكة' },
  { id: 'cement', label: 'أسمنت' },
  { id: 'tiles', label: 'بلاط وسيراميك' },
  { id: 'building', label: 'مواد بناء' },
  { id: 'steel', label: 'حديد وحدايد' },
  { id: 'paints', label: 'بويات ودهانات' },
  { id: 'sand', label: 'رمل وزلط' },
  { id: 'wood', label: 'أخشاب' },
  { id: 'equipment', label: 'عدد ومعدات' },
  { id: 'lighting', label: 'إضاءة ومفاتيح' },
  { id: 'sanitary', label: 'أدوات صحية' },
] as const;

export type SupplyCategory = typeof SUPPLY_CATEGORIES[number]['id'];
export function supplyCategoryLabel(id: string) {
  return SUPPLY_CATEGORIES.find(category => category.id === id)?.label ?? id;
}

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  address: string;
  categories: string[];
  lat: number;
  lng: number;
  is_active: boolean;
}

