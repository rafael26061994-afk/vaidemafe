# Radar Criativo Mafê

Painel HTML de análise e criação de vídeos para o TikTok Shop da **Mafê Bolsas**.

- **Versão do painel:** v6.1 — correções menores da v6.0 + avatar explícito + salvamentos/comentário/avaliação (16/12/2026, local, aguardando aprovação; a v5.9 continua no ar), sobre a v6.0 — Começando do zero + avatar com IA + correções de uso real (16/12/2026, local), sobre a v5.9 — Pacote aprendizado (16/12/2026), sobre a v5.8 — Pacote acabamento profissional (16/12/2026), sobre a v5.7 — Pacote do dinheiro (16/12/2026), sobre a v5.6 — Pacote rotina da semana (16/12/2026), sobre a v5.5 — Pacote de decisões (16/12/2026), sobre a v5.4 — Celular + computador (16/12/2026), sobre a v5.3 — Assistente de criar vídeo, lembretes de métricas e relatório semanal (Fase 2), sobre a v5.2 — Modo simples e tela inicial (Fase 1), sobre a v5.1 — Celular, proteção dos dados e testes automatizados, sobre a v5.0 — Memória, Aprendizado e Entrega Independente (02/11/2026)
- **Formato do backup:** 9 (lê backups v1–v9, do Centro V4 e do Painel de resultados)
- **Vídeos de referência:** 26 (V01–V26), métricas coletadas em 21/10/2026. Fonte oficial: lista embutida no `index.html`; `dados/videos.json` é espelho conferido por `ferramentas/verificar-videos.js`
- **Manuais v5:** `Radar_Criativo_Mafe_Manual_Usuario.pdf/.docx` e `Radar_Criativo_Mafe_Documentacao_Tecnica.pdf/.docx` (fontes editáveis em `docs/fonte/`). O manual antigo `Manual_Radar_Criativo_Mafe.html/.pdf` é da v4.2 e fica como histórico.

## Estrutura

```
index.html                         Painel completo (arquivo único, sem dependências externas, funciona offline)
dados/videos.json                  Espelho dos 26 vídeos de referência (oficial: lista no index.html)
Radar_Criativo_Mafe_Manual_Usuario.pdf / .docx
Radar_Criativo_Mafe_Documentacao_Tecnica.pdf / .docx
docs/fonte/                        Fontes editáveis dos manuais (Markdown)
docs/capturas/                     Capturas reais do painel usadas nos manuais
Manual_Radar_Criativo_Mafe.html/.pdf  Manual da v4.2 (histórico)
ferramentas/verificar-videos.js    Confere index.html × dados/videos.json campo a campo (--gerar regenera o espelho)
ferramentas/testes/rodar-todos.js  Sintaxe dos scripts + espelho de vídeos + smoke em navegador real
ferramentas/testes/smoke.js        Desktop claro/escuro e celular 360px + as 3 baterias internas do painel
manifest.webmanifest, sw.js, icon-*.png  Instalável como aplicativo e offline quando hospedado com HTTPS
package.json                       Só para as ferramentas de teste (o painel não depende dele)
.github/workflows/testes.yml       Roda os testes a cada envio para o GitHub
AUDITORIA.md PROGRESSO.md TESTES.md RELATORIO.md README.md
.gitignore                         Bloqueia backups, planilhas, vendas, segredos e saídas de teste
```

> **Nota da v5.2 (16/12/2026):** nesta cópia do GitHub ainda faltam `docs/fonte/`,
> `docs/capturas/`, `ferramentas/reproduzir-rankings.js`, `ferramentas/docs/` e as
> amostras de backup citadas na documentação da v5.0. Foram restaurados
> `dados/videos.json` (gerado da lista oficial do `index.html`) e os testes
> automatizados (`ferramentas/testes/`). Se a pasta completa existir em outro
> computador, envie essas pastas para o repositório para fechar a estrutura.

## Como usar

1. Dê dois cliques em `index.html`. Abre no navegador e funciona sem internet.
2. Toque em **📖 Guia passo a passo** e siga os 7 passos: Analisar → Planejar → Gravar → Testar → Medir → Vender → Repetir.
3. Em cada seção, abra **📖 Como usar esta seção** para ver para que serve, o que fazer e o que fazer depois.

> Tudo o que você digita fica no `localStorage` **deste navegador**, não neste repositório.
> Faça **💾 Dados ▾ → 💾 Backup completo (JSON)** toda semana. Para voltar: **📤 Restaurar backup**.
> Vídeos e fotos analisados nunca saem do aparelho: o painel guarda só a nota e os números.

## Regras deste repositório

1. **Mantenha o repositório privado.** Ele contém legendas e textos originais de terceiros e a estratégia criativa da marca.
2. **Não versione dados de vendas** (cliques, pedidos, faturamento) nem backups `.json`. Guarde em `dados/privado/`, que o `.gitignore` ignora.
3. **Nunca coloque tokens ou chaves de API** no HTML. Os endereços `seu-dominio.com` do Centro de Inteligência são exemplos. O token digitado ali não é salvo.
4. **Arquivo único:** sem CDN, sem fonte externa, sem chamada de rede. Mudanças são aditivas: não remova funções existentes.
5. **Honestidade:** nada de prova, preço, estoque ou escassez inventados; urgência só se for verdade; metas são do curso, não benchmarks oficiais do TikTok; a nota é indicador, não garantia; campo vazio nunca vira zero.
6. `dados/videos.json` é cópia de referência: o painel lê os dados que estão dentro do `index.html`. Se editar um, atualize o outro.

## Onde ficam os dados (v5)

- **localStorage** (registros e preferências) e **IndexedDB `radarMafeSeguranca`** (stores `copias` e `versoes`: cópias de segurança e versões anteriores de cada registro alterado ou removido).
- **Backup v9:** 💾 Dados ▾ → 💾 Backup completo (JSON). Leva todos os dados, as versões anteriores, versão do sistema, versão do formato, data, ID único e SHA-256.
- **Restaurar:** 💾 Dados ▾ → 📤 Restaurar backup → pré-visualização → **Mesclar** (recomendado, nunca apaga), **Substituir** (com cópia de segurança e confirmação) ou **Cancelar**. Conflitos são escolhidos registro a registro; o valor não escolhido fica nas versões. ↶ Desfazer restauração volta ao estado anterior.
- Chaves novas da v5: `mafe_v5_observacoes`, `mafe_v5_fichas`, `mafe_v5_comentarios`, `mafe_v5_analises_importadas`, `mafe_v5_produtos`, `mafe_v5_importacoes`, `mafe_v5_ciclos`, `mafe_v5_calculadora`, `mafe_v5_conflitos_resolvidos`, `mafe_v5_secoes_preservadas` (viajam no backup); `mafe_v5_modo`, `mafe_v5_guiado_video` (preferências); `mafe_v5_dispositivo`, `mafe_v5_ultimo_backup`, `mafe_v5_operacao`, `mafe_v5_desfazer`, `mafe_v5_avisos`, `mafe_v5_versoes_fallback` (controle deste navegador, não viajam). Lista completa na documentação técnica.

## Chaves no navegador da v4.x (todas entram no backup)

| Chave | O que guarda | Desde |
|---|---|---|
| `mafeNotasV1` | Notas da ⭐ Nota do Vídeo, ID, objetivo e métricas da calibração (sem o vídeo) | v4.1 |
| `mafeMetasV1` | Metas editadas em 🎯 Metas | v4.2 |
| `mafeRoteirosV1` | Últimos 30 roteiros gerados, com ID | v4.2 |
| `mafeHashtagsV1` | Conjuntos de hashtags já usados (para avisar repetição) | v4.2 |
| `mafeGuiaV1` | Passos marcados à mão no 📖 Guia passo a passo | v4.2 |
| `mafeManualTema`, `mafeManualZoom` | Tema e zoom do arquivo do manual | v4.2 |

O backup completo leva todas as chaves que contêm "mafe" ou "radar". Restaurar em modo **Mesclar** não apaga dados que não estavam no backup.

## Fluxo de versões

- Uma mudança = um commit, com mensagem clara (ex.: `v4.2: guia passo a passo e manual`).
- Ao fechar uma versão, crie uma tag: `git tag v4.2` e `git push --tags`.
- Antes de cada versão: `node ferramentas/testes/rodar-todos.js` (tudo em 100%) e `node ferramentas/verificar-videos.js`. No painel: **🧪 Verificar integridade**, **Executar bateria de testes** (Centro V4) e **Executar testes da v5** (🧠 Memória).
- Primeira vez rodando os testes num computador: `npm install && npx playwright-core install chromium`. Depois é só `npm test`. Sem navegador: `npm run test:sem-navegador`.
- No GitHub, o workflow `.github/workflows/testes.yml` roda os mesmos testes a cada envio e guarda as capturas de tela como artefato.
- Tags: `v4.2` (original recebido), `v5.0`, `v5.1`, `v5.2`, `v5.3`, `v5.4`, `v5.5`, `v5.6`, `v5.7`, `v5.8`, `v5.9`, `v6.0` e `v6.1` (locais, aguardando aprovação).

## Publicar online (opcional)

O GitHub Pages grátis exige repositório público. Para manter privado com link, use Cloudflare Pages + Access ou Netlify com senha.

Hospedado com HTTPS, o painel pode ser **instalado como aplicativo** no celular
(manifest + service worker): abre offline, em tela cheia e com ícone próprio.
Abrindo o `index.html` como arquivo local, nada muda — continua o arquivo único,
offline e sem dependências. Ao publicar uma versão nova, aumente a versão do
cache em `sw.js` (`radar-mafe-vX.Y-N`) para o aplicativo atualizar.

## Proposta separada: IA de verdade (não está no HTML)

O painel não transcreve fala nem reconhece o produto na imagem. Se valer a pena, o caminho seguro é **fora do HTML**: um servidor próprio (ex.: função na Cloudflare ou Netlify) que recebe o vídeo, chama um serviço de transcrição e de visão com a chave guardada **no servidor**, e devolve JSON com: transcrição com tempos, contagem da palavra-chave na fala, momento em que o produto aparece e texto na tela. O Centro de Inteligência V4 já tem o campo de endereço e o contrato de resposta. Custos, privacidade (vídeo sai do aparelho) e consentimento precisam ser decididos antes. Nada disso foi implementado.

## Histórico

### v6.1 — Correções menores + avatar explícito (16/12/2026, local, aguardando aprovação)

A v5.9 continua no ar; a v6.1 fica **local até aprovação** (não enviada ao GitHub nem publicada, Space não atualizado). Correções pontuais nas camadas existentes, sem remover funções e sem mudar o formato de backup (continua **9**): correções menores da v6.0 + avatar explícito: cartão de progresso da trilha no Início enquanto ela não estiver concluída (mesmo com dados/estoque/venda; some ao concluir os 8 passos, seção completa continua em Produtos; fase zero sem cobrança intacta), busca global com relevância (palavra inteira/sinônimo forte primeiro, fracos cortados — “começando”/“amostra”/“fornecedor” trazem só a trilha), moeda sempre com 2 casas (R$ 949,40) em relatório/WhatsApp/produtos/prompts, campos de edição mostrando vírgula brasileira (199,90; taxa 12,5; orçamento 300,00) com parser aceitando 12,5 e 1.234,56 de volta (inclusive receita das métricas rápidas, campo texto com teclado decimal), abertura gerada “custa R$ …” só com preço confirmado (sem preço, nenhuma afirmação), placeholder da busca curto (“Buscar ferramenta…”), faixas do Avançado quebrando de linha sem cortar itens (390px e 1280px) e contador de alterações de backup estável (navegação, favoritos/recentes/modo e rascunho do assistente viraram preferência do backup 9; regravar o mesmo conteúdo não marca edição — o contador só sobe com edição real de dados). **Avatar explícito** (pedido do Rafa): trilha passos 7 e 8, passo Produzir do assistente com formato avatar (trecho curto) e ajuda de Criar vídeo explicam, em linguagem simples, que no Radar se escolhe bolsa, finalidade/objetivo e formato e ele monta abertura, roteiro, legenda e hashtags e guarda o registro; **o vídeo em si é gerado fora do Radar, com a IA (aqui, com o Muse), a partir das fotos reais dela e da foto real da bolsa** — sem prometer geração dentro do painel; ela aprova, vocês publicam e registram os números no Radar. As **quatro opções de objetivo** vêm listadas com frase curta na trilha/ajuda: Apresentar a bolsa; Prender atenção e responder dúvida; **Curtida, salvamento e compartilhamento** (salvamentos entraram neste objetivo — rótulo novo em assistente, Meus vídeos e Resultados, valor interno `Curtidas / identificação` preservado, nenhum objetivo novo separado); Vender (até 10 segundos, “Gostou? Então clica aqui no carrinho e garante já a sua.”). Fechos pedem **comentário**: engajamento pede curtir, salvar para não perder, mandar para uma amiga e “comenta aqui o que você achou”; dúvida termina convidando a comentar a próxima dúvida; Vender intacto e Apresentar sem poluir. **Avaliação da compra:** em Resultados (relatório da semana) há **duas opções de texto pronto e copiável** para pedir à cliente a avaliação honesta do produto na plataforma — opção 1 sem promessa; opção 2 com benefício em troca em campo editável que **começa vazio** (vazio não promete nada e não copia), sempre pedindo avaliação honesta, nunca nota positiva, com aviso visível para conferir as regras da plataforma no dia (benefício por avaliação pode ser proibido e prejudicar a loja; se proibir, usar a opção 1) — nenhuma regra afirmada como fato. Mencionado na trilha passo 8 e na ajuda de Resultados.

Testes reais em Chromium (perfis novos, dados fictícios): smoke **169/169** (fase v6.1 nova em 390px e 1280px cobrindo cada correção e os complementos), baterias internas 57/57 · 39/39 · 63/63, sintaxe 42+2, espelho 26×34 idêntico, zero diálogos nativos e zero erros de console, sem rolagem horizontal no Simples, capturas celular 390px e computador 1280px conferidas visualmente. Limites: favoritos/recentes/modo/rascunho como preferência significa que, ao mesclar dados de outro aparelho, valem os deste aparelho (como a meta); não testado em iPhone/Safari nem Android reais, nem leitor de tela; regras da plataforma (inclusive benefício por avaliação) não foram verificadas — o sistema manda conferir lá no dia.

### v6.0 — Começando do zero + avatar com IA + correções de uso real (16/12/2026, local, aguardando aprovação)

A v5.9 continua no ar; a v6.0 fica **local até aprovação** (não enviada ao GitHub nem publicada). Camada aditiva `v6.0:comecando-do-zero-e-correcoes` + correções pontuais nas camadas anteriores, sem remover funções e sem mudar o formato de backup (continua **9**).

- **Trilha "Começando do zero":** cartão no Início quando ainda não há bolsa com estoque nem venda registrada (depois, acessível em Produtos e pela busca/ajuda), com progresso "passo X de 8" e **um próximo passo em destaque**, pequeno e fechado, com quem faz e tempo estimado: 1) orçamento das amostras (campo editável, vazio ok, nenhum valor sugerido como verdade); 2) escolher 2–3 modelos candidatos (nome/fornecedor/link/preço cotado como **candidato** — não é produto, não é estoque, preço cotado não é custo confirmado); 3) pedir amostras; 4) chegada: medir, pesar, fotografar com tripé (mãos livres), conferir qualidade e o que cabe; 5) validar preço no simulador com custo real e taxa conferida na plataforma no dia (nenhuma taxa afirmada); 6) preparar o TikTok Shop com checklist genérico (conta, documentos, recebimento, postagem), sem prometer aprovação nem afirmar regra não verificada; 7) **preparar o avatar com IA** a partir das fotos reais dela (ok dela primeiro; fotos de frente, luz natural, ângulos e expressões; voz parecida ou voz real gravada uma vez, se ela topar; aprovação dela antes de publicar; nunca apresentar como gravação real; identificar o uso de IA quando a plataforma pedir); 8) **produzir os primeiros vídeos, publicar e registrar** — avatar + fotos reais do produto, um objetivo por vídeo (apresentação, retenção/prender atenção e responder dúvida, curtida e compartilhamento, venda com até 10 segundos terminando com “Gostou? Então clica aqui no carrinho e garante já a sua.”), mais vídeos sem aparecer (mãos, espaço interno e detalhes com tripé), bolsa fiel à real, e a Decisão do dia assume. Cada passo tem feito, anotação curta e desfazer; os números dos passos continuam os mesmos, então o progresso já guardado é preservado sem migração. Divisão gentil visível: Rafa à tarde (fornecedores, candidatos, medir/fotografar, roteiros e produção dos vídeos); esposa depois das 19h em janela curta (aprovar avatar e vídeos, preço/tráfego, olhar números) — nada de cobrar gravação dela. Estado da trilha em preferência aditiva `mafe_v60_trilha` e candidatos em coleção aditiva `mafe_v60_candidatos` (mescla por id) — sobrevivem a recarregar e viajam no backup/transferência formato 9. Candidato só vira produto quando a pessoa decide, **sem estoque inventado** e com o preço cotado como custo pendente de confirmação.
- **Início respeita a fase:** começando do zero, a Decisão do dia aponta o próximo passo da trilha (sem cobrar métrica/venda inexistente), o calendário não sugere gravação fora de hora e a meta da semana fica suave até haver estoque ou venda. Quem já vende vê o de sempre; nenhuma função foi apagada.
- **Assistente com objetivos simples e formato:** objetivos em linguagem simples gravados nos valores que a ficha já conhecia — Apresentar a bolsa (`Visualizações / alcance`), Prender atenção e responder dúvida (`Comentários / conversa`), Curtida e compartilhamento (`Curtidas / identificação`) e Vender (`Vendas`, até 10 segundos com a chamada exata aprovada). Vídeos antigos com `Cliques`/`Salvamentos / utilidade` continuam válidos e aparecem no ranking de Resultados com o rótulo deles; vereditos não dependem de objetivo. No mesmo passo escolhe-se o **formato** em um toque — avatar com IA, sem aparecer ou ela aparecendo (quando ela quiser) — salvo como campo aditivo `producao.formatoProducao` da ficha (backup 9); nenhum formato é presumido. Roteiro, legenda e checklists de produzir/conferir acompanham objetivo e formato (avatar: fotos reais da bolsa, voz, aprovação dela, identificar IA, bolsa fiel). Decisão do dia, rotina, ajuda e tour falam em **produzir** (com formato), sem expor timidez na interface.
- **Correções:** (1) Criar vídeo enxerga bolsa recém-cadastrada sem recarregar (o assistente redesenha ao salvar e a assinatura de dados passou a ser hash do conteúdo, não só tamanho); (2) **Excluir produto** visível no cartão, com confirmação na página explicando o efeito — decisão: a bolsa some de listas/assistente/simulador/sugestões, mas vídeos, comentários e métricas antigos **mantêm o nome registrado** (histórico não é reescrito; sem cadastro, o lucro estimado daqueles vídeos deixa de ser calculado; backup antigo mesclado pode trazer a bolsa de volta); (3) "Abrir ficha" abre a ficha do vídeo próprio (seletor inclui os próprios com o nome da bolsa), sem beco; (4) um aviso de backup só (o alerta forte substitui o cartão na tela); (5) selo de margem mais honesto: **boa só acima de 30%**, apertada até 30% (22% é apertada), rotulado antes de taxas, frete e anúncio; (6) vereditos explicados em uma frase cada em Meus vídeos, na ajuda e no selo; (7) lembrete de 7 dias visível na Rotina ("depois desta semana") e lembretes distinguíveis por vídeo e janela; (8) Simples enxugado para uma mão: objeções recolhidas por padrão, conteúdo de referência (roteiro detalhado, objeções, mapa, ganchos) recolhido atrás de um toque, sem rolagem horizontal em 390px, alvos principais ≥ 44px e ação principal larga; (9) entrada numérica conferida com digitação real no padrão brasileiro (12,5 · 1.234,56): digitado = salvo em orçamento, preço cotado, taxa do simulador, preço/custo e estoque.

Testes reais em Chromium (perfis novos, dados fictícios): smoke **151/151** (24 verificações da trilha/correções + 15 do ajuste avatar: trilha nova do zero, migração do progresso antigo com ids estáveis, objetivos novos e formato salvando e aparecendo em Meus vídeos/Resultados sem quebrar o ranking dos antigos, uso real em 390px e 1280px, incluindo uso real do zero em 390px — sem produto → trilha → candidato → amostra → produto → vídeo publicado → lembrete de 7 dias — e transferência para outro perfil em 1280px), baterias internas 57/57 · 39/39 · 63/63, sintaxe 42+2, espelho 26×34 idêntico, zero diálogos nativos e zero erros de console, capturas celular 390px e computador 1280px conferidas visualmente. Limites: estado da trilha é preferência (ao mesclar, vale o deste aparelho, como a meta; candidatos mesclam por id); não testado em iPhone/Safari nem Android reais, nem leitor de tela.

### v5.9 — Pacote aprendizado (16/12/2026)

A matéria-prima da decisão entra rápido e a semana fecha com aprendizado, sem remover funções e sem mudar o formato de backup (continua **9**).

- **Registrar comentário de cliente em segundos:** cartão **"💬 Comentário de cliente"** na tela inicial, antes da Decisão do dia. Colar o comentário, escolher a bolsa (com a foto ao lado; ou "sem bolsa específica"), o tipo (Dúvida/Objeção/Elogio/Pedido/Outro) e a dúvida nas mesmas categorias da ficha (Tamanho real, Como fica no corpo, O que cabe, Interior e divisórias, Fechamento, Alças, Acabamento e material, Preço e frete, Outra). Salva na **mesma base** `mafe_v5_comentarios` que a Decisão do dia já lê (mesmos campos da ficha, `status: Aberto`, origem `registro-rapido-v59`) — nenhuma base paralela. Ao salvar, Decisão do dia e calendário redesenham na hora e o retorno diz que a dúvida entrou na fila de vídeos. Dúvida/Objeção sem categoria escolhida não salva (avisa na página); o texto da cliente é sempre exibido escapado, nunca como HTML.
- **O que aprendemos na semana:** bloco **"🧠 O que aprendemos na semana"** no relatório semanal (Resultados) e dentro do relatório copiável/baixável e do texto do WhatsApp. Cinco frases diretas, só com dados registrados nos últimos 7 dias (mesma janela do relatório): abertura que mais vendeu (só com a amostra mínima da v5.5: 2+ vídeos com números, 1.000+ visualizações e pedidos registrados), dúvida mais comentada, bolsa com maior lucro estimado (só com custo cadastrado, antes de taxas/frete/anúncio), o que parar de fazer (veredito Fraco da v5.5) e a meta da semana (atingida, em andamento ou não escolhida). Sem amostra, cada frase admite a falta de dado e diz o que registrar — nenhuma conclusão inventada.
- **Alerta forte de backup vencido:** último backup há **mais de 7 dias** — ou nunca feito, havendo dados cadastrados — mostra aviso bem visível no topo da tela inicial com botão **"💾 Fazer backup agora"** (mesma exportação de sempre); ao gerar o arquivo, o aviso some. Sem dados cadastrados, não alarma; nunca bloqueia o uso.
- **Identidade Mafê no cabeçalho:** no modo simples o cabeçalho vira a marca — símbolo de bolsa em SVG inline + **"Mafê Bolsas"** e a assinatura **"Radar Criativo · decisões com os seus números"**, na cor da marca (terracota `#8c3f21` no claro, `#eda87c` no escuro, contraste alto nos dois temas). Cabeçalho do celular continua em uma linha, com o alternador Simples/Avançado inteiro na tela; no modo avançado volta o título original.

Testes reais em Chromium (perfis novos, dados fictícios): smoke **112/112** (11 verificações novas da v5.9), baterias internas 57/57 · 39/39 · 63/63, sintaxe 41+2, espelho 26×34 idêntico, zero diálogos nativos e zero erros de console em 390px e 1280px, capturas conferidas visualmente (a primeira mostrou o alternador cortado no celular; cabeçalho ajustado e recapturado). Limites: aprendizados usam os números mais recentes de cada vídeo com coleta na janela de 7 dias; não testado em iPhone/Safari nem Android reais, nem leitor de tela.

### v5.8 — Pacote acabamento profissional (16/12/2026)

Acabamento do modo simples, sem remover funções e sem mudar o formato de backup (continua **9**).

- **Janelinhas próprias:** o caminho do modo simples não usa nenhuma janela do navegador. Inventário: as 31 chamadas `alert()` já eram interceptadas desde a v5 e viram aviso/diálogo na própria página; os dois últimos `confirm()` nativos (fallback inalcançável, pois a confirmação própria sempre existe) foram removidos; `prompt()` no código é função local do painel, não a janela do navegador. Importar, juntar, substituir, apagar e salvar confirmam na página, com foco gerenciado e Esc. **Copiar endereço desta página** (cartão "Passar para outro aparelho") copia de verdade ou mostra o endereço selecionado para copiar à mão quando o aparelho bloqueia a cópia automática.
- **Estoque simples ligado às decisões:** campo "Estoque (unidades, se souber)" no cadastro da bolsa. **Vazio = não informado** (nunca vira zero); **0 = sem estoque** (sai de Gravar hoje, Repetir o que vende e da "próxima melhor gravação"); **1 a 3 = acabando** (aviso de repor ou segurar o anúncio). Selos em Produtos (com a foto), nas opções do assistente e aviso ao escolher bolsa sem estoque — avisa, sem bloquear. Decisão do dia e calendário da semana respeitam o estoque e explicam quando pulam a bolsa sem estoque. Campo aditivo `estoque` do produto, **viaja no backup formato 9** (versões anteriores ignoram e preservam).
- **Tour de boas-vindas:** primeira abertura do modo simples, 4 telas curtas (Decisão do dia, assistente Criar vídeo, registrar métricas, passar dados entre aparelhos), Pular/Voltar/Avançar/Esc, não repete depois de visto ou pulado; rever em **Ajuda nesta tela** do Início. Preferência `mafe_v58_tour` deste aparelho.
- **Relatório para o WhatsApp:** botão **"💬 Copiar para o WhatsApp"** em Resultados copia o relatório da semana formatado (negrito e tópicos, ausências como "não registrado", nenhum número inventado), com retorno na página e fallback de texto selecionado.
- **Letra maior:** botão **"🔠 Letra maior"** no Início e no topo das áreas do modo simples amplia os textos principais (~18%) sem rolagem horizontal. Preferência `mafe_v58_fonte`. Tour e letra maior viajam no arquivo de backup, mas ao juntar dados de outro aparelho valem as preferências daqui (como a meta da semana).

### v5.7 — Pacote do dinheiro (16/12/2026)

Decisões rápidas sobre preço e anúncio no modo simples, sem remover funções e sem mudar o formato de backup (continua **9**). Nenhuma taxa é afirmada como oficial: taxa, frete e desconto são **premissas editáveis da pessoa**, começando vazias, com aviso para conferir as taxas atuais da plataforma.

- **Simulador de preço e lucro** (Produtos → "Preço e lucro da bolsa", também pelo botão "💰 Simular preço e lucro" em cada bolsa): parte do custo/preço cadastrados (foto da bolsa visível quando houver; sem cadastro, convite e nenhum número presumido). Campos editáveis de custo, preço, taxa %, frete/embalagem e desconto %; resultado em linguagem direta com a conta aberta: quanto sobra por pedido, margem %, preço mínimo para não perder e preço para a margem-alvo escolhida (20/30/40%), com a definição da conta visível na tela. Premissas guardadas como preferência deste aparelho (`mafe_v57_simulador`, viaja no backup 9; ao juntar dados de outro aparelho valem as daqui, como a meta da semana); simular não muda o cadastro.
- **Quanto posso investir em anúncio** (Resultados): custo máximo por pedido vindo de anúncio = sobra do simulador (acima disso, o pedido de anúncio come o lucro); lucro estimado real médio por pedido (regra da v5.5, antes de taxas/frete/anúncio) como teto bruto de referência; custo máximo por clique = lucro por pedido × taxa cliques→pedidos registrada, **só com amostra mínima de 30 cliques com pedidos registrados** — sem amostra, diz que falta dado, mostra quantos cliques há e o que registrar. Teto de conta para não perder, nunca promessa de venda.
- **Selo de preço saudável** no cadastro (lista de Produtos e formulário, mudando ao digitar): só custo + preço, rotulado "antes de taxas e frete". Limiares da margem simples `(preço − custo) ÷ preço`: **🔴 Prejuízo ≤ 0 · 🟡 Margem apertada > 0 e < 20% · 🟢 Margem boa ≥ 20%**. Sem custo ou sem preço: sem selo, convite curto.
- **Fórmulas exatas** (P = preço de venda, C = custo, F = frete/embalagem por pedido, d = desconto %, t = taxa %, m = margem-alvo %): desconto e taxa incidem **sobre o preço de venda** (`desconto = P × d/100`, `taxa = P × t/100`); preço que a cliente paga = `P − desconto`; **sobra por pedido** = `preço efetivo − taxa − C − F`; **margem** = `sobra ÷ preço efetivo`; **preço mínimo para não perder** = `(C + F) ÷ (1 − d/100 − t/100)`; **preço para a margem-alvo** = `(C + F) ÷ ((1 − d/100) × (1 − m/100) − t/100)` (denominador ≤ 0 = impossível com essas premissas, dito na tela). Exemplo conferido à mão e no smoke: C=40, P=100, t=10%, F=5, d=0 → sobra **R$ 45,00**, margem **45%**, equilíbrio **R$ 50,00**, preço para 30% **R$ 75,00**. Com desconto de 10%: sobra R$ 35,00, margem 38,9%, equilíbrio R$ 56,25, preço para 30% R$ 84,91.
- **Correção do defeito do calendário** (achado no teste de uso real da v5.6, 27/28): compromisso com data de gravação só-dia (`dataGravacao="2026-12-18"`, sexta) aparecia na quinta 17/12, porque `new Date("2026-12-18")` é meia-noite UTC = 17/12 21h em America/Sao_Paulo. Agora data só-dia (AAAA-MM-DD) é interpretada como **data local** em todos os lugares afetados: calendário/compromisso e lembretes (v5.6), meta da semana (v5.6), lembretes/Meus vídeos/relatório semanal (v5.3), registro rápido de métricas (v5.4), número mais recente e produto sem vídeo recente (v5.5) e idade do vídeo/janela de métricas na ficha, no CSV e nas próximas ações (v5). Datas com hora não mudam.

Testes reais em Chromium (perfis novos, dados fictícios, fuso America/Sao_Paulo): smoke **88/88** (14 verificações novas da v5.7: compromisso no dia exato 18/12, publicação só-dia na meta e no relatório, selo nos três estados + convite sem custo, simulador partindo do cadastro com premissas vazias, conta conferida à mão 45/45%/50/75, fórmula com desconto e limites do selo, sem custo sem número inventado, botão Simular mantendo premissas, anúncio sem amostra pedindo dado e com amostra 5% → teto por clique R$ 2,25 e lucro real R$ 60, premissas persistindo após reabrir, selo no formulário ao digitar, celular 390px e computador 1280px sem rolagem horizontal, avançado intacto), baterias internas 57/57 · 39/39 · 63/63, sintaxe 39+2, espelho 26×34 idêntico, zero erros de console, capturas celular 390px e computador 1280px conferidas visualmente. Limites: as premissas de taxa/frete são da pessoa (o Radar não conhece a taxa atual da plataforma); o teto por clique usa a taxa histórica registrada e não garante que clique vire venda; não testado em iPhone/Safari nem Android reais, nem leitor de tela.

### v5.6 — Pacote rotina da semana (16/12/2026)

A decisão vira rotina: a tela inicial ganha a **Rotina da semana**, abaixo da Decisão do dia, sem remover funções e sem mudar o formato de backup (continua **9**).

- **Calendário dos próximos 7 dias**: hoje destacado, dias em português e datas no fuso local. Por dia: **compromissos** (vídeo planejado com data de gravação marcada na ficha, ou planejado sem data aparecendo em hoje), **lembretes** de métricas (24h/48h/7 dias dos publicados, vencidos em hoje) e **sugestões** derivadas da Decisão do dia (gravar hoje; variação do que vende em 2 dias) — cada item rotulado com o tipo e com botão para a ação (assistente pré-preenchido, registro rápido, ficha). Semana sem dados mostra o estado honesto com próximo passo, sem agenda inventada.
- **Meta simples da semana**: uma meta só (vídeos publicados ou pedidos registrados), guardada como preferência deste aparelho (`mafe_v56_meta`, viaja no backup; ao juntar dados de outro aparelho vale a meta daqui). Progresso real da semana corrente (segunda a domingo, fuso local) em linguagem direta ("3 de 5 pedidos registrados · faltam 2 até domingo"), barra acessível e estado de meta atingida sem exagero. Sem meta escolhida, convite curto. Pedidos contam só os registrados nas observações da semana; nenhum registro é dito como tal, nunca como zero.
- **Foto da bolsa no cadastro**: adicionar/trocar/remover no formulário do produto (câmera do celular via `accept="image/*"`), reduzida neste aparelho para miniatura JPEG de no máximo 320px e guardada no campo aditivo `foto` do produto. A foto vai junto no backup/transferência (formato 9); versões anteriores ignoram o campo e o preservam ao salvar o produto. Nunca é enviada para a rede. Aparece em Produtos, no assistente (passo Produto e publicar), em Meus vídeos, na Decisão do dia e no calendário.
- **Ajuda em cada tela**: botão "❓ Ajuda nesta tela" nas 5 áreas do modo simples, painel na própria página (sem `alert`) com o que fazer, um exemplo curto e o significado dos selos/termos (vereditos, Decisão do dia, amostra mínima). Fecha com botão, toque fora ou Esc, com foco gerenciado.
- **Frase da taxa no ranking** mais clara: "X% dos cliques **com pedidos registrados** viraram pedido" (cálculo igual ao da v5.5).
- Correção de comportamento: telas simples redesenham quando os dados mudam por fora (importar de outro aparelho, registrar métricas, salvar produto), sem precisar recarregar.
- Correções da auditoria da cópia no aplicativo (16/12/2026, mesmo dia): a foto importada de outro aparelho só é exibida se for miniatura embutida válida (`data:image/jpeg|png|webp;base64`, tamanho de miniatura) — URL externa, `javascript:`, `data:text/html`, SVG ou escape são ignorados na exibição, sem quebrar a tela; e a meta de pedidos e o relatório semanal contam, por vídeo, só a coleta mais recente (24h/48h/7 dias são fotos do acumulado, somar contaria o mesmo pedido duas vezes). Decisão do dia, veredito, lucro e ranking já usavam o registro mais recente.

Testes reais em Chromium (perfis novos, dados fictícios): smoke **74/74** (13 verificações novas da v5.6 + 3 das correções da auditoria: foto maliciosa/inválida ignorada com a válida aparecendo, meta contando 5 e não 7 com coletas de 24h/48h, relatório semanal sem somar coletas; verificações da v5.6: estado vazio honesto, ajuda abrindo/fechando com foco e Esc, calendário com 7 datas certas e itens rotulados, meta com progresso conferido e atingida, frase da taxa, ajuda nas 5 áreas, foto adicionada/reduzida/salva/persistindo e aparecendo nas telas, backup 9 levando a foto e transferência trazendo a foto em outro perfil no celular 390px), baterias internas 57/57 · 39/39 · 63/63, sintaxe 38+2, espelho 26×34 idêntico, zero erros de console, capturas celular 390px e computador 1280px conferidas visualmente. Limites: foto é miniatura (não substitui a foto original do anúncio); sugestões do calendário ocupam dias fixos (hoje e +2 dias) como ideia, não compromisso; não testado em iPhone/Safari nem Android reais, nem leitor de tela.

### v5.5 — Pacote de decisões (16/12/2026)

O Radar passa a responder em vez de só mostrar números, sempre derivado dos dados já existentes (fichas, observações de métricas, produtos e comentários), sem campo novo e sem mudar o backup (continua **9**). Princípio: **honestidade estatística** — com poucos dados, o sistema diz "cedo para saber"; pedidos não registrados nunca são tratados como zero. Números usados são sempre os mais recentes de cada campo.

- **Decisão do dia** (topo da tela inicial, modo simples): **Gravar hoje** (dúvida de cliente mais pedida ainda sem vídeo-resposta; na falta, produto cadastrado sem vídeo nos últimos 14 dias), **Repetir o que vende** (vídeo com mais pedidos registrados, com lucro estimado quando dá para calcular) e **Parar de insistir** (vídeo fraco; ou, com 30+ cliques e pedidos nunca registrados, o pedido honesto de registrar os pedidos para decidir). Cada cartão traz o motivo em uma frase e um botão que abre o assistente pré-preenchido (produto/objetivo/abertura), sem sobrescrever rascunho em andamento sem confirmação. Sem dados, mostra o estado inicial honesto em vez de recomendação inventada.
- **Veredito em cada vídeo** (Meus vídeos): **🟢 Vendendo** (1+ pedidos registrados), **🔵 Promissor** (10+ cliques, sem pedido ou pedidos não registrados), **🔴 Fraco** (pedidos registrados como 0 e 30+ cliques ou 3.000+ visualizações) e **⚪ Cedo para saber** (todo o resto, inclusive sem números). Sempre com o motivo em português simples. Vídeo não publicado não ganha veredito de desempenho.
- **O que está funcionando** (Resultados): ranking de aberturas (tipo reconhecido pelas palavras do gancho registrado: preço/oferta, o que cabe/espaço, pergunta direta, problema/dor, curiosidade, outra) e de objetivos, mostrando tamanho da amostra (vídeos com números, visualizações, cliques, pedidos). Um grupo só é destacado como "melhor até aqui" com **2+ vídeos com números e 1.000+ visualizações somadas**; abaixo disso aparece "ainda sem dados suficientes para comparar". Taxas só com numerador e denominador existentes (taxa de pedidos usa só os cliques dos vídeos com pedidos registrados).
- **Lucro estimado por vídeo** (Meus vídeos e cartão Repetir): só com **custo cadastrado** no produto e pedidos registrados — receita registrada (ou pedidos × preço confirmado) menos pedidos × custo, rotulado como estimativa **antes de taxas da plataforma, frete e anúncio**; custo pendente de confirmação é avisado. Sem custo, aparece o convite para cadastrar, sem número inventado.

Testes reais em Chromium (perfis novos, dados fictícios): smoke **58/58** (14 verificações novas da v5.5: estado sem dados, os três cartões da Decisão do dia, botão pré-preenchendo o assistente, os quatro vereditos, pedidos não registrados nunca zero, lucro com e sem custo, vídeo planejado sem veredito, ranking com e sem amostra), baterias internas 57/57 · 39/39 · 63/63, zero erros de console, capturas celular 390px e computador 1280px conferidas visualmente. Limites: limiares são regras simples e fixas (não é estatística avançada); o tipo de abertura é reconhecido por palavras-chave do gancho; não testado em iPhone/Safari nem Android reais, nem leitor de tela.

### v5.4 — Celular + computador (16/12/2026)

Pacote para usar o Radar no celular e no computador, **sem conta** (decisão do Rafael: os dados ficam em cada aparelho). Tudo no modo simples, sem remover funções e sem mudar o formato de backup (continua **9**):

- **Passar para outro aparelho** (cartão na tela inicial): “Enviar daqui” gera o arquivo de backup existente (formato 9) com a instrução de mandar o arquivo para o outro aparelho (WhatsApp, e-mail ou cabo); “Receber aqui” lê o arquivo, mostra **antes** um resumo conferível (data, formato, contagens por tipo e quantos registros há neste aparelho) e só continua após a confirmação na tela, abrindo o fluxo existente de **Mesclar** (recomendado) ou **Substituir** com cópia de segurança. Arquivo inválido ou alterado (integridade SHA-256) é recusado em português simples, sem tocar nos dados.
- **Cabeçalho enxuto no celular** (modo simples): título, zoom (−/+), tema (só o ícone, nome completo no `aria-label`) e alternador Simples/Avançado em **uma linha**, alvos de toque ≥ 40px. No computador continua confortável, com o valor do zoom e o nome do tema.
- **Atalhos de teclado no computador** (modo simples, fora de campos de texto, sem modificadores): `1`–`5` trocam de área (Início, Criar vídeo, Meus vídeos, Resultados, Produtos) e `/` foca a busca. Dica discreta só em telas largas (≥ 1024px).
- **Registrar métricas rápido**: do lembrete vencido (tela inicial e Meus vídeos), formulário curto na própria página (visualizações, cliques no produto, pedidos e receita opcional) salvando observação na ficha única com data/hora e janela (24 h/48 h/7 dias), cumprindo aquele lembrete. Campo vazio fica vazio, nunca vira zero; sem `alert`/`confirm`/`prompt` novos.
- **Legenda e hashtags no assistente**: no passo Publicar, legenda editável com palavra-chave na primeira linha (≤ 150 caracteres), frase só com atributos confirmados (preço fica fora, porque muda), chamada para o carrinho e 3 hashtags específicas (produto/modelo/categoria/uso, sem `#viral`/`#fyp`). Botão copiar com retorno na página e fallback de selecionar o texto; legenda e hashtags são salvas nos campos existentes `planejamento.legenda`/`planejamento.hashtags` da ficha, sem mudar o backup.

Testes reais em Chromium (perfis novos, dados fictícios): sintaxe 36+2 blocos, espelho 26×34 idêntico, smoke **44/44** (inclui exportar → importar em outro perfil conferindo contagens, recusa de arquivo inválido e de arquivo alterado, cabeçalho celular 390px em uma linha, atalhos 1–5 e `/` inativos ao digitar, métricas rápidas sem virar zero, legenda gerada/copiada/salva), baterias internas 57/57 · 39/39 · 63/63, zero erros de console. Limites: não testado em iPhone/Safari nem Android reais, nem leitor de tela; a transferência continua manual (arquivo), sem sincronização automática — é o desenho “sem conta”.

### v5.3 — Assistente de criar vídeo, lembretes e relatório semanal (Fase 2, 16/12/2026)

Assistente “Criar vídeo passo a passo” (7 passos, rascunho salvo automaticamente, sugestões só com atributos confirmados, chamada final aprovada), salvando na ficha única; Meus vídeos com lembretes de métricas de 24 h/48 h/7 dias; Relatório da semana em Resultados só com números registrados. Smoke 30/30 na época; uso real simulado no celular 15/15.

### v5.2 — Modo simples e tela inicial (Fase 1), sobre a v5.1 — Celular, proteção dos dados e testes automatizados (16/12/2026)

Resumo: título e versão do painel corrigidos (dizia v4, era v5); campos com fonte de 16px no celular (fim do zoom automático do iPhone ao tocar num campo); cabeçalho compacto e áreas/ações em linha rolável; removido o botão “Menu” flutuante duplicado que cobria o conteúdo; menu **Dados** como folha inferior no celular; pedido de armazenamento persistente ao navegador com cartão de situação na seção Memória; um único link “pular para o conteúdo”; links externos com `noopener noreferrer`; instalável como aplicativo e offline quando hospedado com HTTPS (`manifest.webmanifest` + `sw.js` + ícones), sem mudar o uso como arquivo único; restaurados `dados/videos.json`, `ferramentas/verificar-videos.js` e os testes automatizados (`ferramentas/testes/`, `package.json`, workflow do GitHub). Formato de backup continua o 9; nenhuma função foi removida. Testes reais em navegador: sintaxe 33+2 blocos, espelho 26×34 idêntico, smoke 30/30, baterias internas 57/57 · 39/39 · 63/63, offline via service worker conferido. Detalhes em `RELATORIO.md` e `TESTES.md`.

### v5.0 — Memória, Aprendizado e Entrega Independente (02/11/2026)

Resumo: backup v9 com integridade e mesclagem sem sobrescrita entre computadores; versões e cópias de segurança; restauração atômica; correção da data de coleta; fim dos limites silenciosos; ficha única do vídeo com janelas 24 h/48 h/7 d/30 d; rankings por taxa auditáveis; importação de análise JSON (protocolo de análise) com edição versionada; produtos com atributos confirmados, mapa de objeções e próxima melhor gravação; importação CSV; motor de aprendizado local com ciclos; Modo guiado. Detalhes em `RELATORIO.md`, `AUDITORIA.md` e `PROGRESSO.md`.

### v4.2 — Didática e Validação (29/10/2026)

Correções
- Zoom: navegador novo abria em 70% (lia "vazio" como 0). Agora abre em 100%.
- Nota do Vídeo: vídeo em silêncio aparecia como "voz alta demais". Agora diz "Não detectei voz".
- Nota do Vídeo: vídeo sem trilha de áudio levava 0 em 3,5 pontos. Agora vira **nota parcial** reescalada, com aviso (campo não medido não vira zero).
- Nota do Vídeo: nota arredondada antes da faixa (8,46 não aparece como "8,5 ajustar"); casas decimais em português.
- Nota do Vídeo: vídeo que não abre (HEVC/H.265) agora tem mensagem com causa e solução; espera máxima de 20 s; libera o arquivo da memória sem erro no console.
- Simulador de Roteiro começava em 10,0 com tudo marcado. Agora começa em 0,0 e pede para marcar.
- Português: "não cabe" → "não cabem"; "até ao fim" → "até o fim"; decimais "1.5s" → "1,5 s"; frase da calibração reescrita.
- Ganchos com nomes diferentes entre módulos: agora todos se referem aos 6 tipos (Status = Desejo; Dor/Espaço = Dor).
- Meta de conclusão 25% × 30%: o painel usa 25% como mínimo e explica que o curso fala em 25–30%.
- Resultado Financeiro: o "ROAS líquido de equilíbrio" na verdade é sobre o faturamento bruto. Rótulo corrigido (a conta não mudou).
- Centro V4: o teste "Referências bloqueadas" falhava por usar o seletor errado. Agora 39/39.
- Mensagens de erro reescritas: dizem o que aconteceu e como corrigir.

Novas funções
- **📖 Guia passo a passo** (botão no topo e no menu): progresso nos 7 passos (3 detectados sozinhos) e o manual completo dentro do painel. Motivo: dar um caminho único para quem nunca usou.
- **📖 Como usar esta seção** em todas as 57 seções, recolhido, com atalho "Ir para…" a próxima etapa. Aproveita os quadros antigos sem duplicar. Motivo: cada tela explica a si mesma.
- **ID do vídeo** liga roteiro → nota → calibração. Motivo: saber qual resultado é de qual roteiro.
- Roteiro: palavra-chave própria, ganchos A/B/C com o tipo, legenda com gancho + palavra-chave + CTA (sem cortar no meio), hashtags por tipo de bolsa, linha de SEO, **⬇️ Baixar roteiro (.txt)** e atalho para a Nota. Motivo: cumprir as regras do caderno sem retrabalho.
- Conferidor de **legenda** (1ª linha ≤ 150, palavra-chave, CTA no fim). Motivo: a regra existia só em texto.
- Hashtags: aviso de falta da hashtag de plataforma e de conjunto repetido (**🔖 Guardar como usadas neste vídeo**). Motivo: "varie entre vídeos".
- Metas: cabeçalho das colunas, exemplos e metas salvas (entram no backup). Motivo: metas editáveis se perdiam ao recarregar.
- Calibração: mostra o ID, aceita nota parcial, remove registro com confirmação e explica correlação negativa. Motivo: corrigir testes errados sem apagar tudo.
- **🔎 Busca no menu** (sem acento). Motivo: 58 links são muitos para rolar.
- Exemplos (placeholder) nos campos importantes e telas vazias com o próximo passo.

### v4.1
- Roteiro por foto e objetivo, nota do vídeo (áudio e gravação), 6 tipos de gancho, cadastro de produto, metas e rotina. Tudo roda no navegador, sem enviar arquivos.
