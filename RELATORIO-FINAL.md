# Relatório final de certificação — Radar Criativo Mafê v8.3.0

**Data da auditoria:** 31/12/2026  
**Pacote avaliado:** `radar-mafe-v8.3.0.zip`  
**Entrega:** v8.3.0 com hotfix de manutenção e documentação. O número funcional continua 8.3.0 para manter compatibilidade; o cache offline foi renovado.

## 1. Conclusão executiva

O Radar é utilizável nos fluxos principais que consegui executar: navegação pelas cinco áreas, dois modos, cadastro e importação de produto por CSV, pesquisa/importação de vídeos, análise, criação de variação original, validações de compra, exportação de backup formato 9 e prévia de restauração. Nos testes realizados, não encontrei uma forma de aprovar compra ignorando os principais bloqueios de evidência, amostra, fornecedor e cenário financeiro. Também não encontrei conversão automática de campo vazio em zero.

**Não certifico o sistema como “perfeito” nem atribuo nota 10.** Não existe dado de venda real da Mafê para validar se os roteiros geram pedidos; o teste completo de estresse do navegador não terminou; os aparelhos físicos, Safari/iPhone, leitor de tela e os serviços externos não foram homologados. O sistema continua com um HTML grande (aprox. 2,25 MB) e abertura relativamente demorada no Chromium de teste.

A entrega corrige três problemas de manutenção/empacotamento sem alterar o motor de decisão: caminhos quebrados do build, divergência entre fonte e trecho incorporado e pedido desnecessário de favicon inexistente. Não alterei nem apaguei dados de usuário e não afrouxei nenhuma trava de compra, consentimento ou envio.

## 2. Nota antes e depois

As notas são uma avaliação técnica desta auditoria, não um selo externo nem uma medição de vendas. A nota depois reflete a confiabilidade observada e os reparos de manutenção; não significa que os roteiros já provaram conversão.

| Área | Antes | Depois | Motivo principal |
|---|---:|---:|---|
| Funcionamento | 8,3 | 8,8 | Build corrigido; navegação e fluxos centrais exercitados; suíte completa ainda não terminou. |
| Usabilidade no celular | 8,8 | 9,0 | 390×844 sem rolagem horizontal; principais alvos medidos com 56 px ou mais; conteúdo das cinco áreas abaixo de 2,4 telas nos detalhes fechados. |
| Desempenho | 6,4 | 6,4 | O hotfix não reduziu o peso do HTML. Abertura medida em 2,54 s no desktop e 3,25 s no viewport móvel em um único ensaio. |
| Segurança da decisão | 9,2 | 9,2 | As travas existentes se comportaram corretamente; nenhuma regra de segurança foi relaxada. |
| Criação de vídeos | 8,7 | 9,0 | Buscar, análise e variação original tiveram seus fluxos principais exercitados; falta validação com vídeos e resultados reais da Mafê. |
| **Nota geral** | **8,3** | **8,5** | Média simples das cinco áreas, arredondada para uma casa decimal. |

O aumento da nota geral não veio de uma reformulação visual ou de novas promessas de conversão. Veio da correção do processo de manutenção e da execução de mais testes reais de interface. Desempenho e segurança da decisão permanecem com a mesma nota porque o hotfix não alterou esses motores.

## 3. O que foi testado e evidências

### 3.1 Funcionamento e navegação

- Abri o HTML localmente no Chromium em viewports de **390×844** e **1280×900**.
- Naveguei por **Hoje, Produtos, Vídeos, Dinheiro e Mais** e alternei **Dia a dia** e **Completo**. As áreas e os modos responderam.
- Em uma tela Hoje com dados de exemplo, a ação do dia e quatro dos cinco produtos de teste ficaram visíveis sem rolar. Isso atende ao mínimo pedido de três produtos; o resultado depende da quantidade e do conteúdo real cadastrados.
- Medi o conteúdo com os detalhes fechados em 390×844: Hoje 1,62 tela; Produtos 1,69; Vídeos 1,67; Dinheiro 1,58; Mais 2,37. Todas ficaram abaixo do limite de cinco telas. Não houve rolagem horizontal nessa navegação.
- O título “Mafê Bolsas” coube em uma linha no viewport móvel testado.
- Não fiz inventário/click de literalmente todos os controles do sistema; há áreas extensas e centenas de ações. Os fluxos abaixo cobrem os caminhos prioritários e os testes automatizados existentes.

### 3.2 Produtos, importação e recuperação

- Cadastrei um produto de exemplo deixando preço e custo vazios. O armazenamento manteve os dois valores como `null`, não como zero.
- Executei **Registrar rápido** com uma linha fictícia: conferi a prévia, apliquei uma bolsa e usei **Desfazer**. O registro apareceu e depois foi retirado corretamente. Nenhum erro de JavaScript foi registrado nessa jornada.
- O fluxo de CSV de produtos foi testado. A importação de bolsas é CSV/tabela colada; **não é importação XLSX direta**. Para planilha de produtos no Excel, salvar como CSV antes de importar.
- O importador de referências de vídeos foi testado com prévia CSV e XLSX. No cenário ensaiado: linhas válidas, duplicada e inválida foram identificadas; só válidas foram aplicadas; o desfazer funcionou; células vazias continuaram não informadas.
- Testei arquivar e restaurar um candidato fictício. O item voltou e o registro original foi preservado; não houve exclusão irreversível.
- Baixei um backup real de teste pelo botão do sistema. O arquivo foi lido como **formato 9**, com 109.550 bytes no ensaio registrado. A prévia mostrou conferência de integridade SHA-256 e resumo dos registros. Cancelei a restauração e confirmei que o conjunto local não mudou.
- A prévia e o cancelamento foram testados sem alterar o perfil de origem. Também executei a mesclagem real em dois perfis descartáveis: exportei um backup formato 9 com um produto fictício, importei no segundo perfil inicialmente vazio, conferi a integridade, mesclei e confirmei que o registro reapareceu após a recarga. Nenhum dado real foi usado. Não executei substituição total de dados, que é uma operação destrutiva e não era necessária para validar a mesclagem recomendada.

### 3.3 Vídeos campeões e criação

- Testei a busca e o modelo de importação de vídeos, a prévia e a aplicação de linhas válidas. O sistema separou visualizações e estimativas de venda.
- Testei a importação de uma análise e a leitura dos campos de resultado. Os ensaios de análise não provam que o vídeo vai vender.
- **Variação original anti-plágio:** a suíte específica terminou com **16/16 verificações aprovadas**. Ela verificou referência associada ao roteiro, troca de apresentadora/cenário/produto, exigência de cenário novo, falas/texto/legenda novos, concordância, revalidação após mudança de dados, formatos a–d, prévia para formatos que exigem, autorização do destino, rótulos de IA e pacotes HeyGen/Kling/CapCut. A suíte não envia arquivos a esses serviços nem gera vídeo real.
- Os três fluxos de Vídeos campeões foram exercitados em viewport móvel e desktop. Não foi comprovada conversão comercial, pois a Mafê ainda não tem vendas.

### 3.4 Segurança de decisão e privacidade

| Tentativa de contornar a regra | Resultado observado |
|---|---|
| Aprovar lote sem pesquisa atual | Bloqueado por falta de evidência atual. |
| Aprovar com checklist simples, mas sem amostra física completa | Bloqueado: exige evidência da amostra, três fotos reais, medidas e conferência profissional além das marcações básicas. |
| Avançar sem fornecedor homologado | Bloqueado quando não há fornecedor homologado para o fornecedor indicado. |
| Usar cenário financeiro parcial como cenário real completo | As ausências são informadas; ponto de equilíbrio não fica mensurável e não autoriza compra. |
| Deixar campo vazio virar zero | Não reproduzido: valor vazio permaneceu `null`/“não informado”; zero explícito continuou sendo zero. |
| Tratar views/interações como venda | Não reproduzido: duas fontes públicas de exemplo com views deixaram `demandOk=false` e vendas máximas nulas. Views sustentam popularidade, não pedido. |
| Criar clone sem concordância registrada | Bloqueado nos testes da variação; mudanças relevantes invalidam as confirmações anteriores. |
| Preparar envio externo sem autorização de arquivo/destino | Bloqueado nos testes; a autorização precisa ser específica. Nenhum arquivo foi enviado a outra IA nesta auditoria. |

**Resultado:** não consegui burlar os gates testados. Isso não é prova matemática de que não exista outro caminho de contorno. A auditoria é local e não substitui revisão de código independente nem validação com dados e fornecedores reais.

### 3.5 Desempenho medido

Medi uma execução do HTML servido localmente em Chromium, sem limitação de rede configurada. O viewport móvel é emulação do navegador, não um telefone físico.

| Medida | Desktop 1280×900 | Viewport móvel 390×844 |
|---|---:|---:|
| Documento transferido | aprox. 2.251.808 bytes | aprox. 2.251.808 bytes |
| DOM interativo | 2,45 s | 3,12 s |
| DOM pronto | 2,48 s | 3,18 s |
| Evento load | 2,54 s | 3,25 s |
| Erros de console na jornada básica | 0 | 0 |
| Recursos externos solicitados na abertura medida | 0 | 0 |

O HTML principal tem aproximadamente **2,25 MB**. Na versão anterior a correção, uma execução desktop isolada mediu cerca de 3,77 s para load e solicitou `/favicon.ico`, que respondia 404. Depois da correção, o ícone passou a ser incorporado no HTML e o 404 desapareceu. As execuções não foram feitas em condições repetidas e controladas; por isso, **não declaro ganho de velocidade** com base nessa diferença. O que foi medido comprova apenas o tamanho e os tempos daquela execução.

Não medi travamentos de rolagem em aparelho físico, consumo de memória sustentado nem desempenho com milhares de produtos e vídeos reais.

### 3.6 Acessibilidade e ergonomia

- Nos fluxos prioritários testados, os principais botões/controles móveis tiveram alvo mínimo de 56 px. A suíte da variação original não encontrou alvo pequeno no conjunto verificado; a auditoria maior de toque foi parcial porque o navegador de teste encerrou uma sequência longa.
- Nas cinco áreas, não encontrei rolagem horizontal em 390 px. O conteúdo de cada área com detalhes fechados ficou abaixo de 2,4 telas.
- Nas cores principais de texto, fundo, cartões e botões, as razões de contraste calculadas ficaram acima de 4,5:1 nos pares examinados, tanto no tema claro quanto no escuro.
- Uma verificação heurística dos controles visíveis na tela Mais não encontrou controles sem nome acessível. O foco de teclado ficou visível, com contorno sólido de 3 px, após Tab.
- **Não foi feito teste com VoiceOver, TalkBack ou NVDA.** A verificação heurística não substitui leitor de tela. Também não fiz teste ergonômico com uma pessoa usando uma mão só; os 56 px e a posição dos controles ajudam, mas não certificam conforto individual.

## 4. Defeitos encontrados e correções

### Importantes

1. **Comandos de build apontavam para caminhos incorretos.** Em `build.js`, o diretório-raiz era calculado como a pasta acima do projeto e a fonte era procurada dentro de `ferramentas/`, embora os arquivos estivessem na raiz. `npm run build` e `npm run build:check` não tinham como operar corretamente nesse pacote. Corrigi os caminhos e os scripts no `package.json`. Evidência: `npm run build`, `npm run build:check` e nova verificação passaram.
2. **Fonte profissional separada desatualizada.** `v81-profissional-plus.js` estava divergente do trecho ativo incorporado no `index.html`. Não substituí o código ativo por uma cópia antiga. Extraí o trecho que já estava publicado, sincronizei a fonte separada e configurei a checagem de build para acusar divergência. Evidência: `npm run build:check` passou e o build ficou idempotente.
3. **Suíte de navegador não concluiu todas as jornadas longas neste ambiente.** Testes `v808` (alvos de toque), `v820` (auditoria cruzada) e parte dos fluxos desktop `v807`/`v79` encerraram com o contexto/navegador fechado durante sequências prolongadas. É uma limitação de execução/test harness ainda aberta, não uma falha funcional confirmada do usuário. Não marquei essas suítes como aprovadas.

### Menor

4. **Pedido de favicon inexistente.** O navegador tentava buscar `/favicon.ico`, gerando 404. Incorporei o favicon SVG no `index.html` e atualizei o identificador do cache em `sw.js` de `radar-mafe-v8.3.0-1` para `radar-mafe-v8.3.0-2`. Evidência: a abertura medida não registrou resposta 404 nem pedido externo de favicon.
5. **Documentação com instrução de caminho incorreto e cabeçalho antigo.** Atualizei `README.md`, `MANUAL.md` e `ABRIR-O-RADAR.md` para refletir a fonte na raiz, o cabeçalho v8.3.0, os caminhos reais de ícones e os comandos de publicação/manutenção.

**Críticos confirmados:** nenhum nos fluxos que foram testados. Isso não equivale a provar ausência de defeitos críticos em todas as áreas e em qualquer dispositivo.

## 5. Melhorias aplicadas nesta entrega

| Problema | O que mudou | Arquivos | Teste/evidência | Ganho observado |
|---|---|---|---|---|
| Build quebrado por caminho errado | Corrigi resolução da raiz e do arquivo-fonte; scripts de build usam o entrypoint real. | `build.js`, `package.json` | `npm run build`, `npm run build:check` | Build passa e a checagem é repetível. |
| Risco de build sobrescrever o HTML com fonte antiga | Sincronizei a fonte separada com o bloco que já estava em uso. | `v81-profissional-plus.js`, `index.html` | Comparação exata pelo `build:check`; build idempotente. | Evita publicar regressão por fonte divergente. |
| 404 automático de favicon | Ícone SVG inline e cache offline renovado. | `index.html`, `sw.js` | Abertura sem erro/404 medido. | Menos uma requisição/erro e cache atualizado na próxima abertura HTTPS. |
| Instruções desatualizadas | Corrigi os caminhos e expliquei como abrir/publicar/atualizar e a limitação XLSX de produtos. | `README.md`, `MANUAL.md`, `ABRIR-O-RADAR.md` | Revisão dos caminhos e comandos. | Menos risco de publicar arquivos incompletos ou usar comando errado. |
| Falta de consolidação da auditoria | Incluí este relatório com resultados e limites. | `RELATORIO-FINAL.md` | Conferência com resultados executados. | Registro reproduzível do que foi e não foi certificado. |

### Testes técnicos que passaram

- `npm run build` — passou.
- `npm run build:check` — passou após o build e novamente sem alterações.
- `npm run test:sem-navegador` — passou: 62 blocos JavaScript e 2 JSON válidos; espelho de 26 vídeos × 34 campos consistente (884 valores); regressões estáticas 19/19.
- `npm run test:v830` — 16/16 verificações da variação original.
- Fluxo isolado de Registrar rápido — prévia, aplicar e desfazer passaram sem erro de JavaScript.
- Navegação das cinco áreas e dois modos nos dois viewports — passou nas jornadas realizadas.

### Testes parciais ou bloqueados

- `npm test` não foi concluído integralmente neste ambiente. O ZIP não leva `node_modules`; a suíte completa depende de `playwright-core` e Chromium compatível. A instalação da dependência requerida não ficou disponível no ambiente. Testes específicos foram executados usando o Chromium já presente e perfil temporário, mas sequências longas ainda encerraram o navegador.
- `v807`, `v808`, `v79` e `v820`: resultados parciais; não contam como aprovação integral.
- `v78`, `v80` e parte de `v810`: os fluxos funcionais principais foram executados, mas verificações cruzadas de backup histórico pediram arquivos da v7.9.0/v8.0.8 que **não vieram no ZIP**. Não inventei resultado de migração desses arquivos ausentes.

## 6. O que não foi testado

1. iPhone/Safari físico, Android físico, instalação PWA e comportamento offline após publicação/atualização real pelo GitHub Pages.
2. Teste completo com VoiceOver, TalkBack e NVDA; auditoria WCAG tela a tela.
3. Uso real com uma mão só por uma pessoa, tempo de resposta tátil e conforto físico.
4. Todos os controles visíveis de todas as áreas e todos os caminhos alternativos. Foram testados os fluxos críticos e uma amostra de controles; não houve clique em 100% dos controles.
5. Importação XLSX direta de produtos — não é oferecida pelo fluxo de bolsas; use CSV. XLSX foi exercitado no importador de referências de vídeos.
6. Migração com backups originais antigos v7.9.0 e v8.0.8, que não estavam no pacote. A estrutura atual de backup formato 9 foi exportada e pré-visualizada.
7. Envio real de vídeo, voz ou foto a Muse, HeyGen, Kling, CapCut ou qualquer outro serviço; geração de vídeo por IA; compra de créditos; autenticação, publicação ou integração com TikTok Shop.
8. Venda real, pedidos atribuídos, receita, ROAS e conversão da Mafê. Sem essas observações, o Radar não pode aprender de forma confiável qual gancho vende mais.
9. Teste de estresse com milhares de produtos/vídeos, memória prolongada, rede móvel lenta ou aparelho básico.
10. Aplicação de substituição total em perfil de uso. A mesclagem formato 9 foi testada em perfil descartável e recuperou o registro fictício após recarga; não executei a operação destrutiva de substituir tudo.

## 7. O que eu manteria e o que não mudaria

- **Manteria o uso offline/local no dia a dia.** Não introduzi conta, servidor, banco externo ou sincronização. O dono já decidiu que os dados devem ficar no aparelho; mudar isso exige autorização expressa e análise de privacidade, custo e segurança.
- **Manteria o backup formato 9** e as rotinas de prévia, integridade, cópia anterior e desfazer. Não alterei schema nem removi coleções.
- **Manteria as travas de fornecedor, amostra, cenário financeiro, origem dos dados, concordância e autorização de envio.** Não converti popularidade em vendas e não autorizei upload automático.
- **Manteria as cinco áreas e os dois modos.** Os testes mostraram navegação dentro do limite de altura e sem overflow; não há evidência forte para reorganização estrutural que justifique o risco.
- **Manteria o HTML único.** Separar os arquivos internos pode melhorar manutenção, mas para a loja abrir offline com facilidade a versão única ainda é a opção mais simples. A fonte profissional separada continua como arquivo de manutenção e é incorporada pelo build.
- **Não adicionaria IA conectada, login ou autopublicação.** O fluxo atual permite copiar/exportar prompts com autorização; envio real depende de decisão, configuração e consentimento específico.

## 8. O que falta para nota 10: custo, risco e dependência

As faixas abaixo são estimativas de esforço de desenvolvimento, não orçamento comercial. Não há base para informar valor em reais sem contratar fornecedor, definir escopo e ambiente.

| Pendência | Depende de | Esforço/custo estimado | Risco ou condição |
|---|---|---|---|
| Reduzir o HTML de 2,25 MB e otimizar inicialização/listas grandes | Código | 3–7 dias de engenharia para diagnóstico, divisão interna segura, otimização e regressão; pode aumentar se a remoção de legado exigir reescrever módulos. | Mudança ampla pode quebrar funcionalidades; deve ser incremental, com comparação de backup e teste por área. Não incluí sem suíte completa estável. |
| XLSX direto no cadastro de bolsas | Código | 1–2 dias para parser, mapeamento, prévia, segurança e testes. | Adiciona complexidade/dependência; CSV é a alternativa atual sem instalação. |
| Estabilizar testes E2E longos e rodar a suíte completa no CI | Código/infra | 1–3 dias, além da configuração de CI e custo do runner. | Até isso passar, a certificação de regressão permanece parcial. |
| Auditoria acessível completa | Código + teste humano | 1–3 dias de correções após auditoria; teste com leitor de tela e pessoas usuárias é adicional. | Contraste dos tokens principais passou, mas não certifica todas as telas e componentes. |
| Validar qualidade da primeira bolsa | Uso real + fornecedor | Depende do preço da amostra, frete, impostos e prazo cotado pelo fornecedor; sem esses dados não é possível estimar em R$. | Nenhuma simulação substitui fotos, medidas e conferência física. Não comprar lote apenas com nota do sistema. |
| Descobrir quais vídeos convertem | Uso real + dados do TikTok Shop | Custo operacional de produzir/publicar os vídeos e tempo de coleta. Não existe custo fixo calculável sem frequência, produção e mídia. | Registrar postagens, janela, cliques, pedidos atribuídos, receita e custos. Views/likes não comprovam venda. Uma amostra pequena produz aprendizado provisório, não previsão. |
| Testar análise/geração nos serviços externos | Decisão do dono + contas/serviços + consentimento | Possíveis planos/créditos pagos pelos provedores; preço varia e não foi consultado nem contratado. | Não enviar arquivo real sem autorização da modelo para aquele arquivo e destino. Não compartilhar credenciais. |
| Teste em mais de um aparelho e navegador | Acesso a aparelhos reais | Depende dos aparelhos disponíveis; teste interno pode não ter custo de licença. | iOS/Safari e Android podem se comportar diferente do Chromium. |
| Sincronização entre aparelhos ou equipe | Decisão expressa do dono | **Não estimado nem iniciado.** Exigiria arquitetura, hospedagem, autenticação, proteção de dados, backups e suporte contínuo. | Amplia superfície de ataque, custo recorrente e risco de vazamento/conflito. Não é necessária para a entrega atual. |

## 9. Instruções rápidas de uso e publicação

- **Computador:** extraia o ZIP e abra `index.html` no Chrome ou Edge.
- **Celular:** Android pode abrir o arquivo extraído em navegador compatível; no iPhone, prefira publicar no GitHub Pages e testar no Safari físico. O iPhone ainda não está homologado.
- **Atualização:** faça backup no Radar antes. Substitua o conjunto de arquivos no repositório, mantendo nomes e estrutura. Preserve `index.html`, `sw.js`, `manifest.webmanifest`, `icon-192.png`, `icon-512.png` e `videos.json`. Depois abra a página publicada e confira Hoje, Produtos e Vídeos.
- **Manutenção:** `npm run build` incorpora `v81-profissional-plus.js`; `npm run build:check` verifica se fonte e HTML estão sincronizados; `npm run test:sem-navegador` executa os testes sem browser; `npm test` roda a suíte completa quando `playwright-core` e Chromium estão instalados.
- **Não apague os dados do navegador** para atualizar. O ZIP não deve substituir o armazenamento local. Guarde backups fora do aparelho.

## 10. Arquivos alterados nesta entrega

- `build.js`
- `package.json`
- `v81-profissional-plus.js`
- `index.html`
- `sw.js`
- `ferramentas/testes/v801-regressoes.js`
- `README.md`
- `MANUAL.md`
- `ABRIR-O-RADAR.md`
- `RELATORIO-FINAL.md` (novo)

**Resumo franco:** os principais fluxos são promissores e os bloqueios de decisão testados foram preservados. A entrega corrigiu manutenção e documentação e acrescentou evidência prática. O que impede a nota máxima não é falta de mais telas: é o peso do HTML, a suíte completa ainda instável neste ambiente, a homologação em aparelhos reais e, acima de tudo, a ausência de dados reais de vídeos e vendas da Mafê.
