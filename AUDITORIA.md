# AUDITORIA — Radar Criativo Mafê v4.2 (Fase A, somente leitura)

- **Data:** 02/11/2026
- **Objeto:** `mafe-main.zip` (SHA-256 `9d48c4cd…5e316db`), 7 arquivos, 2,6 MB
- **Método:** leitura do código e execução real em Chromium headless (Playwright), sempre numa **cópia** do `index.html` e em perfis de navegador novos, com dados sintéticos. Nenhum arquivo do projeto foi alterado.
- **Números de linha:** referem-se ao `index.html` v4.2 recebido.

---

## 1. Arquivos recebidos

| Arquivo | Tamanho | Situação |
|---|---|---|
| `index.html` | 925.556 bytes · 7.313 linhas | ✅ legível |
| `dados/videos.json` | 34.446 bytes · 26 vídeos | ✅ JSON válido |
| `Manual_Radar_Criativo_Mafe.html` | 136.806 bytes | ✅ |
| `Manual_Radar_Criativo_Mafe.pdf` | 1.495.241 bytes · 72 páginas · A4 | ✅ |
| `README.md`, `RELATORIO.md`, `.gitignore` | — | ✅ |

**Divergências em relação ao quadro da seção 2 do prompt (vale a pasta):**

| Item do prompt | Encontrado |
|---|---|
| "24 blocos `<script>`" | 26 blocos: **24 de JavaScript + 2 de JSON** (`mafe-como-usar-data`, `mafeReferenceTrustData`). Os 24 de JS batem. |
| Chaves de armazenamento (7 no README) | **48 chaves** distintas no código (lista na seção 5). O backup principal leva todas as que contêm "mafe"/"radar", menos exclusões explícitas. |
| Ordenação "Eficiência de Vendas" no seletor da tabela (linha ~2092) | A opção **não está** no seletor de ordenação da tabela (`#sort`, linha 1322). Está na **métrica do Teste A/B** (`#abMetric`, linha 2092) e funciona corretamente (pedidos ÷ cliques, mínimo de 100 cliques, teste de proporções). |
| `generateGoalReport()` ~2993 e `resetGoalReport()` ~3047 | ✅ nas linhas 2993 e 3047. |
| 130 testes externos / pasta `testes/` | **Não estão no zip.** Não há Git nem pasta `testes/`. O RELATORIO cita capturas em `testes/` que não existem aqui. |
| Backups reais de v4.1/v4.2 | Não há nenhum no zip. Serão gerados backups **sintéticos**. |

---

## 2. Linha de base de regressão (executada antes de qualquer alteração)

| Bateria | Resultado real | Observação |
|---|---|---|
| 🧪 Verificar integridade (`runP0SelfTests`) | **57/57** ✅ | 1280 px, perfil novo |
| Centro V4 → Executar bateria de testes | **39/39** ✅ | |
| `node --check` nos blocos `<script>` do `index.html` | **24/24** ✅ + 2 JSON válidos | |
| `node --check` no manual HTML | **2/2** ✅ | |
| Erros de console ao carregar | **0** em 1280/360 px × claro/escuro | |
| Rolagem horizontal | nenhuma (scrollWidth = largura) nos 4 casos | |
| Segredos no HTML (sk-, AIza, ghp_, xox) | nenhum | |
| Recursos externos carregados | nenhum (só 1 link clicável para a ajuda do TikTok) | |
| `fetch` | 6 chamadas, todas nos conectores opcionais (IA, saúde, sincronização) | |

**Capacidades do navegador em `file://` (Chromium):** `isSecureContext = true`, `crypto.subtle` (SHA-256) ✅, `crypto.randomUUID` ✅, IndexedDB ✅. **Firefox e Safari não foram testados.** O Firefox trata `file://` de forma diferente, por isso o fallback em JS puro será obrigatório.

---

## 3. Classificação das funcionalidades

Legenda: **(1)** funciona · **(2)** parcial · **(3)** com defeito · **(4)** inexistente · **(5)** precisa de validação

| Área | Funcionalidade | Classe | Evidência |
|---|---|---|---|
| Catálogo | 26 referências V01–V26 protegidas | (1) | V4 "V01–V26 permanecem canônicas" ✅; probe |
| Catálogo | Duas cópias (embutida × `videos.json`) | (1) hoje / risco | Comparação campo a campo: **0 divergências**, mesma ordem. Sem verificação automática. |
| Filtros | Rosto, prova, tamanho, modelo, potencial, busca | (1) | Probe: `state` atualiza e a contagem muda (26→7/13/5/5) |
| Ordenação | rank, saves, likes, comments, shares, eng | (1) | P0 ✅ + probe (V07, V19, V26 por salvamentos) |
| Ordenação | Eficiência de vendas (A/B) | (1) | Código 3603/3638; validar com teste (Fase 2) |
| Rankings | Por objetivo / taxas por curtida e por view | (2) | Funcionam, mas "intenção" = salvamentos ÷ curtidas, não ÷ visualizações; volume e taxa ficam misturados no mesmo seletor |
| Engajamento | `Eng` | (2) | Ver P-01 |
| Rubrica | 10 critérios, escala 0/25/50/75/100, tempo, evidência, confiança | (1) | IDs e ordem idênticos à seção 7 |
| Análise importada | Colar JSON → "Aplicar notas estruturadas" | (2) | Funciona sem endpoint, mas sem validação, duplicidade, vínculo, origem nem histórico (P-07) |
| Prompt de análise | `makePrompt()` | (2) | Pede "nota 0–100" em texto livre; não pede o JSON da seção 7 nem as 5 legendas (P-08) |
| Produtos | Ficha do produto (`radarMafe_v3_products`) | (2) | Identificada pelo **nome**, sem SKU, custo, medidas nem histórico; limite de 30 (P-05) |
| Vídeos próprios | Cadastro, métricas, cliques/pedidos | (1)/(3) | Funciona; data de coleta sobrescrita (P-02) |
| Histórico de métricas | Snapshot diário | (3) | Não grava visualizações, cliques nem pedidos; um registro por dia (P-03) |
| Finanças | Calculadora ROAS, Resultado Financeiro, custos por modelo | (1)/(2) | Validação e salvamento corretos; custos opcionais vazios viram 0 sem aviso (P-09) |
| Margens fixas | — | (1) | Não há margem fixa; o código diz "Não será aplicada uma margem fixa padrão" (3529). Problema antigo **resolvido**. |
| Datas | Data padrão de coleta | (3) | P-02 confirmado em execução |
| Ganchos | Geradores de gancho/roteiro/texto na tela | (3) | Inventam características quando o campo está vazio (P-06) |
| Backup principal | 💾 Dados → Backup completo / Restaurar (Mesclar/Substituir) / Desfazer | (2) | Sem ID do backup, versão do app, checksum nem pré-visualização de conflitos; mesclagem sobrescreve em silêncio (P-04) |
| Backup V4 | Centro V4 → exportar / importar / snapshots | (3) | Importação sobrescreve chave a chave, sem mesclar (P-04b) |
| Sincronização remota | Conector HTTPS opcional | (5) | Sem backend; fora do escopo de uso diário |
| Testes internos | 57 + 39 | (1) | Linha de base |
| Testes externos | 130 Playwright | (4) | Ausentes; precisam ser recriados |
| Relatório por objetivo | `generateGoalReport`/`resetGoalReport` | (5) | Código coerente (escreve em `repGoalTitle`/`printArea`); falta teste de tela |
| Guia passo a passo / "Como usar" | 7 passos + 57 quadros | (1) | Segundo o RELATORIO; não retestado nesta fase |
| Modo Guiado × Avançado | — | (4) | Não existe separação; o guia é um painel de ajuda |
| Mapa de objeções por produto | — | (2) | Existem "Quebra de Objeções" (texto) e "Respostas Rápidas"; não há mapa por produto com status |
| Comentários e dúvidas | — | (4) | Não há registro estruturado de comentários/objeções |
| Ficha única de vídeo (24 h/48 h/7 d/30 d) | — | (4) | Dados espalhados em 6 chaves; sem janelas |
| Motor de aprendizado | "Banco de conhecimento" manual + diagnóstico V4 | (2) | Sem ciclos, sem rastreio até os registros, sem classificação de evidência |
| Painel "Memória e aprendizado" | — | (4) | |
| Importação CSV de métricas | — | (4) | Só exportação CSV |
| Orientações de gravação | 1080×1920, lapela, 3–5 hashtags, sem #fyp/#parati | (1) | Linhas 1148, 1182, 2236, 774, 1521 |
| Orientações de gravação | "Ambientes reais" | (2) | Aparece como "uso real"; não há a frase "ambientes reais" explícita |
| Persistência | Só `localStorage` | (2) | Sem IndexedDB; limites silenciosos (P-05) |

---

## 4. Problemas encontrados

Gravidade: **Crítica** (perda ou corrupção de dados) · **Alta** (dado errado apresentado como certo) · **Média** · **Baixa**

| ID | Módulo | Função / local | Problema | Consequência prática | Gravidade | Correção recomendada |
|---|---|---|---|---|---|---|
| **P-02** | Confiabilidade | IIFE da linha **5493–5496** (`USER_REPORTED_COLLECTION_DATE`) | A cada carregamento, `coleta` é forçada para 2026-10-21 em **todos** os vídeos, inclusive os próprios. **Confirmado em execução:** vídeo próprio com coleta 01/11/2026 voltou para 21/10/2026 após recarregar. | Toda data de coleta de vídeo próprio é perdida. A idade do vídeo e as comparações por janela ficam erradas. | **Crítica** | Preencher só quando `coleta` estiver vazia e apenas para V01–V26. Registrar a origem. Teste de regressão. |
| **P-04** | Backup principal | `applyBackupPayload` (4193), `mergeById` (4170) | No modo **Mesclar**, o registro do backup sobrescreve o local de mesmo ID (`{...atual, ...backup}`), sem mostrar conflito. O histórico é mesclado por data com o backup vencendo (`{...atual, ...backup}`). | Ao levar dados de A para B, as edições feitas em B somem sem aviso. | **Crítica** | Pré-visualização com novos/existentes/conflitos; escolha por campo; métricas entram como novas observações; histórico mesclado por vídeo dentro do dia. |
| **P-04b** | Backup V4 | `v4ConfirmImportBackup` (6809) | Importa chave a chave com `setItem`, **substituindo** listas inteiras (análises, testes, resultados, aprendizados). Não mescla. | Importar um backup V4 antigo apaga registros mais novos dessas listas. Há um snapshot de segurança, mas o usuário não é avisado do que perdeu. | **Crítica** | Encaminhar a importação V4 para o mesmo fluxo de pré-visualização e mesclagem (o botão continua existindo). |
| **P-05** | Armazenamento | `write(...slice(0,N))` em 6630, 6645, 6671, 6689, 6782, 6800 | Limites silenciosos: avaliações 100, produtos 30, testes 100, resultados 300, ações 100, aprendizados 500. Produto com o mesmo nome é sobrescrito sem histórico. | Com o uso, os registros mais antigos somem sem aviso. | **Crítica** (no médio prazo) | Remover o corte silencioso; medir o uso de armazenamento; avisar antes do limite; versionar produto por ID. |
| **P-03** | Histórico | `recordDailySnapshot` (3931) | O snapshot guarda só Saves/Likes/Comments/Shares/Eng: **sem Views, Clicks e Orders**. A chave é a data, então um segundo registro no mesmo dia substitui o primeiro. **Confirmado em execução.** | Não há evolução de visualizações nem de taxas no tempo; registros do mesmo dia se perdem. | **Alta** | Incluir todos os `METRIC_FIELDS`; lista de observações com ID, período e origem; manter a leitura do formato antigo. |
| **P-01** | Catálogo | dados embutidos (2859–2884) + `calcEng` (3291) + linha 3299 | O `Eng` armazenado (3,6–11,8) **não corresponde** a nenhuma fórmula testada (correlação com (L+C+S+Sv)/V = −0,19; com L/V = −0,22; com Nota = 0,28). Ao carregar, o painel **descarta** esse valor e põe no lugar a soma bruta das interações. O original só sobrevive em `ORIGINAL_METRICS`. | A tela chama de "Engajamento" um número bruto; a coluna original da planilha some sem explicação. A taxa por visualização não aparece. | **Média** | Preservar `Eng` original como `EngOriginal` (rotulado "definição desconhecida"); manter `Eng` = soma bruta (o código todo depende disso); acrescentar `EngTaxa` = soma ÷ views; explicar na ficha. Não tocar nos arquivos de dados. |
| **P-06** | Planejar | `TIPO` (7013–7016), `generateOverlays` (padrão em 1794), `generateABHooks` | Com o benefício vazio, o roteiro usa um "típico do tipo": "cabe notebook, garrafa e carteira sem deformar", "alças acolchoadas". O gerador de texto na tela vem **preenchido** com "Cabe caderno, garrafa e não deforma". Ganchos fixos: "vira mochila em 2 segundos". | O roteiro afirma características não confirmadas do produto da Mafê. | **Alta** | Benefício vazio vira `[benefício confirmado]` com aviso; valor padrão vira placeholder; ganchos do produto só usam atributos marcados como confirmados no cadastro. |
| **P-07** | Analisar | `applyStructuredCriteria` (6742) | Aceita qualquer nota de 0–100 (arredonda e cria opção "(IA)"), não valida ordem/IDs/evidência/confiança, não detecta duplicidade, não vincula a vídeo e produto, não guarda origem nem versões. | Notas intermediárias inválidas entram; não dá para auditar de onde veio a análise. | **Alta** | Novo importador (colar ou arquivo) com validação estrita, duplicidade por hash, vínculo, histórico versionado e marca "importada · não verificada". A função atual continua existindo. |
| **P-08** | Analisar | `makePrompt` (6728) | O prompt não segue o protocolo da seção 7 (formato JSON, escala discreta, `null`, 5 legendas). | A resposta de outra IA não volta num formato importável. | **Média** | Botão "Copiar prompt de análise" gerando o protocolo da seção 7, reaproveitando `makePrompt` para o contexto. |
| **P-09** | Finanças | `getUnitEconomics` (4840) | Desconto, frete, embalagem e outros custos vazios viram **0** sem marcação. | A margem parece completa quando faltam custos. | **Média** | Mostrar "incompleto: custos X não informados"; o 0 só vale se confirmado (caixa já existe em `srCostsComplete` no Centro V4; replicar a lógica). |
| **P-10** | Backup | `createBackupPayload` (4051) | Sem versão do app, ID único do backup, checksum, contagens nem data do último backup. Não há aviso de alterações não salvas em arquivo. | A Mafê não sabe se o backup está íntegro nem quando fez o último. | **Alta** | Envelope v9 com `appVersion`, `backupFormat`, `backupId` (UUID), `createdAt`, contagens e SHA-256 (com fallback JS e "integridade não verificada"). |
| **P-11** | Backup | `importMainBackup` (4243) | O ponto de desfazer é guardado no próprio `localStorage`. Com o armazenamento cheio, a restauração é abortada (correto), mas os snapshots V4 (até 10 cópias integrais em `mafe_v4_snapshots`) multiplicam o uso. | Risco de bater a cota (~5 MB) e travar backup e restauração. | **Média** | Snapshots e ponto de desfazer no IndexedDB (fallback: `localStorage` com aviso); medidor de uso. |
| **P-12** | Armazenamento | IDs `Date.now()` (6630, 6671, 6678, 6782, 6800) | IDs numéricos por milissegundo, não UUID. | Colisão improvável, mas possível entre dois computadores; a deduplicação depende de IDs estáveis. | **Média** | Novos registros com UUID; os antigos mantêm o ID e recebem `uid` na migração. |
| **P-13** | Testes | — | Os 130 testes externos não existem na pasta. | Sem regressão automatizada fora do painel. | **Média** | Recriar em `ferramentas/testes/`. |
| **P-14** | Dados V01–V26 | — | Não há verificação automática entre as duas cópias. | Uma edição em uma só cópia passaria despercebida. | **Média** | `ferramentas/verificar-videos.js` + teste na bateria. |
| **P-15** | Confiabilidade | IIFE 5426–5446 × comentário 5492 | Um bloco marca as referências como `confirmado:true` (informado pela usuária); o comentário seguinte diz que não marca como verificado. | Ambiguidade sobre o que foi confirmado. | **Baixa** | Documentar: "confirmado pela usuária" ≠ "verificado na fonte"; exibir os dois estados. |
| **P-16** | Rankings | `renderObjRankings` | "Intenção de compra" = salvamentos ÷ curtidas; o rótulo sugere intenção de compra. | Uma taxa de engajamento vira proxy de compra. | **Média** | Renomear para "salvamentos por curtida" e acrescentar as taxas ÷ visualizações; manter a fórmula visível. |

---

## 5. Armazenamento (resumo da Fase 0.1)

- **Única camada:** `localStorage`, por origem. Em `file://`, a origem é o arquivo: abrir o `index.html` de outra pasta ou de outro navegador mostra um Radar vazio.
- **48 chaves** no código. As que guardam dados da Mafê:
  - catálogo e métricas: `mafe_radar_novos_videos_v2`, `mafe_radar_metricas_v2`, `mafe_radar_historico_metricas_v2`
  - confiabilidade, SEO e retenção: `mafe_radar_confiab_v1`, `mafe_radar_seo_v1`, `mafe_radar_ret_v1`
  - testes e hipóteses: `mafe_radar_ab_experiments_v1`, `mafe_radar_hipoteses_v1`, `mafe_radar_decision_log_v1`
  - finanças: `mafe_radar_economia_modelos_v1`
  - estrategista (v3): `radarMafe_v3_products`, `_videoAnalyses`, `_creativeTests`, `_performanceRecords`, `_rubricWeights`
  - Centro V4: `mafe_v4_knowledge`, `_action_history`, `_objective_targets`, `_snapshots`, `_reference_meta`
  - v4.1/v4.2: `mafeNotasV1`, `mafeMetasV1`, `mafeRoteirosV1`, `mafeHashtagsV1`, `mafeGuiaV1`
- **Só em memória:** arquivos de vídeo e foto (por decisão de privacidade). Não há anexos persistentes, logo o backup JSON consegue ser completo.
- **Uso atual** num perfil novo: cerca de 26 KB (as sementes de confiabilidade e SEO). A cota típica é de ~5 MB por origem.

---

## 6. Verificação dos problemas de auditorias anteriores

| Problema anterior | Situação na v4.2 |
|---|---|
| `Eng` armazenado × recalculado | **Persiste**, mas o painel já ignora o valor armazenado. Ver P-01. |
| Filtros que não atualizam o estado | **Resolvido** (testado). |
| Ordenação por "Eficiência de Vendas" sem efeito | **Não se aplica**: a opção é métrica do A/B e funciona pelo código. Validar com teste. |
| Margens fixas | **Resolvido.** |
| Dado ausente convertido em zero | **Parcial**: métricas OK (P0 ✅); custos opcionais ainda viram 0 (P-09). |
| Data padrão sobrescrevendo datas individuais | **Persiste** (P-02, crítico). |
| Histórico diário sem visualizações | **Persiste** (P-03). |
| Ganchos genéricos com características não confirmadas | **Persiste** (P-06). |

---

## 7. Riscos da implementação

| Risco | Mitigação |
|---|---|
| Regressão num arquivo de 925 KB com 296 funções | Mudanças aditivas em blocos novos; linha de base 57/39 rodada após cada fase; testes externos recriados antes de mexer. |
| Migração para IndexedDB quebrar leituras síncronas (todo o código lê `localStorage` de forma síncrona) | **Não migrar os registros principais.** Usar IndexedDB só para cópias de segurança (snapshots, ponto de desfazer, backup preventivo), com fallback. |
| Mudar a semântica de `Eng` | Não mudar: acrescentar `EngOriginal` e `EngTaxa`. |
| Backups reais de v4.1/v4.2 em formato diferente do sintético | Leitor tolerante que preserva campos desconhecidos; teste extra com backup real, em cópia, se a Mafê fornecer. |
| Tamanho do trabalho (Fases 0–9 + manuais PDF/DOCX com capturas) | `PROGRESSO.md` atualizado a cada fase; prioridade P0 → P1 → P2. |
| Chromium ≠ Safari/Firefox (`file://`, `crypto.subtle`) | SHA-256 em JS puro como fallback; teste no Firefox headless, se disponível; teste físico registrado como PENDENTE. |

---

## 8. Achados durante a implementação (registrados depois da Fase A)

| ID | Módulo | Local | Problema | Gravidade | Situação |
|---|---|---|---|---|---|
| P-17 | Biblioteca | `handleNewVideoSubmit` | Duração vazia vira **15 s** no cadastro de vídeo novo. | Média | Fase 1 |
| P-18 | Analisar | `scoreAssessment` | Salvar uma avaliação exige escolher o arquivo de vídeo; não há como registrar análise feita fora do Radar. | Alta | Resolvido pela importação de análise (3A.1) |
| P-19 | Resultados reais | `srImportFile` / `srBackup` | Terceiro botão de backup/importação, que **substitui** as listas v3 sem mesclar. | Crítica | **Resolvido na Fase 0** (passa pelo fluxo único) |
| P-20 | Biblioteca | `openNewVideoModal` | O ID sugerido em sequência (V27, V28…) colide entre computadores: dois vídeos diferentes com o mesmo ID. Confirmado no teste dos dois computadores. | Crítica | **Resolvido na Fase 0** (ID `MAFE-data-hora-XXX` com código do navegador + UUID interno) |
| P-05b | Nota do Vídeo / Roteiro | `mafeNotasV1`, `mafeRoteirosV1` | Limites silenciosos de 30 notas e 30 roteiros (a calibração perde vídeos antigos). | Alta | **Resolvido na Fase 0** |
| P-21 | Confiabilidade | dados antigos | Na v4.2, toda data de coleta de vídeo próprio era trocada por 21/10/2026 ao abrir o painel. Quem usou a v4.2 pode ter vídeos próprios com essa data errada. | Alta | Fase 1: alerta "data de coleta a conferir" |
