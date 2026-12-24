'use strict';
/* TV: cria a sala, é a dona da fila, toca os vídeos e manda o estado para os celulares */
const ESPERA = 10; /* segundos para passar o microfone entre uma música e outra */
const SEM_SINAL = 16000;
/* fase: 'vazia' | 'chamada' (contagem com o nome de quem vai cantar) | 'tocando' */
const TV = { cod: null, F: null, fase: 'vazia', falta: 0, pausado: false, peer: null, con: new Map(), yt: null, ytPronto: false, tick: 0 };

function tvSalva() { guarda.set('tv', { cod: TV.cod, F: TV.F, em: Date.now() }); }
const tvNome = pid => TV.F.pessoas[pid].nome;

/* ---------- sala e celulares ---------- */
function tvAbrir(salva) {
  TV.cod = salva ? salva.cod : sorteia(4, LETRAS);
  TV.F = salva ? salva.F : filaNova();
  show('tv'); tvQr(); tvConecta(salva ? 12 : 0); tvYt(); tvAcordada();
  TV.tick = setInterval(tvTick, 1000);
  if (TV.F.atual) tvChama(); else tvProxima();
}

function tvLink() { return `${location.origin}${location.pathname}?s=${TV.cod}`; }
function tvQr() {
  const q = qrcode(0, 'M'); q.addData(tvLink()); q.make();
  $('#qr').innerHTML = q.createSvgTag({ scalable: true, margin: 0 }); $('#tvCod').textContent = TV.cod;
  /* em IP/localhost o YouTube responde erro 150 para a maioria dos vídeos com direitos autorais; num domínio publicado eles tocam */
  if (/^(localhost|[\d.]+|\[.*\])$/.test(location.hostname)) tvAlerta('Endereço só de teste: aqui o YouTube recusa a maioria das músicas. Para valer, abra o karaokê pelo site publicado.');
}
function tvAlerta(txt) { $('#tvAlerta').hidden = !txt; $('#tvAlerta').textContent = txt || ''; }

/* tentativas: ao recarregar a página, o serviço leva alguns segundos para liberar o código antigo */
function tvConecta(tentativas) {
  const peer = TV.peer = new Peer(PREFIXO + TV.cod);
  let caiu = false;
  peer.on('open', () => { if (caiu) tvAlerta(''); caiu = false; });
  peer.on('connection', tvChegou);
  peer.on('disconnected', () => { if (TV.peer === peer && !peer.destroyed) setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 3000); });
  peer.on('error', e => {
    if (e.type === 'unavailable-id') {
      peer.destroy();
      if (tentativas > 0) setTimeout(() => tvConecta(tentativas - 1), 5000);
      else { TV.cod = sorteia(4, LETRAS); tvQr(); tvSalva(); tvConecta(0); }
    } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) {
      caiu = true; tvAlerta('Sem internet para receber celulares novos. Tentando de novo…');
      if (peer.destroyed && TV.peer === peer) setTimeout(() => tvConecta(tentativas), 5000);
    }
  });
}

function tvChegou(c) {
  let pid = null; c.visto = Date.now();
  c.on('data', m => {
    if (!m || typeof m !== 'object') return;
    c.visto = Date.now();
    if (m.t === 'ping') { c.send({ t: 'pong' }); return; }
    if (m.t === 'oi') {
      if (typeof m.pid !== 'string' || !/^[a-z0-9]{16}$/.test(m.pid)) return;
      pid = m.pid; const velha = TV.con.get(pid); TV.con.set(pid, c); if (velha && velha !== c) velha.close();
      filaPessoa(TV.F, pid, tvNomeLivre(pid, m.nome)); tvMudou(); return;
    }
    if (pid) tvPedido(c, pid, m);
  });
  c.on('close', () => { if (pid && TV.con.get(pid) === c) { TV.con.delete(pid); tvMudou(); } });
}
function tvNomeLivre(pid, nome) {
  const base = String(nome || '').replace(/\s+/g, ' ').trim().slice(0, 20) || 'Sem nome';
  const usados = new Set(Object.entries(TV.F.pessoas).filter(([p]) => p !== pid).map(([, x]) => x.nome.toLowerCase()));
  let n = base; for (let i = 2; usados.has(n.toLowerCase()); i++) n = `${base} ${i}`;
  return n;
}

async function tvPedido(c, pid, m) {
  const minhaVez = TV.F.atual && TV.F.atual.pid === pid;
  if (m.t === 'add') {
    const r = await tvAdd(pid, m.link); if (c.open) c.send({ t: 'add', n: m.n, ...r });
  } else if (m.t === 'rem') { if (filaRemover(TV.F, pid, m.id)) tvMudou(); }
  else if (m.t === 'sobe') { if (filaSubir(TV.F, pid, m.id)) tvMudou(); }
  /* o id evita que um toque atrasado pule a música da pessoa seguinte */
  else if (minhaVez && m.id === TV.F.atual.id) { if (m.t === 'pula') tvProxima(); else if (m.t === 'pausa') tvPausa(); else if (m.t === 'ja') tvToca(); }
}

/* confere no YouTube se o vídeo existe e se pode tocar fora de lá, e pega o título */
async function tvAdd(pid, link) {
  const vid = videoDoLink(link);
  if (!vid) return { ok: false, txt: 'Esse não é um link de vídeo do YouTube.' };
  let r;
  try { r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + vid)}`, { signal: AbortSignal.timeout(10000) }); }
  catch (e) { return { ok: false, txt: 'A TV não conseguiu falar com o YouTube. Tente de novo.' }; }
  if (r.status === 401 || r.status === 403) return { ok: false, txt: 'O dono desse vídeo não deixa tocar fora do YouTube. Escolha outra versão.' };
  if (!r.ok) return { ok: false, txt: 'Não achei esse vídeo. Confira o link.' };
  const tit = String((await r.json().catch(() => ({}))).title || 'Música sem título').slice(0, 150);
  if (!filaAdd(TV.F, pid, { vid, tit })) return { ok: false, txt: `Você já tem ${FILA_MAX} músicas esperando.` };
  if (TV.fase === 'vazia') tvProxima(); else tvMudou();
  return { ok: true, txt: `Na fila: ${tit}` };
}

/* ---------- andamento ---------- */
function tvProxima() {
  if (filaAvancar(TV.F)) tvChama();
  else { TV.fase = 'vazia'; if (TV.ytPronto) TV.yt.stopVideo(); tvMudou(); }
}
function tvChama() { TV.fase = 'chamada'; TV.falta = ESPERA; TV.pausado = false; if (TV.ytPronto) TV.yt.stopVideo(); tvMudou(); }
function tvToca() {
  if (TV.fase !== 'chamada') return;
  if (!TV.ytPronto) { toast('Carregando o YouTube…'); TV.falta = 2; return; }
  TV.fase = 'tocando'; TV.pausado = false; TV.yt.loadVideoById(TV.F.atual.vid); tvMudou();
}
function tvPausa() {
  if (TV.fase === 'tocando') { if (TV.pausado) TV.yt.playVideo(); else TV.yt.pauseVideo(); }
}
function tvTick() {
  if (TV.fase === 'chamada' && --TV.falta <= 0) tvToca();
  if (TV.fase === 'chamada') tvBotaoJa();
  if (TV.fase === 'tocando' && TV.ytPronto) { const d = TV.yt.getDuration(); $('#tvTit').style.setProperty('--p', d ? `${100 * TV.yt.getCurrentTime() / d}%` : '0%'); }
  for (const [pid, c] of TV.con) if (Date.now() - c.visto > SEM_SINAL) { TV.con.delete(pid); c.close(); tvMudou(); }
}

function tvYt() {
  window.onYouTubeIframeAPIReady = () => {
    TV.yt = new YT.Player('player', {
      width: '100%', height: '100%', playerVars: { autoplay: 1, rel: 0, fs: 0, playsinline: 1, iv_load_policy: 3, origin: location.origin },
      events: {
        onReady: () => { TV.ytPronto = true; },
        onStateChange: e => {
          if (TV.fase !== 'tocando') return;
          if (e.data === YT.PlayerState.ENDED) tvProxima();
          else if (e.data === YT.PlayerState.PAUSED || e.data === YT.PlayerState.PLAYING) { const p = e.data === YT.PlayerState.PAUSED; if (p !== TV.pausado) { TV.pausado = p; tvMudou(); } }
        },
        onError: () => { if (TV.fase !== 'tocando') return; toast(`"${TV.F.atual.tit}" não toca aqui. Indo para a próxima.`); tvProxima(); },
        onAutoplayBlocked: () => toast('Clique no vídeo para o som começar.'),
      },
    });
  };
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => tvAlerta('Não consegui carregar o YouTube. Confira a internet e recarregue a página.'); document.head.append(s);
}
async function tvAcordada() { try { await navigator.wakeLock.request('screen'); } catch (e) {} }
document.addEventListener('visibilitychange', () => { if (TV.cod && !document.hidden) tvAcordada(); });

/* ---------- mostrar ---------- */
function tvMudou() {
  tvSalva();
  const a = TV.F.atual, fila = filaOrdem(TV.F).map(m => ({ id: m.id, vid: m.vid, tit: m.tit, pid: m.pid, nome: tvNome(m.pid) }));
  $('#tvVazia').hidden = TV.fase !== 'vazia'; $('#tvChamada').hidden = TV.fase !== 'chamada';
  if (a) { $('#chNome').textContent = tvNome(a.pid); $('#chTit').textContent = a.tit; }
  tvBotaoJa();
  $('#tvQuem').textContent = a ? tvNome(a.pid) : ''; $('#tvTit').textContent = a ? a.tit : 'A fila está vazia';
  if (TV.fase !== 'tocando') $('#tvTit').style.setProperty('--p', '0%');
  $('#tvPausa').disabled = TV.fase !== 'tocando'; $('#tvPausa').textContent = TV.pausado ? 'Continuar' : 'Pausar'; $('#tvPula').disabled = !a;
  const n = TV.con.size; $('#tvGente').textContent = n === 1 ? '1 celular na sala' : `${n} celulares na sala`;
  desenhaFila($('#tvFila'), fila, 'Ninguém esperando.', m => [['✕', 'Tirar da fila', () => { if (filaRemover(TV.F, null, m.id)) tvMudou(); }]]);
  for (const [pid, c] of TV.con) if (c.open) c.send({
    t: 'est', nome: tvNome(pid), fase: TV.fase, pausado: TV.pausado,
    atual: a && { id: a.id, tit: a.tit, nome: tvNome(a.pid), meu: a.pid === pid },
    fila: fila.map(({ pid: dono, ...m }) => ({ ...m, meu: dono === pid })),
  });
}
function tvBotaoJa() { $('#chJa').textContent = `Começar já (${Math.max(TV.falta, 0)})`; }

$('#chJa').onclick = tvToca;
$('#tvPausa').onclick = tvPausa;
$('#tvPula').onclick = () => tvProxima();
$('#tvCheia').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => toast('Este navegador não deixa usar tela cheia.')); };
$('#tvFim').onclick = () => {
  if (!confirm('Encerrar a sala? A fila será apagada.')) return;
  for (const c of TV.con.values()) if (c.open) c.send({ t: 'fim' });
  guarda.del('tv'); setTimeout(() => { TV.peer.destroy(); location.href = location.pathname; }, 400);
};
