import { test, expect } from '@playwright/test';
import { supplierAccountRegisterSchema } from '../src/lib/supplies/account-schema';

test('supplier registration validates multiple governorates and categories', () => {
  const data = { name: 'مورد سند', phone: '01012345678', password: 'password123',
    address: 'القاهرة', categories: ['cement', 'electrical'], serviceGovernorates: ['القاهرة', 'الجيزة'],
    lat: 30.04, lng: 31.23 };
  expect(supplierAccountRegisterSchema.safeParse(data).success).toBe(true);
  expect(supplierAccountRegisterSchema.safeParse({ ...data, serviceGovernorates: [] }).success).toBe(false);
  expect(supplierAccountRegisterSchema.safeParse({ ...data, categories: ['unknown'] }).success).toBe(false);
});

for (const width of [1440, 390]) {
  test(`home sections navigate from services at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    for (const [label, anchor] of [['التقييمات', 'reviews'], ['الأسئلة الشائعة', 'faq'], ['تواصل معنا', 'contact'], ['الفنيين', 'providers']]) {
      await page.goto('/services');
      if (width < 1280) await page.getByRole('button', { name: 'فتح القائمة' }).click();
      await page.getByRole('link', { name: label, exact: true }).first().click();
      await expect(page).toHaveURL(new RegExp(`/#${anchor}$`));
      await expect(page.locator(`#${anchor}`)).toBeInViewport();
    }
  });
}

test('supplier can select categories and governorates', async ({ page }) => {
  await page.goto('/auth/role-selection');
  await page.getByRole('link', { name: /مورد/ }).click();
  await expect(page).toHaveURL(/register-supplier/);
  await page.getByRole('checkbox', { name: 'القاهرة', exact: true }).check();
  await page.getByRole('checkbox', { name: 'الجيزة', exact: true }).check();
  await page.getByRole('checkbox', { name: 'أسمنت', exact: true }).check();
  await expect(page.getByRole('checkbox', { name: 'الجيزة', exact: true })).toBeChecked();
});
