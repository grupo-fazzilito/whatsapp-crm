import assert from 'node:assert/strict';
import { test } from 'node:test';

import { draftVariableKeys, slugifyName, validateDraft, type TemplateDraft } from './template-model.ts';

const base: TemplateDraft = {
  name: 'confirmacion',
  category: 'Utility',
  language: 'es_PE',
  header: { type: 'none' },
  body: 'Hola {{nombre_cliente}}, tu pedido está listo para recoger.',
  footer: '',
  buttons: [],
  variables: [{ key: 'nombre_cliente', label: 'Nombre', example: 'María', source: 'contact.name' }],
};

test('slugifyName makes a Meta-safe name', () => {
  assert.equal(slugifyName('Confirmación de pedido!'), 'confirmacion_de_pedido');
});

test('validateDraft accepts a valid draft and flags edge variables and missing examples', () => {
  assert.deepEqual(validateDraft(base), []);
  const codes = validateDraft({
    ...base,
    body: '{{nombre_cliente}} hola',
    variables: [{ ...base.variables[0], example: '' }],
  }).map((i) => i.code);
  assert.ok(codes.includes('variable_at_edge'));
  assert.ok(codes.includes('example_required'));
});

test('draftVariableKeys lists header keys first', () => {
  assert.deepEqual(draftVariableKeys({ header: { type: 'text', text: 'Pedido {{numero}}' }, body: base.body }), [
    'numero',
    'nombre_cliente',
  ]);
});
