// Runs only with an explicitly configured QA admin on the Sanad production domain.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright';

const { SANAD_QA_ADMIN_EMAIL: email, SANAD_QA_ADMIN_PASSWORD: password } = process.env;
if (!email || !password) throw new Error('Configure SANAD_QA_ADMIN_EMAIL and SANAD_QA_ADMIN_PASSWORD for the QA admin.');
const baseURL = 'https://sanad-five-zeta.vercel.app';
const run = 'qa-catalog-' + randomUUID();
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ baseURL, locale: 'ar-EG' });
  const page = await context.newPage();
  await page.goto('/auth/login');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL(url => url.origin === baseURL && url.pathname.startsWith('/admin'));
  async function api(path, method = 'GET', data) {
    const response = await context.request.fetch(path, { method, data, headers: { Origin: baseURL } });
    assert.ok(response.ok(), method + ' ' + path + ' returned ' + response.status());
    return response.json();
  }
  const catalog = () => api('/api/services/registration-catalog');
  async function search(kind, term) {
    return (await api('/api/admin/' + kind + '?search=' + encodeURIComponent(term)))[kind];
  }
  const created = new Map();
  async function add(kind, values) {
    const row = await api('/api/admin/' + kind, 'POST', values);
    assert.equal(row.slug, values.slug);
    created.set(kind, row.id);
    return row;
  }
  async function deactivate(kind) {
    const id = created.get(kind);
    if (!id) return;
    await api('/api/admin/' + kind + '/' + id, 'DELETE');
    created.delete(kind);
  }
  const categorySlug = run + '-category', serviceSlug = run + '-service';
  try {
    const category = await add('categories', { slug: categorySlug, name_en: run, name_ar: 'اختبار مؤقت ' + run });
    assert.ok((await catalog()).some(c => c.id === category.id));
    const service = await add('services', { category_id: category.id, slug: serviceSlug, name_en: run, name_ar: 'خدمة اختبار ' + run });
    assert.ok((await catalog()).find(c => c.id === category.id).services.some(s => s.id === service.id));
    for (const [kind, slug, id] of [['categories',categorySlug,category.id], ['services',serviceSlug,service.id]]) {
      assert.deepEqual((await search(kind, slug)).map(r => r.id), [id]);
      const name = 'تحديث ' + slug;
      await api('/api/admin/' + kind + '/' + id, 'PATCH', { name_ar: name });
      assert.equal((await search(kind, name)).find(r => r.id === id)?.name_ar, name);
    }
    const group = (await catalog()).find(c => c.id === category.id);
    assert.equal(group.name_ar, 'تحديث ' + categorySlug);
    assert.equal(group.services.find(s => s.id === service.id)?.name_ar, 'تحديث ' + serviceSlug);
    await page.goto('/services');
    await page.getByRole('button', { name: group.name_ar, exact: true }).click();
    await page.locator('#catalog-service').selectOption(service.id);
    await deactivate('services');
    assert.equal((await catalog()).find(c => c.id === category.id).services.length, 0);
    await deactivate('categories');
    assert.ok(!(await catalog()).some(c => c.id === category.id));
    assert.equal((await search('services', serviceSlug))[0]?.is_active, false);
    assert.equal((await search('categories', categorySlug))[0]?.is_active, false);
    console.log('PASS production category and service create, search, update, browse and deactivate');
  } finally {
    // Recover the ID if the database committed a create before the HTTP response was interrupted.
    for (const [kind, slug] of [['services',serviceSlug], ['categories',categorySlug]]) {
      const owned = (await search(kind, slug)).find(row => row.slug === slug && row.is_active);
      if (owned) created.set(kind, owned.id);
      await deactivate(kind);
    }
  }
} finally {
  await browser.close();
}
