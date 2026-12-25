'use strict';
/* INÍCIO: escolhe entre ser a TV ou o celular; o link do QR (?s=CÓDIGO) vai direto para o celular */
const recente = x => x && Date.now() - x.em < 12 * 3600e3;
function inicioAbre() {
  const tv = guarda.get('tv'), sala = guarda.get('sala'), c = $('#continuar'), v = $('#voltarSala');
  /* precisa de um toque: sem ele o navegador não deixa o vídeo começar com som */
  c.hidden = !recente(tv); if (!c.hidden) { c.textContent = `Continuar a sala ${tv.cod}`; c.onclick = () => tvAbrir(tv); }
  v.hidden = !recente(sala); if (!v.hidden) { v.textContent = `Voltar para a sala ${sala.cod}`; v.onclick = () => celAbrir(sala.cod, true); }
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
