'use strict';
/* EM CASA: procurar e salvar músicas sem estar numa sala, e levar as favoritas para outro celular por um link */
/* É a mesma tela do celular (#cel) com a classe casa, que esconde o que depende da TV. */
function casaModo(v) {
  CEL.casa = v; $('#cel').classList.toggle('casa', v);
  $('#celPorTit').textContent = v ? 'Procurar músicas' : 'Pôr música na fila'; $('#celSai').textContent = v ? 'Voltar' : 'Sair';
}
function casaAbre() {
  casaModo(true); CEL.est = CEL.add = null; CEL.entrou = false; celRecado(''); celOcupado(false); buscaCel.limpa();
  $('#celNome').textContent = 'Minhas músicas'; celRede(''); $('#histBloco').open = true;
  histMostra(); sugAtualiza(); show('cel'); scrollTo(0, 0);
}
$('#emCasa').onclick = casaAbre;

/* o link leva só os códigos dos vídeos, depois do #, que o navegador não manda para o servidor; os títulos são pedidos ao YouTube ao abrir */
const listaLink = l => `${location.origin}${location.pathname}#l=${l.map(v => v.vid).join('.')}`;
const listaDoLink = h => [...new Set((/^#l=([\w.-]+)$/.exec(h) || ['', ''])[1].split('.').filter(v => /^[\w-]{11}$/.test(v)))].slice(0, HIST_MAX);
$('#histCopia').onclick = async () => {
  const link = listaLink(histLe().filter(v => v.fav));
  try { await navigator.clipboard.writeText(link); toast('Link copiado. Guarde numa conversa sua ou abra em outro celular.'); }
  catch (e) { prompt('Copie o link da sua lista:', link); }
};
async function listaRecebe() {
  const vids = listaDoLink(location.hash); if (!vids.length) return;
  history.replaceState(null, '', location.pathname);
  const tem = new Set(histLe().filter(v => v.fav).map(v => v.vid)), faltam = vids.filter(v => !tem.has(v));
  casaAbre();
  if (!faltam.length) { toast('Você já tem todas as músicas dessa lista.'); return; }
  if (!confirm(`Salvar ${faltam.length === 1 ? '1 música' : `${faltam.length} músicas`} dessa lista nas suas favoritas?`)) return;
  celRecado('Salvando a lista…');
  const novas = [];
  for (let i = 0; i < faltam.length; i += 6) novas.push(...await Promise.all(faltam.slice(i, i + 6).map(async vid => { const v = await videoInfo(vid); return v.ok && { vid, tit: v.tit }; })));
  const boas = novas.filter(Boolean), ruins = novas.length - boas.length; favSalva(boas);
  celRecado(`${boas.length === 1 ? '1 música salva' : `${boas.length} músicas salvas`} nas favoritas.${ruins ? ` ${ruins} não ${ruins === 1 ? 'pôde' : 'puderam'} ser ${ruins === 1 ? 'salva' : 'salvas'}: o vídeo saiu do ar, não toca fora do YouTube ou a internet falhou.` : ''}`, !boas.length);
}
