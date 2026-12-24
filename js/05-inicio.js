'use strict';
/* INÍCIO: escolhe entre ser a TV ou o celular; o link do QR (?s=CÓDIGO) vai direto para o celular */
(() => {
  const cod = (new URLSearchParams(location.search).get('s') || '').toUpperCase(), salva = guarda.get('tv');
  $('#criar').onclick = () => {
    if (salva && salva.F.musicas.length && !confirm('Abrir uma sala nova apaga a fila da sala anterior. Continuar?')) return;
    tvAbrir(null);
  };
  /* precisa de um toque: sem ele o navegador não deixa o vídeo começar com som */
  if (salva && Date.now() - salva.em < 12 * 3600e3) { const b = $('#continuar'); b.hidden = false; b.textContent = `Continuar a sala ${salva.cod}`; b.onclick = () => tvAbrir(salva); }
  $('#formCod').onsubmit = e => {
    e.preventDefault(); const c = $('#cod').value.trim().toUpperCase();
    if (COD_OK.test(c)) celAbrir(c); else toast('O código tem 4 letras. Veja na TV.');
  };
  if (COD_OK.test(cod)) celAbrir(cod);
})();
