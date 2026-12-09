import { z } from 'zod';
import { paginationPageSchema, slugSchema } from '@/lib/validations/common';

export const adminCategoriesQuerySchema = paginationPageSchema.extend({
  search: z.string().max(200).optional(),
});

const categoryFields = z.object({
  name_ar: z.string().trim().min(1, 'Arabic name is required').max(100),
  name_en: z.string().trim().min(1, 'English name is required').max(100),
  slug: z.string().trim().toLowerCase().transform(value => value.replace(/[\s_]+/g, '-')).pipe(slugSchema),
  description: z.string().max(1000).optional().nullable(),
  icon: z.string().max(2048).optional().nullable(),
  icon_type: z.string().max(50).optional().nullable(),
  is_active: z.boolean().optional().default(true),
});

export const createCategorySchema = categoryFields
  .extend({ slug: z.string().trim().optional() })
  .transform(data => ({
    ...data,
    slug: data.slug || data.name_en.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
  }))
  .pipe(categoryFields);

export const updateCategorySchema = categoryFields.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field is required' },
);

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
