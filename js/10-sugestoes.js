'use strict';
/* SUGESTÕES: nomes de músicas dos cantores que estão no histórico da pessoa. Só tocar num nome gasta busca do YouTube */
/* O título do vídeo não diz qual parte é o cantor; quem descobre é o catálogo aberto do iTunes (sem chave), que também dá as músicas mais ouvidas dele.
   Cada título e cada cantor são perguntados uma vez e guardados no celular por 30 dias. Se o catálogo falhar, a seção só não aparece. */
const SUG_DIAS = 30, SUG_CANTORES = 4, SUG_TITULOS = 8, SUG_MOSTRA = 6;
let sugLista = [], sugPos = 0, sugRodando = false, sugDeNovo = false;

/* "KARAOKÊ - Garganta (Ao Vivo) | HD" -> "Garganta" */
function sugLimpa(tit) {
  return String(tit).replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/(?<!\p{L})(kara[oô]k[eêé]\p{L}*|playback|instrumental|official|oficial|v[ií]deo|clipe|remaster\p{L}*|lyrics?|letra|legendado|ao vivo|live|vers[aã]o|backing vocals?|hd|4k)(?!\p{L})/giu, ' ')
    .replace(/[|–—\-_:"“”•]+/g, ' ').replace(/\s+/g, ' ').trim();
}
const sugNome = t => t.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/\s+[-–]\s.*$/, '').replace(/\s+/g, ' ').trim();

/* ---------- já cantada hoje ---------- */
/* a mesma música em outra versão: as palavras de um título cabem no outro, tirando enfeites e palavrinhas */
const palavras = t => new Set(chaveBusca(sugLimpa(t)).split(' ').filter(p => p.length > 1 && !/^(com|de|da|do|das|dos|os|as|no|na|em|um|uma|the|and|of|tom|original|feat|ft)$/.test(p)));
function mesmaMusica(a, b) {
  const x = palavras(a), y = palavras(b), [menor, maior] = x.size < y.size ? [x, y] : [y, x];
  return menor.size > 1 && menor.size / maior.size >= 0.5 && [...menor].every(p => maior.has(p));
}
/* a TV sabe por TV.F; o celular, pelo estado que ela manda */
function hojeListas() {
  if (TV.F) return { fila: [TV.F.atual, ...TV.F.musicas].filter(Boolean).map(m => ({ ...m, nome: tvNomes(m) })), tocadas: tvTocadas() };
  const s = CEL.est; return s ? { fila: [s.atual, ...s.fila].filter(Boolean), tocadas: s.hoje || [] } : { fila: [], tocadas: [] };
}
function hojePinta(lis) {
  const { fila, tocadas } = hojeListas();
  for (const li of lis || document.querySelectorAll('li[data-vid]')) {
    const igual = m => m.vid === li.dataset.vid || mesmaMusica(m.tit, li.dataset.tit), f = fila.find(igual), t = !f && tocadas.find(igual);
    const p = li.querySelector('.hoje'), txt = f ? `Já está na fila: ${f.nome}` : t ? `Já tocou hoje: ${t.nome}` : ''; if (p.textContent !== txt) p.textContent = txt;
  }
}

/* o resultado precisa aparecer no título: vale mais o cantor, depois o nome da música */
function sugEscolhe(tit, res) {
  const t = ` ${chaveBusca(tit)} `, tem = x => { const k = chaveBusca(x); return !!k && t.includes(` ${k} `); };
  const bons = res.filter(r => r.artistId && !/kara|tribut|playback|cover/i.test(r.artistName));
  return bons.find(r => tem(r.artistName)) || bons.find(r => tem(sugNome(r.trackName))) || null;
}
/* um nome por cantor de cada vez, sem repetir, sem medley (A / B) e sem o que a pessoa já cantou */
function sugMistura(cantores, titulos) {
  const jas = titulos.map(t => ` ${chaveBusca(t)} `), vistos = new Set(), filas = cantores.map(c => c.musicas.map(nome => ({ nome, cantor: c.nome }))), sai = [];
  while (filas.some(f => f.length)) for (const f of filas) while (f.length) {
    const m = f.shift(), k = chaveBusca(m.nome); if (!k || m.nome.includes(' / ') || vistos.has(k) || jas.some(t => t.includes(` ${k} `))) continue;
    vistos.add(k); sai.push(m); break;
  }
  return sai;
}

async function sugPede(rota, p) {
  const r = await fetch(`https://itunes.apple.com/${rota}?` + new URLSearchParams({ country: 'BR', entity: 'song', ...p }), { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('itunes'); return (await r.json()).results || [];
}
const sugGuardado = k => Object.fromEntries(Object.entries(guarda.get(k) || {}).filter(([, x]) => Date.now() - x.em < SUG_DIAS * 864e5));
async function sugCantorDe(v) {
  const g = sugGuardado('sugTit'); if (g[v.vid]) return g[v.vid].id;
  const q = sugLimpa(v.tit), a = q && sugEscolhe(v.tit, await sugPede('search', { media: 'music', limit: 10, term: q })), id = a ? a.artistId : 0;
  g[v.vid] = { id, em: Date.now() }; guarda.set('sugTit', g); return id;
}
async function sugMusicasDe(id) {
  const g = sugGuardado('sugCantor'); if (g[id]) return g[id];
  const r = await sugPede('lookup', { id, limit: 50 }), dono = r.find(x => x.wrapperType === 'artist'); if (!dono) return null;
  const musicas = [...new Set(r.filter(x => x.wrapperType === 'track' && x.artistId === id).map(x => sugNome(x.trackName)))].slice(0, 25);
  g[id] = { nome: dono.artistName, musicas, em: Date.now() }; guarda.set('sugCantor', g); return g[id];
}

async function sugAtualiza() {
  if (sugRodando) { sugDeNovo = true; return; }
  sugRodando = true;
  const l = histOrdena(histLe()), cantores = new Map();
  try {
    for (const v of l.slice(0, SUG_TITULOS)) {
      const id = await sugCantorDe(v); if (id && !cantores.has(id)) { const c = await sugMusicasDe(id); if (c) cantores.set(id, c); }
      if (cantores.size >= SUG_CANTORES) break;
    }
  } catch (e) { /* sem catálogo agora: mostra o que deu */ }
  sugLista = sugMistura([...cantores.values()], l.map(v => v.tit)); sugPos = 0; sugMostra();
  sugRodando = false; if (sugDeNovo) { sugDeNovo = false; sugAtualiza(); }
}
function sugMostra() {
  $('#sug').hidden = !sugLista.length; $('#sugMais').hidden = sugLista.length <= SUG_MOSTRA;
  if (sugPos >= sugLista.length) sugPos = 0;
  $('#sugNomes').replaceChildren(...sugLista.slice(sugPos, sugPos + SUG_MOSTRA).map(m => {
    const b = document.createElement('button'), s = document.createElement('small'); b.type = 'button'; b.className = 'bt'; b.textContent = m.nome; s.textContent = m.cantor; b.append(s);
    b.onclick = () => { $('#busca').value = `${m.nome} ${m.cantor}`; $('#formBusca').requestSubmit(); }; return b;
  }));
}
$('#sugMais').onclick = () => { sugPos += SUG_MOSTRA; sugMostra(); };

if (typeof module !== 'undefined') module.exports = { sugLimpa, sugNome, sugEscolhe, sugMistura, mesmaMusica, palavras, sugPede };
