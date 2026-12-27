import { expect, test } from '@playwright/test';

test('visitors can enlarge a technician profile photo from nearby results', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 30.04, longitude: 31.23 });
  const photo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
  await page.route('**/api/suppliers*', route => route.fulfill({ json: [] }));
  await page.route('**/api/technicians/browse*', route => route.fulfill({ json: {
    technicians: [{ id: 'tech-1', full_name: 'أحمد', avatar_url: photo, specialty_label: 'كهرباء',
      provider_role: 'technician', location_lat: 30.04, location_lng: 31.23 }],
    total: 1, page: 1, limit: 100,
  } }));
  await page.route('**/*.tile.openstreetmap.org/**', route => route.abort());
  await page.goto('/nearby');
  await page.getByRole('button', { name: 'عرض صورة أحمد' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('img', { name: 'صورة أحمد' })).toHaveAttribute('src', photo);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});
