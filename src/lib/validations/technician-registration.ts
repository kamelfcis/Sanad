import { z } from 'zod';
import {
  CAPACITY_TIERS,
  CONTRACTOR_KINDS,
  EGYPT_GOVERNORATES,
  normalizeEgyptianPhone,
  PROVIDER_ROLES,
  SPECIALIST_CONTRACTOR_SPECIALTIES,
  TEAM_SIZES,
} from '@/lib/constants/technician-registration';

const governorateValues = [...EGYPT_GOVERNORATES] as [string, ...string[]];
const contractorKindValues = CONTRACTOR_KINDS.map((s) => s.value) as [string, ...string[]];
const capacityTierValues = CAPACITY_TIERS.map((s) => s.value) as [string, ...string[]];
const providerRoleValues = PROVIDER_ROLES.map((s) => s.value) as [string, ...string[]];
const specialistValues = new Set<string>(SPECIALIST_CONTRACTOR_SPECIALTIES.map((item) => item.value));

const egyptianPhoneSchema = z
  .string()
  .min(1, 'رقم الموبايل مطلوب')
  .transform(normalizeEgyptianPhone)
  .refine((phone) => /^01[0125]\d{8}$/.test(phone), {
    message: 'أدخل رقم موبايل مصري صحيح (11 رقم)',
  });

const optionalEnum = <T extends [string, ...string[]]>(values: T, message: string) =>
  z.preprocess(
    (value) => (value === '' || value == null ? undefined : value),
    z.enum(values, { invalid_type_error: message }).optional(),
  );

const optionalTeamSize = z.preprocess(
  (value) => {
    if (value === '' || value == null) return undefined;
    const number = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(number) ? number : value;
  },
  z.union([z.literal(5), z.literal(10), z.literal(20)]).optional(),
);

const technicianRegisterFields = z.object({
    fullName: z
      .string()
      .min(1, 'الاسم بالكامل مطلوب')
      .min(2, 'الاسم يجب أن يكون حرفين على الأقل')
      .max(100, 'الاسم طويل جداً'),
    phone: egyptianPhoneSchema,
    password: z
      .string()
      .min(1, 'كلمة السر مطلوبة')
      .min(8, 'كلمة السر 8 أحرف على الأقل'),
    nationalId: z
      .string()
      .min(1, 'الرقم القومي مطلوب')
      .regex(/^\d{14}$/, 'الرقم القومي يجب أن يكون 14 رقم'),
    providerRole: z.enum(providerRoleValues, {
      required_error: 'اختر فني أو مقاول',
      invalid_type_error: 'اختر فني أو مقاول',
    }),
    contractorKind: optionalEnum(contractorKindValues, 'اختر نوع المقاول'),
    capacityTier: optionalEnum(capacityTierValues, 'اختر السعة الحالية'),
    teamSize: optionalTeamSize,
    specialty: z.string().default(''),
    categoryId: z.string().optional(),
    serviceIds: z.array(z.string().uuid('الخدمة المختارة غير صالحة')).optional(),
    yearsExperience: z.coerce
      .number()
      .int('سنين الخبرة يجب أن تكون رقم صحيح')
      .min(0, 'سنين الخبرة لا يمكن أن تكون سالبة')
      .max(60, 'سنين الخبرة غير منطقية'),
    governorate: z.enum(governorateValues, {
      required_error: 'اختر المحافظة',
      invalid_type_error: 'اختر المحافظة',
    }),
    serviceGovernorates: z.array(z.enum(governorateValues)).max(governorateValues.length).optional(),
    area: z.string().max(120, 'المنطقة طويلة جداً'),
    startingPrice: z.coerce
      .number()
      .min(0, 'السعر غير صالح')
      .max(999999, 'السعر مرتفع جداً'),
    workingHours: z.string().max(120, 'ساعات العمل طويلة جداً'),
    bio: z.string().min(20, 'اكتب نبذة لا تقل عن 20 حرف').max(500, 'النبذة طويلة جداً'),
});

function refineTechnicianRegistration(
  data: z.infer<typeof technicianRegisterFields>,
  ctx: z.RefinementCtx,
) {
    const usesCatalog = data.providerRole === 'technician' || !!data.categoryId || !!data.serviceIds?.length || !data.specialty;
    if (usesCatalog) {
      if (!z.string().uuid().safeParse(data.categoryId).success) {
        ctx.addIssue({ code: 'custom', path: ['categoryId'], message: 'اختر التصنيف الرئيسي' });
      }
      if (!data.serviceIds?.length || new Set(data.serviceIds).size !== data.serviceIds.length) {
        ctx.addIssue({ code: 'custom', path: ['serviceIds'], message: 'اختر خدمة واحدة على الأقل من التصنيف' });
      }
    }
    if (data.providerRole === 'technician') {
      if (data.serviceGovernorates && (new Set(data.serviceGovernorates).size !== data.serviceGovernorates.length ||
          (data.serviceGovernorates.length > 0 && !data.serviceGovernorates.includes(data.governorate as (typeof governorateValues)[number])))) {
        ctx.addIssue({ code: 'custom', path: ['serviceGovernorates'], message: 'راجع المحافظات المختارة' });
      }
      if (!data.area.trim()) ctx.addIssue({ code: 'custom', path: ['area'], message: 'المنطقة / الحي مطلوب' });
      if (data.startingPrice < 1) ctx.addIssue({ code: 'custom', path: ['startingPrice'], message: 'سعر بداية الخدمة مطلوب' });
      if (!data.workingHours.trim()) ctx.addIssue({ code: 'custom', path: ['workingHours'], message: 'ساعات العمل مطلوبة' });
      return;
    }

    if (!data.contractorKind) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'اختر نوع المقاول',
        path: ['contractorKind'],
      });
    }
    if (!data.capacityTier) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'اختر السعة الحالية',
        path: ['capacityTier'],
      });
    }
    if (!data.teamSize || !TEAM_SIZES.includes(data.teamSize as (typeof TEAM_SIZES)[number])) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'اختر حجم الفريق: 5 أو 10 أو 20',
        path: ['teamSize'],
      });
    }
    if (!usesCatalog && data.contractorKind === 'integrated' && data.specialty !== 'general-contractor') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'المقاول المتكامل يُسجَّل تحت تخصص «مقاول متكامل»',
        path: ['specialty'],
      });
    }
    if (!usesCatalog && data.contractorKind === 'specialist' && !specialistValues.has(data.specialty)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'اختر تخصصًا محددًا للمقاول المتخصص',
        path: ['specialty'],
      });
    }
}

export const technicianRegisterSchema = technicianRegisterFields.superRefine(
  refineTechnicianRegistration,
);

export type TechnicianRegisterInput = z.infer<typeof technicianRegisterSchema>;

/** OAuth / logged-in technicians completing registration — no password */
export const technicianCompleteSchema = technicianRegisterFields
  .omit({ password: true })
  .superRefine((data, ctx) => {
    refineTechnicianRegistration(
      { ...data, password: '' } as z.infer<typeof technicianRegisterFields>,
      ctx,
    );
  });

export type TechnicianCompleteInput = z.infer<typeof technicianCompleteSchema>;
