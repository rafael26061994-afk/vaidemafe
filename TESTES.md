# TESTES — Radar Criativo Mafê

Regras: todo teste roda em **perfil novo do navegador** com **dados fictícios**. Nenhum teste lê ou altera os dados reais da Mafê nem arquivos de backup reais. "Não testado" significa que o teste não foi executado.

Como rodar tudo: `node ferramentas/testes/rodar-todos.js` (Node 18+ e Playwright com Chromium). A seção automática abaixo é reescrita a cada execução.

> **v6.1 (16/12/2026, local, aguardando aprovação):** smoke estendido com a fase v6.1 (perfis novos, dados fictícios, fuso America/Sao_Paulo). Celular 390px com produto com estoque, venda registrada e receita de R$ 949,40 semeados: cartão da trilha no Início no passo 3 de 8 com ação mesmo com dados/venda e fase zero desligada; placeholder “Buscar ferramenta…”; busca “começando”/“amostra”/“fornecedor” trazendo só a trilha, “backup” só Backup e memória, “roteiro” só resultados de roteiro; moeda R$ 949,40 no relatório e no WhatsApp (sem 949,4) e R$ 199,90 na lista de produtos; campos de edição com vírgula (preço 199,90, custo 80,00, simulador 199,90 e taxa 12,5, orçamento 300,00, teclado decimal), salvar sem mexer mantendo 199.9, digitar 1.234,56 salvando 1234.56 no produto e na receita das métricas rápidas (campo texto decimal); abertura “Essa Bolsa Teste custa R$ 199,90. Vem ver.” com preço confirmado e nenhuma afirmação de preço sem preço confirmado; avatar explícito na trilha (passos 7 e 8), no passo Produzir com formato avatar (trecho curto, ausente sem avatar) e na ajuda de Criar vídeo, com os quatro objetivos listados com frase curta na trilha/ajuda, geração fora do Radar com a IA a partir da foto real da bolsa e sem promessa de geração interna nem exposição de timidez; salvamento no objetivo (rótulo “Curtida, salvamento e compartilhamento”, valor interno `Curtidas / identificação`, 4 objetivos, fecho de roteiro/legenda pedindo salvar e comentar); pedido de comentário no objetivo de dúvida (“comenta aqui a sua próxima dúvida”) com Vender intacto (chamada do carrinho, sem pedido de comentário/salvamento) e Apresentar sem poluir; avaliação da compra em Resultados em duas opções copiáveis (opção 1 honesta sem promessa; opção 2 com benefício começando vazio — prévia sem promessa e cópia bloqueada pedindo preencher — e, preenchido com “cupom de 10% na próxima compra”, texto pedindo avaliação honesta sem exigir nota positiva, aviso visível de conferir as regras da plataforma e usar a opção 1 se proibir); contador de backup em 0 após backup e estável após navegar pelas 5 áreas, buscar, favoritar, copiar endereço e recarregar, subindo só após edição real do preço; trilha concluída sem cartão no Início e com a seção completa em Produtos; zero erros/diálogos e sem rolagem horizontal. Computador 1280px (e 390px no Avançado): faixas de áreas/ações quebrando de linha, todas as abas visíveis e sem rolagem interna escondida. Expectativas antigas ajustadas só onde mudou de propósito (título v6.1; cartão some ao concluir; rótulo do objetivo). Resultado real em 16/12/2026: sintaxe 42+2, espelho 26×34 idêntico, **smoke 169/169**, baterias internas 57/57 · 39/39 · 63/63, zero diálogos nativos, zero erros de console em 390px e 1280px, capturas conferidas visualmente. Não testado: iPhone/Safari e Android reais, leitor de tela.

> **v6.0 (16/12/2026, local, aguardando aprovação):** smoke estendido com a trilha "Começando do zero", o **ajuste avatar com IA** e as correções de uso real (24 + 15 verificações novas, perfis novos, dados fictícios, fuso America/Sao_Paulo). Ajuste avatar: trilha do zero com 8 passos (7 = preparar o avatar com ok/fotos reais/voz/aprovação, 8 = produzir os primeiros vídeos nos 4 tipos + sem aparecer, IA identificada e bolsa fiel), divisão Rafa produz à tarde × esposa aprova/preço/tráfego/números pós-19h sem cobrar gravação e sem expor timidez, passo 7 em destaque no Início, **migração do progresso antigo** semeado (feito/anotação do passo 7, checklist e orçamento preservados com ids estáveis), objetivos simples e 3 formatos no assistente, sem formato o assistente não avança nem presume, legenda de apresentação sem chamada de venda forçada, objetivo novo + formato salvos na ficha, Meus vídeos com objetivo/formato, ranking de Resultados com rótulos novos e antigos (Cliques/Salvamentos) sem quebrar, Decisão/rotina/ajuda/tour dizendo produzir, computador 1280px sem rolagem horizontal, capturas da trilha atualizadas (celular passo 7 em destaque, computador seção completa). Uso real do zero em 390px: cartão da trilha passo 1 de 8 no Início com Decisão do dia e meta sem cobrança de métrica/venda e cartão antigo "Comece por aqui" fora do caminho; orçamento digitado de verdade "300,00" salvo como 300; candidato com preço cotado digitado "42,90" salvo exato sem virar produto/estoque, anotação do passo guardada; amostra pedida → passo 4 com tripé; checklist medir/fotografar, amostra chegou, virar produto sem campo de estoque e custo 42,90 pendente; simulador com taxa digitada "12,5" salva como 12.5 e sobra R$ 39,51 conferida à mão (99,90 − 12,5% − 42,90 − 5); passo 6 genérico sem promessa de aprovação; assistente enxergando a bolsa recém-cadastrada sem recarregar e publicando o primeiro vídeo; vereditos explicados em Meus vídeos; "Abrir ficha" abrindo a ficha do vídeo próprio com seletor no id certo; trilha concluída com lembrete de 7 dias visível na Rotina ("depois desta semana", com vídeo e janela) e lembrete de 24h distinguível; persistência ao recarregar; backup formato 9 levando `mafe_v60_trilha` (preferência) e `mafe_v60_candidatos` (coleção); transferência para outro perfil em 1280px trazendo trilha/candidato/produto. Correções em 390px: um aviso de backup só (alerta forte visível, cartão oculto), lembretes de dois vídeos do mesmo produto distinguíveis por vídeo/janela, selo de margem 22% e 30% apertada e acima de 30% boa com rótulo antes de taxas/frete/anúncio, objeções recolhidas por padrão, cadastro com digitação real preço "1.234,56"/custo "800,00"/estoque "12" salvos exatos e bolsa nova aparecendo em Criar vídeo, excluir produto com confirmação na página (cancelar mantém; confirmar some da lista e do assistente mantendo nome em ficha e comentário), referências recolhidas (4 seções), alvos principais ≥ 44px e sem rolagem horizontal. Expectativas antigas ajustadas só onde o comportamento mudou de propósito (título v6.0; Decisão/meta suaves na fase zero; limites do selo 30%). Resultado real em 16/12/2026: sintaxe 42+2, espelho 26×34 idêntico, **smoke 151/151**, baterias internas 57/57 · 39/39 · 63/63, zero diálogos nativos, zero erros de console em 390px e 1280px, capturas da trilha conferidas visualmente. Não testado: iPhone/Safari e Android reais, leitor de tela.
>
> **v5.9 (16/12/2026):** smoke estendido com o pacote aprendizado (11 verificações novas, perfis novos, dados fictícios): identidade Mafê no cabeçalho do modo simples em 390px (símbolo SVG + "Mafê Bolsas", uma linha, altura ≤ 84px, sem rolagem horizontal — a primeira captura mostrou o alternador Simples/Avançado cortado e o cabeçalho foi ajustado); perfil vazio sem alerta de backup, com botão de comentário presente e aprendizados honestos ("ainda não dá para dizer qual abertura vende mais", nenhuma dúvida registrada, nenhuma meta escolhida); cenário fictício com último backup há 10 dias (alerta bem visível no topo da tela inicial), comentário rápido pelo formulário (bolsa com foto, dúvida "O que cabe", texto com `<img onerror>` escapado sem executar nada) salvando na base `mafe_v5_comentarios` e alimentando "Gravar hoje" na Decisão do dia (2 comentários pedindo); aprendizados com dados conferidos no bloco de Resultados, no relatório copiável e no texto do WhatsApp (abertura "O que cabe / espaço" com 7 pedidos em 2 vídeos e 3.500 visualizações, dúvida mais comentada "O que cabe", maior lucro estimado R$ 420,00 conferido à mão, parar o vídeo fraco de 80 cliques sem pedidos, meta atingida 7 de 5); fazer backup pelo alerta gera arquivo `backup_v9` e o aviso some; computador 1280px com identidade só no modo simples, título original no avançado e avançado intacto (126 seções). Resultado real em 16/12/2026: sintaxe 41+2, espelho 26×34 idêntico, **smoke 112/112**, baterias internas 57/57 · 39/39 · 63/63, zero diálogos nativos, zero erros de console, capturas celular 390px e computador 1280px conferidas visualmente. Não testado: iPhone/Safari e Android reais, leitor de tela.
>
> **v5.8 (16/12/2026):** smoke estendido com o pacote acabamento profissional (13 verificações novas, perfis novos, dados fictícios): tour de boas-vindas na primeira abertura do modo simples em 390px (passo 1 Decisão do dia com foco em Avançar, avançar/voltar, pular salvando a preferência, não repete após recarregar, rever pela ajuda do Início, Esc fecha); cenário de estoque (sem estoque 0, acabando 2, com estoque 12, não informado) — Decisão do dia não sugere gravar a dúvida mais pedida da bolsa sem estoque nem repetir o vídeo com mais pedidos dela, explica o pulo, escolhe as alternativas e avisa que a bolsa que vende está acabando (2 unidades); calendário avisa compromisso planejado de bolsa sem estoque; selos em Produtos nos quatro estados e "próxima melhor gravação" sem a bolsa sem estoque; campo de estoque do formulário salvando 0 informado; assistente com selo na opção e aviso ao escolher bolsa sem estoque sem bloquear o Continuar; relatório para o WhatsApp copiado com conteúdo conferido (título, pedidos registrados 13, ausência como "não registrado") e fallback com texto selecionado quando a cópia automática é recusada; copiar endereço com fallback mostrando o endereço da página selecionado; letra maior ligando (14px → 16,5px nos cartões), persistindo após recarregar e sem rolagem horizontal em 390px. O smoke passou a contar diálogos nativos do navegador (`alert`/`confirm`/`prompt`) e exige **zero** nos percursos testados; perfis das fases anteriores marcam o tour como visto para o overlay não aparecer fora da fase v5.8. Computador 1280px com modo avançado intacto (126 seções). Resultado real em 16/12/2026: sintaxe 40+2, espelho 26×34 idêntico, **smoke 101/101**, baterias internas 57/57 · 39/39 · 63/63, zero erros de console, capturas conferidas visualmente. Não testado: iPhone/Safari e Android reais, leitor de tela.

> **v5.7 (16/12/2026):** smoke estendido com o pacote do dinheiro e a correção do defeito do calendário, perfis novos, dados fictícios e fuso America/Sao_Paulo: compromisso com data de gravação só-dia cai no **dia exato** marcado (18/12, sexta; antes caía em 17/12) e publicação só-dia de hoje conta na meta da semana (1 de 1) e no relatório; selo de margem na lista nos três estados (boa 60%, apertada 15%, prejuízo −10%, antes de taxas e frete) + convite sem custo; simulador partindo do custo/preço do cadastro com taxa/frete/desconto vazios e nenhum número inventado; conta conferida à mão (custo 40, preço 100, taxa 10%, frete 5, desconto 0 → sobra R$ 45,00, margem 45%, equilíbrio R$ 50,00, preço para 30% R$ 75,00, definição da conta na tela) e fórmula com desconto de 10% (sobra 35, margem 35/90, equilíbrio 56,25, preço-alvo 45/0,53) + limites do selo (20% boa, logo abaixo apertada, 0 prejuízo, sem custo sem selo); bolsa sem custo com convite e custo vazio; botão Simular na lista mantendo as premissas; anúncio sem amostra (teto por pedido R$ 45,00, 10 cliques, pede ≥ 30 e registrar cliques/pedidos, sem teto por clique) e com amostra (5 pedidos em 100 cliques = 5%, teto por clique R$ 2,25, lucro real médio R$ 60,00/pedido); premissas persistindo após reabrir como preferência do backup 9; selo no formulário mudando ao digitar; celular 390px e computador 1280px sem rolagem horizontal, zero erros de console, modo avançado intacto. Resultado real em 16/12/2026: sintaxe 39+2, espelho 26×34 idêntico, **smoke 88/88**, baterias internas 57/57 · 39/39 · 63/63, capturas conferidas visualmente. Não testado: iPhone/Safari e Android reais, leitor de tela.

> **Correções da auditoria da v5.6 (16/12/2026):** smoke estendido com 3 verificações (celular 390px, perfil novo, dados fictícios): foto de produto importada inválida/maliciosa (`javascript:`, URL externa, `data:text/html`, SVG, aspas com `onerror`, tamanho exagerado) é ignorada na exibição sem executar nada nem quebrar a tela, e a foto válida continua aparecendo em Produtos e Meus vídeos; vídeo com coletas de pedidos 2 (24h) e 5 (48h) na mesma semana conta **5** na meta de pedidos (não 7); relatório semanal usa só a coleta mais recente por vídeo/campo (visualizações 1.500, cliques 60, pedidos 5, receita R$ 500). Resultado: **smoke 74/74**, zero erros de console, sem rolagem horizontal em 390px/1280px.
>
> **v5.6 (16/12/2026):** smoke estendido com o pacote rotina da semana, perfis novos e dados fictícios: estado vazio honesto (calendário sem agenda inventada, meta sem número inventado), ajuda do Início abrindo com foco no fechar e fechando com Esc, calendário com 7 dias/datas certas no fuso local e hoje destacado, itens rotulados (compromisso de vídeo planejado com data, lembrete de 24h vencido, sugestões da Decisão do dia), meta de pedidos escolhida na tela com progresso conferido (3 de 5, faltam 2 até domingo, barra `progressbar` 3/5) e meta atingida (3 de 3), frase da taxa do ranking ("cliques com pedidos registrados"), ajuda abrindo/fechando nas 5 áreas com conteúdo próprio, foto fictícia adicionada pelo cadastro (reduzida para JPEG ≤320px), salva, persistindo após reabrir e aparecendo em Produtos, Decisão do dia, Meus vídeos e assistente, backup formato 9 levando a miniatura e transferência para outro perfil (celular 390px) trazendo a foto visível. Resultado real em 16/12/2026: sintaxe 38+2, espelho 26×34 idêntico, **smoke 71/71**, baterias internas 57/57 · 39/39 · 63/63, zero erros de console, sem rolagem horizontal em 390px/1280px, capturas conferidas visualmente. Não testado: iPhone/Safari e Android reais (câmera real incluída), leitor de tela.
>
> **v5.5 (16/12/2026):** smoke estendido com o pacote de decisões, perfis novos e dados fictícios: Decisão do dia sem dados (estado honesto, sem recomendação inventada) e com dados (gravar = dúvida mais pedida, repetir = vídeo com pedidos + lucro, parar = vídeo fraco com motivo; botão abre o assistente pré-preenchido), vereditos Vendendo/Fraco/Cedo para saber/Promissor em Meus vídeos, pedidos não registrados nunca tratados como zero, lucro estimado só com custo cadastrado (cenário fictício: receita R$ 500 − 5 × custo R$ 40 = R$ 300,00) e convite sem número quando falta custo, vídeo planejado sem veredito, ranking de aberturas/objetivos destacando "melhor" só com amostra mínima (2+ vídeos, 1.000+ visualizações) e dizendo "ainda sem dados suficientes" abaixo disso. Resultado real em 16/12/2026: **smoke 58/58**, baterias internas 57/57 · 39/39 · 63/63, zero erros de console, sem rolagem horizontal em 390px/1280px, capturas conferidas visualmente. Não testado: iPhone/Safari e Android reais, leitor de tela.
>
> **v5.4 (16/12/2026):** smoke estendido com o pacote celular + computador, tudo em perfil novo com dados fictícios: cartão “Passar para outro aparelho” (exportar pelo cartão gera `backup_v9`; importar em outro perfil mostra resumo com contagens antes de aplicar, mescla e confere fichas/produtos/observações; arquivo inválido e arquivo adulterado recusados sem tocar nos dados), cabeçalho celular 390px em uma linha com alvos ≥ 40px, atalhos `1`–`5` e `/` no desktop inativos ao digitar, registrar métricas rápido cumprindo o lembrete de 24 h com pedidos/receita vazios fora do registro (nunca zero) e legenda do assistente gerada/copiada/salva na ficha. Resultado real em 16/12/2026: sintaxe 36+2, espelho 26×34 idêntico, **smoke 44/44**, baterias internas 57/57 · 39/39 · 63/63, zero erros de console, capturas celular 390px e computador 1280px conferidas visualmente. Não testado: iPhone/Safari e Android reais, leitor de tela, instalação a partir de hospedagem HTTPS real.
>
> **v5.2 (16/12/2026):** as suítes originais da v5.0 (`01`–`07`) não estavam nesta cópia do GitHub. Foram restauradas verificações equivalentes e executáveis: sintaxe de todos os scripts embutidos, espelho `dados/videos.json` campo a campo e smoke em navegador real (desktop claro/escuro, celular 360px, as três baterias internas). Primeira vez: `npm install && npx playwright-core install chromium`; depois `npm test`. Resultado real em 16/12/2026: sintaxe 34+2, espelho 26×34 idêntico, smoke 30/30, baterias internas 57/57 · 39/39 · 63/63, zero erros de console, abertura offline via service worker conferida. O workflow `.github/workflows/testes.yml` roda o mesmo a cada envio para o GitHub.

## 1. Linha de base (v4.2 original, antes de qualquer alteração) — 02/11/2026

| Bateria | Resultado real |
|---|---|
| 🧪 Verificar integridade (`runP0SelfTests`) | 57/57 ✅ |
| Centro V4 → Executar bateria de testes | 39/39 ✅ |
| `node --check` nos 24 blocos JavaScript + 2 blocos JSON válidos | 24/24 ✅ |
| Erros de console (1280/360 px × claro/escuro) | 0 ✅ |
| Rolagem horizontal (4 combinações) | nenhuma ✅ |

Os "130/130 testes externos" citados no RELATORIO da v4.2 **não estavam na pasta** recebida e não foram reexecutados. Os testes externos abaixo foram recriados em `ferramentas/testes/`.

## 2. Mudanças em testes existentes (com motivo)

| Teste | Mudança | Motivo |
|---|---|---|
| Centro V4 · "Navegação principal nomeada e estados anunciados" | `sideNavs.length===4` → `sideNavs.length>=4` | A v5 acrescenta o 5º grupo de navegação (🧠 5. Memória). O objetivo do teste (todo menu tem rótulo acessível e as abas anunciam o estado) continua conferido para todos os grupos. |

## 3. Amostras usadas

| Arquivo | O que é |
|---|---|
| `ferramentas/testes/amostras/amostra_v42_gerada_pelo_painel_v42.json` | Backup **gerado pelo painel v4.2 original** (formato 8), com dados fictícios criados no teste. |
| `ferramentas/testes/amostras/amostra_v41_sintetica.json` | **Sintético**: a amostra v4.2 sem as chaves criadas na v4.2 e com `schemaVersion: 7`. Não é um backup real da v4.1 (não havia nenhum na pasta). |

Se a Mafê tiver um backup real antigo, ele pode entrar como teste adicional **sempre numa cópia**, num perfil de navegador novo.

## 4. Pendentes (não testados, com o motivo)

| Teste | Situação |
|---|---|
| Transferência física para **outro computador** (backup no A → Mesclar no B → conferir contagens → reimportar sem duplicar) | **PENDENTE** — só foi possível simular com dois perfis de navegador no mesmo computador. Roteiro para a Mafê no manual do usuário. |
| Safari (iPhone/Mac) e Firefox | **Não testado** — só Chromium está disponível no ambiente. O SHA-256 tem versão em JavaScript puro para navegadores sem Web Crypto em `file://`. |
| Celular real (Android/iPhone) | **Não testado** — só emulação de 360 px. |
| Leitor de tela | **Não testado**. |
| Passo 8 da Fase 0 ("atualizar aprendizados") | Coberto em `06-fases4a7-independencia.js` (ciclos 1–3, sem dado novo, transporte dos ciclos para outro perfil). |

## 5. Verificação independente (teste de leiga)

Executada por um agente que não participou da implementação, seguindo só o manual, na tela real (1280 e 360 px, dois perfis independentes, dados fictícios). Resultado: **20 achados** (2 altos, 5 médios, 13 baixos), **0 erros de console**; backup, mesclagem, substituição, desfazer, integridade e reimportação funcionaram como descrito. Todos os achados foram corrigidos ou documentados (lista no `RELATORIO.md`) e têm regressão em `07-correcoes-teste-leiga.js`. Não houve segunda rodada do agente depois das correções.

## 6. Independência operacional (3B.4)

`06-fases4a7-independencia.js` bloqueia **toda a rede** do navegador e não configura nenhum endpoint de IA. Mesmo assim foram executados, pela tela: cadastrar produto, registrar vídeo, importar análise JSON (05), editar análise (05), registrar métricas (ficha e CSV), consultar histórico (versões, ciclos), calcular indicadores, gerar recomendações determinísticas, atualizar aprendizados, fazer backup, restaurar e mesclar dois computadores simulados.

**Depende de IA generativa externa (fora do Radar):** assistir a um vídeo novo, ouvir a fala e gerar a análise e as 5 legendas (feito numa IA de fora com o prompt do Radar e importado de volta).

<!-- testes-automaticos:inicio -->
## Resultado da última execução automática: 127/127

### 01-baterias-internas — 11/11 (executado em 02/11/2026, 13:40:20)

| Função | Caso | Resultado real | Detalhe |
|---|---|---|---|
| Carregamento | 1280px light: sem rolagem horizontal | ✅ passou | scrollWidth 1280 |
| 🧪 Verificar integridade | bateria P0–P2 | ✅ passou | 57 aprovados, 0 falhas |
| Centro V4 | bateria de testes | ✅ passou | 39/39  |
| Testes da v5 | bateria interna v5 | ✅ passou | 63/63  |
| Carregamento | 1280px light: zero erros de console | ✅ passou |  |
| Carregamento | 1280px dark: sem rolagem horizontal | ✅ passou | scrollWidth 1280 |
| Carregamento | 1280px dark: zero erros de console | ✅ passou |  |
| Carregamento | 360px light: sem rolagem horizontal | ✅ passou | scrollWidth 360 |
| Carregamento | 360px light: zero erros de console | ✅ passou |  |
| Carregamento | 360px dark: sem rolagem horizontal | ✅ passou | scrollWidth 360 |
| Carregamento | 360px dark: zero erros de console | ✅ passou |  |

### 02-fase0-dois-computadores — 25/25 (executado em 02/11/2026, 13:40:53)

| Função | Caso | Resultado real | Detalhe |
|---|---|---|---|
| Fase 0 · passo 1 | Computador A: produto, análise, vídeo e métricas gravados | ✅ passou | vídeo MAFE-20261102-1340-D7B |
| Identidade | ID sugerido no Novo Vídeo segue o padrão MAFE-data-hora e o vídeo ganha UUID | ✅ passou | MAFE-20261102-1340-D7B |
| Fase 0 · passo 2 | Backup completo de A: versão, formato, ID, data, contagens e SHA-256 | ✅ passou | 92 registros · webcrypto |
| Backup | Backup v9 continua legível pelo painel v4.2 (campos de compatibilidade) | ✅ passou |  |
| Backup | Logo após o backup não há alterações pendentes | ✅ passou | {"nunca":false,"novos":0,"alterados":0,"removidos":0,"total":0,"ultimo":{"em":"2026-11-02T16:40:24.336Z","backupId":"7d7 |
| Fase 0 · passo 3 | Computador B (vazio) recebe registros exclusivos | ✅ passou | MAFE-20261102-1340-BAA |
| Pré-visualização | Mostra integridade conferida, novos e nenhum conflito na 1ª mesclagem | ✅ passou | {"Registros no backup":92,"Registros atuais neste navegador":89,"Novos (entram na mesclagem)":7,"Já existentes e iguais, ou conflitos já decididos antes (nada muda)":85,"A atualizar (só completam campos vazios)":0,"Dupli |
| Fase 0 · passo 4/5 | Após Mesclar, B tem os registros dos dois computadores, sem duplicidade | ✅ passou | {"p":["Bolsa Teste A","Bolsa Teste B"],"v":["MAFE-20261102-1340-BAA","MAFE-20261102-1340-D7B"],"a":["Aprendizado fictício do computador A","Aprendizado fictício do computador B"]} |
| Mesclagem | Referências V01–V26 continuam 26 e intactas após mesclar | ✅ passou |  |
| Conflitos | Mesmo produto com preço diferente aparece como conflito | ✅ passou | {"Registros no backup":92,"Registros atuais neste navegador":98,"Novos (entram na mesclagem)":0,"Já existentes e iguais, ou conflitos já decididos antes (nada muda)":91,"A atualizar (só completam campos vazios)":0,"Dupli |
| Fase 0 · passo 5 | Conflito resolvido com o valor escolhido; o valor anterior fica no histórico de versões | ✅ passou | preço 129.9; versões [129.9,149.9] |
| Fase 0 · passo 6 | Reimportar o mesmo arquivo: 0 novos, 0 a atualizar, 0 conflitos | ✅ passou | {"Registros no backup":92,"Registros atuais neste navegador":98,"Novos (entram na mesclagem)":0,"Já existentes e iguais, ou conflitos já decididos antes (nada muda)":92,"A atualizar (só completam campos vazios)":0,"Dupli |
| Fase 0 · passo 6 | Depois de reimportar, nada duplicou | ✅ passou |  |
| Fase 0 · passo 7 | Fechar e reabrir o navegador: registros, versões e cópias continuam | ✅ passou | versões 4 |
| Fase 0 · passo 8 | Painel Memória mostra contagens, último backup, versões e cópias | ✅ passou | 💾 Backup · Último backup feito aqui · Nunca · Registros no último backup · — · Alterações desde o último backup · Todas (nunca houve backup) · Versão do sistema · 5.0 · format |
| Fase 0 · passo 9 | Novo backup de B gerado com integridade | ✅ passou |  |
| Migração | Backup v4.2 (gerado pelo painel v4.2): vídeo, produto, aprendizado e nota migrados; V01–V26 intactas | ✅ passou | {"vid":true,"prod":["Produto fictício v4.2"],"kn":1,"notas":1,"refs":26} |
| Migração | Backup v4.1 (sintético): vídeo, produto, aprendizado e nota migrados; V01–V26 intactas | ✅ passou | {"vid":true,"prod":["Produto fictício v4.2"],"kn":1,"notas":1,"refs":26} |
| Fase 0 · passo 10 | Falha simulada no meio da gravação: tudo volta ao estado anterior | ✅ passou | Falhou: Falha simulada no meio da gravação (teste). Nada foi alterado: os dados anteriores foram recolocados e conferidos. |
| Fase 0 · passo 10 | Aba fechada no meio da restauração: ao reabrir, os dados de antes são recolocados e a pessoa é avisada | ✅ passou | itens no meio: 1; aviso: Dados recuperados |
| Fase 0 · passo 11 | Backup íntegro: SHA-256 conferido | ✅ passou |  |
| Integridade | Backup alterado à mão: restauração bloqueada | ✅ passou |  |
| Integridade | Cancelar não altera nada | ✅ passou |  |
| Desfazer | ↶ Desfazer restauração volta ao estado anterior | ✅ passou | 2 → 0 |
| Console | Sem erros de console durante o fluxo | ✅ passou |  |

### 03-fase1-dados — 20/20 (executado em 02/11/2026, 13:41:02)

| Função | Caso | Resultado real | Detalhe |
|---|---|---|---|
| Datas e ausentes | Duração vazia fica desconhecida (antes virava 15 s) | ✅ passou | null |
| Ficha do vídeo | Mostra "Duração: não informada" e taxa de engajamento = 135 ÷ 2000 = 6,75% | ✅ passou |  |
| Engajamento | V21: soma bruta, taxa 1,60% e "Eng" original 11,8 mostrados separadamente | ✅ passou |  |
| Engajamento | Valor original de Eng guardado para as 26 referências (arquivos de dados intocados) | ✅ passou |  |
| Datas | Data de coleta individual de vídeo próprio sobrevive ao recarregar (P-02) | ✅ passou | 2026-11-01 |
| Datas | Referências continuam com a data comum 21/10/2026 | ✅ passou |  |
| Datas | Vídeo próprio com data suspeita (trocada pela v4.2) aparece em "Data de coleta a conferir" | ✅ passou |  |
| Datas | "Está certa" tira o aviso e registra a conferência | ✅ passou |  |
| Finanças | Calculadora avisa que os valores são de exemplo | ✅ passou | ⚠️ Valores de exemplo: preço, custo do produto, taxas e impostos (%) ainda estão com o valor que veio no painel. Troque  |
| Finanças | Custo em branco: margem e ROAS ficam "Incompleto" (não viram zero) | ✅ passou | Incompleto \| Faltam: frete. O Radar não calcula margem com custo desconhecido (vazio não é zero). |
| Finanças | Zero digitado vale como zero confirmado e a margem é calculada | ✅ passou | R$ 88,71 |
| Finanças | Valores digitados na calculadora continuam após recarregar | ✅ passou | 159.90,52,0 |
| Finanças | Aviso de exemplo continua só para o que não foi editado (taxas) | ✅ passou | ⚠️ Valores de exemplo: taxas e impostos (%) ainda estão com o valor que veio no painel. Troque pelos seus ou confirme. Enquanto isso, o resultado é ilustrativo. |
| Finanças | Confirmar os valores tira o aviso de exemplo | ✅ passou |  |
| Finanças | Resultado financeiro com cancelamento/devolução em branco = "incompleto" | ✅ passou | Resultado incompleto. Preencha cancelamentos (%), devoluções (%) (use 0 se for zero de verdade). Campo vazio não vira ze |
| Finanças | Com tudo preenchido (zeros confirmados) o resultado é calculado | ✅ passou |  |
| Histórico | Snapshot grava visualizações, cliques e pedidos | ✅ passou | ID,Views,Saves,Likes,Comments,Shares,Clicks,Orders,Eng |
| Histórico | Dois registros no mesmo dia: os dois ficam como observações (nada some) | ✅ passou | [2500,3100] |
| Histórico | Gráfico do histórico inclui Visualizações | ✅ passou |  |
| Console | Sem erros de console | ✅ passou |  |

### 04-fases2e3-rankings-ficha — 18/18 (executado em 02/11/2026, 13:41:19)

| Função | Caso | Resultado real | Detalhe |
|---|---|---|---|
| Rankings | Os 7 rankings por taxa do painel são iguais aos recalculados fora do painel a partir de dados/videos.json | ✅ passou | likes:26 comments:26 shares:26 saves:26 eng:26 clicks:0 orders:0 |
| Rankings | Cliques e pedidos das referências ficam sem dado (não viram zero) | ✅ passou |  |
| Rankings | Tela mostra o mesmo 1º lugar do recálculo externo (salvamentos ÷ visualizações) | ✅ passou | V02 = V02 |
| Rastreabilidade | ⓘ mostra valores originais, fórmula, data de coleta, origem e limitações | ✅ passou | Fórmula: salvamentos ÷ visualizações × 100 |
| Filtros | Rosto, prova visual, tamanho e modelo mudam a lista pela tela e voltam ao total | ✅ passou | {"#face":7,"#proof":13,"#size":5,"#model":5} |
| Ordenação | Ordenar por compartilhamentos coloca os maiores primeiro | ✅ passou | 18900 ≥ 14500 ≥ 12300 |
| Ordenação | "Eficiência de Vendas" do A/B calcula pedidos ÷ cliques (2% × 7,5%) e compara | ✅ passou | 2 · 7.5 · Sinal inicial (sem vencedor) |
| Ficha | Ficha nova sugere dados do catálogo (produto) | ✅ passou | Vídeo fictício para a ficha |
| Ficha | Hashtags proibidas são sinalizadas na hora | ✅ passou | 3 hashtag(s) ⚠️ tire #fyp/#parati |
| Ficha | Salvar de novo cria a versão 2 e guarda a versão 1 no histórico | ✅ passou | versão 2; anteriores: SKU-FICT-01 |
| Comentários | Comentário/dúvida registrado com objeção e pedido de vídeo-resposta | ✅ passou |  |
| Métricas | Mais pedidos do que cliques é recusado | ✅ passou |  |
| Métricas | Observação cai na janela de 24 h (publicado há ~20 h); vazios marcados como "não disponível"; 48 h aparece "não registrado" | ✅ passou | 5. Desempenho por janela /  / Números atuais na biblioteca: 1.500 visualizações · 80 curtidas · 6 comentários · 4 compartilhamentos · 30 salvamentos · cliques 30 · pedidos 2. /  |
| Métricas | Taxas da observação usam o denominador certo (cliques ÷ views = 2%, pedidos ÷ cliques = 6,67%) | ✅ passou |  |
| Métricas | Atualiza os números atuais da biblioteca (opção marcada) | ✅ passou |  |
| Ficha | Ficha de vídeo ainda não gravado é salva e continua após recarregar | ✅ passou |  |
| Ficha | Ficha, comentários, observações e versões anteriores chegam ao outro computador | ✅ passou | {"ficha":2,"com":1,"obs":1,"versoes":1} |
| Console | Sem erros de console | ✅ passou |  |

### 05-importar-analise — 12/12 (executado em 02/11/2026, 13:41:30)

| Função | Caso | Resultado real | Detalhe |
|---|---|---|---|
| Prompt | "Copiar prompt de análise" gera o protocolo da seção 7 com o contexto do vídeo | ✅ passou |  |
| Validação | Erros mostram campo e correção (nota 80, evidência vazia, confiança) | ✅ passou |  |
| Validação | Resposta válida com texto antes e depois é aceita | ✅ passou |  |
| Importação | Salva com vídeo, produto, fonte, data, "importada" e não verificada; legendas guardadas | ✅ passou |  |
| Duplicidade | Mesma análise para o mesmo vídeo é detectada e não é salva de novo | ✅ passou |  |
| Importação | Importar por arquivo .json funciona (fonte = nome do arquivo) | ✅ passou |  |
| Edição | Editar cria versão 2, registra quem, motivo e campos, e preserva a anterior e a original | ✅ passou |  |
| Edição | Edição inválida (nota sem evidência) é recusada e nada muda | ✅ passou |  |
| Rubrica | "Aplicar à rubrica" preenche notas e evidências (null fica sem nota) | ✅ passou | 100 \|  \| Evidência fictícia do critério demo aos 3 s (Visual). |
| Rubrica | Caminho antigo (Centro V4) não aceita mais nota intermediária (80) nem cria opção "(IA)" | ✅ passou | Nenhuma nota compatível encontrada. Verifique se o JSON contém criteria com os IDs documentados. |
| Importação | Análises importadas e suas versões chegam ao outro computador sem duplicar | ✅ passou | [["V12",2,1],["V03",1,0]] |
| Console | Sem erros de console | ✅ passou |  |

### 06-fases4a7-independencia — 26/26 (executado em 02/11/2026, 13:41:48)

| Função | Caso | Resultado real | Detalhe |
|---|---|---|---|
| Independência | Rede bloqueada de verdade neste teste (fetch externo falha) e nenhum endpoint de IA configurado | ✅ passou |  |
| P-06 | Roteiro sem benefício e sem produto confirmado deixa [benefício confirmado] (não inventa "cabe notebook…") | ✅ passou |  |
| P-06 | Texto na tela sem diferencial mostra [diferencial confirmado] | ✅ passou |  |
| P-06 | Gancho da mochila não promete "em 2 segundos" | ✅ passou |  |
| Produtos | Produto salvo com ID, SKU, preço confirmado, capacidade confirmada e alças pendentes | ✅ passou |  |
| Objeções | Objeção “O que cabe” aberta gera sugestão específica com a capacidade confirmada | ✅ passou |  |
| Objeções | Alças pendentes não são afirmadas na sugestão | ✅ passou |  |
| P-06 | Com produto cadastrado, o roteiro usa o benefício confirmado | ✅ passou |  |
| CSV | Pré-visualização: 6 válidas, 1 duplicada, 1 com erro, 1 sem vídeo; formato brasileiro reconhecido | ✅ passou |  Separador: ; · números em formato brasileiro (1.234,5) · métricas reconhecidas: Visualizações, Curtidas, Comentários, Compartilhamentos, Salvamentos, Cliques no produto, Pedidos. Linhas válidas (entr |
| CSV | Observações criadas com origem do arquivo e janela calculada (publicado há ~30 h = 48 h) | ✅ passou | 48 h,48 h,48 h,48 h,48 h,48 h |
| CSV | Números atuais da biblioteca atualizados (1.000 → 2.000) | ✅ passou |  |
| CSV | Importar o mesmo arquivo de novo: aviso e 0 linhas novas | ✅ passou |  |
| Aprendizado | Ciclo 1: packing comparado com e sem, com registros e contra-exemplos listados | ✅ passou | evidência preliminar · Com: mediana 6,19% (3 vídeos) × sem: 1% (3) em salvamentos ÷ visualizações; 0 contra-exemplo(s). |
| Aprendizado | Amostra pequena não vira regra: classificação no máximo "evidência preliminar" | ✅ passou | evidência preliminar |
| Aprendizado | Recomendações citam os registros e a próxima gravação (dúvida real nos comentários) | ✅ passou |  |
| Aprendizado | Tela explica que é consulta à memória, não retreino de IA | ✅ passou |  |
| Aprendizado | Sem dado novo: ciclo 2 diz que não houve aprendizado novo | ✅ passou |  |
| Aprendizado | Dado novo gera ciclo 3; ciclos antigos nunca são apagados | ✅ passou |  |
| Modo guiado | Modo guiado aparece com 11 passos e próximas ações (inclui comentário pedindo vídeo-resposta) | ✅ passou | Próxima gravação recomendada: Bolsa fictícia Alfa — responder “O que cabe”: Coloque um a um: notebook 14 e garrafa 500 ml. Câmera fixa de cima e, no fim, feche  |
| Modo guiado | “Fazer agora” no passo 9 mostra só a ficha e a importação de métricas | ✅ passou | modo-guiado,ficha-video,importar-metricas |
| Modo guiado | “Ver tudo” volta a mostrar todas as seções | ✅ passou |  |
| Modo guiado | A escolha do modo continua depois de recarregar; o avançado continua disponível | ✅ passou |  |
| Independência | Produtos, observações, importações e ciclos chegam ao outro computador (sem rede) | ✅ passou | {"ciclos":3,"prods":1,"imp":1,"obs":7} |
| Celular | 360 px com modo guiado: sem rolagem horizontal | ✅ passou | 360 |
| Independência | Nenhum recurso externo foi pedido pelo painel (só o fetch de teste) | ✅ passou | 1 / 0 / 0 |
| Console | Sem erros de console | ✅ passou |  |

### 07-correcoes-teste-leiga — 14/14 (executado em 02/11/2026, 13:42:03)

| Função | Caso | Resultado real | Detalhe |
|---|---|---|---|
| Teste de leiga | Sem vídeo próprio, a área Vender mostra o pré-requisito (comportamento da v4.2 preservado) | ✅ passou |  |
| Teste de leiga | Ficha nova com ID vazio mostra aviso (antes não acontecia nada) | ✅ passou |  |
| Teste de leiga | Ficha salva como "Publicado" entra na biblioteca como vídeo próprio (com UUID) | ✅ passou | {"existe":true,"proprio":true,"uid":"ef7e48ac-0d41-4e48-82cc-e487e6f74f4a"} |
| Teste de leiga | O vídeo da ficha aparece na importação de análise e nos rankings de próprios | ✅ passou |  |
| Teste de leiga | Com vídeo próprio, a área Vender é liberada | ✅ passou |  |
| Teste de leiga | Passo 1 do modo guiado só fica ✅ se o vídeo em foco tiver análise importada | ✅ passou |  |
| Teste de leiga | Salvar análise sem fonte pede a fonte e não salva | ✅ passou |  |
| Teste de leiga | CSV recusa linha de referência V01–V26 com motivo | ✅ passou |  |
| Teste de leiga | Contador "alterações desde o último backup" no painel Memória atualiza sem recarregar | ✅ passou | Alterações desde o último backup1 (1 novos, 0 alterados, 0 removidos)    Versão do sistema5.0 · formato do backup 9 · armazenamento 2 |
| Teste de leiga | Conflito mostra o nome do registro e rótulos legíveis (Preço), não só o UUID e "preco" | ✅ passou | Produtos (cadastro com atributos confirmados) · Bolsa fictícia Gama (f8209fad) / Campo	Neste navegador	No backup / Preço	149.9	139.9 |
| Teste de leiga | Histórico do produto mostra o que mudou (Preço: 139.9 → 149.9), não JSON bruto | ✅ passou | 02/11/2026, 13:41 · edição no painel Preço: 139.9 → 149.9 |
| Teste de leiga | Mesclar o mesmo backup duas vezes não duplica versões no histórico | ✅ passou | duplicadas: 0 |
| Teste de leiga | 360 px: as 6 abas do topo cabem na tela (quebram em linhas) | ✅ passou | 127,221,315,91,179,275 |
| Console | Sem erros de console | ✅ passou |  |

### Verificação das duas cópias V01–V26 (ferramentas/verificar-videos.js)

✅ idênticas: 26 vídeos × 34 campos
<!-- testes-automaticos:fim -->
