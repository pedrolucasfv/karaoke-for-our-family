'use strict';
/* CELULAR: entra na sala da TV, põe músicas e controla a própria vez */
/* O celular dorme e perde a conexão o tempo todo; por isso ele reconecta sozinho com o mesmo pid (redeAbre), e a TV sabe que é a mesma pessoa. */
const CEL = { cod: null, pid: null, nome: '', rede: null, est: null, entrou: false, visto: 0, desde: 0, dormiu: 0, seg: 0, add: null, eraMinha: false, perg: new Map(), n: 0 };

/* O código sai do endereço: a página reaberta cai no menu, que oferece "Voltar para a sala" (kr_sala) se ela ainda for recente.
   A conexão começa já na tela do nome, para descobrir se a sala existe antes de a pessoa digitar. */
function celAbrir(cod, direto) {
  CEL.cod = cod; CEL.pid = guarda.get('pid') || sorteia(16, 'abcdefghijklmnopqrstuvwxyz0123456789'); guarda.set('pid', CEL.pid);
  CEL.nome = guarda.get('nome') || ''; CEL.entrou = false; CEL.est = CEL.add = null; CEL.visto = 0;
  history.replaceState(null, '', location.pathname);
  $('#seuNome').value = CEL.nome; celRecado(''); celOcupado(false); buscaCel.limpa();
  celConecta(); CEL.pulso = setInterval(celPulso, 5000);
  if (direto && CEL.nome) celEntra(); else show('nome');
}
function celEntra() { CEL.entrou = true; show('cel'); celMostra(); if (CEL.rede.ligada()) celOi(true); }
function celSai(txt) {
  clearInterval(CEL.pulso); if (CEL.rede) { if (CEL.entrou) CEL.rede.manda({ de: CEL.pid, t: 'tchau' }); const r = CEL.rede; CEL.rede = null; r.fecha(); }
  CEL.est = CEL.add = null; CEL.eraMinha = false; inicioAbre(); if (txt) toast(txt);
}
$('#formNome').onsubmit = e => {
  e.preventDefault(); CEL.nome = $('#seuNome').value.trim(); if (!CEL.nome) return;
  guarda.set('nome', CEL.nome); celEntra();
};
$('#nomeSai').onclick = () => celSai();
$('#celSai').onclick = () => { if (!CEL.est || confirm('Sair da sala? Suas músicas continuam na fila.')) celSai(); };

function celRede(txt) { $('#celRede').textContent = txt; }
/* ligado = está no canal e ouviu a TV há pouco */
const celLigado = () => !!(CEL.rede && CEL.rede.ligada() && CEL.est && Date.now() - CEL.visto < 25000);
/* 'tem' só pergunta se a sala existe, sem pôr a pessoa nela */
const celOi = quer => CEL.rede.manda(CEL.entrou ? { de: CEL.pid, t: 'oi', nome: CEL.nome, quer } : { de: CEL.pid, t: 'tem' });
function celConecta() {
  CEL.desde = Date.now(); celRede('Conectando…');
  CEL.rede = redeAbre(CEL.cod, celOuve, ligada => { if (!CEL.rede && !ligada) return; CEL.desde = Date.now(); if (ligada) celOi(true); else celRede('Sem internet. Tentando…'); });
}
function celPulso() {
  if (!CEL.rede.ligada()) return;
  if (celLigado()) { if (++CEL.seg % 3 === 0) celOi(false); return; } /* de 15 em 15 s diz que está aqui */
  /* nunca ouviu a TV: a sala não existe ou já fechou */
  if (!CEL.visto && Date.now() - CEL.desde > 9000) { if ((guarda.get('sala') || {}).cod === CEL.cod) guarda.del('sala'); celSai(`A sala ${CEL.cod} não está aberta. Confira o código na TV.`); return; }
  if (Date.now() - CEL.desde > 4000) celRede(CEL.visto ? 'A TV não responde. Tentando…' : 'Procurando a sala…');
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
    if (CEL.entrou && !m.nomes[eu]) celOi(true); /* a TV recarregou e ainda não sabe que estou aqui */
    if (CEL.entrou) guarda.set('sala', { cod: CEL.cod, em: Date.now() });
    CEL.est = m; celMostra(); if (CEL.add && !CEL.add.foi) celMandaAdd();
  } else if (m.t === 'add' && m.para === eu && CEL.add && m.n === CEL.add.n) { if (m.ok && m.vid) histGuarda(m.vid, m.tit); celPronto(m.ok, m.txt); }
  else if (m.t === 'achou' && m.para === eu) { const f = CEL.perg.get(m.n); if (f) f(m.r); }
  else if (m.t === 'fim') { guarda.del('sala'); celSai('A sala foi encerrada.'); }
}
function celManda(obj) { if (!celLigado() || !CEL.rede.manda({ de: CEL.pid, ...obj })) toast('Sem conexão com a TV agora.'); }
/* pergunta à memória da TV; sem resposta a tempo (ou TV com versão antiga) = null */
function celPergunta(t, q, ms) {
  return new Promise(ok => {
    const n = ++CEL.n, fim = r => { clearTimeout(limite); CEL.perg.delete(n); ok(r || null); }, limite = setTimeout(fim, ms);
    CEL.perg.set(n, fim); if (!celLigado() || !CEL.rede.manda({ de: CEL.pid, t, n, q })) fim(null);
  });
}
function celRecado(txt, erro) { $('#celRecado').textContent = txt; $('#celRecado').classList.toggle('erro', !!erro); }

/* voltando do YouTube a conexão pode ter caído: o pedido espera ela voltar */
function celMandaAdd() { if (celLigado()) CEL.add.foi = CEL.rede.manda({ de: CEL.pid, t: 'add', n: CEL.add.n, link: CEL.add.link }); }
/* põe na fila; fim(ok) avisa quem pediu (a busca marca o resultado) */
function celPoe(link, fim) {
  if (CEL.add) return;
  const n = Date.now(); CEL.add = { n, link, foi: false, fim }; celOcupado(true); celRecado('Mandando para a TV…'); celMandaAdd();
  setTimeout(() => { if (CEL.add && CEL.add.n === n) celPronto(false, 'A TV não respondeu. Veja na fila se a música entrou.'); }, 20000);
}
function celPronto(ok, txt) { const { fim } = CEL.add; CEL.add = null; celOcupado(false); celRecado(txt, !ok); toast(txt); fim(ok); }
function celOcupado(v) { $('#cel').classList.toggle('ocupado', v); $('#addBt').disabled = v; }
$('#formLink').onsubmit = e => {
  e.preventDefault(); const link = $('#link').value.trim();
  if (!videoDoLink(link)) { celRecado(link ? 'Esse não é um link de vídeo do YouTube.' : 'Cole o link da música primeiro.', true); return; }
  celPoe(link, ok => { if (ok) $('#link').value = ''; });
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
  const gente = (s && s.gente) || []; $('#celGenteBloco').hidden = !gente.length; $('#celGenteTit').textContent = `Na sala (${gente.length})`; desenhaGente($('#celGente'), gente, 40);
  histMostra();
  $('#celFilaTit').textContent = falta < 0 ? 'Fila' : falta === 0 ? 'Fila: você é o próximo nome' : `Fila: ${falta} antes de você`;
  desenhaFila($('#celFila'), fila, 'Ninguém esperando.', m => {
    if (!m.meu) return [];
    const ops = [['✕', 'Tirar da fila', () => celManda({ t: 'rem', id: m.id })]];
    if (fila.find(x => x.meu) !== m) ops.unshift(['↑', 'Cantar antes', () => celManda({ t: 'sobe', id: m.id })]);
    return ops;
  });
}
for (const [bt, t] of [['#celJa', 'ja'], ['#celPausa', 'pausa'], ['#celPula', 'pula']]) $(bt).onclick = () => { const a = CEL.est && CEL.est.atual; if (a) celManda({ t, id: a.id }); };
