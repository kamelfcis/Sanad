import { expect, test } from '@playwright/test';
import { toTelHref, toWhatsAppHref } from '../src/lib/utils/phone';

test('support links use the Egyptian international number', () => {
  expect(toTelHref('01126296796')).toBe('tel:+201126296796');
  expect(toWhatsAppHref('01126296796')).toBe('https://wa.me/201126296796');
});

test('landing places registration before reviews and links to support', async ({ page }) => {
  await page.goto('/');
  const registration = page.getByRole('heading', { name: 'اشتغل مع سند' });
  const reviews = page.locator('#reviews-heading');
  await expect(registration).toBeVisible();
  await expect(reviews).toBeAttached();
  expect(await registration.evaluate((node, other) => Boolean(node.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING), await reviews.elementHandle())).toBe(true);
  await expect(page.locator('a[href="tel:+201126296796"]')).toBeAttached();
  await expect(page.locator('a[href="https://wa.me/201126296796"]')).toBeAttached();
});

test('mobile registration category is RTL and selection loads services', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/services/registration-catalog', route => route.fulfill({ json: [
    { id: 'category-1', slug: 'electric', name_ar: 'كهرباء', name_en: 'Electricity', services: [{ id: 'service-1', name_ar: 'تركيب', name_en: 'Installation' }] },
  ] }));
  await page.goto('/auth/register-technician');
  await page.locator('#registration-category').click();
  const option = page.getByRole('option', { name: 'كهرباء' });
  await expect(option).toBeVisible();
  expect(await option.evaluate(el => getComputedStyle(el).direction)).toBe('rtl');
  expect(await option.evaluate(el => getComputedStyle(el).textAlign)).toBe('start');
  await option.click();
  await expect(page.getByText('تركيب', { exact: true })).toBeVisible();
});

import { addApprovedRevenue } from '../src/lib/utils/approved-revenue';

test('approved booking and subscription amounts use the Cairo review month', () => {
  const totals = { total: 0, byMonth: {} as Record<string, number> };
  addApprovedRevenue([{ amount: '125.50', created_at: '2026-01-10T10:00:00Z', reviewed_at: '2026-01-31T23:30:00Z' }], totals);
  addApprovedRevenue([{ amount: 300, created_at: '2026-02-04T10:00:00Z', reviewed_at: null }], totals);
  expect(totals).toEqual({ total: 425.5, byMonth: { '2026-02': 425.5 } });
});
