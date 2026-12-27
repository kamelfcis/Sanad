import { z } from 'zod';
import { SUPPLY_CATEGORIES } from './catalog';

const categoryIds = new Set<string>(SUPPLY_CATEGORIES.map(category => category.id));
export const supplierSchema = z.object({
  name: z.string().trim().min(2).max(150),
  phone: z.string().trim().regex(/^\+?[0-9][0-9\s()-]{7,19}$/),
  address: z.string().trim().min(2).max(300),
  categories: z.array(z.string().refine(id => categoryIds.has(id))).min(1).max(SUPPLY_CATEGORIES.length),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  is_active: z.boolean(),
});
