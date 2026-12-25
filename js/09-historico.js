'use strict';
/* HISTÓRICO: as músicas que a pessoa já pôs na fila. Fica só neste celular: não vai para a TV nem para os outros */
const HIST_MAX = 200, HIST_PAGINA = 8;
let histVe = HIST_PAGINA, histTela = '';
const histLe = () => guarda.get('hist') || []; /* da mais recente para a mais antiga; fav = favorita */
const histOrdena = l => [...l.filter(v => v.fav), ...l.filter(v => !v.fav)]; /* favoritas em cima, e as últimas a cair quando enche */

function histGuarda(vid, tit) {
  const l = histLe(), v = l.find(x => x.vid === vid);
  const nova = [{ vid, tit, n: (v ? v.n : 0) + 1, em: Date.now(), fav: !!(v && v.fav) }, ...l.filter(x => x.vid !== vid)], fica = new Set(histOrdena(nova).slice(0, HIST_MAX));
  guarda.set('hist', nova.filter(x => fica.has(x))); histMostra(); sugAtualiza();
}
function histMostra() {
  const l = histOrdena(histLe()), s = CEL.est, naFila = s ? [s.atual, ...s.fila].filter(m => m && m.meu).map(m => m.vid) : [];
  const k = JSON.stringify([l.map(v => [v.vid, v.fav]), naFila, histVe]); if (k === histTela) return; histTela = k; /* a TV manda estado a toda hora */
  $('#histTit').textContent = l.length ? `Minhas músicas (${l.length})` : 'Minhas músicas';
  $('#histVazio').hidden = l.length > 0; $('#histMais').hidden = l.length <= histVe;
  $('#hist').replaceChildren(...l.slice(0, histVe).map(v => {
    const li = linhaMusica({ ...v, canal: v.n > 1 ? `${v.n} vezes` : '', naFila: naFila.includes(v.vid) }, (x, fim) => celPoe('https://youtu.be/' + x.vid, fim)), f = document.createElement('button'), x = document.createElement('button');
    f.type = 'button'; f.className = 'bt fav'; f.textContent = v.fav ? '★' : '☆'; f.title = 'Favorita'; f.setAttribute('aria-pressed', !!v.fav); f.setAttribute('aria-label', 'Favorita: ' + v.tit);
    f.onclick = () => { guarda.set('hist', histLe().map(m => m.vid === v.vid ? { ...m, fav: !m.fav } : m)); histMostra(); sugAtualiza(); };
    x.type = 'button'; x.className = 'bt'; x.textContent = '✕'; x.title = 'Apagar do histórico'; x.setAttribute('aria-label', 'Apagar do histórico: ' + v.tit);
    x.onclick = () => { guarda.set('hist', histLe().filter(m => m.vid !== v.vid)); histMostra(); sugAtualiza(); };
    li.querySelector('.ops').append(f, x); return li;
  }));
}
$('#histMais').onclick = () => { histVe += 20; histMostra(); };
