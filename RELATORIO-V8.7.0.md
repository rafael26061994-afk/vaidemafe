# Radar Criativo Mafê v8.7.0 — Interface profissional

Data: 01/01/2027 · Branch `v8.7.0-profissional` (base v8.6.7).
**Nada publicado no GitHub. Worker/Serper reais não chamados e
nenhum crédito gasto; testes somente com mocks.**

## O que mudou

- Sistema visual consistente nas cinco áreas e nos dois modos:
  hierarquia tipográfica, respiro, cartões, navegação, tabelas,
  formulários, estados de foco e botões com a mesma linguagem.
- Tema claro e escuro refinados, mantendo contraste WCAG AA.
- Alvos de toque de pelo menos 56px no celular; campos e ações
  principais também grandes no computador para uso com uma mão.
- Título da página mais direto: “Pesquisa, vídeos e decisões para
  a Mafê Bolsas”.
- Entrega da planilha reorganizada:
  1. resumo do arquivo pronto, com nome, formato, registros e tamanho;
  2. uma ação principal, **Salvar arquivo**;
  3. alternativas secundárias **Abrir arquivo** e
     **Baixar novamente**;
  4. **Copiar conteúdo da planilha** como ação discreta;
  5. conteúdo para cópia manual recolhido em
     **Ver conteúdo para copiar manualmente**.
- Retornos mais claros e honestos: o sistema diz que o arquivo está
  pronto e onde conferir, sem afirmar que o aparelho salvou antes
  da confirmação.
- Manual interno e documentos atualizados para a v8.7.0.

Preservados: cinco áreas, dois modos, backup formato 9, regras de
lote/confiança/consentimento, Pesquisa avançada só TikTok Shop,
objetivo Todos, cache de 24 horas, métricas manuais, modelo e
especificação, cinco vídeos salvos, resultados recentes e planilha
CSV/XLSX. Worker sem mudança nesta versão.

## Testes

- Nova suíte `ferramentas/testes/v870-profissional.js`
  (`npm run test:v870`): **21/21** em celular escuro 390×844 e
  computador claro 1280×900; cinco áreas abertas sem rolagem
  horizontal, alvos adequados, entrega clara, cópia manual
  recolhida, salvar/copiar com mocks, console limpo e zero
  chamadas ao Worker real.
- Regressões: v867 **35/35**, v866 **40/40**, v865 **24/24**,
  v864 **23/23**, v830 **16/16** e v801 **19/19**.
- `npm run build:check`: fonte profissional e HTML sincronizados.
- Capturas em `~/workspace/your_files/radar-v8.7.0-capturas/`,
  conferidas visualmente no celular e no computador.

## Limites

- Chromium automatizado não substitui conferência em iPhone/Safari
  real, Android ou leitor de tela.
- Smoke histórico completo não foi executado nesta rodada.
- Dentro do cartão, imprimir e copiar o próprio endereço continuam
  inertes pela limitação conhecida do iframe; fora do cartão,
  funcionam na página/arquivo.
