/* node ferramentas/subir-versao.js 1.12 [25/12/2026] : muda VERSAO, VERSAO_DATA e o ?v= de todos os css/js do index.html */
const fs = require('fs'), path = require('path'), raiz = path.join(__dirname, '..');
const v = process.argv[2], d = process.argv[3] || new Date().toLocaleDateString('pt-BR');
if (!/^\d+\.\d+(\.\d+)?$/.test(v || '') || !/^\d\d\/\d\d\/\d{4}$/.test(d)) { console.error('Uso: node ferramentas/subir-versao.js 1.12 [dd/mm/aaaa]'); process.exit(1); }
const muda = (arq, de, para) => { const p = path.join(raiz, arq), a = fs.readFileSync(p, 'utf8'), b = a.replace(de, para); if (a === b && !a.match(de)) throw new Error('não achei o que mudar em ' + arq); fs.writeFileSync(p, b); };
muda('js/02-base.js', /const VERSAO = '.*?', VERSAO_DATA = '.*?';/, `const VERSAO = '${v}', VERSAO_DATA = '${d}';`);
muda('index.html', /\?v=[\d.]+/g, '?v=' + v);
if (!fs.readFileSync(path.join(raiz, 'CHANGELOG.md'), 'utf8').includes(`## ${v} · `)) console.warn(`Falta anotar a ${v} no CHANGELOG.md`);
console.log('Versão', v, d);
