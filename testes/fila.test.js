'use strict';
/* rodar: node --test testes/ */
const test = require('node:test');
const assert = require('node:assert/strict');
const f = require('../js/01-fila.js');

const sala = (...nomes) => { const F = f.filaNova(); nomes.forEach(n => f.filaPessoa(F, n, n)); return F; };
const add = (F, pid, ...tits) => tits.map(tit => f.filaAdd(F, pid, { tit }).id);
const ver = F => f.filaOrdem(F).map(m => m.tit).join(' ');

test('uma música só entra no meio de quem pôs várias', () => {
  const F = sala('A', 'B');
  add(F, 'A', 'A1', 'A2', 'A3', 'A4');
  assert.equal(f.filaAvancar(F).tit, 'A1');
  add(F, 'B', 'B1');
  assert.equal(ver(F), 'B1 A2 A3 A4');
});

test('três pessoas se revezam', () => {
  const F = sala('A', 'B', 'C');
  add(F, 'A', 'A1', 'A2', 'A3'); add(F, 'B', 'B1', 'B2'); add(F, 'C', 'C1');
  assert.equal(ver(F), 'A1 B1 C1 A2 B2 A3');
});

test('quem chega tarde não recupera as rodadas perdidas', () => {
  const F = sala('A', 'B');
  add(F, 'A', 'A1', 'A2', 'A3', 'A4', 'A5');
  f.filaAvancar(F); f.filaAvancar(F); f.filaAvancar(F);
  add(F, 'B', 'B1', 'B2', 'B3');
  assert.equal(ver(F), 'B1 A4 B2 A5 B3');
});

test('quem põe outra depois não canta duas seguidas com gente esperando', () => {
  const F = sala('A', 'B');
  add(F, 'A', 'A1'); add(F, 'B', 'B1', 'B2', 'B3'); add(F, 'A', 'A2');
  assert.equal(ver(F), 'A1 B1 A2 B2 B3');
});

test('tirar não deixa buraco; só o dono ou a TV tira', () => {
  const F = sala('A', 'B');
  const [, a2] = add(F, 'A', 'A1', 'A2', 'A3'); const [b1] = add(F, 'B', 'B1', 'B2');
  assert.equal(f.filaRemover(F, 'B', a2), false);
  assert.equal(f.filaRemover(F, 'A', a2), true);
  assert.equal(ver(F), 'A1 B1 A3 B2');
  assert.equal(f.filaRemover(F, null, b1), true);
  assert.equal(ver(F), 'A1 B2 A3');
});

test('subir troca só entre as próprias músicas', () => {
  const F = sala('A', 'B');
  const [a1, a2] = add(F, 'A', 'A1', 'A2'); add(F, 'B', 'B1');
  assert.equal(f.filaSubir(F, 'B', a2), false);
  assert.equal(f.filaSubir(F, 'A', a1), false);
  assert.equal(f.filaSubir(F, 'A', a2), true);
  assert.equal(ver(F), 'A2 B1 A1');
});

test('fila vazia e limite por pessoa', () => {
  const F = sala('A');
  assert.equal(f.filaAvancar(F), null);
  for (let i = 0; i < f.FILA_MAX; i++) assert.ok(f.filaAdd(F, 'A', { tit: 'x' }));
  assert.equal(f.filaAdd(F, 'A', { tit: 'x' }), null);
});

test('sorteio: ninguém canta duas seguidas enquanto outra pessoa espera', () => {
  let s = 7; const rnd = n => (s = (s * 1103515245 + 12345) % 2147483648) % n;
  for (let jogo = 0; jogo < 500; jogo++) {
    const F = sala('A', 'B', 'C', 'D');
    for (let i = 0; i < 80; i++) {
      const pid = 'ABCD'[rnd(4)], acao = rnd(10);
      if (acao < 5) f.filaAdd(F, pid, { tit: pid });
      else if (acao < 6 && F.musicas.length) f.filaRemover(F, null, F.musicas[rnd(F.musicas.length)].id);
      else {
        const antes = F.atual && F.atual.pid, outros = F.musicas.some(m => m.pid !== antes), m = f.filaAvancar(F);
        if (m && antes && outros) assert.notEqual(m.pid, antes, `jogo ${jogo}, passo ${i}`);
      }
    }
  }
});

test('links do YouTube', () => {
  const id = 'dQw4w9WgXcQ';
  for (const l of [`https://youtu.be/${id}?si=abc`, `https://www.youtube.com/watch?v=${id}&t=3`, `https://m.youtube.com/watch?app=desktop&v=${id}`,
    `https://music.youtube.com/watch?v=${id}`, `https://youtube.com/shorts/${id}`, `Olha essa: https://youtu.be/${id} muito boa`]) assert.equal(f.videoDoLink(l), id, l);
  for (const l of ['', 'evidências', 'https://www.youtube.com/playlist?list=PL123', 'https://youtu.be/curto']) assert.equal(f.videoDoLink(l), null, l);
});

test('nome posto na TV entra depois com o celular e mantém músicas e lugar', () => {
  const F = sala('A', 'tv');
  add(F, 'tv', 'T1', 'T2', 'T3'); add(F, 'A', 'A1', 'A2');
  assert.equal(f.filaAvancar(F).tit, 'T1');
  const antes = ver(F);
  f.filaAssume(F, 'tv', 'cel');
  assert.equal(ver(F), antes);
  assert.equal(F.atual.pid, 'cel');
  assert.equal(F.pessoas.tv, undefined);
  assert.equal(f.filaDe(F, 'cel').length, 2);
  assert.equal(f.filaRemover(F, 'cel', f.filaDe(F, 'cel')[0].id), true);
});

test('não respondeu: volta depois de quem falta na rodada; na segunda vez sai', () => {
  const F = sala('A', 'B', 'C');
  add(F, 'A', 'A1', 'A2'); add(F, 'B', 'B1', 'B2'); add(F, 'C', 'C1');
  f.filaAvancar(F);
  assert.equal(f.filaFaltou(F), true);
  assert.equal(ver(F), 'B1 C1 A1 B2 A2');
  f.filaAvancar(F); f.filaAvancar(F); assert.equal(f.filaAvancar(F).tit, 'A1');
  assert.equal(f.filaFaltou(F), false);
  assert.equal(ver(F), 'B2 A2');
});

test('não respondeu e ninguém falta na rodada: a próxima é de outra pessoa', () => {
  const F = sala('A', 'B');
  add(F, 'A', 'A1', 'A2'); add(F, 'B', 'B1');
  f.filaAvancar(F); f.filaAvancar(F);
  assert.equal(F.atual.tit, 'B1');
  f.filaFaltou(F);
  assert.equal(ver(F), 'A2 B1');
  const S = sala('A'); add(S, 'A', 'A1', 'A2'); f.filaAvancar(S); f.filaFaltou(S);
  assert.equal(ver(S), 'A1 A2'); /* sozinha: chama de novo a mesma */
});

test('dueto gasta só a vez de quem pôs, e o par pode sair', () => {
  const F = sala('A', 'B');
  const d = f.filaAdd(F, 'A', { tit: 'D', com: 'B' }); add(F, 'B', 'B1');
  assert.equal(ver(F), 'D B1');
  assert.ok(f.filaCanta(d, 'B') && f.filaCanta(d, 'A') && !f.filaCanta(null, 'A'));
  f.filaAssume(F, 'B', 'B2'); assert.equal(F.musicas[0].com, 'B2');
  assert.equal(f.filaSaiDueto(F, 'A', d.id), false);
  assert.equal(f.filaSaiDueto(F, 'B2', d.id), true);
  assert.equal(ver(F), 'D B1'); assert.equal(F.musicas[0].com, undefined);
});

test('cantar depois: vai para o fim da rodada, ou da seguinte, sem perder a música', () => {
  const F = sala('A', 'B', 'C');
  add(F, 'A', 'A1', 'A2'); add(F, 'B', 'B1', 'B2'); add(F, 'C', 'C1');
  f.filaAvancar(F); f.filaDevolve(F);
  assert.equal(ver(F), 'B1 C1 A1 B2 A2');
  assert.equal(f.filaDepois(F, 'B'), true); /* ainda na fila */
  assert.equal(ver(F), 'C1 A1 B1 A2 B2');
  f.filaAvancar(F); f.filaAvancar(F); f.filaDepois(F, 'B'); /* último da rodada */
  assert.equal(ver(F), 'A2 B1 B2');
  assert.equal(f.filaDepois(F, 'C'), false);
});

test('trocar a música mantém o lugar e o dueto; só a própria', () => {
  const F = sala('A', 'B');
  const m = f.filaAdd(F, 'A', { tit: 'A1', dur: 100, com: 'B' }); add(F, 'B', 'B1');
  assert.equal(f.filaTroca(F, 'B', m.id, { tit: 'X' }), false);
  assert.equal(f.filaTroca(F, 'A', m.id, { tit: 'X' }), true);
  assert.equal(ver(F), 'X B1'); assert.equal(m.com, 'B'); assert.equal(m.dur, undefined);
});

test('espera: resto da atual, as da frente e a troca de cantor', () => {
  assert.equal(f.filaEspera([{ dur: 100 }, {}, {}], 0, 60), 80);
  assert.equal(f.filaEspera([{ dur: 100 }, {}, {}], 2, -5), 20 + 120 + 260);
});
