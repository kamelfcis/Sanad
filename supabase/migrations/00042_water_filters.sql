INSERT INTO public.service_categories (name_ar, name_en, slug, description, icon, sort_order, is_active)
VALUES ('فلاتر المياه', 'Water Filters', 'water-filters', 'تركيب وصيانة وتغيير شمعات فلاتر المياه.', 'droplet', 95, true)
ON CONFLICT (slug) DO UPDATE SET is_active = true;

INSERT INTO public.services (category_id, name_ar, name_en, slug, description, price, price_type, sort_order, is_active)
SELECT id, 'تركيب وصيانة فلاتر المياه', 'Water Filter Installation and Maintenance', 'water-filter-maintenance',
  'تركيب وصيانة وتغيير شمعات فلاتر المياه.', 0, 'estimate', 1, true
FROM public.service_categories WHERE slug = 'water-filters'
ON CONFLICT (slug) DO NOTHING;

