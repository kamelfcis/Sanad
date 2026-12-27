import { NextRequest, NextResponse } from 'next/server';
import { createServiceRoleClient, isServiceRoleConfigured } from '@/lib/supabase/admin';
import { phoneToTechnicianEmail } from '@/lib/constants/technician-registration';
import { technicianRegisterSchema } from '@/lib/validations/technician-registration';
import { ALLOWED_UPLOAD_MIME_TYPES } from '@/lib/validations/upload';
import { MAX_REGISTRATION_UPLOAD_BYTES } from '@/lib/validations/registration-upload';
import { uploadKycFileForUser, uploadProfilePhotoForUser } from '@/lib/storage/upload';
import {
  upsertTechnicianRegistration,
  validateTechnicianServices,
  type TechnicianRegistrationData,
} from '@/lib/technician/register-profile';

const IMAGE_MIME_TYPES = ALLOWED_UPLOAD_MIME_TYPES.filter((t) => t.startsWith('image/'));

function validateImageFile(file: File | null, label: string): string | null {
  if (!file || file.size === 0) return `${label} مطلوبة`;
  if (!IMAGE_MIME_TYPES.includes(file.type as (typeof IMAGE_MIME_TYPES)[number])) {
    return `${label}: نوع الملف غير مدعوم (JPEG, PNG, WebP فقط)`;
  }
  if (file.size > MAX_REGISTRATION_UPLOAD_BYTES) {
    const maxMb = MAX_REGISTRATION_UPLOAD_BYTES / (1024 * 1024);
    return `${label}: حجم الملف أكبر من ${maxMb} ميجابايت`;
  }
  return null;
}

export async function POST(request: NextRequest) {
  if (!isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: 'خدمة التسجيل غير متاحة حالياً. تواصل مع الدعم.' },
      { status: 503 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: 'بيانات النموذج غير صالحة' }, { status: 400 });
  }

  const raw = {
    fullName: String(formData.get('fullName') ?? ''),
    phone: String(formData.get('phone') ?? ''),
    password: String(formData.get('password') ?? ''),
    nationalId: String(formData.get('nationalId') ?? ''),
    categoryId: String(formData.get('categoryId') ?? ''),
    serviceIds: formData.getAll('serviceIds').map(String),
    specialty: String(formData.get('specialty') ?? ''),
    providerRole: String(formData.get('providerRole') ?? ''),
    contractorKind: String(formData.get('contractorKind') ?? ''),
    capacityTier: String(formData.get('capacityTier') ?? ''),
    teamSize: formData.get('teamSize') ?? '',
    yearsExperience: formData.get('yearsExperience'),
    governorate: String(formData.get('governorate') ?? ''),
    serviceGovernorates: formData.getAll('serviceGovernorates').map(String),
    area: String(formData.get('area') ?? ''),
    startingPrice: formData.get('startingPrice'),
    workingHours: String(formData.get('workingHours') ?? ''),
    bio: String(formData.get('bio') ?? ''),
  };

  const parsed = technicianRegisterSchema.safeParse(raw);
  if (!parsed.success) {
    const firstError = parsed.error.errors[0]?.message ?? 'بيانات غير صالحة';
    return NextResponse.json({ error: firstError }, { status: 400 });
  }

  const profilePhoto = formData.get('profilePhoto');
  const idCardPhoto = formData.get('idCardPhoto');
  const idCardBackPhoto = formData.get('idCardBackPhoto');

  const profilePhotoError = validateImageFile(
    profilePhoto instanceof File ? profilePhoto : null,
    'صورة شخصية',
  );
  if (profilePhotoError) {
    return NextResponse.json({ error: profilePhotoError }, { status: 400 });
  }

  const idCardPhotoError = validateImageFile(
    idCardPhoto instanceof File ? idCardPhoto : null,
    'صورة وش البطاقة',
  );
  if (idCardPhotoError) {
    return NextResponse.json({ error: idCardPhotoError }, { status: 400 });
  }

  const idCardBackPhotoError = validateImageFile(
    idCardBackPhoto instanceof File ? idCardBackPhoto : null,
    'صورة ضهر البطاقة',
  );
  if (idCardBackPhotoError) {
    return NextResponse.json({ error: idCardBackPhotoError }, { status: 400 });
  }

  const data = parsed.data;
  const email = phoneToTechnicianEmail(data.phone);
  const supabase = createServiceRoleClient();

  if (data.categoryId || data.providerRole === 'technician') {
    const invalid = await validateTechnicianServices(supabase, data.categoryId!, data.serviceIds!);
    if (invalid) return NextResponse.json({ error: invalid.error }, { status: invalid.status });
  }

  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('id')
    .eq('phone', data.phone)
    .maybeSingle();

  if (existingProfile) {
    return NextResponse.json({ error: 'رقم الموبايل مسجل بالفعل' }, { status: 409 });
  }

  const { data: authData, error: authError } = await supabase.auth.admin.createUser({
    email,
    password: data.password,
    email_confirm: true,
    user_metadata: {
      full_name: data.fullName,
      role: 'technician',
      phone: data.phone,
    },
  });

  if (authError || !authData.user) {
    const message =
      authError?.message.includes('already registered') ||
      authError?.message.includes('already been registered')
        ? 'رقم الموبايل أو البريد مسجل بالفعل'
        : authError?.message ?? 'فشل إنشاء الحساب';
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const userId = authData.user.id;

  const profileUpload = await uploadProfilePhotoForUser(userId, profilePhoto as File);
  if (!profileUpload.ok && profileUpload.error !== 'storage_not_configured') {
    await supabase.auth.admin.deleteUser(userId);
    return NextResponse.json({ error: profileUpload.error }, { status: 400 });
  }
  const idCardUpload = await uploadKycFileForUser(
    userId,
    idCardPhoto as File,
    (idCardPhoto as File).type,
  );
  const idCardBackUpload = await uploadKycFileForUser(
    userId,
    idCardBackPhoto as File,
    (idCardBackPhoto as File).type,
  );

  if (!profileUpload.ok || !idCardUpload.ok || !idCardBackUpload.ok) {
    await supabase.auth.admin.deleteUser(userId);
    return NextResponse.json({ error: 'فشل رفع الصور. حاول مرة أخرى.' }, { status: 500 });
  }

  const registration: TechnicianRegistrationData = {
    fullName: data.fullName,
    phone: data.phone,
    nationalId: data.nationalId,
    specialty: data.specialty,
    serviceIds: data.serviceIds,
    providerRole: data.providerRole as TechnicianRegistrationData['providerRole'],
    contractorKind: data.contractorKind as TechnicianRegistrationData['contractorKind'],
    capacityTier: data.capacityTier as TechnicianRegistrationData['capacityTier'],
    teamSize: data.teamSize,
    yearsExperience: data.yearsExperience,
    governorate: data.governorate,
    serviceGovernorates: data.serviceGovernorates,
    area: data.area,
    startingPrice: data.startingPrice,
    workingHours: data.workingHours,
    bio: data.bio,
  };

  const result = await upsertTechnicianRegistration(
    supabase,
    userId,
    email,
    registration,
    profileUpload.url,
    idCardUpload.url,
    idCardBackUpload.url,
  );

  if (result.error) {
    await supabase.auth.admin.deleteUser(userId);
    return NextResponse.json({ error: result.error }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    userId,
    message: `تم إرسال طلب التسجيل. بعد الموافقة ادخل برقم الموبايل ${data.phone} وكلمة المرور التي اخترتها.`,
  });
}
