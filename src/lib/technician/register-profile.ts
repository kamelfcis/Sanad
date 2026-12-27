import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  CapacityTier,
  ContractorKind,
  ProviderRole,
  TechnicianSpecialtyValue,
} from '@/lib/constants/technician-registration';
import {
  resolveContractorKindFromSpecialty,
  specialtyToCategorySlug,
} from '@/lib/constants/technician-registration';
import { notifyAdminsNewTechnicianApplication } from '@/lib/notifications/events';

export type TechnicianRegistrationData = {
  fullName: string;
  phone: string;
  nationalId: string;
  specialty: string;
  serviceIds?: string[];
  providerRole: ProviderRole;
  contractorKind?: ContractorKind;
  capacityTier?: CapacityTier;
  teamSize?: number | null;
  yearsExperience: number;
  governorate: string;
  serviceGovernorates?: string[];
  area: string;
  startingPrice: number;
  workingHours: string;
  bio: string;
};

export async function resolveServiceIdForSpecialty(
  supabase: SupabaseClient,
  specialty: string,
): Promise<string | null> {
  const categorySlug = specialtyToCategorySlug(specialty as TechnicianSpecialtyValue);

  const { data: category } = await supabase
    .from('service_categories')
    .select('id')
    .eq('slug', categorySlug)
    .maybeSingle();

  if (!category) return null;

  const { data: service } = await supabase
    .from('services')
    .select('id')
    .eq('category_id', category.id)
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .limit(1)
    .maybeSingle();

  return service?.id ?? null;
}

export async function validateTechnicianServices(
  supabase: SupabaseClient,
  categoryId: string,
  serviceIds: string[],
) {
  const { data, error } = await supabase.from('services')
    .select('id, service_categories!inner(id)')
    .eq('category_id', categoryId)
    .eq('service_categories.is_active', true)
    .eq('is_active', true)
    .in('id', serviceIds);

  if (error) return { error: 'تعذر التحقق من الخدمات. حاول مرة أخرى.', status: 503 };
  if (!serviceIds.length || data?.length !== serviceIds.length) {
    return { error: 'بعض الخدمات لم تعد متاحة في هذا التصنيف. راجع اختيارك.', status: 400 };
  }
  return null;
}

export async function upsertTechnicianRegistration(
  supabase: SupabaseClient,
  userId: string,
  email: string,
  data: TechnicianRegistrationData,
  profilePhotoUrl: string,
  idCardPhotoUrl: string,
  idCardBackPhotoUrl: string,
  options?: { notifyAdmin?: boolean },
): Promise<{ error?: string }> {
  const { error: profileError } = await supabase.from('profiles').upsert(
    {
      id: userId,
      email,
      full_name: data.fullName,
      phone: data.phone,
      role: 'technician',
      avatar_url: profilePhotoUrl,
    },
    { onConflict: 'id' },
  );

  if (profileError) return { error: profileError.message };

  const isContractor = data.providerRole === 'contractor';
  const contractorKind = isContractor
    ? resolveContractorKindFromSpecialty(
        data.specialty as TechnicianSpecialtyValue,
        data.contractorKind,
      )
    : 'specialist';

  const technicianProfile = {
    id: userId,
    bio: data.bio,
    years_experience: data.yearsExperience,
    national_id: data.nationalId,
    governorate: data.governorate,
    service_governorates: !isContractor && data.serviceGovernorates?.length ? data.serviceGovernorates : [data.governorate],
    area: isContractor ? null : data.area,
    starting_price: isContractor ? null : data.startingPrice,
    working_hours: isContractor ? null : data.workingHours,
    provider_role: data.providerRole,
    contractor_kind: contractorKind,
    capacity_tier: isContractor ? data.capacityTier ?? 'none' : 'none',
    team_size: isContractor ? data.teamSize ?? null : null,
    profile_photo_url: profilePhotoUrl,
    id_card_photo_url: idCardPhotoUrl,
    id_card_back_photo_url: idCardBackPhotoUrl,
    id_document_url: idCardPhotoUrl,
    verification_docs: [idCardPhotoUrl, idCardBackPhotoUrl],
    verification_status: 'pending',
    is_available: false,
  };
  let { error: techProfileError } = await supabase.from('technician_profiles').upsert(technicianProfile);
  if (techProfileError && ['42703', 'PGRST204'].includes(techProfileError.code)) {
    if ((data.serviceGovernorates?.length ?? 0) > 1) return { error: 'اختيار عدة محافظات يحتاج تحديث قاعدة البيانات.' };
    const { service_governorates: omitted, ...legacyProfile } = technicianProfile;
    void omitted;
    ({ error: techProfileError } = await supabase.from('technician_profiles').upsert(legacyProfile));
  }
  if (techProfileError) return { error: techProfileError.message };

  const contractorService = isContractor && !data.serviceIds?.length ? await resolveServiceIdForSpecialty(supabase, data.specialty) : null;
  const serviceIds = contractorService ? [contractorService] : data.serviceIds;
  if (!isContractor && !serviceIds?.length) return { error: 'اختر الخدمات التي تقدمها' };
  if (serviceIds?.length) {
    const { error } = await supabase.from('technician_skills').upsert(
      serviceIds.map((id) => ({
        technician_id: userId,
        service_id: id,
        price_override: isContractor ? null : data.startingPrice,
        is_active: true,
      })),
      { onConflict: 'technician_id,service_id' },
    );
    if (error) return { error: error.message };
  }

  if (options?.notifyAdmin !== false) {
    await notifyAdminsNewTechnicianApplication(userId, data.fullName);
  }

  return {};
}
