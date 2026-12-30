# Radar Criativo Mafê v7.9.0 — etapa Função 3: Analisar meu vídeo

Data: 30/12/2026 · Branch local `v7.8.0-videos-campeoes`, sobre a v7.8.1 (`e280607`) · **Não publicado, Space não atualizado, Função 2 não iniciada.**

## O que foi implementado

Somente a **Função 3**, dentro de **Vídeos → 🏆 Vídeos campeões** (seção 5 do painel, com atalho grande no topo do painel), sem sexta área e sem tocar nas regras de lote/confiança.

1. **Objetivo e produto:** objetivo principal (curtidas, salvamentos, compartilhamentos, comentários ou vendas), tipo bolsa/mochila feminina, tamanho P/M/G/todos ou nome livre do produto, título/link opcional do vídeo.
2. **Métricas reais opcionais:** visualizações, curtidas, salvamentos, compartilhamentos, comentários e vendas. Campo vazio vai como **“não informado” (null), nunca zero** — zero só aparece se for digitado. Métrica inválida bloqueia a cópia do pedido com o erro nomeado.
3. **Referências declaradas:** toque nos vídeos campeões importados e/ou declare outras (uma por linha). O pedido declara **quantas e quais** são; sem nenhuma, declara 0 e não há comparação.
4. **Pedido copiável para o Muse analisar o vídeo enviado no chat:** leva a **autorização específica daquela análise** (só este vídeo, só esta vez; não autoriza publicar, editar/gerar versão melhorada, acessar conta/loja, curtir, comentar, seguir, mensagem ou comprar; se o vídeo não estiver anexado/visível, parar e pedir o envio), objetivo, produto, métricas reais exatas, referências declaradas (comparar só com essas; referência que não der para conferir deve ser declarada, sem inventar conteúdo), critérios de nota 0–10, **sem promessa e sem previsão inventada** (melhoria é hipótese para testar), popularidade nunca é venda e o formato JSON de resposta. O Radar não analisa o vídeo sozinho nem acessa o TikTok.
5. **Importação revisável** (JSON, tabela TSV/CSV/`;` colada ou arquivo `.json/.csv/.tsv/.txt`): prévia linha por linha com erro explicado, aplicar só as válidas, repetida não duplica, **desfazer na mesma sessão**. Exige nota por critério (0–10; critério não avaliado = “não avaliado”, nunca zero; pelo menos uma nota), pontos positivos, pontos negativos, melhorias priorizadas (ordenadas pela prioridade), métricas reais incluídas (vazio = não informado; métrica divergente da digitada gera aviso na prévia; métrica vazia **não** é completada com valor digitado para outra análise) e referências usadas declaradas (`[]`/`nenhuma` quando não comparou).
6. **Cartão da análise:** objetivo, produto, nota por critério com comentário, positivos, negativos, melhorias priorizadas, métricas reais incluídas, referências usadas (quantas e quais) e selo **EXEMPLO FICTÍCIO** quando aplicável.
7. **Pergunta final:** “Quer uma versão melhorada deste vídeo (Função 2)?” — **Sim/Não/Depois só registram a intenção** no registro; nenhuma versão é gerada e a Função 2 não foi iniciada.

## Preservado

Backup **formato 9** com coleção nova aditiva `mafe_v79_analises_meu_video_v1` (a de campeões `mafe_v78_videos_campeoes_v1` intacta); lote/confiança intactos; cinco áreas (Hoje, Produtos, Vídeos, Dinheiro, Mais) e dois modos (Dia a dia/Completo); Gestão profissional em Mais; Hoje; manual único atualizado (dentro do sistema e `MANUAL.md`, com seção da Função 3); cabeçalho mobile “Mafê Bolsas” em 1 linha em 390px; botões/alvos da Função 3 ≥56px; versão v7.9.0 em título, meta, h1, `APP_VERSION`, “Sobre esta versão”, manual interno, Gestão, `package.json`, cache do service worker (`radar-mafe-v7.9.0-1`) e `MANUAL.md`. `package-lock.json` fora do repositório e do pacote.

## Testes

- `node ferramentas/testes/v79-analisar-meu-video.js index.html <capturas>` — **28/28** em Chromium 390×844 e computador 1280px, sem dados e com EXEMPLO fictício identificado: versão/formato/áreas/modos/Hoje/cabeçalho, Função 3 dentro do painel sem sexta área, pedido com autorização específica e referências 0 e depois 2 declaradas (quantas/quais), métrica inválida bloqueando cópia, prévia JSON (1 válida, 1 repetida, 2 com erro), cartão completo, intenção Sim→Depois só registrada, alvos ≥56px (30 alvos), sem rolagem horizontal (390/390 e 1280/1280), desfazer/reaplicar, tabela (1 válida + 1 erro; “2,5 mil”=2500; vazio=não informado; referências nenhuma), arquivo, backup formato 9 com as duas coleções, Gestão em Mais, sem erros de console e **backup cruzado com a v7.8.1 nos dois sentidos** (v7.9.0 lido pela v7.8.1 sem perda das coleções de análises e campeões; v7.8.1 lido pela v7.9.0, íntegro).
- `node ferramentas/testes/v78-videos-campeoes.js` — **24/24** (regressão da Função 1 sobre a v7.9.0, incluindo backup cruzado com a v7.8.1).
- `node ferramentas/testes/rodar-todos.js --sem-navegador` — sintaxe 58 JS + 2 JSON e espelho de vídeos 26×34 aprovados.
- Smoke de regressão (`ferramentas/testes/smoke.js`, versão esperada 7.9.0): a suíte inteira oscila nesta máquina compartilhada (o próprio smoke registra isso) e não fecha verde nem na base. Na v7.9.0, duas rodadas completas pararam em flakes de temporização da Decisão do dia/trilha (120 ✅ até a fase 6.1; 27 ✅ até a fase 5.5, Decisão presa em “começando do zero” após semear dados e recarregar). Na base v7.8.1 (`e280607`, worktree limpa), a rodada completa fez 186 ✅ e parou na fase 6.7 com flakes equivalentes. Rodando isoladas as fases que falharam, `SMOKE_FASES=55,61 node ferramentas/testes/smoke.js` fechou **76/76 aprovados** na v7.9.0.

## Capturas

Em `radar-v7.9.0-capturas/` nos entregáveis: `01-hoje-390.png` (sem dados), `02-analisar-vazio-390.png`, `03-pedido-referencias-390.png`, `04-previa-importacao-390.png`, `05-analise-exemplo-390.png` (EXEMPLO fictício) e `06-analise-exemplo-computador.png`.

## Limites honestos

- Sem iPhone/Safari, Android nem leitor de tela reais (Chromium 390×844 e 1280px).
- O Radar não vê o vídeo: a qualidade da análise depende do vídeo enviado no chat, do resultado que o Muse devolver e da conferência na prévia. Nota por critério é avaliação qualitativa de quem analisou, não medição nem garantia de resultado.
- Desfazer vale na mesma sessão do navegador (como na Função 1). O formulário da Função 3 não é rascunho salvo: recarregar a página volta às escolhas padrão; análises aplicadas ficam salvas e entram no backup.
- Backup cruzado foi conferido pela leitura (`lerBackup`) e integridade SHA-256 nos dois sentidos, como nas etapas anteriores; restauração completa por cima de dados reais não foi executada.
- A Função 2 (versão melhorada) não existe nesta versão: a pergunta final só guarda a intenção.
- Smoke completo não é verde (nem na base v7.8.1): ver a seção de testes. As fases 5.5/6.1 isoladas passam 76/76, mas a suíte inteira num processo só continua oscilando por temporização.
