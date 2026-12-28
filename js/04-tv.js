'use strict';
/* TV: cria a sala, é a dona da fila, toca os vídeos e manda o estado para os celulares */
/* opções da sala: quem está na TV escolhe, e valem também para as próximas salas abertas nela.
   confirma: a pessoa precisa tocar em "Vou cantar"; espera: segundos da contagem; sorteia: sorteia sozinha quando a fila fica vazia; segue: os celulares podem acompanhar o vídeo */
const OPCOES = { confirma: true, espera: 15, sorteia: true, segue: false };
const tvOp = () => ({ ...OPCOES, ...guarda.get('opcoes') });
const SEM_SINAL = 40000, VIVA = 10, SEM_IDEIA = 30, SEGUINTE = 20, LONGE = 30 * 60000; /* ms sem ouvir um celular; de quantos em quantos segundos a TV diz que está viva; segundos de fila vazia até sortear uma música; segundos finais da música em que aparece quem canta depois; ms que um ausente continua na lista da sala */
/* fase: 'vazia' | 'chamada' (contagem com o nome de quem vai cantar) | 'tocando' */
const TV = { cod: null, F: null, fase: 'vazia', falta: 0, vai: false, livre: null, ultLivre: '', semLivre: false, vazio: 0, tocou: 0, durVista: {}, pausado: false, rede: null, id: '', con: new Map(), yt: null, ytPronto: false, tick: 0, seg: 0, segue: 0 };
/* con: pid -> última vez que o celular deu sinal */

function tvSalva() { guarda.set('tv', { cod: TV.cod, F: TV.F, em: Date.now() }); }
const tvNome = pid => TV.F.pessoas[pid].nome;
const tvNomes = m => m.com ? `${tvNome(m.pid)} e ${tvNome(m.com)}` : tvNome(m.pid);
const tvCanta = pid => filaCanta(TV.F.atual, pid);
const tvTemMusica = pid => tvCanta(pid) || TV.F.musicas.some(m => filaCanta(m, pid));
/* quem está na sala: celular ligado, celular apagado há pouco (sem ter tocado em Sair) ou nome posto na TV */
function tvGente() {
  const F = TV.F;
  return Object.entries(F.pessoas)
    .filter(([pid, p]) => !p.todos && (TV.con.has(pid) || (!p.saiu && Date.now() - (p.visto || 0) < LONGE) || (p.tv && tvTemMusica(pid))))
    .map(([pid, p]) => ({ nome: p.nome, dono: apelido(pid), longe: !p.tv && !TV.con.has(pid), canta: tvCanta(pid) }))
    .sort((a, b) => a.longe - b.longe);
}
/* a pessoa com esse nome, com ou sem celular; se não existe, cria */
function tvPessoaDaTv(nome) {
  const n = nome.toLowerCase(), ja = Object.keys(TV.F.pessoas).find(pid => tvNome(pid).toLowerCase() === n), pid = ja || sorteia(16, 'abcdefghijklmnopqrstuvwxyz0123456789');
  if (!ja) filaPessoa(TV.F, pid, nome.slice(0, 20)).tv = true;
  if (TV.F.pessoas[pid].tv) TV.F.pessoas[pid].visto = Date.now();
  return { pid, nova: !ja };
}
/* o pedido deu errado: não deixa na sala um nome criado só para ele */
function tvDesfaz({ pid, nova }) { if (nova && TV.F.pessoas[pid] && TV.F.pessoas[pid].tv && !tvTemMusica(pid)) { delete TV.F.pessoas[pid]; tvMudou(); } }

/* ---------- sala e celulares ---------- */
function tvAbrir(salva) {
  TV.cod = salva ? salva.cod : sorteia(4, LETRAS);
  TV.F = salva ? salva.F : filaNova();
  if (TV.F.atual || Object.values(TV.F.pessoas).some(p => p.ult)) TV.F.comecou = true; /* sala salva que já estava cantando */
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
    if (!p) { const n = tvLimpaNome(m.nome).toLowerCase(), velho = Object.keys(TV.F.pessoas).find(x => TV.F.pessoas[x].tv && tvNome(x).toLowerCase() === n); if (velho) { p = filaAssume(TV.F, velho, pid); delete p.tv; delete p.todos; } }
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
  tvAlerta('Esta sala foi aberta em outra janela. Pode fechar esta.'); $('#escolher').close(); $('#opcoes').close(); document.querySelectorAll('#tv button').forEach(b => { b.disabled = true; });
}
const tvLimpaNome = nome => String(nome || '').replace(/\s+/g, ' ').trim().slice(0, 20) || 'Sem nome';
function tvNomeLivre(pid, nome) {
  const base = tvLimpaNome(nome);
  const usados = new Set(Object.entries(TV.F.pessoas).filter(([p]) => p !== pid).map(([, x]) => x.nome.toLowerCase()));
  let n = base; for (let i = 2; usados.has(n.toLowerCase()); i++) n = `${base} ${i}`;
  return n;
}

async function tvPedido(pid, m) {
  if (m.t === 'add') {
    /* dueto: com = apelido de quem está na sala; comNome = nome de quem não tem celular */
    const c = typeof m.com === 'string' ? { pid: Object.keys(TV.F.pessoas).find(x => apelido(x) === m.com) } : m.comNome ? tvPessoaDaTv(tvLimpaNome(m.comNome)) : {};
    const r = m.troca ? await tvTroca(pid, m.troca, m.link) : await tvAdd(pid, m.link, c.pid); if (!r.ok) tvDesfaz(c); TV.rede.manda({ tv: 1, t: 'add', para: apelido(pid), n: m.n, ...r });
  } else if (m.t === 'busca') { const b = memBusca(m.q); TV.rede.manda({ tv: 1, t: 'achou', para: apelido(pid), n: m.n, r: b && { em: b.em, r: b.r } }); }
  else if (m.t === 'sug') TV.rede.manda({ tv: 1, t: 'achou', para: apelido(pid), n: m.n, r: memCombina(memLe('memMusicas'), m.q).map(({ vid, tit }) => ({ vid, tit })) });
  else if (m.t === 'notas') { const s = memSaldos(); TV.rede.manda({ tv: 1, t: 'achou', para: apelido(pid), n: m.n, r: Object.fromEntries((Array.isArray(m.q) ? m.q : []).slice(0, 12).map(v => [v, s(v)]).filter(x => x[1])) }); }
  else if (m.t === 'nota') memVota(String(m.vid), pid, !!m.boa);
  else if (m.t === 'guarda') memGuardaBusca(m.q, m.r);
  else if (m.t === 'rem') { if (filaRemover(TV.F, pid, m.id) || filaSaiDueto(TV.F, pid, m.id)) tvMudou(); }
  else if (m.t === 'sobe') { if (filaSubir(TV.F, pid, m.id)) tvMudou(); }
  else if (m.t === 'depois') tvDepois(pid, m.id);
  else if (m.t === 'livre') { if (!TV.livre) tvSorteia(); }
  else if (m.t === 'segue') { TV.segue = Date.now(); tvPos(pid, m.n); }
  else if (m.t === 'eu') tvPegaLivre(pid, m.vid);
  /* o id evita que um toque atrasado pule a música da pessoa seguinte */
  else if (tvCanta(pid) && m.id === TV.F.atual.id) { if (m.t === 'pula') tvProxima(); else if (m.t === 'pausa') tvPausa(); else if (m.t === 'ja') tvToca(); else if (m.t === 'volta') tvRecomeca(); }
}
async function tvTroca(pid, id, link) {
  const vid = videoDoLink(link), v = vid ? await videoInfo(vid) : { ok: false, txt: 'Esse não é um link de vídeo do YouTube.' }; if (!v.ok) return v;
  if (!filaTroca(TV.F, pid, id, { vid, tit: v.tit })) return { ok: false, txt: 'Não deu para trocar: a música antiga já saiu da fila.' };
  memGuardaMusica(vid, v.tit); tvMudou(); return { ok: true, txt: `Trocada por: ${v.tit}`, vid, tit: v.tit };
}
/* músicas que já tocaram nesta sala (uma sala salva por versão antiga só tem os códigos) */
const tvTocadas = () => (TV.F.tocadas || []).filter(m => m && m.vid);
/* a duração serve para dizer quanto falta para cada um; cada vídeo é perguntado uma vez */
async function tvDuracoes() {
  const V = TV.durVista, semDur = () => [TV.F.atual, ...TV.F.musicas].filter(m => m && !m.dur), sem = semDur().filter(m => !(m.vid in V)).map(m => m.vid); let mudou = false;
  if (sem.length) { sem.forEach(v => { V[v] = 0; }); Object.assign(V, await ytDuracoes([...new Set(sem)])); }
  for (const m of semDur()) if (V[m.vid]) { m.dur = V[m.vid]; mudou = true; }
  if (mudou) tvMudou();
}
function tvResta() {
  const a = TV.F.atual; if (!a) return 0;
  if (TV.fase !== 'tocando') return TV.falta + (a.dur || DUR_MEDIA);
  return Math.round((TV.yt.getDuration() || a.dur || DUR_MEDIA) - (TV.yt.getCurrentTime() || 0));
}
/* em que segundo o vídeo está, para os celulares que acompanham; só manda se algum pediu há pouco (js/14-acompanhar.js) */
function tvPos(pid, n) {
  if (!TV.F.atual || TV.fase !== 'tocando' || !tvOp().segue || Date.now() - TV.segue > 40000) return;
  TV.rede.manda({ tv: 1, t: 'pos', vid: TV.F.atual.vid, s: TV.yt.getCurrentTime() || 0, anda: TV.yt.getPlayerState() === YT.PlayerState.PLAYING, ...(pid && { para: apelido(pid), n }) });
}
function tvRecomeca() { if (TV.fase !== 'tocando') return; TV.yt.seekTo(0, true); TV.yt.playVideo(); setTimeout(tvMudou, 500); }
/* tocou o bastante para a pessoa saber se a versão era boa */
function tvPedeNota() { const a = TV.F.atual; for (const p of [a.pid, a.com]) if (p) TV.rede.manda({ tv: 1, t: 'nota', para: apelido(p), vid: a.vid, tit: a.tit }); }

async function tvAdd(pid, link, com) {
  const vid = videoDoLink(link);
  if (!vid) return { ok: false, txt: 'Esse não é um link de vídeo do YouTube.' };
  const v = await videoInfo(vid); if (!v.ok) return v;
  const tit = v.tit;
  if (!filaAdd(TV.F, pid, com && com !== pid ? { vid, tit, com } : { vid, tit })) return { ok: false, txt: `Já são ${FILA_MAX} músicas esperando nesse nome.` };
  memGuardaMusica(vid, tit);
  if (TV.fase === 'vazia') tvProxima(); else tvMudou();
  return { ok: true, txt: `Na fila${com && com !== pid ? ` em dueto com ${tvNome(com)}` : ''}: ${tit}`, vid, tit };
}

/* ---------- intervalo, vez para depois e música com cantor livre ---------- */
/* no intervalo a música que está tocando termina, mas ninguém é chamado e nenhuma contagem anda */
const tvParada = () => !!TV.F.intervalo && TV.fase !== 'tocando';
function tvIntervalo() {
  TV.F.intervalo = !TV.F.intervalo;
  if (TV.F.intervalo) { TV.livre = null; if (TV.fase === 'tocando') toast('Quando esta música acabar, a festa entra em intervalo.'); }
  if (!TV.F.intervalo && TV.fase === 'chamada') tvChama(); else tvMudou();
}
const tvAvisa = (pid, txt, mais) => TV.rede.manda({ tv: 1, t: 'aviso', para: apelido(pid), txt, ...mais });
/* vale para quem está sendo chamado e para o próximo da fila; sem mais ninguém, não há para onde passar */
function tvDepois(pid, id) {
  const F = TV.F, a = F.atual, prox = filaOrdem(F)[0];
  if (TV.fase === 'chamada' && a.id === id && filaCanta(a, pid)) { if (F.musicas.some(m => m.pid !== a.pid)) { filaDevolve(F); tvProxima(); } }
  else if (prox && prox.id === id && filaCanta(prox, pid) && F.musicas.some(m => m.pid !== prox.pid)) { filaDepois(F, prox.pid); tvMudou(); }
  else return;
  tvAvisa(pid, 'Tudo bem! Sua música ficou para depois.');
}
function tvSorteia() {
  if (TV.fase !== 'vazia' || TV.F.musicas.length || tvParada()) return;
  const m = memSorteia(memLe('memMusicas'), tvTocadas().map(m => m.vid), TV.ultLivre, Math.random()); if (!m) return;
  TV.livre = { vid: m.vid, tit: m.tit }; TV.ultLivre = m.vid; tvMudou();
}
function tvPegaLivre(pid, vid) {
  const m = TV.livre;
  if (!m || m.vid !== vid) { if (!tvCanta(pid)) tvAvisa(pid, 'Essa música já foi. Alguém tocou antes de você.'); return; }
  TV.livre = null; filaAdd(TV.F, pid, m); memGuardaMusica(m.vid, m.tit);
  tvAvisa(pid, 'A música é sua!', m); tvProxima();
}
function tvTodos() {
  const m = TV.livre; if (!m) return;
  const { pid } = tvPessoaDaTv('Todo mundo'); TV.F.pessoas[pid].todos = true;
  TV.F.comecou = true; TV.livre = null; filaAdd(TV.F, pid, m); tvProxima();
}

/* ---------- andamento ---------- */
/* a primeira música espera alguém tocar em Começar na TV; depois disso a fila anda sozinha, mesmo que esvazie no meio da festa */
function tvComeca() { TV.F.comecou = true; tvProxima(); }
function tvProxima() {
  if (TV.fase === 'tocando' && TV.tocou > 45) tvPedeNota();
  if (TV.F.comecou && filaAvancar(TV.F)) tvChama();
  else { TV.fase = 'vazia'; if (TV.ytPronto) TV.yt.stopVideo(); tvMudou(); }
}
function tvChama() { TV.fase = 'chamada'; TV.falta = tvOp().espera; TV.vai = false; TV.pausado = false; if (TV.ytPronto) TV.yt.stopVideo(); tvMudou(); }
/* sala que não pede confirmação, ou sem celular para confirmar (nome posto na TV, ou a TV sem conexão): a música começa sozinha no fim da contagem */
const tvSozinha = () => !tvOp().confirma || TV.F.pessoas[TV.F.atual.pid].tv || !TV.rede.ligada();
function tvPrazo() {
  if (TV.vai || tvSozinha()) { tvToca(); return; }
  const a = TV.F.atual, quem = tvNomes(a) + (a.com ? ' não responderam' : ' não respondeu'), volta = filaFaltou(TV.F);
  toast(volta ? `${quem}. A música volta mais tarde.` : `${quem} de novo. A música saiu da fila.`);
  for (const p of [a.pid, a.com]) if (p) tvAvisa(p, volta ? 'Você não confirmou e perdeu a vez. A música volta mais tarde.' : 'Você não confirmou de novo. A música saiu da fila.');
  tvProxima();
}
function tvToca() {
  if (TV.fase !== 'chamada' || tvParada()) return;
  TV.vai = true;
  if (!TV.ytPronto) { toast('Carregando o YouTube…'); TV.falta = 2; return; }
  TV.fase = 'tocando'; TV.pausado = false; TV.semLivre = false; TV.tocou = 0; TV.F.tocadas = [...tvTocadas(), { vid: TV.F.atual.vid, tit: TV.F.atual.tit, nome: tvNomes(TV.F.atual) }].slice(-200); TV.yt.loadVideoById(TV.F.atual.vid); tvMudou();
}
function tvPausa() {
  if (TV.fase === 'tocando') { if (TV.pausado) TV.yt.playVideo(); else TV.yt.pauseVideo(); }
}
/* no rodapé, e não em cima do vídeo: o YouTube não permite cobrir o player, e taparia a letra */
function tvSeguinte() {
  const d = TV.fase === 'tocando' && TV.ytPronto ? TV.yt.getDuration() : 0, m = filaOrdem(TV.F)[0], fim = d > 0 && d - TV.yt.getCurrentTime() <= SEGUINTE;
  const txt = !fim ? '' : TV.F.intervalo ? 'A seguir: intervalo' : m ? `A seguir: ${tvNomes(m)}` : '';
  $('#tvSeguinte').hidden = !txt; if ($('#tvSeguinte').textContent !== txt) $('#tvSeguinte').textContent = txt;
}
function tvTick() {
  if (TV.fase === 'chamada' && !tvParada() && --TV.falta <= 0) tvPrazo();
  /* a festa parou por falta de ideia: sorteia sozinha uma vez */
  TV.vazio = TV.fase === 'vazia' && TV.F.comecou && !TV.livre && !TV.semLivre && !tvParada() && tvOp().sorteia ? TV.vazio + 1 : 0;
  if (TV.vazio >= SEM_IDEIA) { TV.vazio = 0; tvSorteia(); }
  if (TV.fase === 'chamada') tvBotaoJa();
  tvSeguinte();
  if (TV.fase === 'tocando' && TV.ytPronto) { if (!TV.pausado) TV.tocou++; const d = TV.yt.getDuration(); $('#tvTit').style.setProperty('--p', d ? `${100 * TV.yt.getCurrentTime() / d}%` : '0%'); }
  for (const [pid, visto] of TV.con) if (Date.now() - visto > SEM_SINAL) { TV.con.delete(pid); tvMudou(); }
  if (TV.seg % 60 === 59) tvMostraGente(); /* tira da lista quem sumiu faz tempo */
  if (TV.seg % 3 === 0) tvPos();
  if (++TV.seg % VIVA === 0) TV.rede.manda({ tv: 1, t: 'viva' });
}

function tvYt() {
  ytApi().then(() => {
    TV.yt = new YT.Player('player', {
      width: '100%', height: '100%', playerVars: { autoplay: 1, rel: 0, fs: 0, playsinline: 1, iv_load_policy: 3, origin: location.origin },
      events: {
        onReady: () => { TV.ytPronto = true; },
        onStateChange: e => {
          if (TV.fase !== 'tocando') return;
          if (e.data === YT.PlayerState.ENDED) tvProxima();
          else if (e.data === YT.PlayerState.PAUSED || e.data === YT.PlayerState.PLAYING) { const p = e.data === YT.PlayerState.PAUSED; const nova = !p && !TV.F.atual.real; if (nova) { TV.F.atual.dur = Math.round(TV.yt.getDuration()) || TV.F.atual.dur; TV.F.atual.real = true; } if (nova || p !== TV.pausado) { TV.pausado = p; tvMudou(); } }
        },
        onError: e => {
          if (TV.fase !== 'tocando') return;
          if ([100, 101, 150].includes(e.data) && !tvTeste()) memEsquece(TV.F.atual.vid);
          toast(`"${TV.F.atual.tit}" não toca aqui. Indo para a próxima.`); tvProxima();
        },
        onAutoplayBlocked: () => toast('Clique no vídeo para o som começar.'),
      },
    });
  }, () => tvAlerta('Não consegui carregar o YouTube. Confira a internet e recarregue a página.'));
}
async function tvAcordada() { try { await navigator.wakeLock.request('screen'); } catch (e) {} }
document.addEventListener('visibilitychange', () => { if (TV.cod && !document.hidden) tvAcordada(); });

/* ---------- mostrar ---------- */
function tvMostraGente() { const g = tvGente(); $('#tvGenteTit').textContent = g.length ? `Na sala (${g.length})` : 'Ninguém na sala ainda'; desenhaGente($('#tvGente'), g, 14); escMostra(); }
function tvMudou() {
  tvSalva();
  const a = TV.F.atual, fila = filaOrdem(TV.F).map(m => ({ id: m.id, vid: m.vid, tit: m.tit, pid: m.pid, com: m.com, dur: m.dur, nome: tvNomes(m) }));
  if (TV.fase !== 'vazia' || fila.length) TV.livre = null;
  const parada = tvParada(), livre = TV.livre, temLivre = TV.fase === 'vazia' && !fila.length && !parada && memLe('memMusicas').length > 0;
  $('#tvParada').hidden = !parada; $('#tvLivre').hidden = !livre; $('#tvSorteia').hidden = !temLivre;
  $('#paTxt').textContent = a ? `Na volta, quem canta é ${tvNomes(a)}.` : 'Enquanto isso, podem ir pondo músicas na fila.';
  if (livre) { $('#liTit').textContent = livre.tit; $('#liCapa').src = capa(livre.vid); }
  $('#tvPara').disabled = !TV.F.comecou; $('#tvPara').textContent = TV.F.intervalo ? (parada ? 'Voltar do intervalo' : 'Cancelar intervalo') : 'Intervalo';
  const pronta = !a && fila.length > 0; /* tem música e a festa ainda não começou */
  $('#tvVazia').hidden = TV.fase !== 'vazia' || parada || !!livre; $('#tvComeca').hidden = !pronta;
  $('#vzTit').textContent = pronta ? 'Vamos começar?' : 'Quem começa?';
  $('#vzTxt').textContent = pronta ? `${fila.length === 1 ? '1 música na fila' : `${fila.length} músicas na fila`}. Quando todo mundo estiver pronto, toque em Começar.` : 'Aponte a câmera do celular para o QR e escolha a primeira música.'; $('#tvChamada').hidden = TV.fase !== 'chamada' || parada;
  if (a) { $('#chNome').textContent = tvNomes(a); $('#chTit').textContent = a.tit; $('#chDica').textContent = tvSozinha() ? 'A música já vai começar.' : 'Toque em "Vou cantar" no celular, senão passa para a próxima.'; }
  tvBotaoJa();
  $('#tvQuem').textContent = a ? tvNomes(a) : ''; $('#tvTit').textContent = a ? a.tit : pronta ? 'Esperando começar' : 'A fila está vazia';
  if (TV.fase !== 'tocando') $('#tvTit').style.setProperty('--p', '0%');
  $('#tvPausa').disabled = TV.fase !== 'tocando'; $('#tvPausa').textContent = TV.pausado ? 'Continuar' : 'Pausar'; $('#tvPula').disabled = !a; $('#tvVolta').disabled = TV.fase !== 'tocando';
  tvMostraGente();
  desenhaFila($('#tvFila'), fila, 'Ninguém esperando.', m => [['✕', 'Tirar da fila', () => { if (filaRemover(TV.F, null, m.id)) tvMudou(); }]]);
  TV.rede.manda({
    tv: 1, t: 'est', fase: TV.fase, falta: TV.falta, confirma: tvOp().confirma, segue: tvOp().segue, parada, livre, temLivre, pausado: TV.pausado, resta: tvResta(), hoje: tvTocadas().slice(-40).map(m => ({ vid: m.vid, tit: m.tit.slice(0, 90), nome: m.nome })),
    nomes: Object.fromEntries([...TV.con.keys()].map(pid => [apelido(pid), tvNome(pid)])),
    gente: tvGente(),
    atual: a && { id: a.id, vid: a.vid, tit: a.tit, nome: tvNomes(a), dono: apelido(a.pid), com: a.com && apelido(a.com) },
    fila: fila.map(({ pid, com, ...m }) => ({ ...m, dono: apelido(pid), com: com && apelido(com) })),
  });
  tvPos(); tvSeguinte(); hojePinta(); tvDuracoes();
}
function tvBotaoJa() { $('#chJa').textContent = `Começar (${Math.max(TV.falta, 0)})`; }

$('#chJa').onclick = tvToca;
$('#tvComeca').onclick = tvComeca;
/* o menu Mais fecha depois da escolha ou com um toque fora */
document.addEventListener('click', e => { const m = $('#tvMenu'); if (m.open && !e.target.closest('#tvMenu summary')) m.open = false; });
$('#tvPara').onclick = $('#paVolta').onclick = tvIntervalo;
$('#tvSorteia').onclick = $('#liOutra').onclick = tvSorteia;
$('#liTodos').onclick = tvTodos;
$('#liNao').onclick = () => { TV.livre = null; TV.semLivre = true; tvMudou(); };
$('#tvPausa').onclick = tvPausa;
$('#tvVolta').onclick = tvRecomeca;
$('#tvPula').onclick = () => tvProxima();
$('#tvOpcoes').onclick = () => { const o = tvOp(); $('#opConfirma').checked = o.confirma; $('#opEspera').value = o.espera; $('#opSorteia').checked = o.sorteia; $('#opSegue').checked = o.segue; $('#opcoes').showModal(); };
$('#opcoes').onchange = () => { guarda.set('opcoes', { confirma: $('#opConfirma').checked, espera: Number($('#opEspera').value), sorteia: $('#opSorteia').checked, segue: $('#opSegue').checked }); tvMudou(); };
$('#opFecha').onclick = () => $('#opcoes').close();
$('#opcoes').onclick = e => { if (e.target === $('#opcoes')) $('#opcoes').close(); }; /* clique fora do painel */
$('#tvCheia').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => toast('Este navegador não deixa usar tela cheia.')); };
$('#tvFim').onclick = () => {
  if (!confirm('Encerrar a sala? A fila será apagada.')) return;
  TV.rede.manda({ tv: 1, t: 'fim' });
  guarda.del('tv'); setTimeout(() => { TV.rede.fecha(); location.href = location.pathname; }, 400);
};
