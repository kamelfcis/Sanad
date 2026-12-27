import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  testMatch: ['contact-registration-updates.spec.ts', 'suppliers-nearby.spec.ts', 'technician-public-photo.spec.ts', 'governorates-registration.spec.ts'],
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:3987',
    locale: 'ar-EG',
    launchOptions: process.env.PLAYWRIGHT_CHROME_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROME_PATH } : {},
  },
  webServer: {
    command: 'node node_modules/next/dist/bin/next dev -p 3987',
    url: 'http://127.0.0.1:3987',
    reuseExistingServer: false,
    timeout: 120000,
  },
});




