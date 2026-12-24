'use strict';
/* REDE: canal da sala no Supabase Realtime (o mesmo projeto do Duelo de Blocos). Só repassa mensagens: nada é gravado no banco. */
/* Já foi WebRTC direto (PeerJS) e não conectava: o navegador esconde o IP local de quem não deu permissão de câmera, e o Windows em rede "Pública" bloqueia a entrada.
   Todos na sala recebem tudo. A TV assina com tv:1; o celular assina com de:pid. */
const REDE_URL = 'wss://udduiuoausbswczewcng.supabase.co/realtime/v1/websocket?vsn=1.0.0&apikey=sb_publishable_mSdw3fWJ7a6qJGC7XW2slg_HrE8anNh';

/* ouve(m): chegou mensagem; mudou(ligada): entrou no canal ou caiu. Reconecta sozinha até fecha(). */
function redeAbre(cod, ouve, mudou) {
  const topic = 'realtime:' + PREFIXO + cod;
  let ws = null, ligada = false, fim = false, ref = 0, bate = 0, espera = 0, semResposta = false;
  const poe = (event, payload, t = topic) => ws.send(JSON.stringify({ topic: t, event, payload, ref: String(++ref), join_ref: '1' }));
  const muda = v => { if (v !== ligada) { ligada = v; mudou(v); } };
  function liga() {
    clearTimeout(espera); clearInterval(bate);
    if (ws) { ws.onopen = ws.onmessage = ws.onclose = null; ws.close(); }
    muda(false); if (fim) return;
    semResposta = false; ws = new WebSocket(REDE_URL);
    espera = setTimeout(liga, 10000); /* não entrou no canal a tempo */
    ws.onopen = () => {
      poe('phx_join', { config: { broadcast: { self: false, ack: false }, presence: { key: '' }, private: false } });
      bate = setInterval(() => { if (semResposta) { liga(); return; } semResposta = true; poe('heartbeat', {}, 'phoenix'); }, 20000);
    };
    ws.onmessage = e => {
      const m = JSON.parse(e.data); semResposta = false;
      if (m.topic !== topic) return;
      if (m.event === 'broadcast') { const x = m.payload && m.payload.payload; if (x && typeof x === 'object') ouve(x); }
      else if (m.event === 'phx_reply' && !ligada && m.payload.status === 'ok') { clearTimeout(espera); muda(true); }
      else if (m.event === 'phx_error' || m.event === 'phx_close') religa();
    };
    ws.onclose = religa;
  }
  function religa() { muda(false); clearInterval(bate); clearTimeout(espera); if (!fim) espera = setTimeout(liga, 2000); }
  liga();
  return {
    ligada: () => ligada,
    manda(obj) { if (!ligada || ws.readyState !== 1) return false; poe('broadcast', { type: 'broadcast', event: 'm', payload: obj }); return true; },
    religa: liga,
    fecha() { fim = true; liga(); },
  };
}
/* os outros celulares só veem este pedaço do pid, que não serve para se passar pela pessoa na TV */
const apelido = pid => pid.slice(0, 6);
