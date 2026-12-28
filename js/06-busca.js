'use strict';
/* BUSCA: acha músicas no YouTube sem sair do karaokê. A mesma tela de busca serve ao celular (aqui) e à TV (08-escolher.js) */
/* A chave é pública de propósito: no Google Cloud ela só vale para este site e só para a API do YouTube. São 100 buscas por dia, somando todos;
   por isso só busca ao tocar em Procurar e guarda o que já foi buscado, no celular e na TV (07-memoria.js). */
const YT_KEY = 'AIzaSyBnRrzrLQobDwB85oOcTeSiGjPCiLz6ce4';
const BUSCA_DIAS = 7, BUSCA_GUARDA = 40;

const comKaraoke = q => /karaok/i.test(q) ? q : q + ' karaoke';
async function buscaYt(q) {
  const u = new URLSearchParams({ part: 'snippet', type: 'video', videoEmbeddable: 'true', videoSyndicated: 'true', maxResults: '12', regionCode: 'BR', relevanceLanguage: 'pt', q, fields: 'items(id/videoId,snippet(title,channelTitle))', key: YT_KEY });
  const r = await fetch('https://www.googleapis.com/youtube/v3/search?' + u, { signal: AbortSignal.timeout(10000) }), j = await r.json();
  if (!r.ok) { const e = new Error('youtube'); e.limite = r.status === 429 || /quota|rateLimit/i.test(JSON.stringify(j.error && j.error.errors)); throw e; }
  const limpa = t => new DOMParser().parseFromString(t, 'text/html').body.textContent; /* os títulos vêm com &amp; e &#39; */
  return (j.items || []).map(i => ({ vid: i.id.videoId, tit: limpa(i.snippet.title), canal: limpa(i.snippet.channelTitle) }));
}

/* ---------- duração ---------- */
/* é outra consulta, que não entra nas 100 buscas (cabem milhares por dia). Se falhar, só não mostra */
const durSeg = iso => { const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso || ''); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };
const durTxt = s => { const d = n => String(n).padStart(2, '0'), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h}:${d(m)}:${d(s % 60)}` : `${m}:${d(s % 60)}`; };
async function ytDuracoes(vids) {
  try {
    const u = new URLSearchParams({ part: 'contentDetails', id: vids.slice(0, 50).join(','), fields: 'items(id,contentDetails/duration)', key: YT_KEY });
    const r = await fetch('https://www.googleapis.com/youtube/v3/videos?' + u, { signal: AbortSignal.timeout(6000) }); if (!r.ok) return {};
    return Object.fromEntries((await r.json()).items.map(i => [i.id, durSeg(i.contentDetails.duration)]));
  } catch (e) { return {}; }
}
async function comDuracao(l) {
  const faltam = l.filter(v => !v.dur).map(v => v.vid); if (!faltam.length) return l;
  const d = await ytDuracoes(faltam); return l.map(v => d[v.vid] ? { ...v, dur: d[v.vid] } : v);
}

/* aprovadas em cima, reprovadas embaixo, o resto na ordem do YouTube; saldo(vid) = votos bons menos ruins */
const comNotas = (l, saldo) => l.map(v => ({ ...v, nota: Math.sign(saldo(v.vid) || 0) })).sort((a, b) => b.nota - a.nota);

/* ---------- a música aberta na lista ---------- */
/* Uma linha aberta de cada vez. Dentro dela o vídeo e a letra são independentes, então dá para ver os dois juntos.
   A prévia começa adiante porque o início costuma ser só a abertura, sem letra. Na TV é muda, para não atrapalhar quem canta */
const PREVIA_EM = 40;
const cria = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; if (tag === 'button') e.type = 'button'; return e; };
/* fecha a linha aberta com tudo que há nela. Chame antes de apagar uma lista: a caixa da letra é uma só e precisa voltar para o lugar */
function previaFecha() {
  const li = document.querySelector('li.aberta'); if (!li) return;
  if (li.querySelector('#leCaixa')) letraGuarda();
  li.querySelector('.mais').remove(); li.classList.remove('aberta'); linhaPinta(li);
}
/* os botões da linha dizem o que está aberto */
function linhaPinta(li) {
  const abre = li.querySelector('.abre'), liga = (s, v) => { const b = li.querySelector(s); if (b) b.setAttribute('aria-pressed', v); };
  if (abre) abre.setAttribute('aria-expanded', li.classList.contains('aberta'));
  li.querySelector('.ouvir').setAttribute('aria-expanded', !!li.querySelector('iframe'));
  liga('.acOuvir', !!li.querySelector('iframe')); liga('.acLetra', !!li.querySelector('#leCaixa'));
}
function linhaAbre(li, v, acoes) {
  if (li.classList.contains('aberta')) return;
  previaFecha(); const m = cria('div', 'mais'); li.classList.add('aberta');
  if (acoes) {
    const a = cria('div', 'acoes'), o = cria('button', 'acao acOuvir', 'Ouvir'), l = cria('button', 'acao acLetra', 'Letra');
    o.onclick = () => linhaOuve(li, v); l.onclick = () => linhaLetra(li, v);
    a.append(o, l, botaoFav(v, true), ...acoes(li, v)); m.append(a);
  }
  m.append(cria('div', 'video'), cria('div', 'lugarLetra')); li.append(m); linhaPinta(li);
}
function linhaOuve(li, v, muda) {
  const p = li.querySelector('.video'); if (p.firstChild) { p.replaceChildren(); linhaPinta(li); return; }
  const f = cria('iframe'); f.title = 'Prévia: ' + v.tit; f.allow = 'autoplay; encrypted-media'; f.referrerPolicy = 'strict-origin-when-cross-origin';
  f.src = `https://www.youtube.com/embed/${v.vid}?` + new URLSearchParams({ autoplay: 1, start: PREVIA_EM, playsinline: 1, rel: 0, fs: 0, mute: muda ? 1 : 0 });
  p.append(f); linhaPinta(li); linhaVista(li);
}
function linhaLetra(li, v) {
  if (li.querySelector('#leCaixa')) letraGuarda(); else { letraAbre(v, false, li.querySelector('.lugarLetra')); linhaVista(li); }
  linhaPinta(li);
}
/* no celular os botões sobem para o topo, e o vídeo e a letra cabem juntos na tela */
const linhaVista = li => (li.querySelector('.acoes') || li).scrollIntoView({ block: li.closest('#cel') ? 'start' : 'nearest', behavior: 'smooth' });
const ehKaraoke = v => /kara[oô]k|playback|instrumental/i.test(`${v.tit} ${v.canal || ''}`);

/* linha de música com o botão Pôr; poe(v, fim) manda para a fila e chama fim(ok). Tocar na capa toca um pedaço.
   No celular vem acoes(li, v), com os botões a mais daquela lista, e a linha abre com Ouvir, Letra e Favoritar.
   Os botões procuram a sua linha na hora do toque: a lista pode ser refeita em volta de uma linha aberta (histMostra) */
function linhaMusica(v, poe, acoes) {
  const li = cria('li', 'musica'), img = cria('img'), d = cria('div', 'info'), s = cria('small'), o = cria('span', 'ops'), bt = cria('button', 'bt por', 'Pôr'), minha = e => e.currentTarget.closest('li');
  const posta = () => { bt.textContent = '✓'; bt.disabled = true; bt.setAttribute('aria-label', 'Já está na fila: ' + v.tit); };
  img.src = capa(v.vid); img.alt = ''; s.textContent = v.canal || '';
  if (ehKaraoke(v)) s.prepend(cria('span', 'selo', 'Karaokê'), v.canal ? ' ' : '');
  bt.setAttribute('aria-label', 'Pôr na fila: ' + v.tit); bt.onclick = () => poe(v, ok => { if (ok) { previaFecha(); posta(); } });
  if (v.naFila) posta();
  const c = cria('button', 'ouvir'); c.title = 'Ouvir um pedaço'; c.setAttribute('aria-label', 'Ouvir um pedaço: ' + v.tit); c.append(img); if (v.dur) c.append(cria('span', 'dur', durTxt(v.dur)));
  c.onclick = e => { const l = minha(e); if (!acoes && l.classList.contains('aberta')) { previaFecha(); return; } linhaAbre(l, v, acoes); linhaOuve(l, v, !acoes); };
  o.append(bt);
  if (acoes) {
    const a = cria('button', 'abre'), troca = e => { const l = minha(e); if (l.classList.contains('aberta')) previaFecha(); else linhaAbre(l, v, acoes); };
    a.setAttribute('aria-label', 'Letra e mais opções: ' + v.tit); a.onclick = d.onclick = troca; o.append(botaoFav(v), a);
  }
  d.append(cria('b', '', v.tit), s);
  const linha = (cls, txt) => d.append(cria('p', cls, txt));
  if (v.obs) linha('obs', '✎ ' + v.obs);
  if (v.nota) linha(v.nota > 0 ? 'nota' : 'nota ruim', v.nota > 0 ? '👍 Versão aprovada' : '👎 Não gostaram desta versão');
  linha('hoje', ''); li.dataset.vid = v.vid; li.dataset.tit = v.tit;
  li.append(c, d, o); linhaPinta(li); hojePinta([li]); return li;
}

/* o: form, input, bt, lista (elementos); recado(txt, erro); acoes: botões a mais da linha aberta (celular); sug(q) e acha(q) devolvem músicas; poe(v, fim); falhou() */
function buscaTela(o) {
  let vez = 0, sugT = 0, sugVez = 0; /* só a última pergunta pode mexer na tela, e uma busca vale mais que a sugestão */
  const solta = () => { if (o.lista.querySelector('.aberta')) previaFecha(); };
  const mostra = l => { solta(); o.lista.hidden = !l.length; o.lista.replaceChildren(...l.map(v => linhaMusica(v, o.poe, o.acoes))); };
  /* só o nome: tocar nele é que faz a busca */
  const linhaNome = m => {
    const li = cria('li', 'nome'), b = cria('button', '', m.nome); b.append(cria('small', '', m.cantor)); li.append(b);
    b.onclick = () => { o.input.value = `${m.nome} ${m.cantor}`; o.form.requestSubmit(); }; return li;
  };
  o.input.oninput = () => {
    clearTimeout(sugT); const q = o.input.value.trim(); if (!q) { sugVez++; o.recado(''); mostra([]); } if (q.length < 2) return;
    sugT = setTimeout(async () => {
      const v = vez, s = ++sugVez, l = await o.sug(q);
      const vale = () => v === vez && s === sugVez; if (!vale()) return;
      if (l.length) { o.recado(''); mostra(l); }
      /* depois das músicas conhecidas, nomes do catálogo; só quando a pessoa para de digitar */
      await new Promise(f => setTimeout(f, 300)); if (!vale()) return;
      const n = await nomesPede(q); if (!vale()) return;
      if (!l.length && (n.length || o.lista.querySelector('.nome'))) { o.recado(''); mostra([]); }
      if (n.length) { o.lista.hidden = false; o.lista.append(...n.map(linhaNome)); }
    }, 300);
  };
  o.form.onsubmit = async e => {
    e.preventDefault(); const q = o.input.value.replace(/\s+/g, ' ').trim(); if (!q) { o.input.focus(); return; }
    clearTimeout(sugT); const v = ++vez; o.bt.disabled = true; o.input.blur(); solta(); o.lista.hidden = true; o.recado('Procurando…');
    let lista = null, erro = '';
    try { lista = await o.acha(q); }
    catch (x) { erro = (x.limite ? 'As buscas de hoje acabaram. ' : 'A busca falhou. ') + (CEL.casa ? (x.limite ? 'Amanhã tem mais.' : 'Tente de novo.') : 'Dá para pôr a música pelo link do YouTube, aqui embaixo.'); }
    if (v !== vez) return;
    o.bt.disabled = false;
    if (!lista) { o.recado(erro, true); o.falhou(); return; }
    o.recado(lista.length ? '' : 'Não achei nada. Tente escrever de outro jeito.', true); mostra(lista);
  };
  return { limpa() { vez++; clearTimeout(sugT); o.input.value = ''; o.bt.disabled = false; mostra([]); } };
}

/* ---------- celular ---------- */
/* do mais barato para o mais caro: este celular, a memória da TV e só então o YouTube */
async function buscaAcha(q) {
  const k = chaveBusca(q), velhas = (guarda.get('buscas') || []).filter(x => Date.now() - x.em < BUSCA_DIAS * 864e5), ja = velhas.find(x => x.q === k);
  const daTv = ja || await celPergunta('busca', q, 1500), b = daTv || { em: Date.now(), r: await buscaYt(comKaraoke(q)) };
  const [r, notas] = await Promise.all([comDuracao(b.r), celPergunta('notas', b.r.map(v => v.vid), 1500)]), minhas = guarda.get('notas') || {}; b.r = r;
  guarda.set('buscas', [{ q: k, em: b.em, r: b.r }, ...velhas.filter(x => x !== ja)].slice(0, BUSCA_GUARDA));
  if (!daTv && b.r.length && celLigado()) CEL.rede.manda({ de: CEL.pid, t: 'guarda', q, r: b.r });
  return comNotas(b.r, vid => (notas && notas[vid]) || minhas[vid]);
}
/* enquanto digita, sem gastar busca: primeiro as músicas da própria pessoa, depois as que já entraram na fila da TV */
async function buscaSug(q) {
  const minhas = memCombina(histLe(), q), daTv = (await celPergunta('sug', q, 1500)) || [];
  return [...minhas.map(v => ({ ...v, canal: 'Das suas músicas' })), ...daTv.filter(v => !minhas.some(m => m.vid === v.vid)).map(v => ({ ...v, canal: 'Já passou pela fila' }))].slice(0, MEM_SUGESTOES);
}
const buscaCel = buscaTela({
  form: $('#formBusca'), input: $('#busca'), bt: $('#buscaBt'), lista: $('#achados'), recado: celRecado, acoes: () => [], sug: buscaSug, acha: buscaAcha,
  poe: (v, fim) => celPoe('https://youtu.be/' + v.vid, fim), falhou() { if (!CEL.casa) $('#porLink').open = true; },
});
$('#abreYt').onclick = () => { const q = $('#busca').value.trim(); window.open(q ? 'https://www.youtube.com/results?search_query=' + encodeURIComponent(comKaraoke(q)) : 'https://www.youtube.com/', '_blank', 'noopener'); };
