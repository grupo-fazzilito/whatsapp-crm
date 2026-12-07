import assert from 'node:assert/strict';
import { test } from 'node:test';

import { homeScreen, menuItems, NAV, sectionTabs, type NavContext } from './nav.ts';

const modules = { staff: false, services: true, bookings: true, products: true, orders: true, triage: false };
const ctx = (sections: string[] | null, role: 'agent' | 'admin' = 'agent'): NavContext => ({
  modules,
  industry: 'generic',
  can: (min) => min === 'agent' || role === 'admin',
  sections,
});
const menu = (c: NavContext) => NAV.flatMap((g) => menuItems(g, c)).map((i) => i.screen);

test('null sections (owners, admins, agents with «Todo») see every entry', () => {
  const all = menu(ctx(null));
  for (const s of ['dashboard', 'index', 'contacts', 'orders', 'store', 'agents', 'channels', 'reports'])
    assert.ok(all.includes(s), s);
});

test('an agent only sees the entries of their sections', () => {
  const c = ctx(['inbox', 'orders']);
  assert.deepEqual(menu(c), ['index', 'orders', 'store', 'waitlist']);
  assert.equal(homeScreen(c), 'index');
  // Section tabs follow the same rule (no Flujos/Comentarios without Automatizaciones).
  assert.deepEqual(sectionTabs('automations', c), []);
});

test('the store opens with Catalog too, as on the web', () => {
  assert.ok(menu(ctx(['catalog'])).includes('store'));
});

test('without the Inbox the app opens on the first open section, else Ajustes', () => {
  assert.equal(homeScreen(ctx(['contacts', 'tasks'])), 'contacts');
  assert.equal(homeScreen(ctx(['templates'])), 'settings');
});
