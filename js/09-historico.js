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
function favTxt(b, sim) { b.textContent = sim ? '★' : '☆'; b.setAttribute('aria-pressed', sim); }
function favPinta() {
  const favs = new Set(histLe().filter(v => v.fav).map(v => v.vid));
  document.querySelectorAll('#cel .fav').forEach(b => favTxt(b, favs.has(b.dataset.vid)));
}
/* acao = na linha aberta; sem, na própria linha (fora da sala, onde não há o botão Pôr) */
function botaoFav(v, acao) {
  const f = cria('button', acao ? 'acao fav' : 'bt fav'); f.dataset.vid = v.vid; f.title = 'Favorita'; f.setAttribute('aria-label', 'Favorita: ' + v.tit);
  favTxt(f, histLe().some(x => x.vid === v.vid && x.fav)); f.onclick = () => favTroca({ vid: v.vid, tit: v.tit, dur: v.dur }); return f;
}
/* anotação particular da música, escrita na própria linha */
function obsAbre(li, v) {
  const ja = li.querySelector('.obsForm'); if (ja) { ja.remove(); return; }
  const f = cria('form', 'obsForm linha'), i = cria('input'), b = cria('button', 'bt forte', 'Salvar'); b.type = 'submit';
  i.maxLength = 80; i.value = (histLe().find(x => x.vid === v.vid) || {}).obs || ''; i.placeholder = 'Ex.: cantar mais grave'; i.setAttribute('aria-label', 'Anotação: ' + v.tit);
  f.onsubmit = e => { e.preventDefault(); const obs = i.value.trim(); f.remove(); histSalva(histLe().map(x => x.vid === v.vid ? { ...x, obs } : x)); };
  f.append(i, b); li.querySelector('.acoes').after(f); i.focus();
}
function histMostra() {
  const l = histOrdena(histLe()), s = CEL.est, naFila = s ? [s.atual, ...s.fila].filter(m => m && m.meu).map(m => m.vid) : [];
  const notas = guarda.get('notas') || {}, k = JSON.stringify([l.map(v => [v.vid, v.fav, v.n, v.obs, notas[v.vid]]), naFila, histVe, CEL.casa]); if (k === histTela) return; histTela = k; /* a TV manda estado a toda hora */
  $('#histTit').textContent = l.length ? `Minhas músicas (${l.length})` : 'Minhas músicas';
  $('#histVazio').hidden = l.length > 0; $('#histMais').hidden = l.length <= histVe; $('#histCopia').hidden = !l.some(v => v.fav);
  const novas = l.slice(0, histVe).map(v => linhaMusica({ ...v, nota: notas[v.vid], canal: (v.fav ? '★ ' : '') + (v.n > 1 ? `${v.n} vezes` : v.n ? '1 vez' : 'Ainda não cantou'), naFila: naFila.includes(v.vid) }, (x, fim) => celPoe('https://youtu.be/' + x.vid, fim), histAcoes));
  /* a linha aberta não sai do lugar, senão o vídeo e a letra recomeçam: a lista é refeita em volta dela */
  const aberta = $('#hist .aberta'), i = aberta ? novas.findIndex(li => li.dataset.vid === aberta.dataset.vid) : -1;
  if (i < 0) { if (aberta) previaFecha(); $('#hist').replaceChildren(...novas); return; }
  for (const s of ['.ouvir', '.info', '.ops']) aberta.querySelector(s).replaceWith(novas[i].querySelector(s));
  for (const li of [...$('#hist').children]) if (li !== aberta) li.remove();
  aberta.before(...novas.slice(0, i)); aberta.after(...novas.slice(i + 1)); linhaPinta(aberta);
}
function histAcoes(li, v) {
  const a = cria('button', 'acao', 'Anotar'), x = cria('button', 'acao', 'Apagar');
  a.onclick = () => obsAbre(li, v); x.onclick = () => { histSalva(histLe().filter(m => m.vid !== v.vid)); toast('Música apagada da sua lista.'); }; return [a, x];
}
$('#histMais').onclick = () => { histVe += 20; histMostra(); };
