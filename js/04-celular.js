'use strict';
/* CELULAR: entra na sala da TV, põe músicas e controla a própria vez */
/* O celular dorme e perde a conexão o tempo todo; por isso ele reconecta sozinho com o mesmo pid, e a TV sabe que é a mesma pessoa. */
const CEL = { cod: null, pid: null, nome: '', peer: null, c: null, est: null, visto: 0, vez: 0, religa: 0, add: null, eraMinha: false };

function celAbrir(cod) {
  CEL.cod = cod; CEL.pid = guarda.get('pid') || sorteia(16, 'abcdefghijklmnopqrstuvwxyz0123456789'); guarda.set('pid', CEL.pid);
  CEL.nome = guarda.get('nome') || '';
  history.replaceState(null, '', `${location.pathname}?s=${cod}`);
  $('#seuNome').value = CEL.nome; show('nome');
}
$('#formNome').onsubmit = e => {
  e.preventDefault(); CEL.nome = $('#seuNome').value.trim(); if (!CEL.nome) return;
  guarda.set('nome', CEL.nome); show('cel'); celMostra(); celConecta(); setInterval(celPulso, 4000);
};

function celRede(txt) { $('#celRede').textContent = txt; }
const celLigado = () => !!(CEL.c && CEL.c.open);
function celConecta() {
  clearTimeout(CEL.religa); const vez = ++CEL.vez; /* conexões antigas passam a ser ignoradas */
  if (CEL.peer) CEL.peer.destroy();
  CEL.c = null; celRede('Conectando…');
  const peer = CEL.peer = new Peer(), falhou = (txt, ms) => { if (vez !== CEL.vez) return; celRede(txt); clearTimeout(CEL.religa); CEL.religa = setTimeout(celConecta, ms); };
  CEL.religa = setTimeout(() => falhou('Não conectou. Confira se está no mesmo Wi-Fi da TV.', 3000), 15000);
  peer.on('error', e => { if (e.type === 'peer-unavailable') falhou(`Sala ${CEL.cod} não encontrada. Tentando…`, 4000); else if (!celLigado()) falhou('Sem conexão. Tentando…', 4000); });
  peer.on('open', () => {
    if (vez !== CEL.vez) return;
    const c = CEL.c = peer.connect(PREFIXO + CEL.cod, { reliable: true });
    c.on('open', () => { if (vez !== CEL.vez) return; clearTimeout(CEL.religa); CEL.visto = Date.now(); c.send({ t: 'oi', pid: CEL.pid, nome: CEL.nome }); });
    c.on('data', m => { if (vez === CEL.vez) { CEL.visto = Date.now(); celOuve(m); } });
    c.on('close', () => falhou('Caiu. Reconectando…', 1000));
  });
}
function celPulso() {
  if (!celLigado()) return;
  if (Date.now() - CEL.visto > 12000) celConecta(); else CEL.c.send({ t: 'ping' });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !CEL.vez) return;
  if (!celLigado() || Date.now() - CEL.visto > 6000) celConecta();
});

function celOuve(m) {
  if (m.t === 'est') { CEL.est = m; celRede(`Sala ${CEL.cod}`); celMostra(); if (CEL.add && !CEL.add.foi) celMandaAdd(); }
  else if (m.t === 'add' && CEL.add && m.n === CEL.add.n) { CEL.add = null; $('#addBt').disabled = false; celRecado(m.txt, !m.ok); if (m.ok) $('#link').value = ''; }
  else if (m.t === 'fim') { CEL.vez++; clearTimeout(CEL.religa); CEL.peer.destroy(); CEL.vez = 0; CEL.c = CEL.est = null; celRede('Sala encerrada'); celMostra(); }
}
function celManda(obj) { if (celLigado()) CEL.c.send(obj); else toast('Sem conexão com a TV agora.'); }
function celRecado(txt, erro) { $('#celRecado').textContent = txt; $('#celRecado').classList.toggle('erro', !!erro); }

/* voltando do YouTube a conexão pode ter caído: o pedido espera ela voltar */
function celMandaAdd() { if (celLigado() && CEL.est) { CEL.add.foi = true; CEL.c.send({ t: 'add', n: CEL.add.n, link: CEL.add.link }); } }
$('#formLink').onsubmit = e => {
  e.preventDefault(); const link = $('#link').value.trim();
  if (!videoDoLink(link)) { celRecado(link ? 'Esse não é um link de vídeo do YouTube.' : 'Cole o link da música primeiro.', true); return; }
  const n = Date.now(); CEL.add = { n, link, foi: false }; $('#addBt').disabled = true; celRecado('Mandando para a TV…'); celMandaAdd();
  setTimeout(() => { if (CEL.add && CEL.add.n === n) { CEL.add = null; $('#addBt').disabled = false; celRecado('A TV não respondeu. Veja na fila se a música entrou.', true); } }, 20000);
};
$('#formBusca').onsubmit = e => {
  e.preventDefault(); const q = $('#busca').value.trim(); if (!q) { $('#busca').focus(); return; }
  window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(/karaok/i.test(q) ? q : q + ' karaoke')}`, '_blank', 'noopener');
};

function celMostra() {
  const s = CEL.est, a = s && s.atual, fila = s ? s.fila : [], minha = !!(a && a.meu), falta = fila.findIndex(m => m.meu);
  $('#celNome').textContent = s ? s.nome : CEL.nome;
  $('#celVez').classList.toggle('minha', minha);
  $('#celQuem').textContent = !s ? '' : !a ? 'A fila está vazia' : minha ? 'É a sua vez!' : `${a.nome} ${s.fase === 'chamada' ? 'vai cantar' : 'está cantando'}`;
  $('#celTit').textContent = !s ? '' : a ? a.tit : 'Escolha a primeira música';
  $('#celCtl').hidden = !minha;
  if (minha) { $('#celJa').hidden = s.fase !== 'chamada'; $('#celPausa').hidden = s.fase !== 'tocando'; $('#celPausa').textContent = s.pausado ? 'Continuar' : 'Pausar'; }
  if (minha && !CEL.eraMinha && navigator.vibrate) navigator.vibrate([200, 100, 200]);
  CEL.eraMinha = minha;
  $('#celFilaTit').textContent = falta < 0 ? 'Fila' : falta === 0 ? 'Fila: você é o próximo nome' : `Fila: ${falta} antes de você`;
  desenhaFila($('#celFila'), fila, 'Ninguém esperando.', m => {
    if (!m.meu) return [];
    const ops = [['✕', 'Tirar da fila', () => celManda({ t: 'rem', id: m.id })]];
    if (fila.find(x => x.meu) !== m) ops.unshift(['↑', 'Cantar antes', () => celManda({ t: 'sobe', id: m.id })]);
    return ops;
  });
}
for (const [bt, t] of [['#celJa', 'ja'], ['#celPausa', 'pausa'], ['#celPula', 'pula']]) $(bt).onclick = () => { const a = CEL.est && CEL.est.atual; if (a) celManda({ t, id: a.id }); };
