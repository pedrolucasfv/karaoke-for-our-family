'use strict';
/* ESCOLHER NA TV: põe música direto na tela da sala, no nome de quem está no celular ou de quem não tem um */
let escOcupado = false, escNomes = '', escAlvo = '#escNome'; /* campo que os botões de nome preenchem: o último tocado */
function escRecado(txt, erro) { $('#escRecado').textContent = txt; $('#escRecado').classList.toggle('erro', !!erro); }

/* os nomes da sala viram botões que preenchem o campo */
function escMostra() {
  if (!$('#escolher').open) return;
  const nomes = tvGente().map(g => g.nome), k = JSON.stringify(nomes); if (k === escNomes) return; escNomes = k;
  $('#escNomes').replaceChildren(...nomes.map(n => { const b = document.createElement('button'); b.type = 'button'; b.className = 'bt'; b.textContent = n; b.onclick = () => { $(escAlvo).value = n; escRecado(''); escAlvo = '#escNome'; $('#escBusca').focus(); }; return b; }));
}
async function escPoe(link, fim) {
  const nome = $('#escNome').value.replace(/\s+/g, ' ').trim();
  if (!nome) { escRecado('Primeiro diga quem vai cantar.', true); $('#escNome').focus(); return; }
  if (escOcupado) return;
  escOcupado = true; $('#escolher').classList.add('ocupado'); escRecado('Conferindo no YouTube…');
  const com = $('#escCom').value.replace(/\s+/g, ' ').trim(), p = tvPessoaDaTv(nome), c = com ? tvPessoaDaTv(com) : {}, r = await tvAdd(p.pid, link, c.pid);
  if (!r.ok) { tvDesfaz(p); tvDesfaz(c); }
  escOcupado = false; $('#escolher').classList.remove('ocupado');
  if (r.ok) $('#escCom').value = '';
  escRecado(r.ok ? `Na fila para ${tvNome(p.pid)}${c.pid && c.pid !== p.pid ? ` e ${tvNome(c.pid)}` : ''}: ${r.tit}` : r.txt, !r.ok); fim(r.ok);
}

const buscaTv = buscaTela({
  form: $('#formEsc'), input: $('#escBusca'), bt: $('#escBt'), lista: $('#escAchados'), recado: escRecado,
  sug: async q => memCombina(memLe('memMusicas'), q).map(v => ({ ...v, canal: 'Já passou pela fila' })),
  async acha(q) {
    const b = memBusca(q), antes = b ? b.r : await buscaYt(comKaraoke(q)), r = await comDuracao(antes); if (!b || r !== antes) memGuardaBusca(q, r);
    return comNotas(r, memSaldos());
  },
  poe: (v, fim) => escPoe('https://youtu.be/' + v.vid, fim), falhou() { $('#escPorLink').open = true; },
});
$('#formEscLink').onsubmit = e => { e.preventDefault(); escPoe($('#escLink').value.trim(), ok => { if (ok) $('#escLink').value = ''; }); };
document.querySelectorAll('.abreEsc').forEach(b => { b.onclick = () => {
  buscaTv.limpa(); $('#escNome').value = ''; $('#escCom').value = ''; escAlvo = '#escNome'; $('#escLink').value = ''; $('#escPorLink').open = false; escRecado(''); escNomes = '';
  $('#escolher').showModal(); escMostra(); $('#escNome').focus();
}; });
for (const c of ['#escNome', '#escCom']) $(c).onfocus = () => { escAlvo = c; };
const escFecha = () => { previaFecha(); $('#escolher').close(); };
$('#escolher').onclose = previaFecha; /* fechado pela tecla Esc */
$('#escFecha').onclick = escFecha;
$('#escolher').onclick = e => { if (e.target === $('#escolher')) escFecha(); }; /* clique fora do painel */
