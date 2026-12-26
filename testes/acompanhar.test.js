'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
global.$ = () => ({}); /* o arquivo liga botões ao carregar */
const { segueRitmo } = require('../js/14-acompanhar.js');

test('acompanhar: pula se está longe, muda a velocidade se está perto e para quando encosta', () => {
  assert.equal(segueRitmo(5, 1), 0); assert.equal(segueRitmo(-5, 1), 0);
  assert.equal(segueRitmo(1, 1), 0.75); assert.equal(segueRitmo(-1, 1), 1.25);
  assert.equal(segueRitmo(0.2, 1), 1); /* diferença que não se nota: não mexe */
  assert.equal(segueRitmo(0.2, 0.75), 0.75); /* já corrigindo: vai até encostar */
  assert.equal(segueRitmo(0.05, 0.75), 1); assert.equal(segueRitmo(-0.2, 0.75), 1); /* passou do ponto */
});
