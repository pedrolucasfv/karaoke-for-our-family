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

/* prévia dentro da lista, uma de cada vez. Começa adiante porque o início costuma ser só a abertura, sem letra. Na TV é muda, para não atrapalhar quem canta */
const PREVIA_EM = 40;
function previaFecha() { document.querySelectorAll('.previa').forEach(p => { const c = p.parentNode.querySelector('.ouvir'); if (c) c.setAttribute('aria-expanded', false); p.remove(); }); }
function previaAbre(li, v, muda) {
  const ja = li.querySelector('.previa'); previaFecha(); if (ja) return;
  const p = document.createElement('div'), f = document.createElement('iframe'), b = document.createElement('button');
  p.className = 'previa'; f.title = 'Prévia: ' + v.tit; f.allow = 'autoplay; encrypted-media'; f.referrerPolicy = 'strict-origin-when-cross-origin';
  f.src = `https://www.youtube.com/embed/${v.vid}?` + new URLSearchParams({ autoplay: 1, start: PREVIA_EM, playsinline: 1, rel: 0, fs: 0, mute: muda ? 1 : 0 });
  b.type = 'button'; b.className = 'bt'; b.textContent = 'Fechar prévia'; b.onclick = previaFecha;
  p.append(f, b); li.append(p); li.querySelector('.ouvir').setAttribute('aria-expanded', true); p.scrollIntoView({ block: 'nearest' });
}
const ehKaraoke = v => /kara[oô]k|playback|instrumental/i.test(`${v.tit} ${v.canal || ''}`);

/* linha de música com o botão Pôr; poe(v, fim) manda para a fila e chama fim(ok). No celular (fav) tem também a estrela. Tocar na capa abre a prévia */
function linhaMusica(v, poe, fav) {
  const li = document.createElement('li'), img = document.createElement('img'), d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('small'), o = document.createElement('span'), bt = document.createElement('button');
  const posta = () => { bt.textContent = '✓'; bt.disabled = true; bt.setAttribute('aria-label', 'Já está na fila: ' + v.tit); };
  img.src = capa(v.vid); img.alt = ''; b.textContent = v.tit; s.textContent = v.canal || '';
  if (ehKaraoke(v)) { const k = document.createElement('span'); k.className = 'selo'; k.textContent = 'Karaokê'; s.prepend(k, v.canal ? ' ' : ''); } o.className = 'ops';
  bt.type = 'button'; bt.className = 'bt forte por'; bt.textContent = 'Pôr'; bt.setAttribute('aria-label', 'Pôr na fila: ' + v.tit); bt.onclick = () => poe(v, ok => { if (ok) { previaFecha(); posta(); } });
  if (v.naFila) posta();
  const c = document.createElement('button'); c.type = 'button'; c.className = 'ouvir'; c.title = 'Ouvir um pedaço'; c.setAttribute('aria-label', 'Ouvir um pedaço: ' + v.tit); c.setAttribute('aria-expanded', false);
  c.append(img); c.onclick = () => previaAbre(li, v, !fav);
  o.append(bt); if (fav) o.append(botaoFav(v)); d.append(b, s); li.append(c, d, o); return li;
}

/* o: form, input, bt, lista (elementos); recado(txt, erro); fav: com estrela; sug(q) e acha(q) devolvem músicas; poe(v, fim); falhou() */
function buscaTela(o) {
  let vez = 0, sugT = 0, sugVez = 0; /* só a última pergunta pode mexer na tela, e uma busca vale mais que a sugestão */
  const mostra = l => { o.lista.hidden = !l.length; o.lista.replaceChildren(...l.map(v => linhaMusica(v, o.poe, o.fav))); };
  o.input.oninput = () => {
    clearTimeout(sugT); const q = o.input.value.trim(); if (!q) { sugVez++; o.recado(''); mostra([]); } if (q.length < 2) return;
    sugT = setTimeout(async () => {
      const v = vez, s = ++sugVez, l = await o.sug(q);
      if (v === vez && s === sugVez && l.length) { o.recado(''); mostra(l); }
    }, 300);
  };
  o.form.onsubmit = async e => {
    e.preventDefault(); const q = o.input.value.replace(/\s+/g, ' ').trim(); if (!q) { o.input.focus(); return; }
    clearTimeout(sugT); const v = ++vez; o.bt.disabled = true; o.input.blur(); o.lista.hidden = true; o.recado('Procurando…');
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
  if (ja) return ja.r;
  const daTv = await celPergunta('busca', q, 1500);
  const b = daTv || { em: Date.now(), r: await buscaYt(comKaraoke(q)) };
  guarda.set('buscas', [{ q: k, em: b.em, r: b.r }, ...velhas].slice(0, BUSCA_GUARDA));
  if (!daTv && b.r.length && celLigado()) CEL.rede.manda({ de: CEL.pid, t: 'guarda', q, r: b.r });
  return b.r;
}
/* enquanto digita, sem gastar busca: primeiro as músicas da própria pessoa, depois as que já entraram na fila da TV */
async function buscaSug(q) {
  const minhas = memCombina(histLe(), q), daTv = (await celPergunta('sug', q, 1500)) || [];
  return [...minhas.map(v => ({ ...v, canal: 'Das suas músicas' })), ...daTv.filter(v => !minhas.some(m => m.vid === v.vid)).map(v => ({ ...v, canal: 'Já passou pela fila' }))].slice(0, MEM_SUGESTOES);
}
const buscaCel = buscaTela({
  form: $('#formBusca'), input: $('#busca'), bt: $('#buscaBt'), lista: $('#achados'), recado: celRecado, fav: true, sug: buscaSug, acha: buscaAcha,
  poe: (v, fim) => celPoe('https://youtu.be/' + v.vid, fim), falhou() { if (!CEL.casa) $('#porLink').open = true; },
});
$('#abreYt').onclick = () => { const q = $('#busca').value.trim(); window.open(q ? 'https://www.youtube.com/results?search_query=' + encodeURIComponent(comKaraoke(q)) : 'https://www.youtube.com/', '_blank', 'noopener'); };
