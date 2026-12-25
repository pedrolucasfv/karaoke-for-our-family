'use strict';
/* HISTÓRICO: as músicas que a pessoa já pôs na fila ou salvou com a estrela. Fica só neste celular: não vai para a TV nem para os outros */
const HIST_MAX = 200, HIST_PAGINA = 8;
let histVe = HIST_PAGINA, histTela = '';
const histLe = () => guarda.get('hist') || []; /* da mais recente para a mais antiga; fav = favorita; n = vezes que foi para a fila (0 = só salva) */
const histOrdena = l => [...l.filter(v => v.fav), ...l.filter(v => !v.fav)]; /* favoritas em cima, e as últimas a cair quando enche */

function histSalva(l) {
  const fica = new Set(histOrdena(l).slice(0, HIST_MAX));
  guarda.set('hist', l.filter(x => fica.has(x))); histMostra(); favPinta(); sugAtualiza();
}
function histGuarda(vid, tit) {
  const l = histLe(), v = l.find(x => x.vid === vid);
  histSalva([{ fav: false, ...v, vid, tit, n: (v ? v.n : 0) + 1, em: Date.now() }, ...l.filter(x => x.vid !== vid)]);
}
/* favorita sem mexer nas vezes; a mesma música não entra duas vezes */
function favSalva(novas) {
  const l = histLe(), vids = new Set(novas.map(v => v.vid)), nas = new Map(l.map(v => [v.vid, v]));
  histSalva([...novas.map(v => ({ n: 0, em: Date.now(), ...nas.get(v.vid), vid: v.vid, tit: v.tit, ...(v.dur && { dur: v.dur }), fav: true })), ...l.filter(v => !vids.has(v.vid))]);
}
function favTroca(v) {
  const l = histLe(), ja = l.find(x => x.vid === v.vid);
  if (!ja || !ja.fav) favSalva([v]);
  else histSalva(l.map(x => x === ja ? { ...x, fav: false } : x).filter(x => x.fav || x.n > 0 || x.obs)); /* só estava salva: sai da lista */
}
/* a mesma música pode estar na busca e na lista: as estrelas mudam juntas */
function favPinta() {
  const favs = new Set(histLe().filter(v => v.fav).map(v => v.vid));
  document.querySelectorAll('#cel .fav').forEach(b => { const v = favs.has(b.dataset.vid); b.textContent = v ? '★' : '☆'; b.setAttribute('aria-pressed', v); });
}
function botaoFav(v) {
  const f = document.createElement('button'), sim = histLe().some(x => x.vid === v.vid && x.fav);
  f.type = 'button'; f.className = 'bt fav'; f.dataset.vid = v.vid; f.title = 'Favorita'; f.textContent = sim ? '★' : '☆'; f.setAttribute('aria-pressed', sim); f.setAttribute('aria-label', 'Favorita: ' + v.tit);
  f.onclick = () => favTroca({ vid: v.vid, tit: v.tit, dur: v.dur }); return f;
}
/* anotação particular da música, escrita na própria linha */
function obsAbre(li, v) {
  const ja = li.querySelector('.obsForm'); if (ja) { ja.remove(); return; }
  const f = document.createElement('form'), i = document.createElement('input'), b = document.createElement('button');
  f.className = 'obsForm linha'; i.maxLength = 80; i.value = v.obs || ''; i.placeholder = 'Ex.: cantar mais grave'; i.setAttribute('aria-label', 'Anotação: ' + v.tit); b.className = 'bt forte'; b.textContent = 'Salvar';
  f.onsubmit = e => { e.preventDefault(); const obs = i.value.trim(); f.remove(); histSalva(histLe().map(x => x.vid === v.vid ? { ...x, obs } : x)); };
  f.append(i, b); li.append(f); i.focus();
}
function histMostra() {
  const l = histOrdena(histLe()), s = CEL.est, naFila = s ? [s.atual, ...s.fila].filter(m => m && m.meu).map(m => m.vid) : [];
  const notas = guarda.get('notas') || {}, k = JSON.stringify([l.map(v => [v.vid, v.fav, v.n, v.obs, notas[v.vid]]), naFila, histVe, CEL.casa]); if (k === histTela) return; histTela = k; /* a TV manda estado a toda hora */
  $('#histTit').textContent = l.length ? `Minhas músicas (${l.length})` : 'Minhas músicas';
  $('#histVazio').hidden = l.length > 0; $('#histMais').hidden = l.length <= histVe; $('#histCopia').hidden = !l.some(v => v.fav);
  $('#hist').replaceChildren(...l.slice(0, histVe).map(v => {
    const li = linhaMusica({ ...v, nota: notas[v.vid], canal: v.n > 1 ? `${v.n} vezes` : v.n ? '' : 'Ainda não cantou', naFila: naFila.includes(v.vid) }, (x, fim) => celPoe('https://youtu.be/' + x.vid, fim), true), x = document.createElement('button');
    x.type = 'button'; x.className = 'bt'; x.textContent = '✕'; x.title = 'Apagar da lista'; x.setAttribute('aria-label', 'Apagar da lista: ' + v.tit);
    x.onclick = () => histSalva(histLe().filter(m => m.vid !== v.vid));
    const a = document.createElement('button'); a.type = 'button'; a.className = 'bt'; a.textContent = '✎'; a.title = 'Anotação'; a.setAttribute('aria-label', 'Anotação: ' + v.tit); a.onclick = () => obsAbre(li, v);
    li.querySelector('.ops').append(a, x); return li;
  }));
}
$('#histBloco').ontoggle = () => { if (!$('#histBloco').open && $('#hist .previa')) previaFecha(); };
$('#histMais').onclick = () => { histVe += 20; histMostra(); };
