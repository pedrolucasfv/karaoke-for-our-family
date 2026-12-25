'use strict';
/* ESCOLHER NA TV: põe música direto na tela da sala, no nome de quem está no celular ou de quem não tem um */
let escOcupado = false, escNomes = '';
function escRecado(txt, erro) { $('#escRecado').textContent = txt; $('#escRecado').classList.toggle('erro', !!erro); }

/* os nomes da sala viram botões que preenchem o campo */
function escMostra() {
  if (!$('#escolher').open) return;
  const nomes = tvGente().map(g => g.nome), k = JSON.stringify(nomes); if (k === escNomes) return; escNomes = k;
  $('#escNomes').replaceChildren(...nomes.map(n => { const b = document.createElement('button'); b.type = 'button'; b.className = 'bt'; b.textContent = n; b.onclick = () => { $('#escNome').value = n; escRecado(''); $('#escBusca').focus(); }; return b; }));
}
async function escPoe(link, fim) {
  const nome = $('#escNome').value.replace(/\s+/g, ' ').trim();
  if (!nome) { escRecado('Primeiro diga quem vai cantar.', true); $('#escNome').focus(); return; }
  if (escOcupado) return;
  escOcupado = true; $('#escolher').classList.add('ocupado'); escRecado('Conferindo no YouTube…');
  const { pid, nova } = tvPessoaDaTv(nome), r = await tvAdd(pid, link);
  if (!r.ok && nova && !filaDe(TV.F, pid).length) delete TV.F.pessoas[pid];
  escOcupado = false; $('#escolher').classList.remove('ocupado');
  escRecado(r.ok ? `Na fila para ${tvNome(pid)}: ${r.tit}` : r.txt, !r.ok); fim(r.ok);
}

const buscaTv = buscaTela({
  form: $('#formEsc'), input: $('#escBusca'), bt: $('#escBt'), lista: $('#escAchados'), recado: escRecado,
  sug: async q => memCombina(memLe('memMusicas'), q).map(v => ({ ...v, canal: 'Já passou pela fila' })),
  async acha(q) { const b = memBusca(q); if (b) return b.r; const r = await buscaYt(comKaraoke(q)); memGuardaBusca(q, r); return r; },
  poe: (v, fim) => escPoe('https://youtu.be/' + v.vid, fim), falhou() { $('#escPorLink').open = true; },
});
$('#formEscLink').onsubmit = e => { e.preventDefault(); escPoe($('#escLink').value.trim(), ok => { if (ok) $('#escLink').value = ''; }); };
document.querySelectorAll('.abreEsc').forEach(b => { b.onclick = () => {
  buscaTv.limpa(); $('#escNome').value = ''; $('#escLink').value = ''; $('#escPorLink').open = false; escRecado(''); escNomes = '';
  $('#escolher').showModal(); escMostra(); $('#escNome').focus();
}; });
$('#escFecha').onclick = () => $('#escolher').close();
$('#escolher').onclick = e => { if (e.target === $('#escolher')) $('#escolher').close(); }; /* clique fora do painel */
