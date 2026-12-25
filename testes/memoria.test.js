'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { chaveBusca, memCombina } = require('../js/07-memoria.js');

test('buscas iguais escritas de jeitos diferentes', () => {
  for (const q of ['Evidências', ' evidencias  karaokê', 'EVIDÊNCIAS!', 'karaoke evidencias']) assert.equal(chaveBusca(q), 'evidencias', q);
  assert.notEqual(chaveBusca('evidencias 2'), 'evidencias');
  assert.equal(chaveBusca('karaokê'), 'karaoke');
  assert.equal(chaveBusca('さくら'), 'さくら');
});

test('sugestões: todas as palavras, mais usadas primeiro', () => {
  const m = [{ tit: 'Boate Azul - Karaokê', n: 1, em: 1 }, { tit: 'Evidências (Chitãozinho)', n: 1, em: 2 }, { tit: 'Karaokê Boate Azul - Bruno', n: 3, em: 1 }];
  assert.deepEqual(memCombina(m, 'azul boa').map(x => x.n), [3, 1]);
  assert.deepEqual(memCombina(m, 'chitao evid').map(x => x.tit), ['Evidências (Chitãozinho)']);
  assert.deepEqual(memCombina(m, 'boate rosa'), []);
  assert.deepEqual(memCombina(m, ' '), []);
});
