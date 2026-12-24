'use strict';
/* BASE: atalhos de tela, o que fica guardado no aparelho e a lista da fila */
const $ = s => document.querySelector(s);
const PREFIXO = 'karaoke-familia-'; /* o nome da sala no serviço de conexão é PREFIXO + código */
const LETRAS = 'ABCDEFGHJKLMNPQRTUVWXY'; /* sem I, O, S, Z, que confundem com números */
const COD_OK = new RegExp(`^[${LETRAS}]{4}$`);

const guarda = {
  get(k) { try { return JSON.parse(localStorage.getItem('kr_' + k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem('kr_' + k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem('kr_' + k); } catch (e) {} },
};

function sorteia(n, letras) { return Array.from(crypto.getRandomValues(new Uint32Array(n)), x => letras[x % letras.length]).join(''); }
function show(id) { document.querySelectorAll('.tela').forEach(t => t.classList.toggle('ativa', t.id === id)); }
let toastT = 0;
function toast(txt) { const t = $('#toast'); t.textContent = txt; t.classList.add('vis'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('vis'), 5000); }
const capa = vid => `https://i.ytimg.com/vi/${vid}/mqdefault.jpg`;

/* fila na tela; ops(m) devolve os botões da linha: [símbolo, descrição, ação] */
function desenhaFila(ol, fila, vazio, ops) {
  ol.replaceChildren();
  if (!fila.length) { const li = document.createElement('li'); li.className = 'nada'; li.textContent = vazio; ol.append(li); return; }
  for (const m of fila) {
    const li = document.createElement('li'), img = document.createElement('img'), d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('small'), o = document.createElement('span');
    if (m.meu) li.className = 'meu';
    img.src = capa(m.vid); img.alt = ''; b.textContent = m.nome; s.textContent = m.tit; o.className = 'ops';
    for (const [simb, desc, fn] of ops(m)) { const bt = document.createElement('button'); bt.className = 'bt'; bt.textContent = simb; bt.title = desc; bt.setAttribute('aria-label', `${desc}: ${m.tit}`); bt.onclick = fn; o.append(bt); }
    d.append(b, s); li.append(img, d, o); ol.append(li);
  }
}
