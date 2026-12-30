# Radar Criativo Mafê v8.0.2 — relatório de implementação

## Objetivo

Evolução incremental da v8.0.1. As cinco áreas principais e a Gestão profissional existente foram mantidas. As capacidades novas aparecem numa aba interna **Plano & qualidade**; não foi criada uma nova área principal e não foi introduzido servidor, conta ou sincronização.

## As 12 melhorias implementadas

1. **Esteira de decisão:** lista sete dependências por produto e indica a próxima pendência. O motor de compra original continua soberano.
2. **Dossiê:** exporta relatório HTML imprimível com evidências, ficha, amostra, fornecedor, pesquisa, financeiro e plano de lote; pode ser salvo como PDF pelo navegador.
3. **Cenários financeiros:** simula pessimista, realista e otimista a partir do último financeiro REAL completo. As variações não sobrescrevem o real nem autorizam compra.
4. **Controle de amostra/fornecedor:** adiciona ficha técnica confirmada, três fotos comprimidas no aparelho, prazo, nota, checklist, registro de correção/reinspeção e comparação de medidas/peso com a ficha. A homologação precisa coincidir com o fornecedor da amostra.
5. **Inteligência competitiva:** apresenta data da coleta, coletas antigas, registros sem data e datas futuras. Não existe consulta automática ao TikTok.
6. **Comparador A/B/C/D:** separa visualizações, retenção, tempo assistido, engajamento, cliques, pedidos e receita própria atribuída.
7. **Ficha técnica mestre nos prompts:** pedidos dos formatos A–D recebem características confirmadas quando existe correspondência única; caso contrário, recebem advertência para não inventar.
8. **Planejador de conteúdo:** calendário com data, objetivo, formato, gancho, promessa, CTA, status e métricas posteriores à publicação.
9. **Recuperação de dados:** prévia de diferenças de contagens de todas as coleções; coleções ausentes no ponto são esvaziadas; impressão SHA-256 pelo mecanismo JS do núcleo quando disponível; cópia automática do estado atual antes de restaurar.
10. **Central de qualidade:** verificações locais dos módulos, dados, regras de demanda, amostra, finanças e dimensões de toque.
11. **Ergonomia/acessibilidade:** modo opcional de alcance, campos e ações novos com mínimo de 56 px, foco visível e redução de movimento.
12. **Painel executivo:** KPIs da esteira mostram produtos acompanhados, prontos para revisão humana e com pendências, sem confundir projeção com resultado real.

## Proteções preservadas

- Campo vazio continua diferente de zero.
- Popularidade de terceiros não é venda da Mafê.
- Pesquisa, fornecedor homologado, amostra completa, financeiro REAL e plano de lote continuam sendo gates separados.
- Não há envio automático de foto ou dados a uma IA externa.
- Consentimento, autorização de envio, rotulagem de IA, fidelidade do produto e proibição de voz clonada em live permanecem nas regras da Função 2.
- O sistema permanece local/offline.

## Validação técnica incluída no pacote

- Teste de sintaxe para todos os scripts embutidos e JSON.
- Verificação do espelho `dados/videos.json`.
- 19 regressões de segurança/UX herdadas da v8.0.1, atualizadas para v8.0.2.
- Bateria adicional da camada profissional, incluindo sincronização do JS de manutenção com o script inline.
- Central de qualidade executável dentro da interface.

## Limites e pendências de homologação

A bateria estática não prova que todos os formulários funcionam em todos os navegadores. É necessário executar o smoke Playwright em desktop/celular, validar iPhone/Safari e Android reais e realizar o ciclo real de cadastro, foto, amostra, fornecedor, finanças e restauração com dados da Mafê. O simulador depende da qualidade do cenário REAL alimentado pela pessoa. O dossiê exporta HTML e usa a impressão do navegador para gerar PDF; não há biblioteca de PDF embarcada. A Central de qualidade é uma verificação local, não substitui auditoria profissional.

**Sem nota 10 autodeclarada:** a v8.0.2 amplia a cobertura e os controles, mas nota máxima só deve ser atribuída depois da homologação em dispositivos reais e do uso com a primeira bolsa verdadeira.


## Verificação adicional em navegador (30/12/2026)

Além dos testes estáticos, a aplicação foi carregada e exercitada em Chromium headless, com a interface apresentada por `page.set_content` e armazenamento local isolado em memória para não contaminar dados reais. O ambiente bloqueou navegação para `file://` e para servidor HTTP local; portanto, esse teste confirma execução de interface e scripts, mas **não** homologa persistência real em disco ou abertura por duplo clique no aparelho do usuário.

- As cinco áreas principais foram abertas em viewport de 390 × 844 px. Não houve rolagem horizontal: a largura de rolagem permaneceu em 390 px. Alturas de conteúdo observadas: Hoje 1.684 px; Produtos 1.726 px; Vídeos 1.707 px; Dinheiro 1.634 px; Mais 2.309 px.
- A alternância Dia a dia/Completo foi acionada e refletida pela interface.
- A Gestão profissional → Plano & qualidade foi aberta; os formulários da ficha técnica e do planejamento estavam presentes.
- A Central de qualidade exibiu 14/14 verificações aprovadas.
- No viewport desktop de 1280 × 900 px, o painel interno não apresentou rolagem horizontal.
- O fluxo de recuperação foi exercitado: criação de ponto, inclusão posterior de uma coleção fictícia, prévia mostrando a diferença, restauração, remoção da coleção ausente no ponto e criação automática da cópia anterior.
- Não foram observados erros de JavaScript nesses fluxos.

## Validações ainda pendentes

O teste de navegador automatizado do projeto (`smoke.js`, baseado em `playwright-core`) não foi executado pelo runner Node porque essa dependência não está instalada neste ambiente. O exercício manual/automatizado acima foi feito com Playwright Python e Chromium fornecido pelo ambiente, não substitui o smoke de manutenção. Também permanecem pendentes Safari/iPhone, Android físico, leitor de tela, persistência local real, instalação/atualização PWA e o ciclo completo com fotos e dados comerciais verdadeiros.
