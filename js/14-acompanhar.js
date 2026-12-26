'use strict';
/* ACOMPANHAR: o mesmo vídeo da TV no celular, sem som e no mesmo ponto, para ler a letra de perto */
/* Enquanto alguém acompanha, a TV manda o segundo em que está (tvPos). O celular calcula onde a TV está agora e corrige o próprio vídeo:
   diferença grande, pula; pequena, muda um pouco a velocidade até encostar. */
const SEG_PULA = 2, SEG_SOLTA = 0.25, SEG_JUNTO = 0.08, SEG_MUDO = 12000; /* segundos de diferença: pular, começar a corrigir, parar de corrigir; ms sem ouvir a posição da TV */
const SEG = { yt: null, pronto: false, vid: '', ref: null, volta: [], ritmo: 1, pulou: 0, erro: false, tick: 0, n: 0, vez: 0 };

/* dif = segundos que o celular está na frente da TV. Devolve a velocidade nova, ou 0 para pular direto */
function segueRitmo(dif, ritmo) {
  const d = Math.abs(dif), certo = dif > 0 ? 0.75 : 1.25;
  if (d > SEG_PULA) return 0;
  return d > SEG_SOLTA || (ritmo === certo && d > SEG_JUNTO) ? certo : 1;
}
const segueVe = () => !$('#segue').hidden;
const segueAjuste = () => guarda.get('segueAjuste') || 0;
/* em que segundo a TV está agora; metade da ida e volta mais rápida é o tempo que a mensagem levou */
function segueAlvo() {
  const r = SEG.ref, atraso = SEG.volta.length ? Math.min(...SEG.volta) / 2000 : 0;
  return Math.max(0, r.s + (r.anda ? (Date.now() - r.em) / 1000 + atraso : 0) + segueAjuste());
}
const segueTocando = () => { const s = CEL.est; return !!(s && s.atual && s.fase === 'tocando'); };

async function segueAbre() {
  const vez = ++SEG.vez; $('#segue').hidden = false; $('#celSegue').textContent = 'Fechar o vídeo'; SEG.ref = null; SEG.volta = []; SEG.vid = ''; SEG.erro = false; SEG.n = 0;
  segueAjusta(0); segueRecado('Abrindo o vídeo…'); celAcesa(true); seguePede(); SEG.tick = setInterval(segueTick, 500);
  try { await ytApi(); } catch (e) { if (vez === SEG.vez) { segueFecha(); toast('Não consegui carregar o YouTube. Confira a internet.'); } return; }
  if (vez !== SEG.vez) return;
  const d = document.createElement('div'); $('#seCaixa').replaceChildren(d);
  SEG.yt = new YT.Player(d, {
    width: '100%', height: '100%', playerVars: { autoplay: 1, mute: 1, controls: 0, disablekb: 1, rel: 0, fs: 0, playsinline: 1, iv_load_policy: 3, origin: location.origin },
    events: {
      onReady: () => { if (vez !== SEG.vez) return; SEG.yt.mute(); SEG.pronto = true; segueTick(); },
      onError: () => { if (vez === SEG.vez) SEG.erro = true; },
    },
  });
}
function segueFecha() {
  if (!segueVe()) return;
  SEG.vez++; clearInterval(SEG.tick); $('#segue').hidden = true; $('#celSegue').textContent = 'Acompanhar o vídeo';
  if (SEG.yt) SEG.yt.destroy(); SEG.yt = null; SEG.pronto = false; $('#seCaixa').replaceChildren();
  if (CEL.rede) celMostra();
}
/* avisa a TV que está acompanhando e mede quanto a mensagem demora; as primeiras medidas vêm mais juntas */
function seguePede() { if (celLigado()) CEL.rede.manda({ de: CEL.pid, t: 'segue', n: Date.now() }); }
function segueOuve(m) {
  if (!segueVe() || typeof m.s !== 'number') return;
  const agora = Date.now(), a = SEG.ref;
  if (m.para === apelido(CEL.pid) && m.n <= agora) SEG.volta = [...SEG.volta, agora - m.n].slice(-8);
  /* a TV diz que toca mas não saiu do lugar: anúncio ou internet lenta */
  const presa = a && a.vid === m.vid && agora - a.em > 1000 && Math.abs(m.s - a.s) < 0.05;
  if (presa || !a || a.vid !== m.vid || agora - a.em > 300 || a.anda !== m.anda || Math.abs(m.s - a.s) > 1) SEG.ref = { vid: m.vid, s: m.s, anda: !!m.anda && !presa, em: agora };
}
function segueRecado(txt) { $('#seRecado').textContent = txt; }
function segueRitmoPoe(v) { if (v !== SEG.ritmo) { SEG.ritmo = v; SEG.yt.setPlaybackRate(v); } }
function segueTick() {
  if (++SEG.n % (SEG.n < 12 ? 3 : 20) === 0) seguePede();
  if (!SEG.pronto) return;
  const r = SEG.ref, y = SEG.yt, est = y.getPlayerState(), a = CEL.est && CEL.est.atual;
  if (!segueTocando() || !r || r.vid !== a.vid || Date.now() - r.em > SEG_MUDO) {
    if (est === 1 || est === 3) y.pauseVideo();
    segueRecado(segueTocando() ? 'Esperando a TV dizer em que parte está…' : 'O vídeo começa junto com a TV.'); return;
  }
  const alvo = segueAlvo();
  if (SEG.vid !== r.vid) { SEG.vid = r.vid; SEG.erro = false; SEG.ritmo = 1; SEG.pulou = Date.now(); y.loadVideoById({ videoId: r.vid, startSeconds: alvo }); y.setPlaybackRate(1); return; }
  if (SEG.erro) { segueRecado('Este vídeo não abre no celular. Tente na próxima música.'); return; }
  const dif = y.getCurrentTime() - alvo, pula = () => { if (Date.now() - SEG.pulou > 3000) { SEG.pulou = Date.now(); y.seekTo(alvo, true); } };
  if (!r.anda) { if (est === 1) y.pauseVideo(); if (Math.abs(dif) > 0.5) pula(); segueRecado('A TV está parada neste ponto.'); return; }
  segueRecado(est === 1 || est === 3 ? '' : 'Se o vídeo não começar sozinho, toque nele.');
  if (est === 3) return; /* carregando */
  if (est !== 1 && !(est === 0 && Math.abs(dif) < SEG_PULA)) y.playVideo();
  const v = segueRitmo(dif, SEG.ritmo); if (v) segueRitmoPoe(v); else { segueRitmoPoe(1); pula(); }
}
/* o que sobrar de diferença a pessoa acerta de ouvido; fica guardado neste celular */
function segueAjusta(d) {
  const v = Math.max(-5, Math.min(5, Math.round((segueAjuste() + d) * 5) / 5)); if (d) guarda.set('segueAjuste', v);
  $('#seAjuste').textContent = v ? `${v > 0 ? 'Adiantado' : 'Atrasado'} ${Math.abs(v).toFixed(1).replace('.', ',')} s` : 'Junto com a TV';
}
/* a TV mandou o estado: o botão só aparece se a sala deixa */
function segueMostra(s) {
  const pode = !!(s && s.segue); if (!pode) segueFecha();
  $('#celSegue').hidden = !pode || !(s.atual && !s.parada) && !segueVe();
}
$('#celSegue').onclick = () => { if (segueVe()) segueFecha(); else segueAbre(); };
$('#seAtrasa').onclick = () => segueAjusta(-0.2); $('#seAdianta').onclick = () => segueAjusta(0.2);

if (typeof module !== 'undefined') module.exports = { segueRitmo };
