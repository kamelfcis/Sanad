import { expect, test } from '@playwright/test';
import { supplierSchema } from '../src/lib/supplies/schema';
import { SUPPLY_CATEGORIES } from '../src/lib/supplies/catalog';

const supplier = {
  id: 'supplier-1', name: 'مورد الأسمنت', phone: '01126296796', address: 'القاهرة',
  categories: ['cement'], lat: 30.04, lng: 31.23, is_active: true,
};

test('supplier validation rejects unknown categories and invalid coordinates', () => {
  expect(supplierSchema.safeParse(supplier).success).toBe(true);
  expect(supplierSchema.safeParse({ ...supplier, categories: ['unknown'] }).success).toBe(false);
  expect(supplierSchema.safeParse({ ...supplier, lat: 100 }).success).toBe(false);
  expect(supplierSchema.safeParse({ ...supplier, phone: 'bad' }).success).toBe(false);
  expect(new Set(SUPPLY_CATEGORIES.map(item => item.id)).size).toBe(SUPPLY_CATEGORIES.length);
});

test('home links to supply categories and nearby search', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'ابحث على الخريطة' })).toHaveAttribute('href', '/nearby');
  await expect(page.getByRole('link', { name: 'أسمنت', exact: true })).toHaveAttribute('href', '/supplies?category=cement');
});

test('supplier category deep link, map and phone work on mobile', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 30.04, longitude: 31.23 });
  await page.route('**/api/suppliers*', route => route.fulfill({ json: [supplier] }));
  await page.route('**/api/technicians/browse*', route => route.fulfill({ json: { technicians: [], total: 0, page: 1, limit: 100 } }));
  await page.route('**/*.tile.openstreetmap.org/**', route => route.abort());
  const request = page.waitForRequest(req => req.url().includes('/api/suppliers?category=cement'));
  await page.goto('/supplies?category=cement');
  await request;
  await expect(page.getByRole('button', { name: 'أسمنت', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: supplier.name })).toBeVisible();
  await expect(page.getByText('0.0 كم من موقعك')).toBeVisible();
  await expect(page.getByRole('link', { name: 'اتصل الآن' })).toHaveAttribute('href', 'tel:+201126296796');
  await expect(page.locator('.leaflet-container')).toBeVisible();
  await page.getByRole('button', { name: 'صنايعي', exact: true }).click();
  await expect(page.getByLabel('التخصص')).toBeVisible();
});

test('supplier administration requires authentication', async ({ request }) => {
  const response = await request.post('/api/admin/suppliers', { data: supplier });
  expect([401, 403]).toContain(response.status());
});
