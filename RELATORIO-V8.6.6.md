# Radar Criativo Mafê v8.6.6 — Contraste WCAG AA, ranking visível e resultados recentes

Data: 01/01/2027 · Branch local `v8.6.6-contraste` (base v8.6.5,
commit `8c8b81c`) · **Não publicado no GitHub. Worker/Serper reais
não chamados nesta rodada (só mocks EXEMPLO); nenhum crédito
gasto. Worker sem mudança — sem novo Deploy por causa da v8.6.6.**

## O que mudou

### Contraste WCAG AA em todo o sistema (claro e escuro)

Causas encontradas na foto do iPhone e na medição computada:

- O modal da Pesquisa avançada usava texto fixo azul-marinho
  (`var(--t,#17202a)`, variável inexistente) sobre o fundo escuro:
  título "1. Categoria", "Plataforma fixa: TikTok Shop", botões de
  categoria e passos inativos a **1,02–1,47:1**.
- Botões primários com texto branco sobre o verde-água claro do
  tema escuro: **2,44:1** em todo o sistema.
- Placeholders cinza padrão do navegador: **3,66–4,26:1**.
- Botões desativados apagados por opacidade (0,45/0,55):
  **1,53–3,08:1**.
- 52 regras `body[data-theme="dark"]` (selos/avisos escuros) nunca
  casavam, porque o tema fica em `<html data-theme>` ou vem do
  aparelho (`prefers-color-scheme`).

Correções (camada `v866-contraste-wcag` + espelho do tema efetivo
no `body`):

- Tokens reforçados nos dois temas: texto, secundário, primário,
  bom/alerta/ruim legíveis sobre fundo/cartão/secundário/suave;
  bordas de controle e foco acima de 3:1; novos `--on-primary`,
  `--on-bad`, `--focus`, `--disabled-bg/text` e apelidos `--t` e
  `--border`.
- Superfícies primárias com texto legível (branco no claro, verde
  bem escuro no escuro), inclusive modal, passos, toggles, selos e
  botões de Vídeos campeões/Gestão.
- Placeholders na cor secundária do tema, sem opacidade.
- Desativado/inativo sem opacidade que apaga: fundo e texto próprios
  legíveis, cursor de não permitido.
- Inputs/selects/textarea, links (inclusive visitados), títulos,
  navegação, cartões, modal, seleção de texto e contorno de foco
  de 3px seguem o tema.
- Medido em Chromium (390×844 e 1280, escuro pelo sistema e claro):
  **zero textos/placeholders/desativados abaixo de WCAG AA** nas
  5 áreas × 2 modos (detalhes abertos no Completo), Gestão
  profissional e modal da pesquisa (categoria, objetivo, período,
  resultados e formulário de métricas). Exemplos: título do modal
  14,05:1 (escuro) e 15,09:1 (claro); passo inativo 9,35/11,73:1;
  borda da opção de categoria 4,9/4,4:1; foco 9,73/8,45:1.

### Ranking de Vídeos campeões sempre visível

- O ranking saiu de dentro do painel recolhível/aba Buscar/passo 4
  e aparece **direto na tela Vídeos → Vídeos campeões**, com os
  **5 vídeos salvos** mostrando link completo tocável, autor,
  métricas exibidas (80.500 curtidas etc.), modelo/especificação e
  **Data da pesquisa: 01/01/2027 (coleta)** — sem abrir detalhes
  nem trocar de aba.
- Ordenar por, Mostrar e as planilhas ficam junto do ranking;
  Buscar, Analisar meu vídeo e Criar vídeo continuam no botão
  Vídeos campeões acima do ranking.

### Resultados recentes da Pesquisa avançada + planilha atualizada

- Ao concluir uma nova Pesquisa avançada (ou usar o cache de 24h,
  salvar no histórico ou editar métricas/modelo), os resultados
  aparecem em **Vídeos campeões → Resultados recentes**, **recentes
  primeiro** (histórico salvo + cache), com data/hora da pesquisa,
  categoria, objetivo, período, link completo, autor, métricas
  (manual)/(API), modelo/especificação (manual ou declarado no
  título/trecho) e origem.
- **Sem duplicar**: mesmo link em várias pesquisas entra uma vez
  (a mais recente); link que já está no ranking (inclui os 5
  salvos) não é duplicado e a tela declara quantos já estavam;
  vídeo excluído por Rafa não volta nem como recente.
- **Planilha atualizada** junto do ranking:
  `videos-campeoes-atualizada.csv/.xlsx` com os recentes primeiro
  (data desc) e depois os salvos, colunas do modelo mais `autor`,
  `data_pesquisa`, `origem_metricas` (com campos manuais nomeados),
  `preco`, `titulo`, `objetivo_pesquisa`, `periodo_dias` e
  `registro` (recente/salvo). Célula vazia continua "não
  informado", nunca zero.

Preservado: 5 áreas, 2 modos, backup formato 9, regras de
lote/confiança/consentimento, objetivo 🎯 Todos, métricas manuais,
modelo/especificação, 5 vídeos salvos e exclusão registrada,
alvos ≥56px, cabeçalho "Mafê Bolsas" em uma linha a 390px.

## Testes

- Nova suíte `ferramentas/testes/v866-contraste-recentes.js`
  (`npm run test:v866`): **40/40** — contraste computado nas
  5 áreas × 2 modos e no modal, ranking visível com painel fechado,
  nova pesquisa mock aparecendo nos recentes ordenada e sem
  duplicar, edição manual refletida, planilha CSV/XLSX atualizada,
  exclusão preservada, alvos ≥56px, cabeçalho 1 linha, overflow e
  console zero (escuro/claro × 390/1280).
- Regressões: v865 **24/24**, v864 **23/23**, v863, v862, v861,
  v860, v852 e v830 **16/16** aprovadas; v801 **19/19**.
- `npm run build:check`: fonte profissional e HTML sincronizados.
- Capturas escuro/claro, celular/desktop em
  `~/workspace/your_files/radar-v8.6.6-capturas/` (Hoje, modal
  categoria, ranking e recentes).

## Limites

- Chromium automatizado não certifica Safari/iPhone real, Android
  nem leitor de tela; conferir no iPhone do Rafa continua
  necessário, principalmente o tema escuro do aparelho.
- Resultados recentes leem o histórico salvo e o cache de 24h
  deste aparelho; pesquisa antiga fora do histórico/cache não
  reaparece. A planilha atualizada traz recentes + salvos (não
  todos os campeões importados por planilha).
- Smoke histórico completo não foi rodado nesta rodada; as
  regressões acima cobrem as áreas afetadas.
