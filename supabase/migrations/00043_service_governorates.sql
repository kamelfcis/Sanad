ALTER TABLE public.technician_profiles
  ADD COLUMN IF NOT EXISTS service_governorates TEXT[] NOT NULL DEFAULT '{}';

UPDATE public.technician_profiles
SET service_governorates = ARRAY[governorate]
WHERE cardinality(service_governorates) = 0 AND governorate IS NOT NULL AND governorate <> '';

CREATE INDEX IF NOT EXISTS technician_service_governorates_idx
  ON public.technician_profiles USING GIN (service_governorates);

