# Radar v8.2.0 — Etapa 2: Auditoria Cruzada

Sobre a v8.1.0 (Etapa 1). Nada publicado no GitHub; Space/cartão não atualizados nesta etapa.

## O que entrou (Vídeos → Vídeos campeões → Analisar meu vídeo)

- Objetivo escolhido antes da análise: curtidas, salvamentos, compartilhamentos ou vendas.
- Cruzamento automático com até 5 campeões cadastrados de melhor desempenho no objetivo (compatíveis com tipo/tamanho quando possível; todos os cadastrados, não só o lote atual), declarando quantos e quais, com métrica e origem. Vendas de ferramenta entram como estimativa rotulada. Seleção ajustável manualmente; botão "Recruzar campeões do objetivo".
- Pedido copiável para analisar o vídeo enviado no chat, com autorização específica daquela análise, métricas reais (vazio = não informado, nunca zero), sem promessa nem previsão inventada, popularidade nunca é venda.
- Importação revisável da análise (prévia, erro por linha, aplicar só válidas, desfazer): notas por gancho dos primeiros 3 segundos, ritmo, demonstração do produto, CTA e legenda (além dos critérios existentes), pontos positivos, negativos, plano de melhorias priorizado, métricas reais e referências usadas.
- Botão **Gerar Nova Versão Melhorada**: só prepara o pedido com as melhorias e as regras da Função 2 (concordância datada dela, formatos a–d, prévia antes do final em c/d, originalidade, produto fiel, rótulo de IA, live sem voz clonada). Nada é processado sem aprovação explícita antes de gerar, usar clone, enviar arquivos, gastar créditos ou publicar.
- Preservados: cinco áreas, dois modos, backup formato 9, regras de lote/confiança/consentimento/autorização, botões ≥56px, cabeçalho em uma linha, manual atualizado.

## Testes

- Nova suíte `ferramentas/testes/v820-auditoria-cruzada.js`: **11/11** (Chromium 390×844 e 1280, dados EXEMPLO fictícios).
- Regressões: Função 3 (v79), Buscador Híbrido (v810), Função 2 (v80) e Função 1 (v78) aprovadas; espelho de vídeos 26×34 idêntico.
- Capturas em `radar-v8.2.0-capturas/` (01–03), conferidas visualmente.

## Limites honestos

- O Radar não analisa o vídeo sozinho: a análise acontece no chat, com o arquivo enviado pelo Rafa e autorização daquela análise.
- Sem teste em iPhone/Safari, Android ou leitor de tela reais. Smoke histórico completo segue não verde por timeout/falhas antigas, também na base.
- Desfazer importação só na mesma sessão.
