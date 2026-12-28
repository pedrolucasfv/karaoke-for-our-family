# Karaokê da Família

Fila de karaokê com vídeos do YouTube. A TV (ou o computador ligado na caixa de som) abre a sala; cada pessoa entra pelo celular com o QR e põe músicas na fila.

Site estático: sem build, sem npm e sem servidor próprio.

## Usar

Publique no GitHub Pages a partir da `main`, abra o endereço na TV e toque em "Abrir sala".

**Não use pelo IP do computador (`http://192.168…`) nem por `localhost`:** nesses endereços o YouTube recusa a maioria das músicas (erro 150), mesmo as que tocam normalmente no site publicado. Eles servem só para desenvolver: `python -m http.server 8000`.

Todos os aparelhos precisam de internet, mas não precisam estar no mesmo Wi-Fi.

## Como a fila funciona

Em rodadas: em cada uma, cada pessoa canta uma vez. Se a Ana põe 4 músicas e o Beto põe 1 enquanto ela canta a primeira, fica: Ana, **Beto**, Ana, Ana, Ana. Quem chega tarde entra no fim da rodada atual e não recupera as que perdeu.

Dueto conta como a vez só de quem pôs a música.

Numa sala nova, a primeira música espera alguém tocar em "Começar" na TV. Depois disso a fila anda sozinha.

Antes de cada música, a pessoa (ou o par do dueto) tem 15 segundos para tocar em "Vou cantar" no celular. Se não tocar, a música volta para mais tarde; na segunda vez, sai da fila. Quem foi posto pela TV não tem celular para confirmar, então a música começa sozinha.

Em "Mais" → "Opções da sala", quem está na TV pode desligar essa confirmação (a música começa sozinha no fim da contagem), mudar a contagem para 10 ou 30 segundos e desligar o sorteio automático. Fica guardado no navegador da TV e vale para as próximas salas.

Acompanhar o vídeo (em teste, desligado de início): com a opção ligada, o celular abre o mesmo vídeo sem som e segue o ponto em que a TV está.

Intervalo: a música que está tocando termina e a fila espera até alguém tocar em "Voltar" na TV.

Sem ideia: com a fila vazia, a TV sorteia uma música que já passou por ela (sozinha depois de 30 segundos, ou no botão) e quem tocar primeiro em "Eu canto!" fica com ela.

## Código

Scripts clássicos, carregados em ordem e no mesmo escopo global (como no Duelo de Blocos).

| Arquivo | Conteúdo |
|---|---|
| `js/01-fila.js` | Motor da fila e leitura de links, sem tela nem rede |
| `js/02-base.js` | Atalhos, `guarda` (localStorage), desenho da fila |
| `js/03-rede.js` | Canal da sala e reconexão |
| `js/04-tv.js` | Sala, player do YouTube, andamento. A TV é a dona do estado |
| `js/05-celular.js` | Controle no celular |
| `js/06-busca.js` | Busca de músicas no YouTube |
| `js/07-memoria.js` | Buscas e músicas guardadas na TV por 30 dias |
| `js/08-escolher.js` | Pôr música pela tela da TV |
| `js/09-historico.js` | Músicas que a pessoa já pôs, guardadas só no celular dela |
| `js/10-sugestoes.js` | Nomes de músicas para cantar, a partir do histórico |
| `js/11-casa.js` | Procurar e salvar músicas fora da sala; link das favoritas (`#l=`) |
| `js/12-novidades.js` | Tela Novidades (lê o `CHANGELOG.md`) |
| `js/13-letra.js` | Letra da música no celular (LRCLIB) |
| `js/14-acompanhar.js` | O vídeo da TV no celular, sem som e sincronizado |
| `js/15-inicio.js` | Tela inicial e link `?s=CÓDIGO` |

Conexão: as mensagens passam pelo Supabase Realtime, no mesmo projeto do Duelo de Blocos. Nada é gravado no banco. Ao mudar um `js/` ou `css/`, suba a versão (abaixo), senão o celular pode misturar versões.

Busca: YouTube Data API, 100 buscas grátis por dia para todo mundo junto. A chave em `js/06-busca.js` é pública de propósito: no Google Cloud ela só vale para este site e para essa API, por isso a busca não funciona em `localhost`. Se o endereço do site mudar, atualize a restrição.

Sugestões: o celular pergunta ao catálogo aberto do iTunes (sem chave) quem canta as músicas do histórico e quais são as mais ouvidas desse cantor. Só os títulos vão para lá, e o resultado fica guardado no celular por 30 dias.

Nomes enquanto digita: vêm do catálogo aberto do Deezer (sem chave), a partir de 3 letras. O texto digitado vai para lá, e a resposta chega como script (JSONP), porque o Deezer não aceita `fetch` de outros sites.

Letra: vem do LRCLIB (aberto, sem chave, letras mandadas por voluntários). O celular manda o nome da música, e o iTunes ajuda quando o título do vídeo não basta. As últimas 60 letras ficam guardadas no celular.

Versões: toda mudança que vai para a `main` sobe o número (1.x novidade, 1.x.y correção). Anote no `CHANGELOG.md` e rode `node ferramentas/subir-versao.js 1.x`, que muda o rodapé e o `?v=` dos arquivos.

Testes da fila: `node --test testes/`
