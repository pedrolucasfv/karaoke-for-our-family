'use strict';
/* MEMÓRIA: a TV guarda as buscas e as músicas que já entraram na fila, para os celulares gastarem menos buscas do YouTube */
/* Fica no navegador da TV e continua valendo depois de encerrar a sala. 30 dias é o prazo do YouTube para guardar esses dados sem renovar. */
const MEM_DIAS = 30, MEM_BUSCAS = 300, MEM_MUSICAS = 500, MEM_SUGESTOES = 5;

/* "Evidências karaokê!" e "evidencias" são a mesma busca */
function chaveBusca(q) {
  const t = String(q || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return t.replace(/\bkaraoke\b/g, ' ').replace(/\s+/g, ' ').trim() || t;
}
/* todas as palavras digitadas aparecem no título, mesmo pela metade; as mais usadas primeiro */
function memCombina(musicas, q) {
  const ps = chaveBusca(q).split(' ').filter(Boolean); if (!ps.length) return [];
  return musicas.filter(m => { const t = chaveBusca(m.tit); return ps.every(p => t.includes(p)); }).sort((a, b) => b.n - a.n || b.em - a.em).slice(0, MEM_SUGESTOES);
}
const memNova = x => Date.now() - x.em < MEM_DIAS * 864e5;
const memLe = k => (guarda.get(k) || []).filter(memNova);

function memBusca(q) { return memLe('memBuscas').find(x => x.q === chaveBusca(q)) || null; }
function memGuardaBusca(q, r) {
  const k = chaveBusca(q).slice(0, 100); if (!k || !Array.isArray(r)) return;
  /* veio de um celular: só passa o que tem cara de resultado */
  const limpo = r.slice(0, 12).filter(v => v && /^[\w-]{11}$/.test(v.vid)).map(v => ({ vid: v.vid, tit: String(v.tit || '').slice(0, 150), canal: String(v.canal || '').slice(0, 80), ...(v.dur > 0 && v.dur < 86400 && { dur: Math.round(v.dur) }) }));
  if (limpo.length) guarda.set('memBuscas', [{ q: k, em: Date.now(), r: limpo }, ...memLe('memBuscas').filter(x => x.q !== k)].slice(0, MEM_BUSCAS));
}
function memGuardaMusica(vid, tit) {
  const l = memLe('memMusicas'), v = l.find(x => x.vid === vid);
  guarda.set('memMusicas', [{ vid, tit, n: (v ? v.n : 0) + 1, em: Date.now() }, ...l.filter(x => x.vid !== vid)].slice(0, MEM_MUSICAS));
}
/* o vídeo não toca mais: some das sugestões e das buscas guardadas */
function memEsquece(vid) {
  guarda.set('memMusicas', memLe('memMusicas').filter(x => x.vid !== vid));
  guarda.set('memBuscas', memLe('memBuscas').map(x => ({ ...x, r: x.r.filter(v => v.vid !== vid) })).filter(x => x.r.length));
}

/* votos de "ficou boa essa versão?": { vid: { pessoa: 1 ou -1 } }, um por pessoa; os vídeos votados há mais tempo saem primeiro */
function memVota(vid, pid, boa) {
  if (!/^[\w-]{11}$/.test(vid)) return;
  const n = guarda.get('memNotas') || {}, v = { ...n[vid], [apelido(pid)]: boa ? 1 : -1 }; delete n[vid];
  guarda.set('memNotas', Object.fromEntries([...Object.entries(n), [vid, v]].slice(-500)));
}
function memSaldos() { const n = guarda.get('memNotas') || {}; return vid => Object.values(n[vid] || {}).reduce((a, b) => a + b, 0); }

/* sorteia uma música para quem está sem ideia; evita as que já tocaram hoje e a última sorteada, enquanto houver outra */
function memSorteia(musicas, tocadas, ultima, acaso) {
  const outras = musicas.filter(m => m.vid !== ultima), novas = outras.filter(m => !tocadas.includes(m.vid)), l = novas.length ? novas : outras.length ? outras : musicas;
  return l[Math.floor(acaso * l.length)] || null;
}

if (typeof module !== 'undefined') module.exports = { chaveBusca, memCombina, memSorteia };
