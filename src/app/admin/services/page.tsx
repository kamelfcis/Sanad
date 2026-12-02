'use client';

/* eslint-disable @typescript-eslint/no-explicit-any */

import { useEffect, useRef, useState } from 'react';
import {
  useAdminServices,
  useAdminCreateService,
  useAdminUpdateService,
  useAdminDeleteService,
  useAdminCategoriesAll,
} from '@/hooks/use-admin';
import { toast } from '@/hooks/use-toast';
import { translateAdminError } from '@/lib/i18n/admin/translate-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  AdminPremiumTable,
  AdminPremiumTableBody,
  AdminPremiumTableCell,
  AdminPremiumTableHead,
  AdminPremiumTableHeaderCell,
  AdminPremiumTableRow,
} from '@/components/admin/admin-premium-table';
import {
  AdminEmptyState,
  AdminEntityCard,
  AdminEntityCardActions,
  AdminEntityCardActionsGroup,
  AdminEntityCardHeader,
  AdminEntityCardIconButton,
  AdminEntityCardInfoBox,
  AdminEntityCardInfoRow,
  AdminEntityCardMeta,
  AdminEntityCardMetaPill,
  AdminEntityCardPrimaryAction,
  AdminEntityCardTagPill,
  AdminAdvancedFiltersPanel,
  AdminFilterField,
  AdminSearchInput,
  adminActionButtonClass,
  adminActionButtonDestructiveClass,
  adminFilterSelectClass,
} from '@/components/admin/admin-list-chrome';
import { AdminListShell } from '@/components/admin/admin-list-shell';
import { AdminPagination } from '@/components/admin/admin-pagination';
import { AdminModerationDialog } from '@/components/admin/admin-moderation-dialog';
import {
  AdminBulkDeleteToolbar,
  AdminCardSelectToggle,
  AdminSelectAllHeaderCell,
  AdminSelectRowCell,
} from '@/components/admin/admin-bulk-select';
import { useAdminTableSelection } from '@/hooks/use-admin-table-selection';
import { useAdminBulkDelete } from '@/hooks/use-admin-bulk-delete';
import { Plus, Wrench, Pencil, Trash2, X, Check } from 'lucide-react';
import { useAdminT } from '@/lib/i18n/admin/use-admin-t';
import { useAdminServicesFilters } from '@/hooks/use-admin-services-filters';
import { asAdminListItems } from '@/lib/admin/list-items';
import { cn } from '@/lib/utils/cn';

function ServiceActiveIcon({ isActive }: { isActive: boolean }) {
  return isActive ? (
    <Check className="mx-auto h-4 w-4 text-green-600" />
  ) : (
    <X className="mx-auto h-4 w-4 text-red-600" />
  );
}

function ServicePriceDisplay({
  service,
  priceTypeLabel,
  t,
  formatCurrency,
}: {
  service: any;
  priceTypeLabel: (type: string) => string;
  t: ReturnType<typeof useAdminT>['t'];
  formatCurrency: ReturnType<typeof useAdminT>['formatCurrency'];
}) {
  return (
    <>
      {service.price != null ? formatCurrency(Number(service.price)) : t('common.dash')}
      <span className="ms-1 text-xs text-[#64748B] dark:text-muted-foreground">/{priceTypeLabel(service.price_type)}</span>
    </>
  );
}

function ServiceRowActions({
  service,
  onEdit,
  onDelete,
  t,
}: {
  service: any;
  onEdit: (service: any) => void;
  onDelete: (id: string) => void;
  t: ReturnType<typeof useAdminT>['t'];
}) {
  return (
    <div className="flex items-center justify-center gap-1">
      <Button
        variant="ghost"
        size="icon"
        className={adminActionButtonClass}
        onClick={() => onEdit(service)}
        aria-label={t('common.edit')}
      >
        <Pencil className="h-4 w-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className={adminActionButtonDestructiveClass}
        onClick={() => onDelete(service.id)}
        aria-label={t('common.delete')}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );
}

function serviceCategoryName(
  category: { name_ar?: string; name_en?: string } | null | undefined,
  locale: ReturnType<typeof useAdminT>['locale'],
): string | null {
  if (!category) return null;
  return locale === 'ar' ? (category.name_ar ?? category.name_en ?? null) : (category.name_en ?? category.name_ar ?? null);
}

function ServiceCardActions({
  service,
  onEdit,
  onDelete,
  t,
}: {
  service: any;
  onEdit: (service: any) => void;
  onDelete: (id: string) => void;
  t: ReturnType<typeof useAdminT>['t'];
}) {
  return (
    <>
      <AdminEntityCardIconButton
        icon={Pencil}
        label={t('common.edit')}
        variant="edit"
        onClick={() => onEdit(service)}
      />
      <AdminEntityCardIconButton
        icon={Trash2}
        label={t('common.delete')}
        variant="destructive"
        onClick={() => onDelete(service.id)}
      />
    </>
  );
}

function ServiceCard({
  service,
  t,
  locale,
  priceTypeLabel,
  formatCurrency,
  onEdit,
  onDelete,
  isSelected,
  onSelect,
  selectDisabled,
}: {
  service: any;
  t: ReturnType<typeof useAdminT>['t'];
  locale: ReturnType<typeof useAdminT>['locale'];
  priceTypeLabel: (type: string) => string;
  formatCurrency: ReturnType<typeof useAdminT>['formatCurrency'];
  onEdit: (service: any) => void;
  onDelete: (id: string) => void;
  isSelected: boolean;
  onSelect: (checked: boolean) => void;
  selectDisabled: boolean;
}) {
  const categoryLabel = serviceCategoryName(service.service_categories, locale);

  return (
    <AdminEntityCard>
      <AdminCardSelectToggle
        id={service.id}
        checked={isSelected}
        onChange={onSelect}
        disabled={selectDisabled}
      />

      <AdminEntityCardHeader
        title={<span dir="auto">{locale === 'ar' ? service.name_ar : service.name_en}</span>}
        subtitle={(locale === 'ar' ? service.name_en : service.name_ar) ?? t('services.card.subtitle')}
        badge={
          <AdminEntityCardMetaPill variant={service.is_active ? 'success' : 'danger'}>
            {service.is_active ? t('common.active') : t('common.inactive')}
          </AdminEntityCardMetaPill>
        }
      />

      {categoryLabel ? (
        <AdminEntityCardMeta className="mt-3">
          <AdminEntityCardTagPill>{categoryLabel}</AdminEntityCardTagPill>
        </AdminEntityCardMeta>
      ) : null}

      <AdminEntityCardInfoBox className="mt-4" columns={1}>
        <AdminEntityCardInfoRow label={t('tables.price')}>
          <span className="font-semibold">
            <ServicePriceDisplay
              service={service}
              priceTypeLabel={priceTypeLabel}
              t={t}
              formatCurrency={formatCurrency}
            />
          </span>
        </AdminEntityCardInfoRow>
      </AdminEntityCardInfoBox>

      <AdminEntityCardActions>
        <AdminEntityCardActionsGroup>
          <ServiceCardActions service={service} onEdit={onEdit} onDelete={onDelete} t={t} />
        </AdminEntityCardActionsGroup>
        <AdminEntityCardPrimaryAction icon={Pencil} onClick={() => onEdit(service)}>
          {t('common.edit')}
        </AdminEntityCardPrimaryAction>
      </AdminEntityCardActions>
    </AdminEntityCard>
  );
}

export default function AdminServicesPage() {
  const { t, dir, locale, formatCurrency } = useAdminT();
  const {
    page,
    limit,
    setPage,
    setLimit,
    filters,
    setFilters,
    resetFilters,
    hasActiveFilters,
    activeFilterCount,
  } = useAdminServicesFilters();
  const { data, isLoading, error } = useAdminServices(page, limit, {
    search: filters.search || undefined,
    categoryId: filters.category_id || undefined,
    isActive: filters.is_active || undefined,
    priceType: filters.price_type || undefined,
  });
  const services = asAdminListItems(data, 'services');
  const { data: categoriesData } = useAdminCategoriesAll();
  const categories = asAdminListItems(categoriesData, 'categories');
  const createService = useAdminCreateService();
  const updateService = useAdminUpdateService();
  const deleteService = useAdminDeleteService();
  const iconMargin = dir === 'ltr' ? 'mr-1' : 'ml-1';

  const selection = useAdminTableSelection(
    services ?? [],
    `${page}|${limit}|${filters.search}|${filters.category_id}|${filters.is_active}|${filters.price_type}`,
  );
  const bulkDelete = useAdminBulkDelete({
    subject: t('services.title'),
    successMessage: t('common.removed'),
    deleteOne: (id) => deleteService.mutateAsync(id),
    onSettled: ({ failed }) => selection.replace(failed),
  });

  const formRef = useRef<HTMLDivElement>(null);
  const scrollToFormOnMount = useRef(false);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    category_id: '',
    name_ar: '',
    name_en: '',
    slug: '',
    description: '',
    price: '',
    price_type: 'fixed',
  });

  const resetForm = () => {
    setForm({
      category_id: '',
      name_ar: '',
      name_en: '',
      slug: '',
      description: '',
      price: '',
      price_type: 'fixed',
    });
    setEditingId(null);
    setShowForm(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data = { ...form, price: form.price ? Number(form.price) : null };
    const feedback = {
      onSuccess: () => {
        toast({ title: t(editingId ? 'services.updated' : 'services.created'), variant: 'success' });
        resetForm();
      },
      onError: (error: Error) => toast({ title: t('common.error'), description: translateAdminError(error.message, t), variant: 'destructive' }),
    };
    if (editingId) {
      updateService.mutate({ id: editingId, data }, feedback);
    } else {
      createService.mutate(data, feedback);
    }
  };

  const startEdit = (s: any) => {
    setForm({
      category_id: s.category_id,
      name_ar: s.name_ar,
      name_en: s.name_en,
      slug: s.slug,
      description: s.description ?? '',
      price: s.price?.toString() ?? '',
      price_type: s.price_type,
    });
    setEditingId(s.id);
    setShowForm(true);
    scrollToFormOnMount.current = true;
  };

  useEffect(() => {
    if (!showForm || !scrollToFormOnMount.current) return;
    scrollToFormOnMount.current = false;

    requestAnimationFrame(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      formRef.current?.querySelector<HTMLInputElement>('#name_ar')?.focus({ preventScroll: true });
    });
  }, [showForm, editingId]);

  const priceTypeLabel = (type: string) => {
    const map: Record<string, string> = {
      fixed: t('services.form.fixed'),
      hourly: t('services.form.hourly'),
      estimate: t('services.form.estimate'),
    };
    return map[type] ?? type;
  };

  const categoryLabel = (category: { name_ar?: string; name_en?: string }) =>
    locale === 'ar'
      ? (category.name_ar ?? category.name_en ?? '')
      : (category.name_en ?? category.name_ar ?? '');

  const servicesFilters = (
    <AdminAdvancedFiltersPanel
      title={t('services.filters.advanced')}
      resetLabel={t('services.filters.reset')}
      hasActiveFilters={hasActiveFilters}
      activeCount={activeFilterCount}
      onReset={resetFilters}
    >
      <AdminFilterField label={t('services.filters.category')} htmlFor="filter-category">
        <select
          id="filter-category"
          value={filters.category_id}
          onChange={(e) => setFilters({ category_id: e.target.value })}
          className={adminFilterSelectClass}
        >
          <option value="">{t('services.filters.categoryAll')}</option>
          {categories.map((c: any) => (
            <option key={c.id} value={c.id}>
              {categoryLabel(c)}
            </option>
          ))}
        </select>
      </AdminFilterField>

      <AdminFilterField label={t('services.filters.status')} htmlFor="filter-status">
        <select
          id="filter-status"
          value={filters.is_active}
          onChange={(e) =>
            setFilters({ is_active: e.target.value as '' | 'true' | 'false' })
          }
          className={adminFilterSelectClass}
        >
          <option value="">{t('services.filters.statusAll')}</option>
          <option value="true">{t('services.filters.statusActive')}</option>
          <option value="false">{t('services.filters.statusInactive')}</option>
        </select>
      </AdminFilterField>

      <AdminFilterField label={t('services.filters.priceType')} htmlFor="filter-price-type">
        <select
          id="filter-price-type"
          value={filters.price_type}
          onChange={(e) =>
            setFilters({
              price_type: e.target.value as '' | 'fixed' | 'hourly' | 'estimate',
            })
          }
          className={adminFilterSelectClass}
        >
          <option value="">{t('services.filters.priceTypeAll')}</option>
          <option value="fixed">{t('services.form.fixed')}</option>
          <option value="hourly">{t('services.form.hourly')}</option>
          <option value="estimate">{t('services.form.estimate')}</option>
        </select>
      </AdminFilterField>
    </AdminAdvancedFiltersPanel>
  );

  const serviceForm = showForm ? (
    <Card ref={formRef} className="mb-6 scroll-mt-[4.5rem]" data-testid="service-form">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-sm">
          {editingId ? t('services.edit') : t('services.new')}
        </CardTitle>
        <Button variant="ghost" size="icon" onClick={resetForm}>
          <X className="h-4 w-4" />
        </Button>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name_ar">{t('services.form.nameAr')}</Label>
              <Input
                id="name_ar"
                value={form.name_ar}
                onChange={(e) => setForm({ ...form, name_ar: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="name_en">{t('services.form.nameEn')}</Label>
              <Input
                id="name_en"
                value={form.name_en}
                onChange={(e) => setForm({ ...form, name_en: e.target.value })}
                required
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="slug">{t('services.form.slug')}</Label>
            <Input
              id="slug"
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="desc">{t('services.form.description')}</Label>
            <Textarea
              id="desc"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="cat">{t('services.form.category')}</Label>
              <select
                id="cat"
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                required
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
              >
                <option value="">{t('services.form.selectCategory')}</option>
                {categories.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {categoryLabel(c)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="price">{t('services.form.price')}</Label>
              <Input
                id="price"
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ptype">{t('services.form.priceType')}</Label>
              <select
                id="ptype"
                value={form.price_type}
                onChange={(e) => setForm({ ...form, price_type: e.target.value })}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
              >
                <option value="fixed">{t('services.form.fixed')}</option>
                <option value="hourly">{t('services.form.hourly')}</option>
                <option value="estimate">{t('services.form.estimate')}</option>
              </select>
            </div>
          </div>
          <Button type="submit" disabled={createService.isPending || updateService.isPending}>
            {editingId ? t('services.form.update') : t('services.form.create')} {t('services.title')}
          </Button>
        </form>
      </CardContent>
    </Card>
  ) : null;

  return (
    <>
    <AdminListShell
      pageId="services"
      title={t('services.title')}
      subtitle={t('services.subtitle')}
      defaultView="table"
      headerActions={
        <Button onClick={() => { resetForm(); setShowForm(true); }} disabled={showForm}>
          <Plus className={cn('h-4 w-4', iconMargin)} /> {t('services.add')}
        </Button>
      }
      beforeContent={serviceForm}
      filters={servicesFilters}
      search={
        <AdminSearchInput
          placeholder={t('services.searchPlaceholder')}
          value={filters.search}
          onChange={(value) => setFilters({ search: value })}
          className="max-w-md"
        />
      }
      error={error ? translateAdminError(error.message, t) : null}
      isLoading={isLoading}
      isEmpty={!services?.length}
      empty={
        <AdminEmptyState
          icon={Wrench}
          title={t('services.empty.title')}
          subtitle={
            hasActiveFilters ? t('services.empty.filtered') : t('services.empty.subtitle')
          }
        />
      }
      pagination={
        data ? (
          <AdminPagination
            page={page}
            totalPages={Math.max(1, Math.ceil(data.total / data.limit))}
            total={data.total}
            limit={limit}
            onPageChange={setPage}
            onLimitChange={setLimit}
          />
        ) : null
      }
      bulkToolbar={
        <AdminBulkDeleteToolbar
          count={selection.count}
          isPending={bulkDelete.isPending}
          onDelete={() => bulkDelete.request(selection.selected)}
          onClear={selection.clear}
        />
      }
      table={
        <AdminPremiumTable>
          <AdminPremiumTableHead>
            <AdminSelectAllHeaderCell
              state={selection.headerState}
              onChange={selection.selectAll}
              disabled={!selection.hasSelectableRows || bulkDelete.isPending}
            />
            <AdminPremiumTableHeaderCell>{t('tables.nameAr')}</AdminPremiumTableHeaderCell>
            <AdminPremiumTableHeaderCell>{t('tables.nameEn')}</AdminPremiumTableHeaderCell>
            <AdminPremiumTableHeaderCell>{t('tables.category')}</AdminPremiumTableHeaderCell>
            <AdminPremiumTableHeaderCell>{t('tables.price')}</AdminPremiumTableHeaderCell>
            <AdminPremiumTableHeaderCell>{t('common.active')}</AdminPremiumTableHeaderCell>
            <AdminPremiumTableHeaderCell>{t('common.actions')}</AdminPremiumTableHeaderCell>
          </AdminPremiumTableHead>
          <AdminPremiumTableBody>
            {services?.map((s: any) => (
              <AdminPremiumTableRow key={s.id}>
                <AdminSelectRowCell
                  id={s.id}
                  checked={selection.isSelected(s.id)}
                  onChange={(checked) => selection.toggle(s.id, checked)}
                  disabled={bulkDelete.isPending}
                />
                <AdminPremiumTableCell className="font-medium text-[#0F172A] dark:text-foreground" dir="auto">
                  {s.name_ar}
                </AdminPremiumTableCell>
                <AdminPremiumTableCell className="text-[#64748B] dark:text-muted-foreground">{s.name_en}</AdminPremiumTableCell>
                <AdminPremiumTableCell className="text-[#64748B] dark:text-muted-foreground">
                  {serviceCategoryName(s.service_categories, locale) || t('common.dash')}
                </AdminPremiumTableCell>
                <AdminPremiumTableCell className="text-[#0F172A] dark:text-foreground">
                  <ServicePriceDisplay service={s} priceTypeLabel={priceTypeLabel} t={t} formatCurrency={formatCurrency} />
                </AdminPremiumTableCell>
                <AdminPremiumTableCell>
                  <ServiceActiveIcon isActive={s.is_active} />
                </AdminPremiumTableCell>
                <AdminPremiumTableCell>
                  <ServiceRowActions
                    service={s}
                    onEdit={startEdit}
                    onDelete={(id) => bulkDelete.request([id])}
                    t={t}
                  />
                </AdminPremiumTableCell>
              </AdminPremiumTableRow>
            ))}
          </AdminPremiumTableBody>
        </AdminPremiumTable>
      }
      cards={
        services?.map((s: any) => (
          <ServiceCard
            key={s.id}
            service={s}
            t={t}
            locale={locale}
            priceTypeLabel={priceTypeLabel}
            formatCurrency={formatCurrency}
            onEdit={startEdit}
            onDelete={(id) => bulkDelete.request([id])}
            isSelected={selection.isSelected(s.id)}
            onSelect={(checked) => selection.toggle(s.id, checked)}
            selectDisabled={bulkDelete.isPending}
          />
        )) ?? null
      }
    />
    <AdminModerationDialog {...bulkDelete.dialogProps} />
    </>
  );
}
