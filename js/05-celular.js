'use strict';
/* CELULAR: entra na sala da TV, põe músicas e controla a própria vez */
/* O celular dorme e perde a conexão o tempo todo; por isso ele reconecta sozinho com o mesmo pid (redeAbre), e a TV sabe que é a mesma pessoa. */
const CEL = { cod: null, pid: null, nome: '', rede: null, est: null, visto: 0, desde: 0, dormiu: 0, seg: 0, add: null, eraMinha: false };

function celAbrir(cod) {
  CEL.cod = cod; CEL.pid = guarda.get('pid') || sorteia(16, 'abcdefghijklmnopqrstuvwxyz0123456789'); guarda.set('pid', CEL.pid);
  CEL.nome = guarda.get('nome') || '';
  history.replaceState(null, '', `${location.pathname}?s=${cod}`);
  $('#seuNome').value = CEL.nome; show('nome');
}
$('#formNome').onsubmit = e => {
  e.preventDefault(); CEL.nome = $('#seuNome').value.trim(); if (!CEL.nome) return;
  guarda.set('nome', CEL.nome); show('cel'); celMostra(); celConecta(); CEL.pulso = setInterval(celPulso, 5000);
};

function celRede(txt) { $('#celRede').textContent = txt; }
/* ligado = está no canal e ouviu a TV há pouco */
const celLigado = () => !!(CEL.rede && CEL.rede.ligada() && CEL.est && Date.now() - CEL.visto < 25000);
const celOi = quer => CEL.rede.manda({ de: CEL.pid, t: 'oi', nome: CEL.nome, quer });
function celConecta() {
  CEL.desde = Date.now(); celRede('Conectando…');
  CEL.rede = redeAbre(CEL.cod, celOuve, ligada => { CEL.desde = Date.now(); if (ligada) celOi(true); else celRede('Sem internet. Tentando…'); });
}
function celPulso() {
  if (!CEL.rede.ligada()) return;
  if (celLigado()) { if (++CEL.seg % 3 === 0) celOi(false); return; } /* de 15 em 15 s diz que está aqui */
  if (Date.now() - CEL.desde > 4000) celRede(CEL.est ? 'A TV não responde. Tentando…' : `Sala ${CEL.cod} não encontrada. Confira o código na TV.`);
  celOi(true);
}
document.addEventListener('visibilitychange', () => {
  if (!CEL.rede) return;
  if (document.hidden) CEL.dormiu = Date.now(); else if (Date.now() - CEL.dormiu > 3000) CEL.rede.religa();
});

function celOuve(m) {
  if (!m.tv) return;
  CEL.visto = Date.now(); const eu = apelido(CEL.pid);
  if (CEL.est || m.t === 'est') celRede(`Sala ${CEL.cod}`);
  if (m.t === 'est') {
    for (const x of [m.atual, ...m.fila]) if (x) x.meu = x.dono === eu;
    if (!m.nomes[eu]) celOi(true); /* a TV recarregou e ainda não sabe que estou aqui */
    CEL.est = m; celMostra(); if (CEL.add && !CEL.add.foi) celMandaAdd();
  } else if (m.t === 'add' && m.para === eu && CEL.add && m.n === CEL.add.n) { CEL.add = null; $('#addBt').disabled = false; celRecado(m.txt, !m.ok); if (m.ok) $('#link').value = ''; }
  else if (m.t === 'fim') { clearInterval(CEL.pulso); CEL.rede.fecha(); CEL.rede = CEL.est = null; celRede('Sala encerrada'); celMostra(); }
}
function celManda(obj) { if (!celLigado() || !CEL.rede.manda({ de: CEL.pid, ...obj })) toast('Sem conexão com a TV agora.'); }
function celRecado(txt, erro) { $('#celRecado').textContent = txt; $('#celRecado').classList.toggle('erro', !!erro); }

/* voltando do YouTube a conexão pode ter caído: o pedido espera ela voltar */
function celMandaAdd() { if (celLigado()) CEL.add.foi = CEL.rede.manda({ de: CEL.pid, t: 'add', n: CEL.add.n, link: CEL.add.link }); }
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
  $('#celNome').textContent = (s && s.nomes[apelido(CEL.pid)]) || CEL.nome;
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
