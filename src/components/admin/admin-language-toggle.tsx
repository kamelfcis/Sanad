'use client';

import { LanguageControl } from '@/components/layout/language-control';
import { useAdminT } from '@/lib/i18n/admin/use-admin-t';

export function AdminLanguageToggle() {
  const { locale, setLocale } = useAdminT();
  return <LanguageControl locale={locale} onChange={setLocale} testId="admin-language-toggle" />;
}
