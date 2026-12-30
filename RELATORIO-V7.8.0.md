# Radar Criativo Mafê v7.8.0 — etapa Função 1 “Vídeos campeões”

Data: 30/12/2026 · Branch local `v7.8.0-videos-campeoes` · **Não publicado, Space não atualizado, TikTok não acessado.** Somente a Função 1 (Função 2/3 não foram feitas).

## Base e adoção local

- Candidato recebido: `radar-v7.7.2-candidato.html`, SHA-256 `0586692cda220441a553ba088201ae6c1ee47fc0e901e63d2cdaac2cba7ef757`.
- Adoção registrada em commit próprio na branch local: `807ac1c` (“Adota localmente o candidato v7.7.2…”), sobre a base anterior do repo v7.6.3 (`5a5f1db`). Nada foi enviado ao GitHub.
- A v7.8.0 é uma camada aditiva no fim do arquivo único (`v78-estilos` + `v78-videos-campeoes`), mais versão/documentação. SHA-256 do `index.html` entregue: `e93cefcfe93ffc3014ce0157aba7aef2a1f638956409796ae577bc87aca2303b`.

## O que a Função 1 faz (área Vídeos)

1. **Botão grande 🏆 Vídeos campeões** no topo da área Vídeos, com a contagem do ranking; abre/fecha o painel.
2. **Filtros da pesquisa:** bolsa feminina ou mochila feminina; tamanho P/M/G ou “Todos”; nome livre do produto; período 7/30/90 dias.
3. **Pedido de pesquisa copiável para o Muse**, gerado dos filtros, com as regras obrigatórias escritas: autorização por pesquisa (pedir e esperar se ainda não autorizou), conta de pesquisa separada só de leitura (nunca curtir, comentar, seguir, mensagem, publicar ou comprar; nunca a conta da loja), nunca inventar número/link/autor/data/preço/gancho/fala/CTA, origem de cada número declarada, popularidade nunca é venda, e parar em verificação/captcha/login sem contornar. O pedido pede a resposta em JSON num formato fixo (campo não exibido = `null`).
4. **Colar/importar o resultado** (JSON, tabela TSV/CSV/ponto-e-vírgula com cabeçalho, ou arquivo `.json/.csv/.tsv/.txt`): prévia revisável linha por linha (válido / repetido / erro com o motivo), aplicar **só os válidos**, **desfazer** a última importação (e o apagar de um cartão) na mesma sessão, e **sem duplicar por link** normalizado (parâmetros `utm_*` removidos). Categoria/tamanho/período que faltam numa linha são completados pelos filtros do passo 1, declarado na prévia. Número presente **sem origem declarada é erro de linha**; estimado por ferramenta exige o nome da ferramenta.
5. **Ranking ordenável** por visualizações, curtidas, salvamentos, compartilhamentos, comentários ou vendas; “não informado” vai sempre para o fim, nunca conta como zero. Dá para mostrar todos ou só os dos filtros da pesquisa.
6. **Cartão por vídeo:** posição, produto, autor, categoria/tamanho, as seis métricas, botão “Abrir o vídeo” e detalhes recolhidos com data de publicação, duração, preço, período, data de coleta, gancho, estrutura, fala resumida, CTA e link. **Cada número (métricas e preço) tem selo de origem:** “exibido no TikTok”, “estimado por \<ferramenta\>” ou “não informado”. Registro de exemplo ganha selo **EXEMPLO FICTÍCIO**.
7. Celular simples: alvos ≥56px, sem rolagem horizontal; computador com cartões em duas colunas. **Cabeçalho mobile corrigido:** “Mafê Bolsas” não quebra mais no meio da palavra nem fica cortado (empilha “Mafê / Bolsas”, tops título/zoom/alternador alinhados em 6/6/6px a 390px, sem rolagem horizontal).

## Preservado

Dados e **backup formato 9** (coleção nova aditiva `mafe_v78_videos_campeoes_v1`, registrada no núcleo de backup); regras de lote/confiança; cinco áreas e dois modos (Dia a dia/Completo); Gestão profissional em Mais; manual único em Mais (com seção nova da Função 1); Hoje; arquivar com desfazer; Registrar rápido. Nenhum dado real foi embutido; testes e capturas usam só EXEMPLO fictício identificado. A montagem do painel é adiada para depois do `load` porque inserir no DOM cedo disparava os observadores das camadas antigas e podia travar a “Decisão do dia” no estado inicial.

## Testes

- **Fase nova Função 1** (`ferramentas/testes/v78-videos-campeoes.js`, Chromium, celular 390×844 + computador 1280px): **27/27 aprovadas** — versão/formato, cinco áreas/dois modos, Hoje sem rolagem horizontal, cabeçalho, botão ≥56px, pedido com filtros e todas as regras, prévia JSON (2 válidos, 1 repetido, 2 erros por linha), aplicar só válidos sem duplicar, selos de origem, detalhes recolhidos e completos, ordenação por vendas/visualizações com não informado no fim, alvos ≥56px, desfazer/reaplicar, tabela colada (“1,2 mil” = 1200, venda vazia = não informado), Gestão profissional em Mais, zero erros de console/página.
- **Backup cruzado formato 9:** backup da v7.8.0 lido pela v7.7.2 e pela v7.6.3 sem perda da coleção nova (integridade SHA-256 íntegra, 3 registros), e backups da v7.7.2/v7.6.3 lidos pela v7.8.0.
- **Sintaxe + espelho de vídeos:** `rodar-todos.js --sem-navegador` aprovado (57 blocos JS + 2 JSON; 26 vídeos × 34 campos).
- **Regressão (smoke completo, versão esperada atualizada para 7.8.0):** melhor execução da v7.8.0 com **223 ✅ e 0 ❌** até a fase 6.9, onde o smoke quebrou num erro interno do próprio teste (`lista.find(...).id`); outras execuções quebraram em fases diferentes (5.5/5.6/5.8) por uma corrida pré-existente da “Decisão do dia”, reproduzida também na v7.7.2 pura (2/6 no cenário isolado; a v7.8.0 com a montagem adiada fez 6/6). Na base v7.7.2 o mesmo smoke teve 337 ✅, 39 ❌ (versão antiga esperada e gates profissionais novos da v7.7) e timeout. Ou seja: **nenhuma falha nova atribuível à Função 1 foi encontrada**, mas o smoke completo não fecha verde nem na base — isso fica como limite honesto, não como aprovação total.

## Capturas (390px e computador; sem dados e EXEMPLO fictício)

![Hoje no celular, sem dados](radar-v7.8.0-capturas/01-hoje-390.png)

![Vídeos campeões vazio no celular](radar-v7.8.0-capturas/02-videos-campeoes-vazio-390.png)

![Prévia da importação com erros por linha](radar-v7.8.0-capturas/03-previa-importacao-390.png)

![Detalhes de um cartão EXEMPLO no celular](radar-v7.8.0-capturas/04-ranking-exemplo-390.png)

![Ranking EXEMPLO no computador](radar-v7.8.0-capturas/05-ranking-exemplo-computador.png)

## Limites honestos

- Sem teste em iPhone/Safari, Android ou leitor de tela reais; só Chromium emulado (390×844 e 1280px).
- O Radar não acessa o TikTok nem verifica os links/números importados: a qualidade do ranking depende do resultado que o Muse devolver com autorização e da conferência na prévia. Selo de origem é o que foi declarado na importação, não uma verificação independente.
- Desfazer vale na mesma sessão do navegador (snapshot em `sessionStorage`); fechou a aba, o desfazer some (o backup formato 9 continua sendo a rede de segurança).
- O botão Vídeos campeões aparece cerca de 0,6s depois do carregamento (montagem adiada de propósito, ver acima).
- Smoke completo instável na base v7.7.2 (ver Testes); fases posteriores à 6.9 não foram revalidadas verdes nesta etapa.
- Versão/documentação atualizadas: título/meta/h1/`APP_VERSION`, manual único interno, `README.md`, `MANUAL.md`, `TESTES.md`, `PROGRESSO.md`, `package.json` (7.8.0) e cache do `sw.js` (`radar-mafe-v7.8.0-1`). Comentários históricos “7.7.2” dos módulos profissionais foram mantidos como linhagem.
