'use strict';
/* LETRA: a letra da música no celular. A que está tocando na TV abre em tela cheia; a de uma lista abre dentro da linha, junto com a prévia */
/* A caixa da letra (#leCaixa) é uma só: mora na janela #letra e muda para a linha quando preciso (letraAbre, letraGuarda) */
/* Vem do LRCLIB (aberto, sem chave, letras mandadas por voluntários). Só o nome da música vai para lá, e a letra fica guardada neste celular. */
const LETRA_GUARDA = 60;
const LETRA = { vez: 0, segue: false, vid: '' }; /* segue = aberta pela música da TV: troca junto com ela */

/* tira o que os canais de karaokê põem no título e atrapalha a procura */
const letraLimpa = t => sugLimpa(String(t).replace(/(?<!\p{L})(com letra|tom original|no estilo d[eoa]|in the style of|made famous by|with lyrics|sing king|karafun|(meio )?tom (abaixo|acima)|(duas|2) vozes|(fundo|segunda) voz|completo|estilo)(?!\p{L})/giu, ' ')).replace(/[&,.!?/]+/g, ' ').replace(/\s+/g, ' ').trim();
/* o nome da música precisa estar no título; ganha quem tem também o cantor. certo = os dois batem */
function letraEscolhe(tit, res) {
  const t = ` ${chaveBusca(letraLimpa(tit))} `, pt = palavras(tit); let melhor = null;
  for (const r of res) {
    if (r.instrumental || !r.plainLyrics) continue;
    const nome = chaveBusca(sugNome(r.trackName)); if (!nome || !t.includes(` ${nome} `)) continue;
    const c = [...palavras(r.artistName)], bate = c.filter(p => pt.has(p)).length, certo = bate > 0 && bate / c.length >= 0.5;
    if ([...palavras(nome)].every(p => c.includes(p))) continue; /* o "nome da música" era só o nome do cantor */
    const outra = chaveBusca(r.trackName) !== nome ? (/remix|muppet|medley|ac[uú]stic|acoustic|demo/i.test(r.trackName) ? 2 : 1) : 0; /* de preferência a gravação comum */
    const pontos = (certo ? 100 : 0) + nome.length * 3 - outra; if (!melhor || pontos > melhor.pontos) melhor = { r, certo, pontos };
  }
  return melhor;
}
async function letraPede(p, deNovo) {
  const r = await fetch('https://lrclib.net/api/search?' + new URLSearchParams(p), { signal: AbortSignal.timeout(12000) });
  if (!deNovo && (r.status === 429 || r.status >= 500)) { await new Promise(f => setTimeout(f, 2000)); return letraPede(p, true); } /* muita gente ao mesmo tempo */
  if (!r.ok) throw new Error('lrclib'); return r.json();
}
/* primeiro pelo título; se não der certeza, o catálogo do iTunes diz qual é a música e o cantor */
async function letraAcha(tit) {
  const q = letraLimpa(tit); if (!q) return null;
  const a = letraEscolhe(tit, await letraPede({ q })); if (a && a.certo) return a.r;
  let m = null; try { m = sugEscolhe(tit, await sugPede('search', { media: 'music', limit: 10, term: q })); } catch (e) {}
  if (m) {
    const nome = sugNome(m.trackName), b = letraEscolhe(`${nome} ${m.artistName}`, await letraPede({ track_name: nome, artist_name: m.artistName }));
    if (b && (b.certo || !a)) return b.r;
  }
  return a && a.r;
}
/* ---------- tela ---------- */
const letraGuardadas = () => guarda.get('letras') || [];
const letraVe = () => $('#letra').open || !!document.querySelector('li #leCaixa');
function letraNome(nome, cantor) { $('#leTit').textContent = nome; $('#leCantor').textContent = cantor; $('#leDe').textContent = cantor ? `${nome}, ${cantor}` : ''; }
function letraGuarda() { LETRA.vez++; $('#letra').append($('#leCaixa')); if (CEL.casa) celAcesa(false); }
function letraMostra(l) {
  letraNome(l.nome, l.cantor); letraRecado(''); $('#leTxt').textContent = l.txt; $('#leTxt').scrollTop = 0; $('#leOutra').hidden = false;
}
function letraUsa(vid, r) {
  const l = { vid, nome: r.trackName, cantor: r.artistName, txt: r.plainLyrics.trim() };
  guarda.set('letras', [l, ...letraGuardadas().filter(x => x.vid !== vid)].slice(0, LETRA_GUARDA)); letraMostra(l);
}
function letraRecado(txt) { $('#leRecado').textContent = txt; $('#leRecado').hidden = !txt; }
async function letraAbre(m, segue, lugar) {
  if (lugar) lugar.append($('#leCaixa')); else { previaFecha(); if (!$('#letra').open) $('#letra').showModal(); }
  const v = ++LETRA.vez, ja = letraGuardadas().find(x => x.vid === m.vid); LETRA.segue = !!segue; LETRA.vid = m.vid;
  $('#leTxt').textContent = ''; $('#leLista').replaceChildren(); $('#leOutra').open = false; $('#leBusca').value = letraLimpa(m.tit);
  celAcesa(true); if (ja) { letraMostra(ja); return; }
  letraNome(m.tit, ''); $('#leOutra').hidden = true; letraRecado('Procurando a letra…');
  let r = null, erro = false; try { r = await letraAcha(m.tit); } catch (e) { erro = true; }
  if (v !== LETRA.vez) return;
  if (r) { letraUsa(m.vid, r); return; }
  letraRecado(erro ? 'Não deu para procurar a letra agora. Tente de novo daqui a pouco.' : 'Não achei a letra desta música. Procure pelo nome e pelo cantor aqui embaixo.');
  $('#leOutra').hidden = false; $('#leOutra').open = true;
}
/* a pessoa procura do jeito dela e escolhe; a escolha fica valendo para aquele vídeo */
$('#formLetra').onsubmit = async e => {
  e.preventDefault(); const q = $('#leBusca').value.trim(), v = LETRA.vez, vid = LETRA.vid; if (!q) return;
  const diz = t => { const li = document.createElement('li'); li.textContent = t; $('#leLista').replaceChildren(li); };
  $('#leBusca').blur(); diz('Procurando…'); let l;
  try { l = (await letraPede({ q })).filter(r => r.plainLyrics && !r.instrumental).slice(0, 8); } catch (x) { if (v === LETRA.vez) diz('Não deu para procurar agora. Tente de novo daqui a pouco.'); return; }
  if (v !== LETRA.vez) return; if (!l.length) { diz('Não achei. Tente só o nome da música e o cantor.'); return; }
  $('#leLista').replaceChildren(...l.map(r => {
    const li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('small'); b.type = 'button'; b.className = 'bt'; b.textContent = r.trackName; s.textContent = r.artistName; b.append(s);
    b.onclick = () => { LETRA.vez++; $('#leOutra').open = false; $('#leLista').replaceChildren(); letraUsa(vid, r); }; li.append(b); return li;
  }));
};
$('#leFecha').onclick = () => $('#letra').close();
$('#letra').onclose = () => { if ($('#letra').open) return; /* o aviso de fechar chega depois; outra letra já pode ter aberto */ LETRA.vez++; if (CEL.casa) celAcesa(false); else celMostra(); };
/* a TV mudou: a letra aberta acompanha a música que está tocando */
function letraSegue(a) { if ($('#letra').open && LETRA.segue && a && a.vid !== LETRA.vid) letraAbre(a, true); }
$('#celLetra').onclick = () => { const a = CEL.est && CEL.est.atual; if (a) letraAbre(a, true); };

if (typeof module !== 'undefined') module.exports = { letraLimpa, letraEscolhe, letraAcha };
