# Radar Criativo Mafê v8.0.4 — pesquisa e criação de vídeos

## Escopo

Esta entrega concentra melhorias em **Vídeos campeões**, **Analisar meu vídeo** e **Criar vídeo**. Os dados já salvos e as regras de decisão de compra não foram migrados nem reescritos. O fluxo de autorização existente foi preservado e recebeu uma confirmação por arquivo na análise.

## O que mudou

1. **Ranking escolhido por objetivo.** Há uma seleção explícita para visualizações, curtidas, compartilhamentos, salvamentos, comentários e vendas/conversão. A meta de vendas ordena por pedidos atribuídos, não por visualizações. Quando não há pedidos com origem Shop Analytics declarada, o ranking informa que não existe benchmark de conversão e não substitui esse dado por popularidade.
2. **Mais métricas por vídeo.** O importador reconhece impressões e cliques de produto, CTR, pedidos atribuídos, taxa de conversão, GMV, tempo médio assistido e taxa de conclusão. Os seis números mais úteis ficam visíveis no cartão; as métricas de produto e retenção ficam em “Ver detalhes e métricas avançadas”. Valores continuam acompanhados da origem.
3. **Pesquisa contextualizada.** Cada pedido de pesquisa recebe ID. Os registros guardam o ID e o horário de importação; o ranking abre o lote mais recente e permite ver todos os lotes. “Analisar meu vídeo” compara com até cinco registros do lote atual e escreve qual lote, objetivo, origem e janela usou.
4. **Pesquisa com conta pessoal.** O pedido ao Muse deixa claro que a conta criada para pesquisa pode ser usada apenas em navegação manual pelo usuário. O Radar não faz login, não automatiza a conta e não pede senha, token, cookie ou código. Não tenta contornar verificações.
5. **Criação mais rápida e orientada à meta.** A tela permite carregar um produto já cadastrado e preencher nome, cor, material e capacidade apenas quando os atributos estão confirmados. Ela seleciona uma referência do lote atual pelo objetivo. O padrão passa a ser um roteiro para gravação real com a voz dela; a concordância específica continua necessária. O briefing pede um roteiro curto de 15–25 segundos, com 4–6 cenas, três ganchos alternativos e uma CTA única alinhada ao objetivo.
6. **Consentimento da esposa.** Para análise, o usuário precisa confirmar que ela autorizou aquele arquivo antes do envio ao endpoint. A seleção de outro vídeo limpa a confirmação; a confirmação não é armazenada. O endpoint ainda exige a confirmação separada que apresenta o destino. O briefing copiado também avisa para não anexar o vídeo quando a autorização não foi confirmada.
7. **Originalidade.** Os pedidos não sugerem trocar somente modelo, produto ou palavras para escapar de detecção. Pedem um conceito, sequência e falas materialmente originais.

## Limite da integração TikTok Shop

Uma conta pessoal criada para pesquisa não concede acesso a vendas atribuídas, pedidos, GMV nem a métricas privadas do Seller Center. Nesta entrega, a pesquisa é manual e os dados entram por importação. O selo “relatório TikTok Shop Analytics declarado” informa a origem digitada, mas o Radar local não valida assinatura, token, escopo ou autenticidade do arquivo.

A consulta direta exige um app de parceiro/vendedor aprovado, permissão oficial e um backend que proteja credenciais e assine as chamadas. A API oficial de detalhe lista métricas de desempenho e venda atribuída: [Get Shop Video Performance Details](https://partner.tiktokshop.com/docv2/page/get-shop-videos-performance-details-202609). Veja também o [changelog de Seller Analytics](https://partner.tiktokshop.com/docv2/page/6az7iwe9). Estatísticas de conteúdo de afiliados são escopadas a campanhas e permissões próprias, conforme [Affiliate Campaign Creator Product Content Statistics](https://partner.tiktokshop.com/docv2/page/get-affiliate-campaign-creator-product-content-statistics-202501).

## Verificações

- Regressões existentes: **19/19**.
- Contratos profissionais existentes: **31/31**.
- Novos contratos de vídeo: **19/19**.
- Build check: fonte profissional e HTML sincronizados.
- Catálogo: **26 vídeos × 34 campos (884 valores)** conferidos.
- Sintaxe do HTML: **61 scripts JavaScript e 2 blocos JSON** compilados após as mudanças.
- Correção do relato de clique: “Copiar o pedido” agora chama o redesenho público; a navegação das abas e dos passos trata o clique na captura do painel. Os contratos estáticos cobrem esses caminhos.

**Navegador e capturas:** não foram executados nesta sessão. A execução Playwright/Chromium local não está disponível neste ambiente; a suíte de interface segue ligada ao workflow do GitHub para uma execução permitida. Portanto, não considero os cliques, a aparência em aparelho ou os screenshots homologados ainda.

Nada foi enviado ou publicado no GitHub. A integração oficial e a validação em navegador permanecem pendentes.
