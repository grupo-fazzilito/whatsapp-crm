import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  agentFromTemplate,
  AGENT_TEMPLATES,
  draftToBody,
  parseKeywords,
  templatesFor,
  toDraft,
  type AgentFull,
} from './agents.ts';

test('templatesFor hides templates whose module or industry does not apply', () => {
  const keys = templatesFor('generic', {}).map((t) => t.key);
  assert.deepEqual(keys, ['support', 'router', 'blank']);
  const re = templatesFor('real_estate', { bookings: true, products: true }).map((t) => t.key);
  assert.ok(re.includes('real_estate') && re.includes('sales') && re.includes('receptionist'));
});

test('agentFromTemplate drops skills of disabled modules', () => {
  const sales = AGENT_TEMPLATES.find((t) => t.key === 'sales')!;
  assert.deepEqual(agentFromTemplate(sales, { products: true }).skills, ['faq', 'catalog', 'handover']);
});

test('parseKeywords trims, drops blanks and repeats', () => {
  assert.deepEqual(parseKeywords(' humano, asesor ,, humano '), ['humano', 'asesor']);
});

test('draftToBody nulls empty text and clears the unused handover target', () => {
  const a: AgentFull = {
    id: '1',
    name: ' Sofía ',
    description: '',
    avatar_url: null,
    persona: null,
    tone: 'friendly',
    instructions: '  ',
    language: 'auto',
    skills: ['faq'],
    greeting_message: 'Hola',
    after_hours_message: null,
    escalation_keywords: [],
    business_hours_only: false,
    crm_actions: null,
    model: null,
    enabled: true,
    transfer_agent_ids: ['gone', 'b'],
    training_context: null,
    handover_mode: 'team',
    handover_user_id: 'u1',
    handover_team_id: 't1',
  };
  const body = draftToBody(toDraft(a), ['b']);
  assert.equal(body.name, 'Sofía');
  assert.equal(body.description, null);
  assert.equal(body.instructions, null);
  assert.equal(body.crm_actions, true);
  assert.deepEqual(body.transfer_agent_ids, ['b']);
  assert.equal(body.handover_user_id, null);
  assert.equal(body.handover_team_id, 't1');
});
