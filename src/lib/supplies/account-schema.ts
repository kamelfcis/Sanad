import { z } from 'zod';
import { EGYPT_GOVERNORATES, normalizeEgyptianPhone } from '@/lib/constants/technician-registration';
import { supplierSchema } from './schema';

const governorates = new Set<string>(EGYPT_GOVERNORATES);
export const supplierAccountProfileSchema = supplierSchema.omit({ is_active: true }).extend({
  phone: z.string().transform(normalizeEgyptianPhone).refine(value => /^01[0125]\d{8}$/.test(value), 'رقم الموبايل غير صالح'),
  serviceGovernorates: z.array(z.string().refine(value => governorates.has(value))).min(1).max(governorates.size)
    .refine(values => new Set(values).size === values.length),
  categories: supplierSchema.shape.categories.refine(values => new Set(values).size === values.length),
});
export const supplierAccountRegisterSchema = supplierAccountProfileSchema.extend({
  password: z.string().min(8).max(128),
});
