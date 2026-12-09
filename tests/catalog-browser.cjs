// Run from the project root with node tests/catalog-browser.cjs.
// Uses the real page components with isolated navigation and HTTP fixtures.
const { build } = require('esbuild');
require('tsx/cjs');
const { createCategorySchema } = require('../src/lib/validations/categories.ts');
const { chromium, expect } = require('@playwright/test');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { randomUUID } = require('node:crypto');
const postcss = require('postcss');
const tailwind = require('@tailwindcss/postcss');

async function bundlePages() {
  const result = await build({
    bundle: true, write: false, jsx: 'automatic', logLevel: 'silent',
    define: {
      'process.env.NODE_ENV': '"production"',
      'process.env.NEXT_PUBLIC_SUPABASE_URL': '"https://isolated.example.test"',
      'process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY': '"test"',
      'process.env': '{}',
    },
    plugins: [{ name: 'test-navigation', setup(build) {
      build.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: 'nav', namespace: 'fixture' }));
      build.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({ contents:
        'export const useRouter=()=>({push(){},replace(){}}),usePathname=()=>location.pathname,useSearchParams=()=>new URLSearchParams(location.search);'
      }));
    } }],
    stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
      import { createRoot } from 'react-dom/client';
      import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
      import { ThemeProvider } from 'next-themes';
      import { ThemeToggle } from '@/components/layout/theme-toggle';
      import { AdminLanguageToggle } from '@/components/admin/admin-language-toggle';
      import { AdminI18nProvider } from '@/lib/i18n/admin/context';
      import { Toaster } from '@/components/ui/toaster';
      import Categories from '@/app/admin/categories/page';
      import Services from '@/app/admin/services/page';
      import { TechnicianRegistrationForm } from '@/components/auth/technician-registration-form';
      import { ServicesBrowseView } from '@/components/services/services-browse-view';
      const Page = location.pathname === '/services' ? ServicesBrowseView : location.pathname.endsWith('categories') ? Categories : location.pathname.endsWith('services') ? Services : TechnicianRegistrationForm;
      createRoot(document.getElementById('root')).render(<QueryClientProvider client={new QueryClient()}><ThemeProvider attribute="class" defaultTheme="light"><AdminI18nProvider><header><ThemeToggle/><AdminLanguageToggle/></header><Page/><Toaster/></AdminI18nProvider></ThemeProvider></QueryClientProvider>);
    ` },
  });
  return result.outputFiles[0].text;
}

async function run() {
  const js = await bundlePages();
  const filename = resolve('src/app/globals.css');
  const input = readFileSync(filename, 'utf8').replace('@import "tailwindcss";', '@import "tailwindcss" source(none);\n@source "../components";\n@source "./admin";');
  const { css } = await postcss([tailwind()]).process(input, { from: filename });
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome', args: ['--disable-crashpad-for-testing', '--disable-crash-reporter'] });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(8000);
    page.on('pageerror', e => console.error(e.message));
    const records = { categories: [], services: [] };
    let rejectNextCreate = false;
    const catalog = ['Painting', 'Carpentry'].map((name_ar, i) => ({
      id: randomUUID(), slug: name_ar.toLowerCase(), name_ar, services: (i ? ['Wood'] : ['Walls', 'Doors']).map(name_ar => ({ id: randomUUID(), name_ar })),
    }));
    await page.route('**/*', async route => {
      const req = route.request(), path = new URL(req.url()).pathname;
      if (req.isNavigationRequest()) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><div id="root"></div>' });
      if (path.endsWith('technicians/browse')) return route.fulfill({ json: { technicians: [], total: 0, page: 1, limit: 24 } });
      if (path.endsWith('registration-catalog')) return route.fulfill({ json: catalog });
      if (path.endsWith('site-settings')) return route.fulfill({ json: { currency: 'EGP' } });
      const [, , , kind, id] = path.split('/');
      const rows = records[kind];
      if (!rows) return route.fulfill({ status: 404, json: {} });
      if (req.method() === 'GET') return route.fulfill({ json: { [kind]: rows, total: rows.length, page: 1, limit: 25 } });
      if (req.method() === 'POST') {
        if (rejectNextCreate) {
          rejectNextCreate = false;
          return route.fulfill({ status: 400, json: { error: { slug: ['Invalid slug'] } } });
        }
        const body = req.postDataJSON();
        const fields = kind === 'categories' ? createCategorySchema.parse(body) : body;
        const row = { ...fields, id: randomUUID(), is_active: true };
        rows.push(row);
        return route.fulfill({ status: 201, json: row });
      }
      const row = rows.find(r => r.id === id);
      Object.assign(row, req.method() === 'DELETE' ? { is_active: false } : req.postDataJSON());
      return route.fulfill({ json: row });
    });
    async function mount(path) {
      await page.goto('http://catalog.test/' + path);
      await page.addStyleTag({ content: css });
      await page.addScriptTag({ content: js });
    }
    const language = lang => page.getByTestId('admin-language-toggle').locator('button[lang="' + lang + '"]');
    await mount('admin/categories');
    const theme = page.locator('header > button');
    for (const lang of ['ar', 'en']) {
      await language(lang).click();
      await expect(language(lang)).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('html')).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
      for (const dark of [true, false]) {
        await theme.click();
        await expect(theme).toHaveAttribute('aria-pressed', String(dark));
        await expect.poll(() => theme.evaluate(el => {
          const track = el.getBoundingClientRect(), thumb = el.firstElementChild.getBoundingClientRect();
          return [Math.round(thumb.left - track.left), Math.round(track.right - thumb.right)];
        })).toEqual(dark ? [32, 4] : [4, 32]);
      }
    }
    console.log('PASS mobile theme bounds and selected language in RTL and LTR');
    for (const [kind, formId, locale] of [['categories', 'category-form', 'ar'], ['services', 'service-form', 'en']]) {
      const dict = require('../src/locales/' + locale + '/admin.json');
      const labels = dict[kind];
      await mount('admin/' + kind);
      await language(locale).click();
      await page.getByRole('button', { name: labels.add, exact: true }).click();
      const form = page.getByTestId(formId);
      await form.locator('#name_ar').fill('اختبار');
      await form.locator('#name_en').fill('Test item');
      if (kind === 'services') await form.locator('#slug').fill('test-item');
      if (kind === 'services') await form.locator('#cat').selectOption(records.categories[0].id);
      if (kind === 'categories') {
        await page.getByTestId('category-icon-mode-upload').click();
        await expect(page.getByTestId('category-icon-upload-dropzone')).toContainText(labels.form.uploadHint);
        await page.getByTestId('category-icon-mode-preset').click();
      }
      rejectNextCreate = true;
      await form.locator('[type="submit"]').click();
      const failure = kind === 'categories' ? dict.errors.api.ADMIN_CATEGORY_INVALID_SLUG : dict.errors.api.ADMIN_CREATE_SERVICE_FAILED;
      await expect(page.locator('.destructive').getByText(failure, { exact: true })).toBeVisible();
      await expect(form.locator('#name_en')).toHaveValue('Test item');
      await form.locator('[type="submit"]').click();
      await expect(page.getByText(labels.created, { exact: true }).first()).toBeVisible();
      await page.getByRole('button', { name: dict.common.cardsView, exact: true }).click();
      await page.getByRole('button', { name: dict.common.edit, exact: true }).first().click();
      const revision = 'Revised ' + kind;
      await form.locator('#name_en').fill(revision);
      await form.locator('[type="submit"]').click();
      await expect(page.getByText(labels.updated, { exact: true }).first()).toBeVisible();
      await expect(page.getByText(revision, { exact: true }).first()).toBeVisible();
      await page.getByRole('button', { name: dict.common.delete, exact: true }).first().click();
      await page.getByTestId('admin-moderation-phrase').fill(dict.moderation.confirmPhrase);
      await page.getByTestId('admin-moderation-confirm').click();
      await expect(page.getByText(dict.common.removed, { exact: true }).first()).toBeVisible();
      await expect.poll(() => records[kind][0].is_active).toBe(false);
      console.log('PASS ' + kind + ' create, card edit, deactivate and localized notifications');
    }
    await mount('services');
    await page.getByRole('button', { name: 'Painting', exact: true }).click();
    await expect(page.locator('#catalog-service option')).toHaveCount(3);
    const filtered = page.waitForRequest(req => new URL(req.url()).searchParams.get('serviceId') === catalog[0].services[1].id);
    await page.locator('#catalog-service').selectOption(catalog[0].services[1].id);
    await filtered;
    await page.getByRole('button', { name: 'Carpentry', exact: true }).click();
    await expect(page.locator('#catalog-service')).toHaveValue('');
    console.log('PASS public catalog categories and service filter');
    await mount('register');
    await page.locator('#governorate').click();
    await expect(page.getByRole('option')).toHaveCount(27);
    await page.getByRole('option', { name: 'كفر الشيخ', exact: true }).click();
    await expect(page.locator('#governorate')).toContainText('كفر الشيخ');
    async function selectCategory(name) {
      await page.locator('#registration-category').click();
      await page.getByRole('option', { name }).click();
    }
    await selectCategory('Painting');
    await page.getByLabel('Walls', { exact: true }).check();
    await page.getByLabel('Doors', { exact: true }).check();
    await selectCategory('Carpentry');
    await expect(page.getByLabel('Walls', { exact: true })).toHaveCount(0);
    await expect(page.getByLabel('Wood', { exact: true })).not.toBeChecked();
    await selectCategory('Painting');
    await expect(page.getByLabel('Walls', { exact: true })).not.toBeChecked();
    await mount('register?as=contractor');
    await selectCategory('Painting');
    await page.getByLabel('Doors', { exact: true }).check();
    await expect(page.getByLabel('Doors', { exact: true })).toBeChecked();
    console.log('PASS contractor catalog specialization and service selection');
    console.log('PASS technician service selection and clearing selections on category change');
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
