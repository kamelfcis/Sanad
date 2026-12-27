import { expect, test } from '@playwright/test';
import { technicianRegisterSchema } from '../src/lib/validations/technician-registration';
import { browseTechniciansQuerySchema } from '../src/lib/validations/technicians';

test('technician registration accepts multiple governorates and contractors omit price and hours', () => {
  const base = {
    fullName: 'أحمد محمد', phone: '01126296796', password: 'password123', nationalId: '12345678901234',
    providerRole: 'technician', categoryId: '123e4567-e89b-42d3-a456-426614174000',
    serviceIds: ['123e4567-e89b-42d3-a456-426614174001'], specialty: '', yearsExperience: 2,
    governorate: 'القاهرة', serviceGovernorates: ['القاهرة', 'الجيزة'],
    area: 'المعادي', startingPrice: 100, workingHours: 'صباحًا', bio: 'فني متخصص في تركيب وصيانة الأجهزة المنزلية',
  };
  expect(technicianRegisterSchema.safeParse(base).success).toBe(true);
  expect(technicianRegisterSchema.safeParse({ ...base, serviceGovernorates: ['غير معروفة'] }).success).toBe(false);
  const contractor = { ...base, providerRole: 'contractor', contractorKind: 'specialist', capacityTier: 'low',
    teamSize: 5, area: '', startingPrice: 0, workingHours: '' };
  expect(technicianRegisterSchema.safeParse(contractor).success).toBe(true);
  expect(browseTechniciansQuerySchema.safeParse({ radiusKm: 10 }).success).toBe(false);
  expect(browseTechniciansQuerySchema.safeParse({ radiusKm: 10, lat: 30, lng: 31 }).success).toBe(true);
});

test('governorates API and water filter catalog are available', async ({ request }) => {
  const response = await request.get('/api/governorates');
  expect(response.ok()).toBeTruthy();
  const governorates = await response.json();
  expect(governorates.map((item: { name: string }) => item.name)).toContain('الجيزة');
  const catalog = await (await request.get('/api/services/registration-catalog')).json();
  expect(catalog.find((item: { slug: string }) => item.slug === 'water-filter')?.services.length).toBeGreaterThan(0);
});

test('technician can check two governorates and select water filters', async ({ page }) => {
  await page.goto('/auth/register-technician');
  await page.getByRole('checkbox', { name: 'القاهرة', exact: true }).check();
  await page.getByRole('checkbox', { name: 'الجيزة', exact: true }).check();
  await expect(page.getByRole('checkbox', { name: 'القاهرة', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'الجيزة', exact: true })).toBeChecked();
  await page.locator('#registration-category').click();
  await page.getByRole('option', { name: 'فلتر مياه' }).click();
  await expect(page.getByText('تركيب وصيانة فلاتر المياه', { exact: true })).toBeVisible();
});

test('contractor form omits price, neighborhood and hours', async ({ page }) => {
  await page.goto('/auth/register-technician?as=contractor');
  await expect(page.getByText('المحافظات اللي بتدور على شغل فيها')).toBeVisible();
  await page.getByRole('checkbox', { name: 'القاهرة', exact: true }).check();
  await page.getByRole('checkbox', { name: 'الجيزة', exact: true }).check();
  await expect(page.getByRole('checkbox', { name: 'الجيزة', exact: true })).toBeChecked();
  await expect(page.locator('#startingPrice')).toHaveCount(0);
  await expect(page.locator('#area')).toHaveCount(0);
  await expect(page.locator('#workingHours')).toHaveCount(0);
});

test('distance filter sends location and kilometres to search', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 30.04, longitude: 31.23 });
  await page.route('**/api/technicians/browse*', route => route.fulfill({ json: { technicians: [], total: 0, page: 1, limit: 24 } }));
  await page.goto('/services');
  const request = page.waitForRequest(req => req.url().includes('radiusKm=10') && req.url().includes('lat=30.04'));
  await page.locator('#radius-filter').selectOption('10');
  await request;
});

test('home navigation links to joining Sanad', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'انضم لسند' })).toHaveAttribute('href', '/auth/role-selection');
});

import { transformBrowseTechnician } from '../src/lib/technicians/browse';

test('distance uses the closest selected work governorate and marks it approximate', () => {
  const result = transformBrowseTechnician({
    id: 'tech', governorate: 'القاهرة', service_governorates: ['القاهرة', 'الجيزة'],
    area: null, starting_price: null, is_available: true, verification_status: 'verified',
    average_rating: 0, completed_jobs: 0, profile_photo_url: null, skills: [],
    profile: { full_name: 'أحمد', avatar_url: null, phone: null },
  }, { userLocation: { lat: 30.0131, lng: 31.2089 } });
  expect(result?.distance_km).toBe(0);
  expect(result?.location_is_estimated).toBe(true);
});

test('registration displays active dashboard categories even without services', async ({ page }) => {
  await page.route('**/api/services/registration-catalog', route => route.fulfill({ json: [
    { id: '123e4567-e89b-42d3-a456-426614174000', slug: 'new-category', name_ar: 'تصنيف جديد', name_en: 'New', icon: null, icon_type: null, services: [] },
  ] }));
  await page.goto('/auth/register-technician');
  await page.locator('#registration-category').click();
  await page.getByRole('option', { name: 'تصنيف جديد' }).click();
  await expect(page.getByText('لا توجد خدمات مفعلة لهذا التصنيف حاليًا.')).toBeVisible();
  await expect(page.locator('#registration-category')).toContainText('تصنيف جديد');
});
