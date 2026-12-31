# Radar Criativo Mafê v8.0.8 — mapa de erros da bateria completa e correções

Base: v8.0.7 local (commit `98e80b7`, branch
`v8.0.7-correcao-videos-campeoes`). Auditoria A de referência: 876
cliques, zero erros de console, rolagem horizontal zero e Hoje com
5 produtos correta. Esta rodada corrige os achados dessa bateria;
nada foi publicado no GitHub nem no Space nesta etapa (o pai faz).

## Mapa de erros × correção

### 1. [Média] Alvos de toque < 56px no celular em sub-telas — CORRIGIDO

Medido antes da correção (Chromium, 390×844), confirmando a
auditoria: trilha Começando do zero com 13 campos de 48px;
Fornecedores/amostras com 9 campos/selects de 52px; Dinheiro
(Contas 17 e Preço 7) de 48px; Novo vídeo com 22 campos/selects de
48px; Guia com checkboxes de 20×20 e rótulo de 44px; Curso com
checkboxes de 24×24; Calendário com avatar com 5 campos de 52px;
Pesquisa Avançada com links "Abrir fonte" de 48px e links de fonte
manual de 18px de altura.

Correção: regra mobile global nova (`#v808-alvos-toque`, última
folha de estilo, `@media(max-width:768px)`) com
`min-height:56px!important` para `input` (exceto
checkbox/radio/hidden), `select`, `textarea` e links-botão
(`a.btn`, `a[class*="btn"]`, `a[role=button]`, navegação, links de
fonte da Pesquisa Avançada e skip-link). Checkbox/radio sobem para
28×28 e a área tocável é o rótulo que o envolve
(`label:has(input[type=checkbox])` com `min-height:56px`, flex e
cursor de toque — tocar no texto marca). Rótulo com arquivo também
ganha 56px. Botões já ≥56px não foram reduzidos.

Depois da correção, medição nas mesmas sub-telas: **0 controles
pequenos** em todas (trilha 40 controles, fornecedores 21,
Pesquisa 14, Contas 19, Preço 12, Calendário 7, Curso com etapas
abertas 20, Guia 16, Novo vídeo 47), rolagem horizontal zero,
cabeçalho "Mafê Bolsas" em uma linha e Hoje 390×844 com 5 produtos
mantendo Faça agora inteiro + 4 produtos inteiros sem rolar
(mínimo exigido: 3).

### 2. [Baixa] "Copiar o pedido" sem feedback visual — CORRIGIDO

O aviso existia, mas só aparecia quando a promessa da área de
transferência resolvia; sem permissão ela pode travar e nada muda
na tela. Agora o feedback é imediato e síncrono: ao tocar, o botão
vira "⏳ Copiando…" e o aviso `aria-live="polite"` mostra
"⏳ Copiando o pedido…"; ao concluir, botão "✅ Copiado!" + aviso
"✅ Pedido copiado. Cole na conversa com o Muse e autorize esta
pesquisa." (volta ao rótulo original em 4s). Se a área de
transferência não responder em 1,5s ou recusar, cai para o caminho
manual: pedido selecionado + aviso para copiar com toque longo ou
Ctrl+C. Provado no teste v8.0.8 com permissão de área de
transferência concedida.

### 3. Scripts `test:v801`/`test:v802` apontando para suítes inexistentes — CORRIGIDO

`test:v801` e `test:v802` chamavam `test:v803`, que apontava para
`ferramentas/testes/v803-regressoes.js` e
`v803-profissional-plus.js`, e `test:v804` para
`ferramentas/testes/v804-video-profissional.js` — nenhum existe
nessa pasta (os arquivos `v803-*.js`/`v804-*.js` da raiz são
legados achatados do ZIP, com resolução de caminho quebrada).
Correção sem inventar teste: `test:v801` e `test:v802` rodam a
bateria vigente existente
(`ferramentas/testes/v801-regressoes.js`, expectativas atualizadas
para v8.0.8); `test:v803` e `test:v804` foram removidos por não
terem suíte correspondente; novo `test:v808` roda a bateria desta
rodada. O teste v8.0.8 trava isso: todo script `test*` precisa
apontar para arquivo existente. Limite fora do escopo: os scripts
`build`/`build:check` seguem apontando para
`ferramentas/build.js` inexistente (o `build.js` da raiz é legado
com caminho quebrado); não foram mexidos nesta rodada.

### 4. [Legado] Uso acumulado expõe rubrica gigante na aba Analisar — NÃO ISOLADO, contenção aplicada

Investigação com cliques sequenciais em Vídeos (Chromium 390px):
ciclo completo Buscar → Analisar → Criar → Buscar → Analisar
avançando e voltando todos os passos, mudando selects e marcando
checkboxes/radios visíveis em cada passo, e abertura de todos os
detalhes da área Vídeos em modo Completo. Resultado: a aba
Analisar nunca expôs a rubrica — sempre 1 passo visível e no
máximo 15 controles visíveis, maior tabela visível contida e
rolagem horizontal zero. O quadro de 291 controles/tabela de
~1500px só se aproxima quando seções legadas de Vídeos (ex.:
"Analisar vídeo por objetivo", biblioteca, Novo vídeo com a
rubrica) ficam abertas ao mesmo tempo pelo uso acumulado — os
detalhes abertos permanecem abertos abaixo de Vídeos campeões, o
que é estado acumulado da navegação, não vazamento da aba
Analisar. Sem causa isolada, **não se afirma correção** desse
achado. Contenção aplicada mesmo assim: tabela larga legada rola
dentro da própria caixa (`div/section:has(>table)` com
`overflow-x:auto;max-width:100%` no celular), nunca empurrando a
página, e os alvos legados (campos/selects de rubrica e tabelas)
entram na regra de 56px do item 1. Fechar detalhes acumulados ao
trocar de área/aba seria mudança de comportamento (perde o
contexto do que estava aberto) e fica para decisão do Rafa.

## Preservado

Regras de lote e confiança, consentimento/autorização/rótulo de
IA, backup formato 9, cinco áreas e dois modos, cabeçalho em uma
linha e botões ≥56px. Manual atualizado para v8.0.8 (versão e
nota de alvos de 56px/feedback de cópia), dentro e fora do
sistema. Nenhum dado de pesquisa, custo, preço ou estoque foi
embutido.

## Testes (Chromium real, perfil isolado, dados EXEMPLO)

- Novo `test:v808`: **19/19** — scripts existentes, versão/backup
  9/cinco áreas, cabeçalho em uma linha, 0 alvos <56px nas nove
  sub-telas citadas em 390px, feedback imediato e confirmação do
  "Copiar o pedido", Analisar contida após uso sequencial (1
  passo, 15 controles), Hoje 5 produtos (Faça agora + 4 inteiros
  sem rolar), zero erros de console e rolagem horizontal zero em
  390px e 1280px.
- `rodar-todos --sem-navegador`: todas as etapas aprovadas
  (sintaxe, espelho de vídeos 26×34, regressões 19/19).
- `test:v78` (Função 1), `test:v79` (Função 3), `test:v80`
  (Função 2) e `test:v807`: todos aprovados, expectativas de
  versão atualizadas para v8.0.8.
- `test:v801` e `test:v802`: 19/19 cada (mesma bateria vigente).
- Smoke histórico: **não fecha verde** — timeout pré-existente na
  fase 6.2, como nas bases anteriores; não foi afirmado como
  aprovado nesta rodada (expectativas de versão atualizadas).

Limites: sem iPhone/Safari, Android nem leitor de tela reais; o
`:has()` da regra de rótulo exige navegador moderno (Safari
15.4+). Nada publicado no GitHub nem no Space nesta etapa.
