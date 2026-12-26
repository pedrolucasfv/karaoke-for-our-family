'use strict';
/* BASE: atalhos de tela, o que fica guardado no aparelho e a lista da fila */
/* a cada mudança publicada: anote no CHANGELOG.md e rode node ferramentas/subir-versao.js 1.x */
const VERSAO = '1.15', VERSAO_DATA = '26/12/2026';
const $ = s => document.querySelector(s);
const PREFIXO = 'karaoke-familia-'; /* o nome do canal da sala é PREFIXO + código */
const LETRAS = 'ABCDEFGHJKLMNPQRTUVWXY'; /* sem I, O, S, Z, que confundem com números */
const COD_OK = new RegExp(`^[${LETRAS}]{4}$`);

const guarda = {
  get(k) { try { return JSON.parse(localStorage.getItem('kr_' + k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem('kr_' + k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem('kr_' + k); } catch (e) {} },
};

function sorteia(n, letras) { return Array.from(crypto.getRandomValues(new Uint32Array(n)), x => letras[x % letras.length]).join(''); }
function show(id) { previaFecha(); if (id !== 'inicio') inicioPara(); document.querySelectorAll('.tela').forEach(t => t.classList.toggle('ativa', t.id === id)); }
let toastT = 0;
function toast(txt) { const t = $('#toast'); (document.querySelector('dialog[open]') || document.body).append(t); /* uma janela aberta cobriria o aviso */ t.textContent = txt; t.classList.add('vis'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('vis'), 5000); }
/* player do YouTube, usado na TV e no celular: carrega uma vez só */
let ytCarga = null;
function ytApi() {
  return ytCarga = ytCarga || new Promise((ok, falha) => {
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; window.onYouTubeIframeAPIReady = () => ok();
    s.onerror = () => { ytCarga = null; s.remove(); falha(new Error('youtube')); }; document.head.append(s);
  });
}
const capa = vid => `https://i.ytimg.com/vi/${vid}/mqdefault.jpg`;

/* confere no YouTube se o vídeo existe e se pode tocar fora de lá, e pega o título */
async function videoInfo(vid) {
  let r;
  try { r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + vid)}`, { signal: AbortSignal.timeout(10000) }); }
  catch (e) { return { ok: false, txt: 'A TV não conseguiu falar com o YouTube. Tente de novo.' }; }
  if (r.status === 401 || r.status === 403) return { ok: false, txt: 'O dono desse vídeo não deixa tocar fora do YouTube. Escolha outra versão.' };
  if (!r.ok) return { ok: false, txt: 'Não achei esse vídeo. Confira o link.' };
  return { ok: true, tit: String((await r.json().catch(() => ({}))).title || 'Música sem título').slice(0, 150) };
}

/* nomes de quem está na sala; longe = o celular apagou ou perdeu a conexão */
function desenhaGente(ul, gente, max) {
  const poe = (txt, cls) => { const li = document.createElement('li'); li.textContent = txt; li.className = cls; ul.append(li); };
  ul.replaceChildren();
  for (const g of gente.slice(0, max)) poe(g.longe ? `${g.nome} (ausente)` : g.nome, g.longe ? 'longe' : g.canta ? 'canta' : '');
  if (gente.length > max) poe(`+${gente.length - max}`, 'longe');
}

/* fila na tela; ops(m) devolve os botões da linha: [símbolo, descrição, ação, aberto]; mais(m), os botões com texto embaixo dela: [texto, ação] */
function desenhaFila(ol, fila, vazio, ops, mais = () => []) {
  const linhas = fila.map(m => ({ m, o: ops(m), l: mais(m) })), k = JSON.stringify([vazio, linhas]); if (ol.dataset.k === k) return; ol.dataset.k = k; /* refazer à toa perderia o toque no meio */
  ol.replaceChildren();
  if (!fila.length) { const li = document.createElement('li'); li.className = 'nada'; li.textContent = vazio; ol.append(li); return; }
  for (const { m, o: bts, l } of linhas) {
    const li = document.createElement('li'), img = document.createElement('img'), d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('small'), o = document.createElement('span');
    if (m.meu || m.junto) li.className = 'meu';
    img.src = capa(m.vid); img.alt = ''; b.textContent = m.nome; s.textContent = m.tit; o.className = 'ops';
    for (const [simb, desc, fn, aberto] of bts) { const bt = document.createElement('button'); bt.className = 'bt'; bt.textContent = simb; bt.title = desc; bt.setAttribute('aria-label', `${desc}: ${m.tit}`); if (aberto !== undefined) bt.setAttribute('aria-expanded', aberto); bt.onclick = fn; o.append(bt); }
    d.append(b, s); li.append(img, d, o);
    if (l.length) { const p = document.createElement('div'); p.className = 'acoes'; for (const [txt, fn] of l) { const bt = document.createElement('button'); bt.className = 'acao'; bt.textContent = txt; bt.onclick = fn; p.append(bt); } li.append(p); }
    ol.append(li);
  }
}
