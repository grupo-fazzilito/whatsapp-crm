/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { kpiIds, moveWidget, widgetAvailable } from './dashboard.ts';

const agent = { isAdmin: false, modules: { orders: true }, industry: 'store' };

test('admin-only, module and industry widgets follow the web rules', () => {
  assert.equal(widgetAvailable('tokens', agent), false);
  assert.equal(widgetAvailable('tokens', { ...agent, isAdmin: true }), true);
  assert.equal(widgetAvailable('orders_today', agent), true);
  assert.equal(widgetAvailable('bookings_today', agent), false);
  assert.equal(widgetAvailable('hot_leads', agent), false);
  assert.equal(widgetAvailable('hot_leads', { ...agent, industry: 'real_estate' }), true);
});

test('only KPI widgets go to the widgets endpoint, sorted', () => {
  assert.deepEqual(kpiIds(['activity', 'unanswered', 'tokens', 'ai_today']), ['ai_today', 'unanswered']);
});

test('moving a widget swaps it with its neighbour and stops at the ends', () => {
  assert.deepEqual(moveWidget(['tokens', 'activity', 'unanswered'], 'activity', -1), [
    'activity',
    'tokens',
    'unanswered',
  ]);
  assert.deepEqual(moveWidget(['tokens', 'activity'], 'tokens', -1), ['tokens', 'activity']);
  assert.deepEqual(moveWidget(['tokens', 'activity'], 'activity', 1), ['tokens', 'activity']);
});
