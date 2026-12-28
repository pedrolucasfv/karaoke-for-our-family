'use strict';
/* CELULAR: entra na sala da TV, põe músicas e controla a própria vez */
/* O celular dorme e perde a conexão o tempo todo; por isso ele reconecta sozinho com o mesmo pid (redeAbre), e a TV sabe que é a mesma pessoa. */
const CEL = { cod: null, casa: false, pid: null, nome: '', rede: null, est: null, entrou: false, visto: 0, desde: 0, dormiu: 0, seg: 0, add: null, eraMinha: false, avisou: 0, faltam: 0, ate: 0, tela: null, procura: 0, direto: false, troca: null, recebido: 0, aba: '', chegou: false, menu: 0, perg: new Map(), n: 0 };

/* O código sai do endereço: a página reaberta cai no menu, que oferece "Voltar para a sala" (kr_sala) se ela ainda estiver aberta.
   Primeiro procura a sala (#procura); só pede o nome ou entra depois que a TV responde. */
const PROCURA = 6000, SEM_TV = 90000; /* ms sem resposta: ao procurar, a sala não existe; já dentro, a TV foi fechada */
function celAbrir(cod, direto) {
  casaModo(false);
  CEL.cod = cod; CEL.pid = guarda.get('pid') || sorteia(16, 'abcdefghijklmnopqrstuvwxyz0123456789'); guarda.set('pid', CEL.pid);
  CEL.nome = guarda.get('nome') || ''; CEL.entrou = false; CEL.est = CEL.add = null; CEL.visto = 0;
  history.replaceState(null, '', location.pathname);
  $('#seuNome').value = CEL.nome; celRecado(''); celOcupado(false); buscaCel.limpa(); CEL.avisou = CEL.faltam = 0; celTroca(null); $('#celNota').hidden = true; $('#com').value = ''; $('#comNome').value = ''; celComMudou();
  celConecta(); CEL.pulso = setInterval(celPulso, 5000);
  CEL.direto = !!CEL.nome && (direto || (guarda.get('sala') || {}).cod === cod);
  $('#prCod').textContent = cod; $('#prTxt').textContent = 'Procurando a sala'; show('procura'); CEL.procura = setInterval(celProcura, 1500);
}
function celProcura() {
  if (!CEL.rede.ligada()) { if (Date.now() - CEL.desde > 5000) $('#prTxt').textContent = 'Sem internet. Tentando entrar na sala'; return; }
  $('#prTxt').textContent = 'Procurando a sala';
  if (Date.now() - CEL.desde > PROCURA) celSai(`A sala ${CEL.cod} não está aberta. Confira o código na TV.`); else celOi(true);
}
function celAchou() { clearInterval(CEL.procura); CEL.procura = 0; if (CEL.direto) celEntra(); else show('nome'); }
$('#prSai').onclick = () => celSai();
/* abas: fila (quem canta, a fila e a sala), procurar e minhas. O vídeo e a letra abertos fecham ao trocar */
function celAba(a) {
  previaFecha(); if (a !== 'fila') segueFecha(); CEL.aba = $('#cel').dataset.aba = a; scrollTo(0, 0);
  document.querySelectorAll('#celAbas button').forEach(b => { if (b.dataset.vai === a) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
}
document.querySelectorAll('#celAbas button').forEach(b => { b.onclick = () => celAba(b.dataset.vai); });
$('#celMini').onclick = () => celAba('fila'); $('#celVaiPor').onclick = () => celAba('procurar');
function celEntra() { CEL.entrou = true; CEL.chegou = false; sugAtualiza(); show('cel'); celAba('procurar'); celMostra(); if (CEL.rede.ligada()) celOi(true); }
function celSai(txt) {
  clearInterval(CEL.pulso); clearInterval(CEL.procura); CEL.procura = 0; if (CEL.rede) { if (CEL.entrou) CEL.rede.manda({ de: CEL.pid, t: 'tchau' }); const r = CEL.rede; CEL.rede = null; r.fecha(); }
  segueFecha(); CEL.est = CEL.add = null; CEL.eraMinha = false; document.title = 'Karaokê da Família'; celAcesa(false); inicioAbre(); if (txt) { toast(txt); INI.desde = 0; $('#voltarSala').hidden = true; } /* acabou de não responder: não diz que está conferindo */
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
  if (CEL.procura || !CEL.rede.ligada()) return;
  if (celLigado()) { if (++CEL.seg % 3 === 0) celOi(false); return; } /* de 15 em 15 s diz que está aqui */
  /* com internet e sem a TV: ela foi fechada. Se voltar, o menu mostra de novo o botão da sala */
  if (Date.now() - CEL.visto > SEM_TV && Date.now() - CEL.desde > 12000) { celSai(`A sala ${CEL.cod} foi fechada ou a TV ficou sem internet.`); return; }
  if (Date.now() - CEL.desde > 4000) celRede('A TV não responde. Tentando…');
  celOi(true);
}
document.addEventListener('visibilitychange', () => {
  if (!CEL.rede) return;
  if (document.hidden) CEL.dormiu = Date.now(); else if (Date.now() - CEL.dormiu > 3000) CEL.rede.religa();
});

function celOuve(m) {
  if (!m.tv) return;
  CEL.visto = Date.now(); const eu = apelido(CEL.pid);
  if (CEL.procura && m.t !== 'fim') celAchou();
  if (CEL.est || m.t === 'est') celRede(`Sala ${CEL.cod}`);
  if (m.t === 'est') {
    for (const x of [m.atual, ...m.fila]) if (x) { x.meu = x.dono === eu; x.junto = x.com === eu; }
    CEL.recebido = Date.now(); CEL.ate = Date.now() + (m.falta || 0) * 1000;
    if (CEL.entrou && !m.nomes[eu]) celOi(true); /* a TV recarregou e ainda não sabe que estou aqui */
    if (CEL.entrou) guarda.set('sala', { cod: CEL.cod, em: Date.now() });
    CEL.est = m; celMostra(); if (CEL.add && !CEL.add.foi) celMandaAdd();
  } else if (m.t === 'add' && m.para === eu && CEL.add && m.n === CEL.add.n) { if (m.ok && m.vid) histGuarda(m.vid, m.tit); celPronto(m.ok, m.txt); }
  else if (m.t === 'achou' && m.para === eu) { const f = CEL.perg.get(m.n); if (f) f(m.r); }
  else if (m.t === 'pos') segueOuve(m);
  else if (m.t === 'nota' && m.para === eu) celNota(m);
  else if (m.t === 'aviso' && m.para === eu) { toast(m.txt); if (m.vid) histGuarda(m.vid, m.tit); }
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
/* o recado fica embaixo da busca; em Minhas músicas ele não apareceria */
function celRecado(txt, erro) { if (txt && CEL.aba === 'minhas') toast(txt); $('#celRecado').textContent = txt; $('#celRecado').classList.toggle('erro', !!erro); }

/* voltando do YouTube a conexão pode ter caído: o pedido espera ela voltar */
function celMandaAdd() { if (celLigado()) CEL.add.foi = CEL.rede.manda({ de: CEL.pid, t: 'add', n: CEL.add.n, link: CEL.add.link, ...CEL.add.com }); }
/* põe na fila; fim(ok) avisa quem pediu (a busca marca o resultado) */
function celPoe(link, fim) {
  if (CEL.add) return;
  const v = $('#com').value, nome = $('#comNome').value.trim();
  if (v === '?' && !nome && !CEL.troca) { celRecado('Escreva o nome de quem vai cantar com você.', true); $('#comNome').scrollIntoView({ block: 'center' }); $('#comNome').focus(); return; }
  const n = Date.now(); CEL.add = { n, link, foi: false, fim, com: CEL.troca ? { troca: CEL.troca.id } : v === '?' ? { comNome: nome } : v ? { com: v } : {} }; celOcupado(true); celRecado('Mandando para a TV…'); celMandaAdd();
  setTimeout(() => { if (CEL.add && CEL.add.n === n) celPronto(false, 'A TV não respondeu. Veja na fila se a música entrou.'); }, 20000);
}
function celPronto(ok, txt) { const { fim } = CEL.add; if (ok && CEL.troca) { celTroca(null); celAba('fila'); } else if (ok) { $('#com').value = ''; $('#comNome').value = ''; celComMudou(); } CEL.add = null; celOcupado(false); celRecado(txt, !ok); toast(txt); fim(ok); }
function celOcupado(v) { $('#cel').classList.toggle('ocupado', v); $('#addBt').disabled = v; }
$('#formLink').onsubmit = e => {
  e.preventDefault(); const link = $('#link').value.trim();
  if (!videoDoLink(link)) { celRecado(link ? 'Esse não é um link de vídeo do YouTube.' : 'Cole o link da música primeiro.', true); return; }
  celPoe(link, ok => { if (ok) $('#link').value = ''; });
};

/* ---------- dueto ---------- */
function celComMudou() { $('#comNome').hidden = $('#com').value !== '?'; }
$('#com').onchange = () => { celComMudou(); if ($('#com').value === '?') $('#comNome').focus(); };
function celComLista(gente) {
  const sel = $('#com'), v = sel.value, atual = [...sel.options].find(o => o.value === v), eu = apelido(CEL.pid);
  const l = [['', 'Só eu canto'], ...gente.filter(g => g.dono && g.dono !== eu).map(g => [g.dono, 'Dueto com ' + g.nome]), ['?', 'Dueto com quem está sem celular…']];
  if (atual && !l.some(x => x[0] === v)) l.push([v, atual.textContent]); /* não troca a escolha da pessoa no meio do caminho */
  const k = JSON.stringify(l); if (sel.dataset.k === k) return; sel.dataset.k = k;
  sel.replaceChildren(...l.map(([val, txt]) => new Option(txt, val))); sel.value = v;
}

/* ---------- trocar a música, versão boa e tempo de espera ---------- */
function celTroca(m) {
  CEL.troca = m; $('#celTrocando').hidden = !m; $('#cel').classList.toggle('trocando', !!m);
  if (m) { $('#trTit').textContent = `Trocando "${m.tit}". Escolha a nova: você continua no mesmo lugar da fila.`; celAba('procurar'); }
}
$('#trNao').onclick = () => { celTroca(null); celAba('fila'); };
function celNota(m) {
  $('#noTit').textContent = m.tit; $('#celNota').hidden = false;
  const vota = boa => { $('#celNota').hidden = true; if (boa === null) return; guarda.set('notas', { ...guarda.get('notas'), [m.vid]: boa ? 1 : -1 }); histMostra(); celManda({ t: 'nota', vid: m.vid, boa }); toast(boa ? 'Boa! Esta versão vai aparecer primeiro na busca.' : 'Anotado. Esta versão vai para o fim da busca.'); };
  $('#noBoa').onclick = () => vota(true); $('#noRuim').onclick = () => vota(false); $('#noNao').onclick = () => vota(null);
}
function celEspera() {
  const s = CEL.est, i = s ? s.fila.findIndex(m => m.meu || m.junto) : -1, mostra = i >= 0 && !!s.atual && !s.atual.meu && !s.atual.junto && !s.parada && s.resta !== undefined;
  $('#celEspera').hidden = !mostra; if (!mostra) { celMini(''); return; }
  const passou = s.fase === 'tocando' && !s.pausado ? (Date.now() - CEL.recebido) / 1000 : 0, min = Math.max(1, Math.round(filaEspera(s.fila, i, s.resta - passou) / 60));
  $('#celEspera').textContent = `Sua vez em mais ou menos ${min === 1 ? '1 minuto' : `${min} minutos`}`;
  celMini(`sua vez em ${min} min`);
}
/* nas outras abas, uma linha no topo diz o que está acontecendo na TV e leva para a fila */
function celMini(espera) {
  const s = CEL.est, a = s && s.atual, b = $('#celMini'), eu = m => !!m && (m.meu || m.junto), vez = s && !s.parada && eu(a), prox = s && !s.parada && a && !vez && eu(s.fila[0]);
  b.classList.toggle('chama', !!(s && (vez || prox || s.livre)));
  b.textContent = !s ? '' : s.parada ? 'Intervalo' : s.livre ? 'Quem canta esta? Toque para ver' : vez ? 'É a sua vez!' : prox ? 'Você é o próximo!' : a ? `${a.nome} ${s.fase === 'chamada' ? 'vai cantar' : 'está cantando'}${espera ? ', ' + espera : ''}` : s.fila.length ? 'A festa ainda não começou' : '';
  b.hidden = !b.textContent;
}
setInterval(celEspera, 15000);

/* ---------- a vez da pessoa ---------- */
/* perto de cantar, a tela não apaga: com o celular dormindo o aviso não chegaria */
async function celAcesa(v) {
  if (!v) { if (CEL.tela) CEL.tela.release().catch(() => {}); CEL.tela = null; return; }
  if (CEL.tela && !CEL.tela.released) return;
  try { CEL.tela = await navigator.wakeLock.request('screen'); } catch (e) {}
}
function celBotaoVou() { $('#celJa').textContent = `${CEL.est.confirma === false ? 'Começar já' : 'Vou cantar!'} (${Math.max(0, Math.ceil((CEL.ate - Date.now()) / 1000))})`; }
setInterval(() => { if (CEL.eraMinha && CEL.est && CEL.est.fase === 'chamada' && !CEL.est.parada) celBotaoVou(); }, 500);
const celTreme = p => { if (navigator.vibrate) navigator.vibrate(p); };

function celMostra() {
  const meu = m => !!m && (m.meu || m.junto), s = CEL.est, a = s && s.atual, fila = s ? s.fila : [], parada = !!(s && s.parada), livre = s && s.livre, minha = meu(a), chamada = minha && s.fase === 'chamada' && !parada, falta = fila.findIndex(meu), prox = !!a && !minha && falta === 0 && !parada;
  const passa = chamada ? a : prox ? fila[0] : null, dono = passa && passa.dono; /* música que dá para deixar para depois */
  $('#celNome').textContent = (s && s.nomes[apelido(CEL.pid)]) || CEL.nome;
  $('#celVez').classList.toggle('minha', minha);
  $('#celQuem').textContent = !s ? '' : parada ? 'Intervalo' : livre ? 'Quem canta esta?' : !a ? (fila.length ? 'A festa ainda não começou' : 'A fila está vazia') : minha ? 'É a sua vez!' : `${a.nome} ${s.fase === 'chamada' ? 'vai cantar' : 'está cantando'}`;
  $('#celTit').textContent = !s ? '' : parada ? (minha ? 'Na volta, é a sua vez' : a ? `Na volta, quem canta é ${a.nome}` : 'A festa já volta') : livre ? livre.tit : a ? a.tit : fila.length ? 'Esperando a TV começar' : 'Escolha a primeira música';
  const mus = livre || (!parada && a); $('#celCapa').hidden = !mus; if (mus && $('#celCapa').dataset.vid !== mus.vid) { $('#celCapa').dataset.vid = mus.vid; $('#celCapa').src = capa(mus.vid); }
  if (s && CEL.entrou && !CEL.chegou) { CEL.chegou = true; if (minha || falta >= 0) celAba('fila'); } /* quem já tem música na fila volta para ela */
  $('#celVaiPor').hidden = !s || !!livre || falta >= 0 || minha; $('#celVaiPor').textContent = a || fila.length ? 'Pôr uma música' : 'Escolher a primeira música';
  $('#celCtl').hidden = !minha;
  if (minha) { $('#celJa').hidden = !chamada; $('#celPausa').hidden = $('#celVolta').hidden = s.fase !== 'tocando'; $('#celPausa').textContent = s.pausado ? 'Continuar' : 'Pausar'; }
  if (minha) celBotaoVou();
  $('#celEu').hidden = !livre; $('#celSorteia').hidden = !s || !s.temLivre || !!livre;
  $('#celDepois').hidden = !passa || !fila.some(m => m.dono !== dono); $('#celDepois').onclick = () => celManda({ t: 'depois', id: passa.id });
  const agora = minha && !parada; /* na volta do intervalo treme de novo */
  if (agora && !CEL.eraMinha) { celAba('fila'); $('#letra').close(); } /* a música dela vai tocar na TV, e o botão Vou cantar não pode ficar coberto */
  $('#celLetra').hidden = !a || parada; letraSegue(a); segueMostra(s);
  if (agora && !CEL.eraMinha) celTreme([300, 100, 300, 100, 300]);
  CEL.eraMinha = agora;
  $('#celProx').hidden = !prox;
  if (CEL.entrou && prox && CEL.avisou !== fila[0].id) { CEL.avisou = fila[0].id; celTreme([200, 100, 200]); toast('Você é o próximo! Prepare-se para cantar.'); }
  if (CEL.entrou && a && !minha && !parada && falta === 1 && CEL.faltam !== fila[1].id) { CEL.faltam = fila[1].id; celTreme(150); toast('Faltam 2 músicas para a sua vez.'); }
  celAcesa(CEL.entrou && (agora || prox) || letraVe() || segueVe());
  document.title = CEL.entrou && agora ? '🎤 É a sua vez!' : CEL.entrou && prox ? '🎤 Você é o próximo' : 'Karaokê da Família';
  const gente = (s && s.gente) || []; $('#celGenteBloco').hidden = !gente.length; $('#celGenteTit').textContent = `Na sala (${gente.length})`; desenhaGente($('#celGente'), gente, 40); celComLista(gente);
  histMostra(); hojePinta(); celEspera();
  if (CEL.troca && s && !fila.some(m => m.id === CEL.troca.id)) { celTroca(null); celRecado('A música que você ia trocar já saiu da fila.', true); }
  const deQuem = minha ? a : prox ? fila[0] : null, obs = deQuem && (histLe().find(v => v.vid === deQuem.vid) || {}).obs; $('#celObs').hidden = !obs; $('#celObs').textContent = obs ? 'Sua anotação: ' + obs : '';
  $('#celFilaTit').textContent = fila.length ? `Próximas (${fila.length})` : 'Próximas';
  /* os botões da própria música ficam atrás do ⋯, com o nome do que fazem */
  const abre = m => { CEL.menu = CEL.menu === m.id ? 0 : m.id; celMostra(); }, rem = m => celManda({ t: 'rem', id: m.id });
  desenhaFila($('#celFila'), fila, 'Ninguém esperando.', m => meu(m) ? [['⋯', 'Opções', () => abre(m), CEL.menu === m.id]] : [], m => {
    if (CEL.menu !== m.id || !meu(m)) return [];
    if (m.junto) return [['Sair do dueto', () => rem(m)]];
    const ops = [['Trocar a música', () => celTroca({ id: m.id, tit: m.tit })], ['Tirar da fila', () => rem(m)]];
    if (fila.find(x => x.meu) !== m) ops.unshift(['Cantar antes', () => celManda({ t: 'sobe', id: m.id })]);
    return ops;
  });
}
$('#celEu').onclick = () => { const l = CEL.est && CEL.est.livre; if (l) celManda({ t: 'eu', vid: l.vid }); };
$('#celSorteia').onclick = () => celManda({ t: 'livre' });
for (const [bt, t] of [['#celJa', 'ja'], ['#celPausa', 'pausa'], ['#celPula', 'pula'], ['#celVolta', 'volta']]) $(bt).onclick = () => { const a = CEL.est && CEL.est.atual; if (a) celManda({ t, id: a.id }); };
