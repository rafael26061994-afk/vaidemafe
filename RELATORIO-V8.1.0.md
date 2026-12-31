# Radar Criativo Mafê v8.1.0 — Etapa 1: Buscador Híbrido (Funcionalidade 1)

Base: v8.0.8 (commit `575b95d`, `index.html` sha256 `df9f923e…`).
Escopo executado: **somente** a Etapa 1 dentro de **Vídeos → Vídeos
campeões → Buscar**. Arquitetura, visual, cinco áreas, backup formato 9,
regras de lote/confiança/consentimento/autorização, botões ≥56px e
cabeçalho em uma linha preservados. Nada publicado no GitHub, Space não
atualizado. Parado para conferência.

## O que entrou

- **Baixar Modelo CSV** com as colunas exatas:
  `link_video,categoria,tamanho,nome_produto,visualizacoes,curtidas,salvamentos,compartilhamentos,comentarios,vendas_estimadas,receita_estimada`
  (arquivo `modelo-videos-campeoes.csv`, só o cabeçalho — nenhum dado de
  exemplo para não entrar no ranking por engano).
- **Importar Planilha CSV/XLSX**: upload com prévia conferível (fonte
  declarada, mapeamento de colunas reconhecidas/ignoradas, resumo por
  linha com a origem de cada número), erro por linha, aplicar só as
  válidas, sem duplicar por link e **desfazer na mesma sessão**.
- **Fonte declarada na importação**: planilha manual, Kalodata,
  FastMoss ou outra nomeada (campo de nome obrigatório). Coluna opcional
  `fonte`/`ferramenta`/`origem` na planilha também vale por linha.
  Número sem origem declarada = erro da linha. Célula vazia = “não
  informado”, nunca zero.
- **Vendas/receita estimadas sempre rotuladas**: campos novos
  `vendasEstimadas`/`receitaEstimada`; selo “estimativa de Kalodata —
  não é venda exibida”. Colunas `Sales`/`Revenue`/`GMV` vindas de
  ferramenta migram para os campos estimados. Sem nome da fonte,
  vendas/receita estimadas viram erro da linha.
- **Mapeamento Kalodata/FastMoss PT/EN**: Video Link, Product Name,
  Category, Size, Views, Likes, Saves/Collect Count, Shares,
  Comments, Sales, Revenue, Estimated Sales/Revenue etc.
- **XLSX lido no aparelho**, sem CDN/servidor: parser mínimo próprio
  (ZIP pelo diretório central + XML da primeira planilha + textos
  compartilhados + hyperlink da célula). Deflate via
  `DecompressionStream` do navegador; sem esse recurso, erro claro
  pedindo CSV. Limites: 60 MB descompactados e 5.000 linhas.
- **Filtros e ordenação**: bolsa/mochila, P/M/G e nome livre (passo 1)
  garantidos; ordenar por visualizações, curtidas, salvamentos,
  compartilhamentos, comentários e **conversão estimada** (prioridade:
  vendas estimadas → receita estimada; sem estimativa vai para o fim,
  nunca zero). Objetivo do ranking ganhou “Mais conversão estimada
  (ferramenta)”. Card completo com métricas, link original, origem de
  cada número e fonte declarada nos detalhes.
- **Modo A** mantido e reforçado: só o pedido copiável, autorização por
  pesquisa, conta de pesquisa separada somente leitura, parar em
  verificação, origem de cada número, popularidade nunca é venda e
  estimativa de ferramenta rotulada. Nenhuma varredura/login.
- Correção achada na captura: após aplicar, o seletor **Mostrar**
  ficava em branco; agora tem a opção “Só a pesquisa atual (último
  lote)” e filtra de verdade pelo lote.
- Versão **8.1.0** em título, meta, cabeçalho, `APP_VERSION`, manual
  interno, `MANUAL.md`, `package.json` e cache do service worker.

## Testes (Chromium, dados 100% fictícios identificados)

- `ferramentas/testes/v810-buscador-hibrido.js`: **31/31** em 390×844 e
  1280 — baixar modelo (nome e conteúdo), CSV válido/inválido/misto,
  XLSX gerado no teste (deflate + textos compartilhados + hyperlink),
  mapeamento, prévia/desfazer, filtros, ordenação por conversão
  estimada, card, abas Buscar/Analisar/Criar, console zero, overflow
  zero, cabeçalho em uma linha, alvos ≥56px e **backup cruzado com a
  v8.0.8 nos dois sentidos** (formato 9, íntegro, estimativas
  preservadas).
- Regressões: Função 1 (v78), Função 3 (v79), Função 2 (v80), abas
  (v807), alvos de toque (v808) e v801: **todas aprovadas**.
  `rodar-todos --sem-navegador`: aprovado.
- Smoke histórico completo: ver seção de limites.
- Capturas (sem dados e exemplo fictício) em
  `workspace/your_files/radar-v8.1.0-capturas/`.

## Limites honestos

- XLSX: lê a **primeira planilha**; fórmulas entram pelo valor gravado
  no arquivo; datas não são interpretadas (o modelo não tem data);
  navegador sem `DecompressionStream` (Safari antigo) recebe erro
  claro e deve salvar como CSV. Não testado em iPhone/Safari real,
  Android físico nem leitor de tela.
- A origem continua **declarada**, não autenticada: o Radar não prova
  que o número veio mesmo do Kalodata/FastMoss.
- Smoke histórico completo: **não verde** (360 aprovadas, 16 falhas e
  timeout numa fase antiga, na melhor de 3 execuções; as falhas
  mudam de fase entre execuções — v5.8/v6.0/v6.1 numa, v7.1–v7.5
  noutra — e incluem asserts históricos vencidos, ex.: fase v7.5
  esperando `v7.6.3` no `<h1>` da fonte). A v8.0.8, no mesmo
  ambiente, também não completou o smoke (211 aprovadas, 0 falhas
  até o timeout de 280 s na fase v6.8). Nenhuma falha foi em Vídeos
  campeões/Buscar; as baterias dirigidas das Funções 1/2/3 e da
  Etapa 1 estão verdes.
- Pré-existente, fora do escopo: a fonte
  `v81-profissional-plus.js` da raiz está em v8.0.6 e o
  `ferramentas/build.js` citado no `package.json` não existe na árvore
  (o `build.js` da raiz aponta para a pasta pai). Não mexi nisso nesta
  etapa.
- Nada foi publicado: sem push, sem PR, sem atualizar Space/card.
  Aguardando conferência para a próxima etapa.
