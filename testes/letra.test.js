'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
global.chaveBusca = require('../js/07-memoria.js').chaveBusca;
global.$ = () => ({}); /* o arquivo liga botões ao carregar */
Object.assign(global, require('../js/10-sugestoes.js'));
const l = require('../js/13-letra.js');
const r = (trackName, artistName, mais) => ({ trackName, artistName, plainLyrics: 'x', ...mais });

test('tira do título o que é do canal de karaokê', () => {
  assert.equal(l.letraLimpa('KARAOKÊ BOATE AZUL - BRUNO E MARRONE | COM LETRA'), 'BOATE AZUL BRUNO E MARRONE');
  assert.equal(l.letraLimpa('Karaokê Tom Original - Borbulhas de Amor - Fagner'), 'Borbulhas de Amor Fagner');
  assert.equal(l.letraLimpa('Queen - Bohemian Rhapsody (Karaoke With Lyrics)'), 'Queen Bohemian Rhapsody');
});

test('escolhe a letra que tem a música e o cantor no título', () => {
  const e = l.letraEscolhe('Garganta - Ana Carolina (Karaokê)', [r('Garganta', 'Outra Pessoa'), r('Problemas', 'Ana Carolina'), r('Garganta', 'Ana Carolina', { instrumental: true }), r('Garganta (Ao Vivo)', 'Ana Carolina')]);
  assert.equal(e.r.trackName, 'Garganta (Ao Vivo)'); assert.equal(e.certo, true);
});

test('sem cantor no título fica em dúvida; música diferente não serve', () => {
  assert.equal(l.letraEscolhe('Galopeira karaokê', [r('Galopeira', 'Donizeti')]).certo, false);
  assert.equal(l.letraEscolhe('Queen karaokê', [r('Queen', 'Queen'), r('Love', 'Queen')]), null);
  assert.equal(l.letraEscolhe('Garganta', [r('Garganta', 'X', { plainLyrics: null })]), null);
});
