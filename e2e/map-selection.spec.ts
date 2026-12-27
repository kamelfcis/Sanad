import { test, expect } from '@playwright/test';

const technicians = [
  { id: 'a', full_name: 'أحمد', specialty_label: 'سباكة', location_lat: 30.02, location_lng: 31.44, distance_km: 2, is_available: true },
  { id: 'b', full_name: 'محمد', specialty_label: 'كهرباء', location_lat: 30.04, location_lng: 31.46, distance_km: 4, is_available: true },
];

for (const viewport of [{ width: 1280, height: 850 }, { width: 390, height: 844 }]) {
  test(`map selection at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.route('**/api/technicians/browse*', route => route.fulfill({ json: { technicians, total: 2, page: 1, limit: 100 } }));
    await page.route('**/*.tile.openstreetmap.org/**', route => route.abort());
    await page.goto('/services/map?lat=30.0033&lng=31.4498');
    await expect(page.getByText('2 مزود خدمة نشط', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: /محمد/ }).click();
    await expect(page.getByRole('button', { name: /محمد/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.leaflet-popup')).toContainText('محمد');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  });
}
