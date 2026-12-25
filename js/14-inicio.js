'use strict';
/* INÍCIO: escolhe entre ser a TV ou o celular; o link do QR (?s=CÓDIGO) vai direto para o celular */
const recente = x => x && Date.now() - x.em < 12 * 3600e3;
/* a última sala só é oferecida se a TV dela responder. O menu fica ouvindo: o botão some se a sala fecha e volta se a TV volta */
const INI = { rede: null, tick: 0, desde: 0, visto: 0 };
function inicioPara() { clearInterval(INI.tick); if (INI.rede) { const r = INI.rede; INI.rede = null; r.fecha(); } }
function inicioProcura(cod) {
  const v = $('#voltarSala'), pid = guarda.get('pid') || sorteia(16, 'abcdefghijklmnopqrstuvwxyz0123456789'); INI.visto = 0; INI.desde = Date.now();
  const pinta = () => {
    const viva = Date.now() - INI.visto < 25000; v.disabled = !viva; v.hidden = !viva && Date.now() - INI.desde > 5000;
    v.textContent = viva ? `Voltar para a sala ${cod}` : `Conferindo a sala ${cod}…`;
  };
  const pergunta = () => { if (INI.rede) INI.rede.manda({ de: pid, t: 'tem' }); };
  INI.rede = redeAbre(cod, m => {
    if (!m.tv || !INI.rede) return;
    if (m.t === 'fim') { guarda.del('sala'); inicioPara(); v.hidden = true; return; }
    INI.visto = Date.now(); pinta();
  }, ligada => { if (ligada) pergunta(); });
  INI.tick = setInterval(() => { if (Date.now() - INI.visto > 12000) pergunta(); pinta(); }, 2500); pinta();
  v.onclick = () => celAbrir(cod, true);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && INI.rede) INI.rede.religa(); });
function inicioAbre() {
  const tv = guarda.get('tv'), sala = guarda.get('sala'), c = $('#continuar'), v = $('#voltarSala');
  /* precisa de um toque: sem ele o navegador não deixa o vídeo começar com som */
  c.hidden = !recente(tv); if (!c.hidden) { c.textContent = `Continuar a sala ${tv.cod}`; c.onclick = () => tvAbrir(tv); }
  inicioPara(); v.hidden = true; if (recente(sala)) inicioProcura(sala.cod);
  $('#criar').onclick = () => {
    if (tv && tv.F.musicas.length && !confirm('Abrir uma sala nova apaga a fila da sala anterior. Continuar?')) return;
    tvAbrir(null);
  };
  show('inicio');
}
$('#formCod').onsubmit = e => {
  e.preventDefault(); const c = $('#cod').value.trim().toUpperCase();
  if (COD_OK.test(c)) celAbrir(c); else toast('O código tem 4 letras. Veja na TV.');
};
inicioAbre();
{ const cod = (new URLSearchParams(location.search).get('s') || '').toUpperCase(); if (COD_OK.test(cod)) celAbrir(cod); }
listaRecebe();
addEventListener('hashchange', () => { if (!TV.cod && !CEL.rede) listaRecebe(); }); /* o link foi aberto com o site já na tela */
