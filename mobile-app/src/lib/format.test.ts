/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { initials, replyWindow } from './format.ts';

const HOUR = 3_600_000;
const now = Date.parse('2026-12-01T12:00:00Z');
const ago = (ms: number) => new Date(now - ms).toISOString();

test('channels without a reply window never block', () => {
  assert.deepEqual(replyWindow('telegram', null, now), { applies: false, expired: false, label: '' });
  assert.equal(replyWindow('webchat', ago(100 * HOUR), now).expired, false);
  assert.equal(replyWindow(null, null, now).applies, false);
});

test('WhatsApp: 24 h after the last customer message', () => {
  assert.deepEqual(replyWindow('whatsapp', ago(2 * HOUR), now), {
    applies: true,
    expired: false,
    label: 'Quedan 22 h',
  });
  assert.equal(replyWindow('whatsapp', ago(23.75 * HOUR), now).label, 'Quedan 15 min');
  assert.equal(replyWindow('whatsapp', ago(25 * HOUR), now).expired, true);
  assert.equal(replyWindow('whatsapp', null, now).expired, true);
});

test('TikTok has 48 h', () => {
  assert.equal(replyWindow('tiktok', ago(30 * HOUR), now).expired, false);
  assert.equal(replyWindow('tiktok', ago(49 * HOUR), now).expired, true);
});

test('initials', () => {
  assert.equal(initials('María José Pérez'), 'MJ');
  assert.equal(initials('ana'), 'A');
  assert.equal(initials(''), '?');
  assert.equal(initials(null), '?');
});

test('money: soles first', async () => {
  const { money } = await import('./labels.ts');
  assert.equal(money(12.5, 'PEN'), 'S/ 12.50');
  assert.equal(money(3, null), 'S/ 3.00');
  assert.equal(money(10, 'USD'), 'US$ 10.00');
});
