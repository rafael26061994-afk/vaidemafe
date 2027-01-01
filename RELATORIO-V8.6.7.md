# Radar Criativo Mafê v8.6.7 — Planilha que baixa no cartão/iPhone

Data: 01/01/2027 · Branch `v8.6.7-download-planilha` (base v8.6.6,
commit `3de5b42`) · Publicação no GitHub via PR para `main` nesta
rodada (inclui v8.6.4–v8.6.7, que estavam só locais; o site estava
na v8.6.3). **Worker/Serper reais não chamados (só mocks EXEMPLO);
nenhum crédito gasto. Worker sem mudança nesta versão — o Deploy
anterior continua necessário para o objetivo 🎯 Todos na busca
real.**

## Diagnóstico (por que não baixava)

- Os botões **Baixar planilha CSV/XLSX atualizada** e **Baixar
  Modelo CSV** clicavam num link Blob temporário
  (`URL.createObjectURL` + `a.click()`), revogavam o link em 4
  segundos e a tela afirmava "planilha baixada" sem confirmação.
- Dentro do cartão do Muse (iframe), download pode ser bloqueado
  em silêncio quando o quadro não permite downloads; no iPhone/
  Safari, download por Blob também é frágil. Resultado: nada
  baixava, nenhum aviso, e a tela ainda dizia que tinha baixado.
- Esses botões nem passavam pelo `safeDownload` do restante do
  sistema, que tem alternativa de cópia.

## Correção

Ao gerar a planilha (CSV, XLSX ou Modelo CSV), o arquivo fica
**pronto num painel logo abaixo do botão**, com alternativas reais
e alvos grandes (≥56px), contraste do tema claro/escuro:

1. **📤 Compartilhar / salvar arquivo** — folha de compartilhamento
   do aparelho (`navigator.share` com o arquivo; no iPhone,
   **Salvar em Arquivos**). Cancelamento e indisponibilidade têm
   retorno claro, sem perder o arquivo.
2. **↗ Abrir arquivo** — link Blob persistente em outra aba.
3. **⬇ Baixar de novo** — link de download persistente (não é
   revogado em segundos; só é substituído ao gerar outro arquivo).
4. **📋 Copiar conteúdo da planilha** — CSV como texto; para o
   XLSX, o mesmo conteúdo em texto tabulado para colar no
   Excel/Planilhas. A caixa de texto fica visível para seleção
   manual com toque longo se a área de transferência falhar.

- A tentativa de download direto continua (funciona no site/
  computador), mas o retorno agora é honesto: "planilha pronta —
  se o download não aparecer em Arquivos/Downloads, toque em
  Compartilhar / salvar arquivo". Nunca mais "baixada" sem
  confirmação do aparelho.
- Gerar a planilha não faz pesquisa nova, não chama Worker/Serper
  e não gasta créditos.

Preservado: 5 áreas, 2 modos, backup formato 9, regras de
lote/confiança/consentimento, objetivo 🎯 Todos, métricas manuais,
modelo/especificação, 5 vídeos salvos, resultados recentes
(recentes primeiro, sem duplicar), contraste WCAG AA, alvos ≥56px
e cabeçalho "Mafê Bolsas" em uma linha a 390px. Conteúdo da
planilha inalterado: recentes primeiro, depois salvos, célula
vazia = não informado, nunca zero.

## Testes (mocks, sem rede real)

- Nova suíte `ferramentas/testes/v867-download-planilha.js`
  (`npm run test:v867`): **35/35** — celular 390×844 escuro e
  computador 1280 claro; CSV e XLSX geram painel com as 4
  alternativas ≥56px, retorno honesto, conteúdo com recente antes
  dos salvos e colunas de modelo/especificação, download direto
  válido no navegador comum (CSV com cabeçalho, XLSX assinatura
  PK), compartilhar e copiar com mocks capturando arquivo/texto,
  Modelo CSV pelo mesmo painel, console limpo e **zero chamadas
  ao Worker**.
- **Iframe bloqueado** (`sandbox` sem `allow-downloads` nem
  `allow-popups`, simulando o cartão): a planilha XLSX fica pronta
  com alternativas e compartilhar/copiar funcionam mesmo sem
  download.
- Regressões: v866 **40/40**, v865 **24/24**, v864 **23/23**,
  v863 aprovada, v830 **16/16**, v801 **19/19**.
- `npm run build:check`: fonte profissional e HTML sincronizados.
- Capturas em `~/workspace/your_files/radar-v8.6.7-capturas/`
  (painel de entrega CSV/XLSX escuro/claro e iframe do cartão).

## Limites

- Chromium automatizado não certifica Safari/iPhone real nem a
  folha de compartilhamento do iOS: conferir no iPhone do Rafa
  (Compartilhar → Salvar em Arquivos) continua necessário.
- Se o cartão também bloquear compartilhamento e área de
  transferência, restam Abrir arquivo e a seleção manual do texto
  na caixa; o conteúdo nunca fica preso sem saída visível.
- Smoke histórico completo não foi rodado nesta rodada; as
  regressões acima cobrem as áreas afetadas.
