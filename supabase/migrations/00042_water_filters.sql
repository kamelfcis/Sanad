-- Reuse the dashboard's existing water-filter category.
INSERT INTO public.service_categories (name_ar, name_en, slug, description, icon, sort_order, is_active)
VALUES ('فلتر مياه', 'Water Filter', 'water-filter', 'تركيب وصيانة وتغيير شمعات فلاتر المياه.', 'droplet', 95, true)
ON CONFLICT (slug) DO NOTHING;

UPDATE public.services AS s
SET category_id = target.id
FROM public.service_categories AS source, public.service_categories AS target
WHERE s.slug = 'water-filter-maintenance'
  AND s.category_id = source.id AND source.slug = 'water-filters'
  AND target.slug = 'water-filter';

INSERT INTO public.services (category_id, name_ar, name_en, slug, description, price, price_type, sort_order, is_active)
SELECT id, 'تركيب وصيانة فلاتر المياه', 'Water Filter Installation and Maintenance', 'water-filter-maintenance',
  'تركيب وصيانة وتغيير شمعات فلاتر المياه.', 0, 'estimate', 1, true
FROM public.service_categories WHERE slug = 'water-filter'
ON CONFLICT (slug) DO NOTHING;

-- Hide the duplicate only when it has no remaining services.
UPDATE public.service_categories AS duplicate
SET is_active = false
WHERE duplicate.slug = 'water-filters'
  AND EXISTS (SELECT 1 FROM public.service_categories WHERE slug = 'water-filter')
  AND NOT EXISTS (SELECT 1 FROM public.services WHERE category_id = duplicate.id);
