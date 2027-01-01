# Radar Criativo Mafê v8.6.5 — 🏷️ Modelo do produto e especificação

Data: 01/01/2027 · Branch local `v8.6.5-modelo-especificacao` ·
**Não publicado no GitHub. Worker/Serper reais não chamados nesta rodada
(só mocks); nenhum crédito gasto.**

## O que mudou

- Cada card da **Pesquisa avançada** (só TikTok Shop) mostra
  **Modelo do produto** e **Especificação** somente quando declarados:
  extraídos do título/trecho retornados pela API (padrões explícitos:
  “modelo …”, “ref:/cód.: …”, “linha …”, nome entre aspas após
  bolsa/mochila; especificação: dimensões em cm, capacidade em litros,
  material, fecho, alça, bolsos, compartimento/cabe notebook,
  impermeável/acolchoada/forrada/estruturada/dobrável), rotulados
  **(declarado no título/trecho)**. Sem declaração clara, fica
  **não informado** — nunca chute. Se a API um dia retornar campos
  `modelo`/`especificacao`, eles também são aceitos com o mesmo rótulo.
- **Campos editáveis por card** no mesmo formulário das métricas
  (**Adicionar/Editar métricas e modelo**, alvos ≥56px): modelo e
  especificação preenchidos por Rafa ficam rotulados **(manual)**,
  com dica do valor declarado quando houver; limpar volta para o
  declarado ou para “não informado”. Desfazer restaura também
  modelo/especificação. Salvam no cache de 24 horas, no histórico, no
  registro por link e no backup formato 9 (sem mudar o formato;
  backups antigos restauram) e só reaplicam em busca nova pelo
  **link idêntico**, com aviso para conferir.
- **📐 Comparativo por tamanho** lista os **modelos declarados neste
  tamanho** (manual ou declarado no título/trecho, sem repetir, até 6
  + “e mais N”); sem modelo declarado, “não informado”.
- **Planilha**: modelo CSV e importação CSV/XLSX ganharam as colunas
  `modelo` e `especificacao` (a coluna `modelo` não é mais apelido de
  `nome_produto`); a planilha dos vídeos salvos ganhou `modelo`,
  `especificacao` e `origem_modelo_especificacao`. Célula vazia =
  **não informado** (os 5 vídeos salvos seguem sem modelo inventado).
  Importado com valor ganha origem declarada (planilha manual ou fonte
  nomeada); o cartão do campeão mostra modelo/especificação com a
  origem. O pedido copiável passou a pedir `modelo`/`especificacao`
  só quando declarados, senão `null`.
- **Worker sem mudança**: título e trecho já vinham na resposta da
  API, então não foi necessário alterar `cloudflare/worker.js` nem o
  entregável `radar-mafe-worker-serper.js` — **sem novo Deploy por
  causa da v8.6.5** (o Deploy da v8.6.4 continua necessário para o
  objetivo todos, se ainda não foi feito).
- Preservados: 5 áreas, 2 modos, backup formato 9, regras de
  lote/confiança/consentimento, alvos ≥56px, cabeçalho em uma linha a
  390px, link visível/copiável, métricas manuais, os 5 vídeos salvos
  de 01/01/2027 protegidos, objetivo 🎯 Todos e cache de 24 horas.
- Versão v8.6.5 em título, `APP_VERSION`, manual interno e externo,
  README, ABRIR-O-RADAR, `package.json`, cache offline
  (`radar-mafe-v8.6.5-1`) e expectativas de teste.

## Testes (mocks, sem rede real)

- Nova suíte `ferramentas/testes/v865-modelo-especificacao.js`:
  **24/24** em Chromium 390×844 e 1280px — modelo/especificação
  declarados rotulados (modelo, aspas, ref, material, fecho, alça,
  bolsos, dimensões), ausente “não informado”, comparativo com
  modelos por tamanho, edição manual ≥56px rotulada (manual) e no
  comparativo, cache 24h/histórico/registro por link/backup formato
  9, reaplicação só pelo link idêntico com aviso, importação CSV com
  mapeamento/origem e vazio não informado, planilha CSV/XLSX dos
  salvos com as colunas novas e células vazias, cabeçalho em uma
  linha, overflow e console zero. Capturas conferidas visualmente.
- Regressões aprovadas: v864 todos os objetivos 23/23, v863 vídeos
  salvos, v862 métricas manuais, v861 objetivo, v860 cache/Google
  Flow, v852 três consultas, v830 Variação Original 16/16, v810
  Buscador Híbrido/planilha e v801 19/19; `node build.js --check`
  sincronizado.

## Limites e próximo passo

- Extração conservadora: modelo/especificação só aparecem quando o
  título/trecho declara de forma explícita; anúncio sem declaração
  fica “não informado” até Rafa preencher (manual) conferindo o
  anúncio. Nada é deduzido da categoria nem do nome genérico.
- Sem iPhone/Safari/Android/leitor de tela reais; smoke histórico
  completo fora do verde como na base. v8.6.5 **não publicada** no
  GitHub (aguarda aprovação de Rafa).
