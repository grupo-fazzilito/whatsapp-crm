import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cleanReasons, lostReasons, needsDetails, pipelineStats, stageProbability } from './pipeline-utils.ts';

test('stage probability goes 0.1 → 0.9 and the last stage is 1', () => {
  assert.equal(stageProbability(0, 1), 1);
  assert.equal(stageProbability(0, 5), 0.1);
  assert.ok(Math.abs(stageProbability(3, 5) - 0.9) < 1e-9);
  assert.equal(stageProbability(4, 5), 1);
});

test('pipeline stats match the web tiles', () => {
  const now = new Date(2026, 11, 15);
  const s = pipelineStats(
    [
      { stage_id: 'a', status: 'open', value: 100, created_at: '2026-12-01T00:00:00Z' },
      { stage_id: 'b', status: 'won', value: 300, won_at: '2026-12-02T12:00:00', created_at: '2026-11-01T00:00:00Z' },
      { stage_id: 'a', status: 'lost', value: 50, lost_at: '2026-11-20T12:00:00', created_at: '2026-11-01T00:00:00Z' },
    ],
    ['a', 'b'],
    now,
  );
  assert.equal(s.totalDeals, 2);
  assert.equal(s.pipelineValue, 400);
  assert.equal(s.avgDeal, 200);
  assert.ok(Math.abs(s.weighted - 10) < 1e-9);
  assert.equal(s.wonMonth, 1);
  assert.equal(s.lostMonth, 0);
});

test('lost reasons: workspace list, defaults, cleaning, «Otro» needs details', () => {
  assert.deepEqual(lostReasons({ crm: { lost_reasons: ['Caro'] } }), ['Caro']);
  assert.equal(lostReasons(null).length, 5);
  assert.deepEqual(cleanReasons([' Precio ', 'precio', '', 'Otro']), ['Precio', 'Otro']);
  assert.ok(needsDetails('Otro') && needsDetails('others') && !needsDetails('Precio'));
});
