'use strict';
/* TV: cria a sala, é a dona da fila, toca os vídeos e manda o estado para os celulares */
const ESPERA = 10; /* segundos para passar o microfone entre uma música e outra */
const SEM_SINAL = 40000, VIVA = 10, LONGE = 30 * 60000; /* ms sem ouvir um celular; de quantos em quantos segundos a TV diz que está viva; ms que um ausente continua na lista da sala */
/* fase: 'vazia' | 'chamada' (contagem com o nome de quem vai cantar) | 'tocando' */
const TV = { cod: null, F: null, fase: 'vazia', falta: 0, pausado: false, rede: null, id: '', con: new Map(), yt: null, ytPronto: false, tick: 0, seg: 0 };
/* con: pid -> última vez que o celular deu sinal */

function tvSalva() { guarda.set('tv', { cod: TV.cod, F: TV.F, em: Date.now() }); }
const tvNome = pid => TV.F.pessoas[pid].nome;
/* quem está na sala: celular ligado, celular apagado há pouco (sem ter tocado em Sair) ou nome posto na TV */
function tvGente() {
  const F = TV.F;
  return Object.entries(F.pessoas)
    .filter(([pid, p]) => TV.con.has(pid) || (!p.saiu && Date.now() - (p.visto || 0) < LONGE) || (p.tv && (filaDe(F, pid).length || (F.atual && F.atual.pid === pid))))
    .map(([pid, p]) => ({ nome: p.nome, longe: !p.tv && !TV.con.has(pid), canta: !!F.atual && F.atual.pid === pid }))
    .sort((a, b) => a.longe - b.longe);
}
/* a pessoa com esse nome, com ou sem celular; se não existe, cria */
function tvPessoaDaTv(nome) {
  const n = nome.toLowerCase(), ja = Object.keys(TV.F.pessoas).find(pid => tvNome(pid).toLowerCase() === n), pid = ja || sorteia(16, 'abcdefghijklmnopqrstuvwxyz0123456789');
  if (!ja) filaPessoa(TV.F, pid, nome.slice(0, 20)).tv = true;
  if (TV.F.pessoas[pid].tv) TV.F.pessoas[pid].visto = Date.now();
  return { pid, nova: !ja };
}

/* ---------- sala e celulares ---------- */
function tvAbrir(salva) {
  TV.cod = salva ? salva.cod : sorteia(4, LETRAS);
  TV.F = salva ? salva.F : filaNova();
  show('tv'); tvQr(); tvConecta(); tvYt(); tvAcordada();
  TV.tick = setInterval(tvTick, 1000);
  if (TV.F.atual) tvChama(); else tvProxima();
}

function tvLink() { return `${location.origin}${location.pathname}?s=${TV.cod}`; }
const tvTeste = () => /^(localhost|[\d.]+|\[.*\])$/.test(location.hostname);
function tvQr() {
  const q = qrcode(0, 'M'); q.addData(tvLink()); q.make();
  $('#qr').innerHTML = q.createSvgTag({ scalable: true, margin: 0 }); $('#tvCod').textContent = TV.cod;
  /* em IP/localhost o YouTube responde erro 150 para a maioria dos vídeos com direitos autorais; num domínio publicado eles tocam */
  if (tvTeste()) tvAlerta('Endereço só de teste: aqui o YouTube recusa a maioria das músicas. Para valer, abra o karaokê pelo site publicado.');
}
function tvAlerta(txt) { $('#tvAlerta').hidden = !txt; $('#tvAlerta').textContent = txt || ''; }

function tvConecta() {
  TV.id = sorteia(8, LETRAS); let primeira = true;
  TV.rede = redeAbre(TV.cod, tvOuve, ligada => {
    if (ligada && primeira) { primeira = false; TV.rede.manda({ tv: 1, t: 'assumiu', id: TV.id }); }
    tvAlerta(ligada ? '' : 'Sem conexão com os celulares. Tentando de novo…');
    if (ligada) { tvQr(); tvMudou(); }
  });
}
function tvOuve(m) {
  if (m.tv) { if (m.t === 'assumiu' && m.id !== TV.id) tvLargou(); return; }
  const pid = m.de; if (typeof pid !== 'string' || !/^[a-z0-9]{16}$/.test(pid)) return;
  if (m.t === 'tem') TV.rede.manda({ tv: 1, t: 'viva' });
  else if (m.t === 'oi') {
    const nova = !TV.con.has(pid); let p = TV.F.pessoas[pid]; const chegou = !p || p.saiu;
    if (!p) { const n = tvLimpaNome(m.nome).toLowerCase(), velho = Object.keys(TV.F.pessoas).find(x => TV.F.pessoas[x].tv && tvNome(x).toLowerCase() === n); if (velho) { p = filaAssume(TV.F, velho, pid); delete p.tv; } }
    const nome = tvNomeLivre(pid, m.nome), mudou = nova || m.quer || !p || p.nome !== nome;
    TV.con.set(pid, Date.now()); if (mudou) p = filaPessoa(TV.F, pid, nome);
    p.visto = Date.now(); delete p.saiu;
    if (chegou && TV.fase !== 'tocando') toast(`${nome} entrou na sala`); /* tocando, cobriria a letra */
    if (mudou) tvMudou();
  } else if (TV.con.has(pid)) {
    TV.con.set(pid, Date.now()); TV.F.pessoas[pid].visto = Date.now();
    if (m.t === 'tchau') { TV.con.delete(pid); TV.F.pessoas[pid].saiu = true; tvMudou(); } else tvPedido(pid, m);
  }
}
/* a mesma sala foi aberta em outra janela: esta para, senão as duas mandariam filas diferentes */
function tvLargou() {
  clearInterval(TV.tick); TV.rede.fecha(); TV.fase = 'vazia'; if (TV.ytPronto) TV.yt.stopVideo();
  tvAlerta('Esta sala foi aberta em outra janela. Pode fechar esta.'); $('#escolher').close(); document.querySelectorAll('#tv button').forEach(b => { b.disabled = true; });
}
const tvLimpaNome = nome => String(nome || '').replace(/\s+/g, ' ').trim().slice(0, 20) || 'Sem nome';
function tvNomeLivre(pid, nome) {
  const base = tvLimpaNome(nome);
  const usados = new Set(Object.entries(TV.F.pessoas).filter(([p]) => p !== pid).map(([, x]) => x.nome.toLowerCase()));
  let n = base; for (let i = 2; usados.has(n.toLowerCase()); i++) n = `${base} ${i}`;
  return n;
}

async function tvPedido(pid, m) {
  const minhaVez = TV.F.atual && TV.F.atual.pid === pid;
  if (m.t === 'add') {
    const r = await tvAdd(pid, m.link); TV.rede.manda({ tv: 1, t: 'add', para: apelido(pid), n: m.n, ...r });
  } else if (m.t === 'busca') { const b = memBusca(m.q); TV.rede.manda({ tv: 1, t: 'achou', para: apelido(pid), n: m.n, r: b && { em: b.em, r: b.r } }); }
  else if (m.t === 'sug') TV.rede.manda({ tv: 1, t: 'achou', para: apelido(pid), n: m.n, r: memCombina(memLe('memMusicas'), m.q).map(({ vid, tit }) => ({ vid, tit })) });
  else if (m.t === 'guarda') memGuardaBusca(m.q, m.r);
  else if (m.t === 'rem') { if (filaRemover(TV.F, pid, m.id)) tvMudou(); }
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
  if (!filaAdd(TV.F, pid, { vid, tit })) return { ok: false, txt: `Já são ${FILA_MAX} músicas esperando nesse nome.` };
  memGuardaMusica(vid, tit);
  if (TV.fase === 'vazia') tvProxima(); else tvMudou();
  return { ok: true, txt: `Na fila: ${tit}`, vid, tit };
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
  for (const [pid, visto] of TV.con) if (Date.now() - visto > SEM_SINAL) { TV.con.delete(pid); tvMudou(); }
  if (TV.seg % 60 === 59) tvMostraGente(); /* tira da lista quem sumiu faz tempo */
  if (++TV.seg % VIVA === 0) TV.rede.manda({ tv: 1, t: 'viva' });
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
        onError: e => {
          if (TV.fase !== 'tocando') return;
          if ([100, 101, 150].includes(e.data) && !tvTeste()) memEsquece(TV.F.atual.vid);
          toast(`"${TV.F.atual.tit}" não toca aqui. Indo para a próxima.`); tvProxima();
        },
        onAutoplayBlocked: () => toast('Clique no vídeo para o som começar.'),
      },
    });
  };
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => tvAlerta('Não consegui carregar o YouTube. Confira a internet e recarregue a página.'); document.head.append(s);
}
async function tvAcordada() { try { await navigator.wakeLock.request('screen'); } catch (e) {} }
document.addEventListener('visibilitychange', () => { if (TV.cod && !document.hidden) tvAcordada(); });

/* ---------- mostrar ---------- */
function tvMostraGente() { const g = tvGente(); $('#tvGenteTit').textContent = g.length ? `Na sala (${g.length})` : 'Ninguém na sala ainda'; desenhaGente($('#tvGente'), g, 14); escMostra(); }
function tvMudou() {
  tvSalva();
  const a = TV.F.atual, fila = filaOrdem(TV.F).map(m => ({ id: m.id, vid: m.vid, tit: m.tit, pid: m.pid, nome: tvNome(m.pid) }));
  $('#tvVazia').hidden = TV.fase !== 'vazia'; $('#tvChamada').hidden = TV.fase !== 'chamada';
  if (a) { $('#chNome').textContent = tvNome(a.pid); $('#chTit').textContent = a.tit; }
  tvBotaoJa();
  $('#tvQuem').textContent = a ? tvNome(a.pid) : ''; $('#tvTit').textContent = a ? a.tit : 'A fila está vazia';
  if (TV.fase !== 'tocando') $('#tvTit').style.setProperty('--p', '0%');
  $('#tvPausa').disabled = TV.fase !== 'tocando'; $('#tvPausa').textContent = TV.pausado ? 'Continuar' : 'Pausar'; $('#tvPula').disabled = !a;
  tvMostraGente();
  desenhaFila($('#tvFila'), fila, 'Ninguém esperando.', m => [['✕', 'Tirar da fila', () => { if (filaRemover(TV.F, null, m.id)) tvMudou(); }]]);
  TV.rede.manda({
    tv: 1, t: 'est', fase: TV.fase, pausado: TV.pausado,
    nomes: Object.fromEntries([...TV.con.keys()].map(pid => [apelido(pid), tvNome(pid)])),
    gente: tvGente(),
    atual: a && { id: a.id, vid: a.vid, tit: a.tit, nome: tvNome(a.pid), dono: apelido(a.pid) },
    fila: fila.map(({ pid, ...m }) => ({ ...m, dono: apelido(pid) })),
  });
}
function tvBotaoJa() { $('#chJa').textContent = `Começar já (${Math.max(TV.falta, 0)})`; }

$('#chJa').onclick = tvToca;
$('#tvPausa').onclick = tvPausa;
$('#tvPula').onclick = () => tvProxima();
$('#tvCheia').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => toast('Este navegador não deixa usar tela cheia.')); };
$('#tvFim').onclick = () => {
  if (!confirm('Encerrar a sala? A fila será apagada.')) return;
  TV.rede.manda({ tv: 1, t: 'fim' });
  guarda.del('tv'); setTimeout(() => { TV.rede.fecha(); location.href = location.pathname; }, 400);
};
