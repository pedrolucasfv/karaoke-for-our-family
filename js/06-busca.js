'use strict';
/* BUSCA: acha músicas no YouTube sem sair do karaokê */
/* A chave é pública de propósito: no Google Cloud ela só vale para este site e só para a API do YouTube. São 100 buscas por dia, somando todos;
   por isso só busca ao tocar em Procurar e guarda o que já foi buscado, no celular e na TV (07-memoria.js). */
const YT_KEY = 'AIzaSyBnRrzrLQobDwB85oOcTeSiGjPCiLz6ce4';
const BUSCA_DIAS = 7, BUSCA_GUARDA = 40;
let buscaVez = 0;

const comKaraoke = q => /karaok/i.test(q) ? q : q + ' karaoke';
function buscaLimpa() { buscaVez++; $('#busca').value = ''; $('#achados').hidden = true; $('#achados').replaceChildren(); $('#buscaBt').disabled = false; }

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
async function buscaYt(q) {
  const u = new URLSearchParams({ part: 'snippet', type: 'video', videoEmbeddable: 'true', videoSyndicated: 'true', maxResults: '12', regionCode: 'BR', relevanceLanguage: 'pt', q, fields: 'items(id/videoId,snippet(title,channelTitle))', key: YT_KEY });
  const r = await fetch('https://www.googleapis.com/youtube/v3/search?' + u, { signal: AbortSignal.timeout(10000) }), j = await r.json();
  if (!r.ok) { const e = new Error('youtube'); e.limite = r.status === 429 || /quota|rateLimit/i.test(JSON.stringify(j.error && j.error.errors)); throw e; }
  const limpa = t => new DOMParser().parseFromString(t, 'text/html').body.textContent; /* os títulos vêm com &amp; e &#39; */
  return (j.items || []).map(i => ({ vid: i.id.videoId, tit: limpa(i.snippet.title), canal: limpa(i.snippet.channelTitle) }));
}

/* enquanto digita: músicas que já entraram na fila da TV, sem gastar busca */
let sugT = 0, sugVez = 0;
$('#busca').oninput = () => {
  clearTimeout(sugT); const q = $('#busca').value.trim(); if (q.length < 2) return;
  sugT = setTimeout(async () => {
    const vez = buscaVez, s = ++sugVez, l = await celPergunta('sug', q, 1500); /* uma busca no meio do caminho vale mais que a sugestão */
    if (vez === buscaVez && s === sugVez && l && l.length) { celRecado(''); buscaMostra(l.map(v => ({ ...v, canal: 'Já passou pela fila' }))); }
  }, 300);
};

$('#formBusca').onsubmit = async e => {
  e.preventDefault(); const q = $('#busca').value.replace(/\s+/g, ' ').trim(); if (!q) { $('#busca').focus(); return; }
  clearTimeout(sugT); const vez = ++buscaVez; $('#buscaBt').disabled = true; $('#busca').blur(); $('#achados').hidden = true; celRecado('Procurando…');
  let lista = null, erro = '';
  try { lista = await buscaAcha(q); }
  catch (x) { erro = x.limite ? 'As buscas de hoje acabaram. Dá para pôr a música pelo link do YouTube, aqui embaixo.' : 'A busca falhou. Tente de novo ou ponha a música pelo link, aqui embaixo.'; }
  if (vez !== buscaVez) return;
  $('#buscaBt').disabled = false;
  if (!lista) { celRecado(erro, true); $('#porLink').open = true; return; }
  celRecado(lista.length ? '' : 'Não achei nada. Tente escrever de outro jeito.', true); buscaMostra(lista);
};

function buscaMostra(lista) {
  const ol = $('#achados'); ol.hidden = !lista.length; ol.replaceChildren();
  for (const v of lista) {
    const li = document.createElement('li'), img = document.createElement('img'), d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('small'), bt = document.createElement('button');
    img.src = capa(v.vid); img.alt = ''; b.textContent = v.tit; s.textContent = v.canal; bt.className = 'bt forte'; bt.textContent = 'Pôr'; bt.setAttribute('aria-label', 'Pôr na fila: ' + v.tit);
    bt.onclick = () => celPoe('https://youtu.be/' + v.vid, ok => { if (ok) { bt.textContent = '✓'; bt.disabled = true; bt.setAttribute('aria-label', 'Já está na fila: ' + v.tit); } });
    d.append(b, s); li.append(img, d, bt); ol.append(li);
  }
}
$('#abreYt').onclick = () => { const q = $('#busca').value.trim(); window.open(q ? 'https://www.youtube.com/results?search_query=' + encodeURIComponent(comKaraoke(q)) : 'https://www.youtube.com/', '_blank', 'noopener'); };
