'use client';

import { useEffect } from 'react';
import { useGovernorates } from '@/hooks/use-governorates';
import { useServiceCatalog } from '@/hooks/use-service-catalog';
import { CategoryIconDisplay } from '@/components/shared/category-icon-display';
import {
  CAPACITY_TIERS,
  CONTRACTOR_KINDS,
  EGYPT_GOVERNORATES,
  PROVIDER_ROLES,
  SPECIALTY_CHIP_ICONS,
  TEAM_SIZES,
  teamSizeLabel,
} from '@/lib/constants/technician-registration';
import type { browseTechniciansSortSchema } from '@/lib/validations/technicians';
import { cn } from '@/lib/utils/cn';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { z } from 'zod';

type SortValue = z.infer<typeof browseTechniciansSortSchema>;

export interface ServicesBrowseFiltersState {
  specialty: string | null;
  serviceId?: string | null;
  providerRole: string | null;
  contractorKind: string | null;
  capacityTier: string | null;
  teamSize: number | null;
  governorate: string | null;
  radiusKm?: number | null;
  sort: SortValue;
  maxPrice: number;
  availableOnly: boolean;
}

interface ServicesBrowseFiltersProps {
  filters: ServicesBrowseFiltersState;
  onChange: (patch: Partial<ServicesBrowseFiltersState>) => void;
}

const SORT_OPTIONS: { value: SortValue; label: string }[] = [
  { value: 'rating', label: 'أعلى تقييم' },
  { value: 'price', label: 'الأرخص' },
  { value: 'distance', label: 'الأقرب' },
  { value: 'response', label: 'أسرع استجابة' },
];

function SpecialtyChip({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'inline-flex w-full items-center justify-center gap-2 rounded-full border px-3 py-2.5 text-sm font-semibold transition-all duration-200 md:px-4 md:py-3 md:text-[15px]',
        active
          ? 'border-secondary bg-secondary text-white shadow-md shadow-secondary/20'
          : 'border-border/70 bg-white dark:bg-card text-text-primary shadow-sm hover:border-secondary/35 hover:shadow-md',
      )}
    >
      <span className="text-lg leading-none md:text-xl" aria-hidden>{icon}</span>
      <span className="truncate">{label}</span>
    </button>
  );
}

export function ServicesBrowseFilters({ filters, onChange }: ServicesBrowseFiltersProps) {
  const catalog = useServiceCatalog();
  const governorates = useGovernorates();
  const categories = catalog.data ?? [];
  const scoped = filters.specialty ? categories.filter(c => c.slug === filters.specialty) : categories;
  useEffect(() => {
    if (!catalog.data) return;
    const selected = catalog.data.find(category => category.slug === filters.specialty);
    if (filters.specialty && !selected) {
      onChange({ specialty: null, serviceId: null });
    } else if (filters.serviceId && !(selected ? [selected] : catalog.data).some(category => category.services.some(service => service.id === filters.serviceId))) {
      onChange({ serviceId: null });
    }
  }, [catalog.data, filters.specialty, filters.serviceId, onChange]);

  const showContractorFilters = filters.providerRole === 'contractor';

  return (
    <section className="space-y-4">
      {/* Specialty chips — two-row grid (reference layout) */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 md:gap-2.5">
        <SpecialtyChip
          active={filters.specialty == null}
          icon={SPECIALTY_CHIP_ICONS.all}
          label="الكل"
          onClick={() => onChange({ specialty: null, serviceId: null })}
        />
        {categories.map((item) => (
          <SpecialtyChip
            key={item.id}
            active={filters.specialty === item.slug}
            icon={<CategoryIconDisplay icon={item.icon} iconType={item.icon_type} />}
            label={item.name_ar}
            onClick={() => onChange({ specialty: item.slug, serviceId: null })}
          />
        ))}
      </div>

      {catalog.isError && <button type="button" onClick={() => catalog.refetch()}>تعذر تحميل الخدمات. إعادة المحاولة</button>}
      <div className="space-y-2">
        <Label htmlFor="catalog-service">الخدمة المطلوبة</Label>
        <select id="catalog-service" className="h-11 w-full rounded-xl border border-border bg-card px-3 sm:max-w-sm"
          value={filters.serviceId ?? ''} onChange={event => {
            const id = event.target.value;
            const owner = scoped.find(c => c.services.some(s => s.id === id));
            onChange({ serviceId: id || null, specialty: owner?.slug ?? filters.specialty });
          }}>
          <option value="">كل الخدمات</option>
          {scoped.map(c => <optgroup key={c.id} label={c.name_ar}>
            {c.services.map(service => <option key={service.id} value={service.id}>{service.name_ar}</option>)}
          </optgroup>)}
        </select>
      </div>

      {/* Filter bar — single row like reference */}
      <div
        className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-white dark:bg-card px-4 py-4 shadow-sm md:flex-row md:flex-wrap md:items-end md:gap-5 md:px-5 md:py-5"
      >
        <div className="min-w-[140px] flex-1 space-y-2">
          <Label htmlFor="provider-role-filter" className="text-sm font-semibold text-text-primary">
            الدور
          </Label>
          <Select
            value={filters.providerRole ?? 'all'}
            onValueChange={(value) =>
              onChange({
                providerRole: value === 'all' ? null : value,
                ...(value === 'contractor'
                  ? {}
                  : { contractorKind: null, capacityTier: null, teamSize: null }),
              })
            }
          >
            <SelectTrigger id="provider-role-filter" className="h-10 rounded-xl border-border/80 bg-white dark:bg-card shadow-none">
              <SelectValue placeholder="الكل" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">الكل</SelectItem>
              {PROVIDER_ROLES.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {showContractorFilters ? (
          <>
            <div className="min-w-[140px] flex-1 space-y-2">
          <Label htmlFor="contractor-kind-filter" className="text-sm font-semibold text-text-primary">
            نوع المقاول
          </Label>
          <Select
            value={filters.contractorKind ?? 'all'}
            onValueChange={(value) =>
              onChange({ contractorKind: value === 'all' ? null : value })
            }
          >
            <SelectTrigger id="contractor-kind-filter" className="h-10 rounded-xl border-border/80 bg-white dark:bg-card shadow-none">
              <SelectValue placeholder="الكل" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">الكل</SelectItem>
              {CONTRACTOR_KINDS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="min-w-[140px] flex-1 space-y-2">
          <Label htmlFor="capacity-tier-filter" className="text-sm font-semibold text-text-primary">
            السعة الحالية
          </Label>
          <Select
            value={filters.capacityTier ?? 'all'}
            onValueChange={(value) =>
              onChange({ capacityTier: value === 'all' ? null : value })
            }
          >
            <SelectTrigger id="capacity-tier-filter" className="h-10 rounded-xl border-border/80 bg-white dark:bg-card shadow-none">
              <SelectValue placeholder="الكل" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">الكل</SelectItem>
              {CAPACITY_TIERS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="min-w-[140px] flex-1 space-y-2">
          <Label htmlFor="team-size-filter" className="text-sm font-semibold text-text-primary">
            حجم الفريق
          </Label>
          <Select
            value={filters.teamSize ? String(filters.teamSize) : 'all'}
            onValueChange={(value) =>
              onChange({ teamSize: value === 'all' ? null : Number(value) })
            }
          >
            <SelectTrigger id="team-size-filter" className="h-10 rounded-xl border-border/80 bg-white dark:bg-card shadow-none">
              <SelectValue placeholder="الكل" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">الكل</SelectItem>
              {TEAM_SIZES.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {teamSizeLabel(size)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
            </div>
          </>
        ) : null}

        <div className="min-w-[140px] flex-1 space-y-2">
          <Label htmlFor="governorate-filter" className="text-sm font-semibold text-text-primary">
            المحافظة
          </Label>
          <Select
            value={filters.governorate ?? 'all'}
            onValueChange={(value) =>
              onChange({ governorate: value === 'all' ? null : value })
            }
          >
            <SelectTrigger
              id="governorate-filter"
              className="h-10 rounded-xl border-border/80 bg-white dark:bg-card shadow-none"
            >
              <SelectValue placeholder="كل المحافظات" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل المحافظات</SelectItem>
              {(governorates.data?.map(item => item.name) ?? EGYPT_GOVERNORATES).map((gov) => (
                <SelectItem key={gov} value={gov}>
                  {gov}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="min-w-[140px] flex-1 space-y-2">
          <Label htmlFor="radius-filter">المسافة بالكيلومتر</Label>
          <select id="radius-filter" className="h-10 w-full rounded-xl border bg-card px-3"
            value={filters.radiusKm ?? ''} onChange={event => onChange({ radiusKm: event.target.value ? Number(event.target.value) : null })}>
            <option value="">كل المسافات</option>
            {[5, 10, 25, 50, 100].map(km => <option key={km} value={km}>{km} كم</option>)}
          </select>
        </div>

        <div className="min-w-[140px] flex-1 space-y-2">
          <Label htmlFor="sort-filter" className="text-sm font-semibold text-text-primary">
            ترتيب حسب
          </Label>
          <Select
            value={filters.sort}
            onValueChange={(value) => onChange({ sort: value as SortValue })}
          >
            <SelectTrigger
              id="sort-filter"
              className="h-10 rounded-xl border-border/80 bg-white dark:bg-card shadow-none"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="min-w-[200px] flex-[1.4] space-y-2">
          <Label
            htmlFor="max-price-filter"
            className="text-sm font-semibold text-text-primary"
          >
            أقصى سعر: {filters.maxPrice} ج.م
          </Label>
          <input
            id="max-price-filter"
            type="range"
            min={100}
            max={1000}
            step={25}
            value={filters.maxPrice}
            onChange={(event) => onChange({ maxPrice: Number(event.target.value) })}
            className="h-2 w-full cursor-pointer appearance-none rounded-full bg-muted accent-secondary [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-secondary"
          />
        </div>

        <div className="flex items-center gap-2.5 pb-0.5 md:min-w-[160px] md:justify-end">
          <Checkbox
            id="available-only"
            checked={filters.availableOnly}
            onCheckedChange={(checked) => onChange({ availableOnly: checked === true })}
            className="border-secondary/40 data-[state=checked]:bg-secondary data-[state=checked]:text-white"
          />
          <Label
            htmlFor="available-only"
            className="cursor-pointer text-sm font-semibold text-text-primary"
          >
            متاح دلوقتي بس
          </Label>
        </div>
      </div>
    </section>
  );
}
