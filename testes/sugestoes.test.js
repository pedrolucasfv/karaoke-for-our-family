'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
global.chaveBusca = require('../js/07-memoria.js').chaveBusca;
global.$ = () => ({}); /* o arquivo liga um botão ao carregar */
const s = require('../js/10-sugestoes.js');

test('título do vídeo vira nome de música e cantor', () => {
  assert.equal(s.sugLimpa('KARAOKÊ - Ana Carolina - Garganta (Ao Vivo) | HD'), 'Ana Carolina Garganta');
  assert.equal(s.sugLimpa('Videogame - Letrado'), 'Videogame Letrado');
  assert.equal(s.sugNome('Garganta (Ao Vivo) [2001]'), 'Garganta');
  assert.equal(s.sugNome('Love Me Do - Remastered 2009'), 'Love Me Do');
});

test('o cantor escolhido precisa aparecer no título', () => {
  const r = (artistId, artistName, trackName) => ({ artistId, artistName, trackName });
  assert.equal(s.sugEscolhe('Não Quero Dinheiro - Tim Maia', [r(1, 'Ivete Sangalo', 'Não Quero Dinheiro'), r(2, 'Tim Maia', 'Não Quero Dinheiro (Ao Vivo)')]).artistId, 2);
  assert.equal(s.sugEscolhe('Bohemian Rhapsody karaokê', [r(3, 'Karaoke Hits', 'Bohemian Rhapsody'), r(4, 'Queen', 'Bohemian Rhapsody')]).artistId, 4);
  assert.equal(s.sugEscolhe('Parabéns da vovó', [r(5, 'Alguém', 'Outra')]), null);
});

test('mistura os cantores e tira o repetido e o já cantado', () => {
  const c = [{ nome: 'Queen', musicas: ['Bohemian Rhapsody', 'We Will Rock You', 'Radio Ga Ga'] }, { nome: 'Tim', musicas: ['Gostava Tanto de Você', 'We will rock you', 'Azul da Cor / Você'] }];
  assert.deepEqual(s.sugMistura(c, ['Queen - Bohemian Rhapsody']).map(x => x.nome), ['We Will Rock You', 'Gostava Tanto de Você', 'Radio Ga Ga']);
  assert.deepEqual(s.sugMistura([], []), []);
});

test('nomes enquanto digita: palavra pela metade, sem karaokê e sem repetir', () => {
  const r = (trackName, artistName) => ({ trackName, artistName });
  const res = [r('Evidências (Ao Vivo)', 'Chitãozinho & Xororó'), r('Evidências', 'Chitãozinho & Xororó'), r('Evidências (Karaokê)', 'Banda X'), r('Evidências', 'Ana Castela'), r('Outra', 'Alguém')];
  assert.deepEqual(s.nomesEscolhe('evid', res), [{ nome: 'Evidências', cantor: 'Chitãozinho & Xororó' }, { nome: 'Evidências', cantor: 'Ana Castela' }]);
  assert.equal(s.nomesEscolhe('evid chit', res).length, 1); assert.deepEqual(s.nomesEscolhe('dencias', res), []);
});

test('nomes: no máximo 2 cantores da mesma música', () => {
  const r = c => ({ trackName: 'Chalana', artistName: c });
  assert.equal(s.nomesEscolhe('chal', [r('Almir Sater'), r('Sérgio Reis'), r('Michel Teló'), { trackName: 'Chalé', artistName: 'X' }]).length, 3);
});

test('mesma música em outra versão', () => {
  const sim = [['Evidências - Chitãozinho & Xororó (Karaokê)', 'KARAOKÊ Evidências Chitãozinho e Xororó com letra'], ['Bohemian Rhapsody karaoke', 'Queen – Bohemian Rhapsody (Official Video)'], ['Boate Azul - Bruno e Marrone', 'Bruno & Marrone - Boate Azul | Playback']];
  const nao = [['É o Amor - Zezé di Camargo e Luciano', 'Dou a Vida por um Beijo - Zezé di Camargo e Luciano'], ['Ana Carolina - Garganta', 'Ana Carolina - Problemas'], ['Karaokê', 'Karaokê'], ['Queen - Love', 'Queen - Crazy Little Thing Called Love']];
  for (const [a, b] of sim) assert.ok(s.mesmaMusica(a, b) && s.mesmaMusica(b, a), a);
  for (const [a, b] of nao) assert.ok(!s.mesmaMusica(a, b), a);
});
