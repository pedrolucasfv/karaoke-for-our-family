'use strict';
/* HISTÓRICO: as músicas que a pessoa já pôs na fila. Fica só neste celular: não vai para a TV nem para os outros */
const HIST_MAX = 200, HIST_PAGINA = 8;
let histVe = HIST_PAGINA, histTela = '';
const histLe = () => guarda.get('hist') || [];

function histGuarda(vid, tit) {
  const l = histLe(), v = l.find(x => x.vid === vid);
  guarda.set('hist', [{ vid, tit, n: (v ? v.n : 0) + 1, em: Date.now() }, ...l.filter(x => x.vid !== vid)].slice(0, HIST_MAX)); histMostra();
}
function histMostra() {
  const l = histLe(), s = CEL.est, naFila = s ? [s.atual, ...s.fila].filter(m => m && m.meu).map(m => m.vid) : [];
  const k = JSON.stringify([l.map(v => v.vid), naFila, histVe]); if (k === histTela) return; histTela = k; /* a TV manda estado a toda hora */
  $('#histTit').textContent = l.length ? `Minhas músicas (${l.length})` : 'Minhas músicas';
  $('#histVazio').hidden = l.length > 0; $('#histMais').hidden = l.length <= histVe;
  $('#hist').replaceChildren(...l.slice(0, histVe).map(v => {
    const li = linhaMusica({ ...v, canal: v.n > 1 ? `Você já pôs ${v.n} vezes` : '', naFila: naFila.includes(v.vid) }, (x, fim) => celPoe('https://youtu.be/' + x.vid, fim)), x = document.createElement('button');
    x.type = 'button'; x.className = 'bt'; x.textContent = '✕'; x.title = 'Apagar do histórico'; x.setAttribute('aria-label', 'Apagar do histórico: ' + v.tit);
    x.onclick = () => { guarda.set('hist', histLe().filter(m => m.vid !== v.vid)); histMostra(); };
    li.querySelector('.ops').append(x); return li;
  }));
}
$('#histMais').onclick = () => { histVe += 20; histMostra(); };
