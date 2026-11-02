# TESTES — Radar Criativo Mafê

Regras: todo teste roda em **perfil novo do navegador** com **dados fictícios**. Nenhum teste lê ou altera os dados reais da Mafê nem arquivos de backup reais. "Não testado" significa que o teste não foi executado.

Como rodar tudo: `node ferramentas/testes/rodar-todos.js` (Node 18+ e Playwright com Chromium). A seção automática abaixo é reescrita a cada execução.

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
