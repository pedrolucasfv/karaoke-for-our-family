'use strict';
/* NOVIDADES: o que mudou em cada versão (lê o CHANGELOG.md do site), com um ponto no botão quando há versão que a pessoa ainda não viu */
let novLista = null;
/* "## 1.2 · 24/12/2026" abre uma versão; "- 🔎 **Título:** texto" é um item */
function novLe(txt) {
  const sai = [];
  for (const l of txt.split(/\r?\n/)) {
    const h = l.match(/^##\s+(\S+)\s*(?:·\s*(.*))?$/), it = l.match(/^-\s+(.*)$/), v = sai[sai.length - 1];
    if (h) sai.push({ v: h[1], d: (h[2] || '').trim(), itens: [] }); else if (it && v) v.itens.push(it[1]);
  }
  return sai;
}
function novMostra() {
  const cria = (t, txt, cls) => { const e = document.createElement(t); if (txt) e.textContent = txt; if (cls) e.className = cls; return e; };
  if (!novLista || !novLista.length) { $('#novLista').replaceChildren(cria('p', novLista ? 'Não deu para abrir as novidades agora. Tente de novo daqui a pouco.' : 'Carregando…')); return; }
  $('#novLista').replaceChildren(...novLista.map((x, i) => {
    const d = cria('details', '', 'bloco'), s = cria('summary'), ul = cria('ul', '', 'novItens'); d.open = i < 2;
    s.append(cria('h2', x.v), ' ', cria('small', x.d + (x.v === VERSAO ? ' · sua versão' : '')));
    for (const it of x.itens) { const li = cria('li'); it.split('**').forEach((p, j) => li.append(j % 2 ? cria('b', p) : p)); ul.append(li); }
    d.append(s, ul); return d;
  }));
}
async function novAbre() {
  guarda.set('novVisto', VERSAO); novPonto(); show('novidades'); scrollTo(0, 0); novMostra();
  if (novLista && novLista.length) return;
  try { const r = await fetch('CHANGELOG.md', { cache: 'no-cache' }); if (!r.ok) throw 0; novLista = novLe(await r.text()); } catch (e) { novLista = []; }
  novMostra(); if (!novLista.length) novLista = null;
}
const novPonto = () => { $('#novPonto').hidden = guarda.get('novVisto') === VERSAO; };
$('#verTxt').textContent = `Versão ${VERSAO} · ${VERSAO_DATA}`;
$('#goNov').onclick = novAbre; $('#novVolta').onclick = () => inicioAbre();
novPonto();
