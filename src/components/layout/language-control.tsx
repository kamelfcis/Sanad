'use client';

type Locale = 'ar' | 'en';

export function LanguageControl({ locale, onChange, testId }: {
  locale: Locale;
  onChange: (language: Locale) => void;
  testId?: string;
}) {
  return (
    <div dir="ltr" role="group" aria-label={locale === 'ar' ? 'اللغة' : 'Language'} data-testid={testId}
      className="inline-flex h-8 shrink-0 items-center gap-0.5 rounded-full border border-border bg-card p-0.5 text-xs font-semibold">
      {(['ar', 'en'] as const).map((language) => (
        <button type="button" key={language} lang={language} aria-label={language === 'ar' ? 'العربية' : 'English'}
          aria-pressed={language === locale} onClick={() => onChange(language)}
          className="h-full rounded-full px-2 text-text-secondary aria-pressed:bg-primary aria-pressed:text-primary-foreground focus-visible:outline-primary">
          {language === 'ar' ? 'عربي' : 'EN'}
        </button>
      ))}
    </div>
  );
}
