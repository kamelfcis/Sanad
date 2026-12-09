import { expect, test } from '@playwright/test';
import { getYouTubeVideoId } from '../src/lib/youtube';

const endpoint = '/api/site-settings/explainer-video';
const videoId = 'M7lc1UVf-VE';

test('accepts YouTube video links and rejects non-video or deceptive URLs', () => {
  for (const url of [
    `https://www.youtube.com/watch?v=${videoId}&t=12`,
    `https://youtu.be/${videoId}?si=share`,
    `https://m.youtube.com/shorts/${videoId}`,
    `https://www.youtube.com/live/${videoId}`,
    `https://www.youtube-nocookie.com/embed/${videoId}`,
  ]) {
    expect(getYouTubeVideoId(url)).toBe(videoId);
  }

  for (const url of [
    `https://youtube.com.example.org/watch?v=${videoId}`,
    `https://www.youtube.com@evil.example/watch?v=${videoId}`,
    `http://youtu.be/${videoId}`,
    'https://www.youtube.com/playlist?list=PL123',
    'https://youtu.be/too-short',
    `https://youtu.be/${videoId}/another-path`,
  ]) {
    expect(getYouTubeVideoId(url)).toBeNull();
  }
});

test('anonymous visitors cannot update the video', async ({ request }) => {
  const response = await request.patch(endpoint, {
    data: { url: `https://youtu.be/${videoId}` },
  });
  expect(response.status()).toBe(401);
});

for (const path of ['/', '/auth/register-technician', '/auth/register-technician?as=contractor']) {
  test(`shows the configured player and fallback link on ${path}`, async ({ page }) => {
    await page.route(`**${endpoint}`, (route) => route.fulfill({ json: { videoId } }));
    await page.goto(path, { waitUntil: 'domcontentloaded' });

    const player = page.locator('iframe[src*="youtube-nocookie.com/embed/"]');
    await expect(player).toHaveAttribute('src', `https://www.youtube-nocookie.com/embed/${videoId}?playsinline=1`);
    await expect(player).toHaveAttribute('title', /سند/);
    await expect(player).toHaveAttribute('allowfullscreen', '');
    await expect(page.getByRole('link', { name: 'مشاهدة على يوتيوب' })).toHaveAttribute(
      'href',
      `https://www.youtube.com/watch?v=${videoId}`,
    );
  });
}

test('hides the player when the saved link is cleared', async ({ page }) => {
  await page.route(`**${endpoint}`, (route) => route.fulfill({ json: { videoId: null } }));
  const loaded = page.waitForResponse((response) => response.url().endsWith(endpoint));
  await page.goto('/auth/register-technician', { waitUntil: 'domcontentloaded' });
  await loaded;
  await expect(page.locator('iframe[src*="youtube-nocookie.com/embed/"]')).toHaveCount(0);
  await expect(page.getByText('الفيديو قريبًا')).toHaveCount(0);
});
