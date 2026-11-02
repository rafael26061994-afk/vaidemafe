# PROGRESSO — Radar Criativo Mafê v4.2 → v5.0

Arquivo de continuidade: se o trabalho for interrompido, retome daqui.

## Situação atual

- **Fase atual:** entrega concluída (tag `v5.0`)
- **Concluídas:** Fase A, Fase 0, Fase 1, Fases 2–3, importação de análise (3A.1/3B.1), Fases 4–7, Fases 8–9
- **Versão de reversão:** tag Git `v4.2` (arquivo original intacto)

## Decisões tomadas (e por quê)

| Data | Decisão | Motivo |
|---|---|---|
| 02/11/2026 | Registros continuam no `localStorage`; o **IndexedDB** guarda só cópias de segurança e versões anteriores (fallback para `localStorage`). | Todo o código existente lê `localStorage` de forma síncrona; migrar os registros exigiria reescrever dezenas de módulos. O uso atual é ~25 KB de ~5 MB. Aprovado pela usuária. |
| 02/11/2026 | Fonte oficial V01–V26 = lista embutida no `index.html`; `dados/videos.json` é espelho conferido por `ferramentas/verificar-videos.js`. | É o que o painel lê, inclusive offline em `file://`. Aprovado. |
| 02/11/2026 | Git local com tag `v4.2`, um commit por fase e tag `v5.0`. | Caminho de reversão. Aprovado. |
| 02/11/2026 | Código novo em blocos marcados `<!-- v5:NOME:inicio/fim -->` dentro do `index.html`. | Mantém o arquivo único e permite localizar cada acréscimo. |
| 02/11/2026 | Backup oficial = formato **9** (`backupFormat`), com os campos do formato 8 repetidos para compatibilidade. | Um backup v9 continua legível por um painel v4.2 ainda aberto em outro computador. |
| 02/11/2026 | Todos os botões de backup (💾 Dados, Centro V4, Painel de resultados) usam o mesmo fluxo de pré-visualização e mesclagem. | Antes havia 3 comportamentos diferentes, 2 deles destrutivos (P-04b, P-19). Os botões continuam no mesmo lugar. |
| 02/11/2026 | Na mesclagem, valor "desconhecido" (vazio, `nao_informado`, `desconhecido`) nunca substitui valor conhecido e é completado pelo valor conhecido do outro lado. | Regra "dado confirmado nunca vira desconhecido". |
| 02/11/2026 | Em conflito, o padrão é manter o valor deste navegador; o valor não escolhido vai para o histórico de versões; métricas divergentes viram observações com origem. | "Nunca sobrescreve em silêncio e nunca apaga." |
| 02/11/2026 | ID sugerido no ➕ Novo Vídeo: `MAFE-AAAAMMDD-HHMM-XXX` (XXX = código deste navegador) + UUID interno. | P-20: o ID em sequência colidia entre computadores (confirmado em teste). IDs digitados continuam aceitos. |
| 02/11/2026 | Integridade alterada (SHA-256 diferente) **bloqueia** a restauração. | Proteção dos dados; a tela explica que checksum não é assinatura. |
| 02/11/2026 | Teste V4 "Navegação principal" passou de `===4` para `>=4` grupos. | 5º grupo (Memória) acrescentado; a intenção do teste foi preservada. Registrado em TESTES.md. |

## Fase 0 — feito

- Núcleo `v5-nucleo` (bloco marcado): versões automáticas de todo registro alterado ou removido; cópias de segurança no IndexedDB; backup v9 com ID, versão, contagens e SHA-256 (Web Crypto ou JavaScript puro); leitura de backups v1–v9, Centro V4 e Estrategista v3; pré-visualização com novos/existentes/atualizar/duplicados/conflitos/incompatíveis/observações; Mesclar, Substituir (com confirmação) e Cancelar; operação atômica com reversão e diário de operação (recupera sozinho se a aba fechar no meio); desfazer; aviso de alterações sem backup; painel 🧠 Memória e Aprendizado.
- P-02 corrigido (data de coleta), P-05/P-05b corrigidos (sem limites silenciosos), P-04/P-04b/P-10/P-12/P-19/P-20 resolvidos.
- Testes: 11 passos da Fase 0 em dois perfis (25/25), baterias internas 57/57 · 39/39 · v5 25/25.

## Fase 1 — feito

- P-01: `Eng` original da planilha preservado e mostrado à parte ("definição desconhecida"); soma bruta e **taxa de engajamento** (÷ visualizações) separadas na ficha do vídeo. Arquivos de dados intocados.
- P-09: calculadora salva os valores digitados; avisa quando os valores ainda são os de exemplo (com confirmação); custo em branco deixa margem/ROAS "Incompleto"; Resultado Financeiro exige cancelamento, devolução e, se houver pedidos pagos, investimento (0 digitado vale).
- P-17: duração do vídeo novo não vem mais preenchida com 15 s nem vira 15 s quando vazia.
- P-21: vídeos próprios com a data de coleta trocada pela v4.2 aparecem em "Data de coleta a conferir" (painel Memória), com botão "Está certa".
- P-03: snapshot grava visualizações, cliques e pedidos; cada registro também vira **observação** (`mafe_v5_observacoes`) com data, origem e janela (24 h, 48 h, 7 d, 30 d); dois registros no mesmo dia não se apagam; gráfico de visualizações no histórico.
- Cinco estados do dado (`RadarV5.ESTADOS`) e taxa só com denominador válido (`RadarV5.taxa`).
- Testes: 03-fase1-dados 20/20; baterias internas 57/57 · 39/39 · v5 32/32.

## Fases 2–3 — feito

- 📐 **Rankings por taxa** (seção nova): 7 taxas com o denominador certo, cobertura, intervalo de confiança de 95% (Wilson), vídeos sem dado listados à parte e botão ⓘ com valor original, fórmula, data, origem e limitações. `ferramentas/reproduzir-rankings.js` recalcula os mesmos rankings fora do painel (teste confere igualdade).
- P-16: "Intenção de Compra" renomeado para "Salvamentos por curtida (interesse, não compra)".
- Filtros, ordenação e métrica "Eficiência de Vendas" do A/B testados pela tela.
- 🎞️ **Ficha única do vídeo** (`mafe_v5_fichas`): identificação, planejamento (com conferência de legenda e hashtags), produção, interação, comentários e dúvidas (`mafe_v5_comentarios`), desempenho por janela (24 h, 48 h, 7 d, 30 d) com registro de observações (vazio = não informado ou não disponível; pedidos > cliques recusado), aprendizados e versões anteriores. Ficha de vídeo ainda não gravado. Tudo viaja no backup.
- Defeito de layout encontrado pelo teste (caixinha sobre o botão) corrigido.

## Importação de análise — feito

- 📥 Seção "Importar análise de vídeo feita fora do Radar": 📋 Copiar prompt de análise (protocolo da seção 7 com o contexto do vídeo, produto, ficha e métricas, reaproveitando o contexto de `makePrompt()`); colar resposta ou escolher arquivo .json; extração do JSON mesmo com texto em volta (Parte 2 guardada); validação estrita com tabela campo/problema/correção; detecção de duplicidade; vínculo a vídeo e produto; registro "importada · não verificada pelo Radar" com fonte e data (`mafe_v5_analises_importadas`); edição versionada (quem, motivo, campos, versão anterior e original preservadas); aplicar à rubrica.
- P-07: o caminho antigo do Centro V4 ("Aplicar notas estruturadas") não aceita mais nota intermediária nem cria opção "(IA)". P-08 resolvido pelo novo prompt.
- Testes: 05-importar-analise 12/12; bateria v5 46/46.

## Fases 4–7 — feito

- **Fase 4:** botão 🧭 Modo guiado / 🧰 Modo avançado (preferência deste aparelho). O guiado tem 11 passos (Analisar → … → Próxima ação) com detecção automática; "Fazer agora" mostra só as seções do passo; "Ver tudo" volta. Painel de próximas ações (também no painel Memória), ordenado: próxima gravação, comentários (vídeo-resposta primeiro), métricas da janela vencida, produção, análises pendentes, vídeos sem ficha, hipóteses.
- **Fase 5:** 👜 Produtos, objeções e demonstração (`mafe_v5_produtos`): ID, SKU, modelo, categoria, preço e custo com status, público, contextos, prioridade, 8 atributos com "confirmado/pendente", mapa de 9 objeções com 6 estados, sugestões de gravação específicas (só com atributo confirmado), biblioteca de técnicas, próxima melhor gravação com o motivo. P-06 corrigido em todos os geradores (roteiro, texto na tela, ganchos A/B).
- **Fase 6:** 📥 Importar métricas (CSV/planilha ou texto colado): separador e formato numérico detectados, colunas reconhecidas e ajustáveis, validação por linha, deduplicação, controle de importação (`mafe_v5_importacoes`), cópia de segurança antes, atualização opcional da biblioteca, planilha modelo.
- **Fase 7:** 🔄 ATUALIZAR APRENDIZADOS (painel Memória): motor determinístico v1.0, compara com × sem por técnica/ponto forte/rosto/prova, mediana, contra-exemplos, produtos e períodos, 4 níveis de evidência, referências nunca passam de "preliminar", recomendações com registros, ciclos guardados (`mafe_v5_ciclos`) e comparáveis; sem dado novo = "não houve aprendizado novo".
- Teste de independência (3B.4) com toda a rede bloqueada: 26/26. Janelas passaram a usar idade fracionada (27 h = 48 h).

## Fases 8–9 — feito

- Pesquisa das integrações oficiais (Display API, TikTok Shop Partner API, exportação do TikTok Studio) registrada na documentação técnica; arquitetura de IA multimodal fora do HTML documentada (contrato, custos, privacidade, consentimento); evolução para banco centralizado como futuro não obrigatório.
- Manual do usuário e documentação técnica em PDF e DOCX (capa, versão, data, sumário, paginação, exemplos, glossário, capturas reais), fontes em `docs/fonte/`, geração em `ferramentas/docs/`.
- Teste de leiga independente: 20 achados, todos tratados; regressão 07 (14/14). Suíte completa 127/127.

## Pendências fora do alcance desta sessão

- Teste físico em outro computador (roteiro no manual, cap. 15.5).
- Safari, Firefox, celular real, leitor de tela.
- Segunda rodada de teste de leiga depois das correções.

## Falta (ordem)

Nada da lista original. Ver pendências acima.

## Como continuar o desenvolvimento

- O código-fonte é o próprio `index.html`. Os blocos novos ficam entre `<!-- v5:NOME:inicio -->` e `<!-- v5:NOME:fim -->`.
- Depois de qualquer mudança: `node ferramentas/testes/rodar-todos.js` (tudo precisa passar) e `node ferramentas/verificar-videos.js`.
