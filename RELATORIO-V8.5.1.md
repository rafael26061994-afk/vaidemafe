# Radar Criativo Mafê v8.5.1 — link visível nos resultados do Worker

Pedido de Rafa: mostrar o link de cada resultado da Pesquisa avançada.

## O que mudou

- Em cada card retornado pelo Worker, logo abaixo do título, aparece o **link completo** em caixa tocável (abre em nova aba, direto no anúncio/vídeo).
- Botão **📋 Copiar link** abaixo do endereço, com confirmação **✅ Link copiado**; se a área de transferência recusar, o endereço continua visível para copiar manualmente.
- Botão **Abrir Anúncio Original** mantido no fim do card.
- Link longo quebra de linha dentro da caixa, sem rolagem horizontal; link, copiar e abrir têm pelo menos 56px de altura.
- Versão renumerada para v8.5.1 (título, APP_VERSION, manual interno/externo, package.json, cache offline e expectativas de teste). Backup formato 9 e regras intactos. Nenhuma mudança no Worker.

## Testes (mock EXEMPLO, Worker real não chamado)

- Nova suíte `ferramentas/testes/v851-link-visivel-worker.js`: **12/12** em Chromium 390×844 e 1280px — link completo visível abaixo do título, tocável em nova aba, copiar grava o endereço exato na área de transferência com confirmação, botão Abrir mantido, alvos ≥56px, overflow zero, console zero. Capturas em `ferramentas/testes/saida/v851/`.
- Regressões: v850 Worker Serper **13/13**, v841 endpoint fixo **22/22**, v801 **19/19**, v830 Variação Original **16/16**; `build --check` sincronizado.

## Limites

- Worker real não foi testado nesta rodada (sem gastar crédito); resposta simulada só no teste.
- Sem iPhone/Safari/Android/leitor de tela reais; smoke histórico completo continua fora do verde, como na base.
- Não publicado no GitHub; publicação aguarda aprovação de Rafa.
