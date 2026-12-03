const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFileSync } = require('node:fs');
require('tsx/cjs');
const { createClient } = require('@supabase/supabase-js');
const { NextRequest } = require('next/server');

// Exercise the route handlers and Supabase query builder without touching customer data.
function fixture() {
  const tables = { profiles: [{ id: 'admin', role: 'admin' }], service_categories: [], services: [], audit_logs: [], technician_profiles: [], technician_skills: [] };
  const client = createClient('https://catalog.invalid', 'test', { global: { fetch: async (url, options) => {
    const { pathname, searchParams } = new URL(url);
    const name = pathname.split('/').pop();
    const table = tables[name];
    let rows = table.slice();
    for (const [key, filter] of searchParams) {
      if (key === 'or') {
        const search = filter.match(/name_ar\.ilike\.%([^%]*)%/)[1].toLowerCase();
        rows = rows.filter(row => [row.name_ar, row.name_en, row.slug].some(value => value?.toLowerCase().includes(search)));
      } else if (key === 'service_categories.is_active') {
        rows = rows.filter(row => tables.service_categories.some(c => c.id === row.category_id && c.is_active));
      } else if (key === 'services.is_active') {
        rows = rows.map(c => ({ ...c, services: tables.services.filter(s => s.category_id === c.id && s.is_active) }));
      } else if (filter.startsWith('eq.')) {
        rows = rows.filter(row => String(row[key]) === filter.slice(3));
      } else if (filter.startsWith('in.(')) {
        rows = rows.filter(row => filter.slice(4, -1).split(',').includes(row[key]));
      }
    }
    if (options.method === 'POST') {
      rows = [].concat(JSON.parse(options.body)).map(body => ({ id: randomUUID(), ...body }));
      table.push(...rows);
    }
    if (options.method === 'PATCH') rows.forEach(row => Object.assign(row, JSON.parse(options.body)));
    const single = new Headers(options.headers).get('accept')?.includes('vnd.pgrst.object');
    return Response.json(single ? rows[0] ?? null : rows);
  } } });
  client.auth.getUser = async () => ({ data: { user: { id: 'admin' } } });
  return { client, tables };
}

const db = fixture();
const server = require.resolve('../src/lib/supabase/server.ts');
require.cache[server] = { id: server, loaded: true, exports: { createServerSupabaseClient: async () => db.client } };
const catalog = require('../src/app/api/services/registration-catalog/route.ts');
const { validateTechnicianServices, upsertTechnicianRegistration } = require('../src/lib/technician/register-profile.ts');
const { technicianRegisterSchema, technicianCompleteSchema } = require('../src/lib/validations/technician-registration.ts');
const { EGYPT_GOVERNORATES } = require('../src/lib/constants/technician-registration.ts');

function request(method, body) {
  return new NextRequest('http://localhost/api/test', { method, ...(body && { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }) });
}

test('admin catalog CRUD, technician discovery, validation and selected skill persistence', async () => {
  const categories = require('../src/app/api/admin/categories/route.ts');
  const category = require('../src/app/api/admin/categories/[id]/route.ts');
  const services = require('../src/app/api/admin/services/route.ts');
  const service = require('../src/app/api/admin/services/[id]/route.ts');
  const create = async (route, body) => {
    const response = await route.POST(request('POST', body));
    assert.equal(response.status, 201);
    return response.json();
  };
  const base = { name_ar: 'دهانات', name_en: 'Painting', slug: 'painting' };
  const icon = 'https://example.com/storage/v1/object/public/category-icons/uploaded-picture.png';
  const paint = await create(categories, { ...base, icon, icon_type: 'upload' });
  const other = await create(categories, { ...base, slug: 'carpentry' });
  const emptyCatalog = await (await catalog.GET()).json();
  assert.deepEqual(emptyCatalog.find(c => c.id === paint.id).services, []);
  const wall = await create(services, { ...base, category_id: paint.id, slug: 'walls' });
  const door = await create(services, { ...base, category_id: paint.id, slug: 'doors' });
  const wood = await create(services, { ...base, category_id: other.id, slug: 'wood' });
  for (const [route, key, term, expected] of [[categories, 'categories', 'carpentry', other.id], [services, 'services', 'doors', door.id]]) {
    const res = await route.GET(new NextRequest('http://localhost/api/test?search=' + term));
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json())[key].map(row => row.id), [expected]);
  }
  const params = id => ({ params: Promise.resolve({ id }) });
  for (const [route, id, body] of [[category, paint.id, { name_ar: 'ألوان' }], [service, wall.id, { price: 0 }]]) {
    const response = await route.PATCH(request('PATCH', body), params(id));
    assert.equal(response.status, 200);
    const saved = await response.json();
    for (const [field, value] of Object.entries(body)) assert.equal(saved[field], value);
  }
  assert.equal((await catalog.GET()).status, 200);
  const available = await (await catalog.GET()).json();
  assert.deepEqual(available.find(c => c.id === paint.id).services.map(s => s.id), [wall.id, door.id]);
  const selected = [door.id, wall.id];
  const profile = { fullName: 'Test User', phone: '01112345678', password: 'test12345678', nationalId: '12345678912345', providerRole: 'technician', categoryId: paint.id, serviceIds: selected, yearsExperience: 2, governorate: EGYPT_GOVERNORATES[0], area: 'District', startingPrice: 100, workingHours: '9-5', bio: 'An experienced technician for painting projects.' };
  for (const schema of [technicianRegisterSchema, technicianCompleteSchema]) {
    assert.ok(schema.safeParse(profile).success);
    assert.ok(schema.safeParse({ ...profile, providerRole: 'contractor', contractorKind: 'specialist', capacityTier: 'low', teamSize: 5 }).success);
    assert.equal(schema.safeParse({ ...profile, serviceIds: [] }).success, false);
    assert.equal(schema.safeParse({ ...profile, serviceIds: [door.id, door.id] }).success, false);
  }
  assert.equal(await validateTechnicianServices(db.client, paint.id, selected), null);
  assert.equal((await validateTechnicianServices(db.client, paint.id, [wood.id])).status, 400);
  assert.deepEqual(await upsertTechnicianRegistration(db.client, 'tech', 'tech@example.test', profile, 'photo', 'front', 'back', { notifyAdmin: false }), {});
  assert.deepEqual(db.tables.technician_skills.map(s => s.service_id), selected);
  for (const [route, id, table] of [[service, door.id, 'services'], [category, other.id, 'service_categories']]) {
    assert.equal((await route.DELETE(request('DELETE'), params(id))).status, 200);
    assert.equal(db.tables[table].find(row => row.id === id).is_active, false);
    assert.equal((await route.DELETE(request('DELETE'), params(randomUUID()))).status, 404);
  }
  assert.equal((await validateTechnicianServices(db.client, paint.id, selected)).status, 400);
  assert.equal((await validateTechnicianServices(db.client, other.id, [wood.id])).status, 400);
  const remaining = await (await catalog.GET()).json();
  assert.deepEqual(remaining.map(c => c.id), [paint.id]);
  assert.deepEqual(remaining[0].services.map(s => s.id), [wall.id]);
  assert.deepEqual(new Set(db.tables.audit_logs.map(l => l.action)), new Set(['category_create', 'service_create', 'category_update', 'service_update', 'category_delete', 'service_delete']));
});

test('both dictionaries resolve catalog form, filter, view and notification labels', () => {
  const sources = ['src/app/admin/categories/page.tsx', 'src/app/admin/services/page.tsx', 'src/components/admin/admin-list-chrome.tsx'];
  for (const locale of ['ar', 'en']) {
    const dictionary = require('../src/locales/' + locale + '/admin.json');
    for (const path of sources) {
      for (const [, key] of readFileSync(path, 'utf8').matchAll(/['"]((?:services|categories|common)\.[\w.]+)['"]/g)) {
        const label = key.split('.').reduce((current, part) => current?.[part], dictionary);
        assert.ok(typeof label === 'string' && label.trim(), locale + ' missing ' + key);
      }
    }
  }
});
