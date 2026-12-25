'use strict';
/* FILA: motor puro, sem tela nem rede. Quem pode cantar agora e em que ordem. */
/* A fila anda em rodadas: em cada rodada cada pessoa canta uma vez.
   - Quem põe várias músicas ocupa uma vaga em cada rodada seguinte.
   - Quem chega depois entra na rodada que está acontecendo, no fim dela, e não "recupera" as rodadas que perdeu.
   A ordem nunca fica guardada: é sempre calculada (filaOrdem), então tirar ou mover uma música não deixa buraco. */
const FILA_MAX = 30; /* músicas esperando por pessoa */

function filaNova() { return { rodada: 1, seq: 0, pessoas: {}, musicas: [], atual: null }; }

/* ult = última rodada em que a pessoa cantou; ordem = lugar dela dentro da rodada */
function filaPessoa(F, pid, nome) {
  if (!F.pessoas[pid]) F.pessoas[pid] = { nome, ult: 0, ordem: ++F.seq };
  else F.pessoas[pid].nome = nome;
  return F.pessoas[pid];
}

/* alguém cantava pelo nome posto na TV e agora entrou com o celular: leva as músicas e o lugar na rodada */
function filaAssume(F, velho, pid) {
  F.pessoas[pid] = F.pessoas[velho]; delete F.pessoas[velho];
  for (const m of [F.atual, ...F.musicas]) if (m) { if (m.pid === velho) m.pid = pid; if (m.com === velho) m.com = pid; }
  return F.pessoas[pid];
}

const filaDe = (F, pid) => F.musicas.filter(m => m.pid === pid);

function filaAdd(F, pid, musica) {
  const p = F.pessoas[pid], minhas = filaDe(F, pid);
  if (!p || minhas.length >= FILA_MAX) return null;
  /* estava sem música e não cantou nesta rodada: entra no fim dela */
  if (!minhas.length && p.ult < F.rodada) p.ordem = ++F.seq;
  const m = { ...musica, id: ++F.seq, pid };
  F.musicas.push(m);
  return m;
}

function filaOrdem(F) {
  const n = {};
  return F.musicas
    .map(m => {
      const p = F.pessoas[m.pid];
      if (!(m.pid in n)) n[m.pid] = Math.max(p.ult + 1, F.rodada);
      return { ...m, rodada: n[m.pid]++, ordem: p.ordem };
    })
    .sort((a, b) => a.rodada - b.rodada || a.ordem - b.ordem);
}

/* tira a próxima da fila e põe como atual (null = acabou) */
function filaAvancar(F) {
  const m = filaOrdem(F)[0] || null;
  if (m) {
    F.rodada = F.pessoas[m.pid].ult = m.rodada;
    F.musicas = F.musicas.filter(x => x.id !== m.id);
  }
  F.atual = m;
  return m;
}

/* a pessoa vai para depois de quem falta cantar na mesma rodada que ela; se não falta ninguém, para o fim da rodada seguinte */
function filaDepois(F, pid) {
  const o = filaOrdem(F), i = o.findIndex(m => m.pid === pid), p = F.pessoas[pid];
  if (i < 0) return false;
  if (!o.slice(i + 1).some(m => m.pid !== pid && m.rodada === o[i].rodada)) p.ult = o[i].rodada;
  p.ordem = ++F.seq;
  return true;
}
/* foi chamada e a música volta para a fila, para depois dos outros */
function filaDevolve(F, marca) {
  const { rodada, ordem, ...m } = F.atual; F.atual = null;
  F.pessoas[m.pid].ult = F.rodada - 1; F.musicas.unshift({ ...m, ...marca });
  filaDepois(F, m.pid);
}
/* não respondeu: na primeira vez a música volta; na segunda, sai da fila. Devolve se ela voltou */
function filaFaltou(F) {
  if (F.atual.faltou) { F.atual = null; return false; }
  filaDevolve(F, { faltou: true }); return true;
}

/* dueto: a música é de quem pôs (pid) e gasta a vez só dessa pessoa; com = quem canta junto, que pode sair do dueto */
const filaCanta = (m, pid) => !!m && (m.pid === pid || m.com === pid);
function filaSaiDueto(F, pid, id) {
  const m = F.musicas.find(x => x.id === id && x.com === pid); if (m) delete m.com;
  return !!m;
}

/* pid null = a TV, que pode mexer em qualquer música */
function filaRemover(F, pid, id) {
  const antes = F.musicas.length;
  F.musicas = F.musicas.filter(m => !(m.id === id && (pid === null || m.pid === pid)));
  return F.musicas.length < antes;
}

/* troca com a música anterior da mesma pessoa; a vez dos outros não muda */
function filaSubir(F, pid, id) {
  const i = F.musicas.findIndex(m => m.id === id && m.pid === pid);
  let j = i - 1;
  while (j >= 0 && F.musicas[j].pid !== pid) j--;
  if (i < 0 || j < 0) return false;
  [F.musicas[i], F.musicas[j]] = [F.musicas[j], F.musicas[i]];
  return true;
}

/* outra música no mesmo lugar da fila; o dueto continua */
function filaTroca(F, pid, id, musica) {
  const m = F.musicas.find(x => x.id === id && x.pid === pid); if (!m) return false;
  delete m.dur; Object.assign(m, musica); return true;
}

/* segundos até a música na posição i da fila: o que resta da atual, mais as da frente, mais a troca de cantor de cada uma */
const TROCA_SEG = 20, DUR_MEDIA = 240; /* DUR_MEDIA: quando ainda não se sabe a duração */
const filaEspera = (fila, i, resta) => fila.slice(0, i).reduce((s, m) => s + (m.dur || DUR_MEDIA) + TROCA_SEG, Math.max(0, resta) + TROCA_SEG);

/* aceita o link sozinho ou no meio de um texto compartilhado */
function videoDoLink(txt) {
  const m = String(txt || '').match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^\s#]*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})(?![\w-])/i);
  return m ? m[1] : null;
}

if (typeof module !== 'undefined') module.exports = { FILA_MAX, filaNova, filaPessoa, filaAssume, filaDe, filaAdd, filaOrdem, filaAvancar, filaDepois, filaDevolve, filaFaltou, filaCanta, filaSaiDueto, filaRemover, filaSubir, filaTroca, filaEspera, videoDoLink };
