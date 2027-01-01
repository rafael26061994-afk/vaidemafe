# Manual do Radar Criativo Mafê

**v8.7.5 — correção do toque em Criar vídeo original:** o toque
agora abre a tela de forma direta e reafirmada no **topo do passo
1**, mesmo no cartão do Muse/iPhone, sem depender de rolagem suave
nem da ordem de montagem da tela. Nenhuma regra mudou.

**v8.7.5 — Criar vídeo original no topo, ranking honesto e limite
visível:** tocar em **Criar vídeo original** (num campeão, num
resultado recente ou na aba Criar vídeo) abre o **topo do passo 1**
mostrando o **vídeo escolhido**, o aviso da **autorização dela** e o
botão **Continuar** na primeira tela, um passo por vez; os avisos
longos ficam em **Saiba mais** e a concordância dela continua sendo
registrada no **passo 5**, só para aquela criação — sem isso o pedido
fica bloqueado. No **ranking** e nos cartões da Pesquisa avançada,
posição (#1, #2…) só para quem tem o número usado na ordem; quem não
tem vai para o fim **sem posição**, nunca 1º sem número e nunca zero.
A tela da **Pesquisa avançada** mostra o **limite do dia da busca:
20 buscas novas por dia nesta rede e 60 no total** (repetir pesquisa
guardada por 24 horas não conta nem gasta crédito). Esse limite só
fica valendo **depois** de colar o código novo da busca no Cloudflare
e clicar em **Deploy** (instruções em `cloudflare/README.md`); sem
esse Deploy, o Radar não afirma que o limite já está ativo. Nenhuma
senha fica no Radar. As telas de Vídeos estão em linguagem de loja,
mantendo a origem de cada número.

**Vídeos compactos e busca protegida (v8.7.2):** em **Vídeos**, o
ranking e os resultados recentes mostram os **3 primeiros vídeos**
em cartões compactos, com **Ver mais** para abrir o resto; ordenar,
mostrar e baixar a planilha ficam recolhidos em **Ordenar, mostrar e
baixar planilha**, e as ferramentas secundárias em **Ferramentas de
Vídeos** (no computador já nascem abertas). O botão de cada campeão
agora se chama **Criar vídeo original**. A busca da Pesquisa avançada
ganhou proteção: só o Radar pode chamar, com limite de **20 buscas
novas por dia por rede e 60 no total** (repetir pesquisa guardada por
24 horas não conta nem gasta crédito) — é preciso colar o código novo
da busca no Cloudflare uma vez (instruções em `cloudflare/README.md`).
Textos técnicos viraram linguagem de loja, mantendo de onde veio cada
número: **(manual)** = você preencheu; **(busca pública)** = veio da
busca pública do Google (Serper.dev); **exibido no TikTok** = estava
na tela do TikTok; **estimativa de ferramenta** = chute calculado pela
ferramenta nomeada, nunca venda confirmada; **sem informação** =
ninguém informou, nunca zero.


Versão 8.7.5 · Manual único (2 a 4 páginas). O mesmo manual fica dentro do
sistema, em **Mais → Manual do Radar**. Os manuais antigos foram retirados
do pacote e de dentro do sistema: este é o único que vale.

O Radar ajuda a decidir qual bolsa comprar, quanto cobrar e qual vídeo
gravar, usando só os números que você registrou. Ele funciona sem
internet, num arquivo só, e os dados ficam **só neste aparelho, sem
conta**. Campo vazio aparece como **“não informado”** — nunca vira zero
e nunca vira chute.

O Radar ajuda a decidir qual bolsa comprar, quanto cobrar e qual vídeo gravar usando os números que você registra. O uso básico funciona sem internet; os dados ficam neste aparelho por padrão, sem conta. Análise de vídeo e sincronização são opcionais: antes de enviar, confira o destino e os dados indicados na tela. Campo vazio aparece como “não informado” — nunca vira zero nem chute.

## A tela Hoje

É a primeira tela. No topo, **Faça agora** mostra uma única ação, com o
produto e o motivo numa frase; o botão forte é só esse, e ele abre o
produto da ação destacado no topo da tela de destino. Abaixo ficam
**Produtos** (cada produto com a cor do estado: verde pode avançar,
amarelo ainda falta algo, vermelho não compensa — toque para abrir
exatamente aquele produto, destacado no topo da tela seguinte).
**Produto em avaliação** é todo modelo que o Radar está estudando
(pesquisa, candidato ou bolsa); **bolsa cadastrada** é só a que já
entrou no cadastro de bolsas — um cadastro só, sem duplicar: a bolsa
cadastrada também aparece em avaliação porque é o mesmo produto em
outra etapa. Se o Faça agora disser **“Não avançar”**, toque em
**“Entendi, arquivar”** para tirar o produto do Faça agora e da lista
principal sem apagar nada: dá para desfazer na hora e restaurar depois
em **Produtos arquivados** ou no motor de decisão, e a decisão fica
registrada no diário. Abaixo ficam **Dinheiro** (margem, ponto de equilíbrio e resultado dos
anúncios do produto indicado; o que falta vem nomeado, com botão para
informar) e **Confiança nesta decisão** (Baixa, Média ou Alta, e o que
falta para confiar mais). No fim, o **lembrete de backup** mostra a data
do último; se nunca fez, aparece **“Nenhum backup feito”** em destaque,
e se passou de 7 dias, **“Backup vencido”**. O botão de backup é
secundário, só de contorno, para não competir com o Faça agora.

## As cinco áreas

- **Hoje** — o que fazer agora e por quê.
- **Produtos** — bolsas, pesquisa de modelos, amostra, fornecedor e a
  trilha “Começando do zero” (8 passos até a primeira venda).
- **Vídeos** — criar vídeo passo a passo, seus vídeos, calendário de
  pautas e registro dos números (24 h, 48 h e 7 dias).
- **Dinheiro** — preço e lucro, contas com custos reais, lucro depois
  dos anúncios e relatório da semana.
- **Mais** — Curso Sabrina Nunes, backup e restauração, manual, ajuda
  “Como funciona” e as outras ferramentas.

Cada área abre uma por vez. O resumo vem primeiro; o restante fica em
**“Ver detalhes”**, fechado, e abre um de cada vez ao tocar.

## Os dois modos

No topo há só dois modos: **Dia a dia** (resumo, atalhos grandes e o
essencial) e **Completo** (as mesmas cinco áreas, com todos os detalhes,
fórmulas e critérios acessíveis). Trocar de modo não apaga nada.

## Registrar rápido

Em Produtos, Vídeos e Dinheiro, o atalho **Registrar rápido** faz **uma
pergunta por vez, só do que muda a decisão**: nota da amostra, custo
real, conferência do fornecedor, contas com custos reais e número de
vídeo vencido. O que já está registrado (produto, fornecedor, preço,
custo) aparece pronto — não precisa digitar de novo. Também dá para
**colar uma tabela ou abrir um CSV de bolsas**
(`bolsa;fornecedor;custo;preço;estoque`): você confere a prévia, o erro
de cada linha vem explicado, só as linhas boas entram, bolsa conhecida
é atualizada sem duplicar, campo vazio continua “não informado” e dá
para **desfazer** a importação.

## Pesquisa avançada (busca pública no TikTok Shop) (v8.7.2)

Use **🔍 Pesquisa avançada** ao lado de Novo Vídeo ou em Planejar/Vídeos.
A pesquisa é só no **TikTok Shop** (plataforma fixa, sem etapa de
escolha): escolha categoria, objetivo e período. O Radar envia os filtros ao
Worker `radar-mafe-search`, que consulta a busca pública pela Serper.dev
com a chave guardada como segredo `SERPER_API_KEY` no Cloudflare — a chave
não fica no Radar. No **TikTok Shop** o Worker faz **3 consultas separadas
(3 créditos)** — vídeos pelo Serper `/videos`, produtos/anúncios e
achadinhos da categoria pelo `/search`,
cada uma com até 10 resultados — e junta tudo nesta ordem, sem repetir
link (teto de 30). Se parte das 3 falhar, o aviso declara a falha
parcial real e mostra só o que retornou. Pesquisas antigas salvas de
outras plataformas continuam legíveis no histórico e no backup, sem
apagar dados. Os cards mostram o aviso de transparência, a origem
(Serper.dev/busca pública do Google), o link completo tocável e
copiável abaixo do título e somente números retornados pela
busca pública; métrica ausente é **não informado**, nunca zero. A posição é
sequencial na ordem juntada da busca pública, não ranking oficial de
vendas, e vendas privadas de
concorrentes não vêm desta busca. Sem retorno, o Radar avisa e não inventa
dados. Repetir a mesma categoria, objetivo e período em até **24 horas** usa o
resultado guardado neste aparelho, com selo de data/hora e **sem gastar
créditos**; **Forçar Nova Busca** atualiza na hora e gasta os 3 créditos.
Erro não fica guardado. **💾 Salvar na Memória do Radar** guarda a pesquisa no histórico
local e no backup formato 9. O código do Worker e as instruções de
configuração ficam na pasta `cloudflare/` — na v8.7.2 é preciso **colar
o Worker novo no Cloudflare e clicar em Deploy** para o objetivo
🎯 Todos os objetivos funcionar na busca real (o segredo continua o
mesmo; colar/deploy não gasta crédito).

**Números preenchidos por você (v8.7.2):** em cada card, **Adicionar métricas** (ou
**Editar métricas**) abre campos grandes para visualizações, curtidas,
salvamentos, compartilhamentos, comentários, vendas estimadas e preço
que você viu no anúncio. Aceita `80,5 mil`, `80.5K`, `80500` e preço
como `49,90`. Campo vazio continua **não informado**, nunca zero.
Número seu fica rotulado **(manual)**, número da busca pública fica **(busca pública)**;
a ordenação pelo objetivo considera os dois e declara o critério na
lista. Venda manual é **estimativa declarada, nunca venda confirmada**.
Dá para **limpar** os números manuais (volta para a busca pública ou para
“não informado”) e **desfazer** a última edição. Elas ficam guardadas
neste aparelho, no resultado guardado por 24 horas, no histórico da pesquisa e no
backup formato 9 (backups antigos continuam restaurando). Numa busca
nova, são reaplicadas só quando o **link é idêntico**, com aviso para
conferir se ainda valem.

**Modelo e especificação (v8.7.2):** cada card mostra **Modelo do
produto** e **Especificação** só quando declarados no título/trecho
retornados pela busca pública — rotulados **(declarado no título/trecho)** — ou
quando você preenche no mesmo formulário das métricas, rotulados
**(manual)**. Sem declaração, fica **não informado**, nunca chute. O
comparativo por tamanho lista os modelos declarados de cada tamanho.
Modelo/especificação manuais ficam no resultado guardado por 24 horas, no histórico,
no registro por link e no backup formato 9, e só reaplicam em busca
nova pelo **link idêntico**, com aviso. A planilha (modelo CSV,
importação CSV/XLSX e planilha dos vídeos salvos) ganhou as colunas
`modelo` e `especificacao` (a dos salvos também
`origem_modelo_especificacao`); célula vazia é **não informado**. O
Na v8.7.2 o código da busca mudou (proteção e limite diário):
**cole o `worker.js` novo no Cloudflare e clique em Deploy** uma vez,
seguindo `cloudflare/README.md`; a chave guardada continua a mesma e
colar/deploy não gasta crédito.

## Backup e restauração

Backup é a cópia de segurança dos seus dados num arquivo. Toque em
**Fazer backup agora** (na Hoje ou em Mais), confira se o arquivo chegou
aos downloads e guarde-o fora do aparelho. Faça pelo menos uma vez por
semana e sempre antes de trocar de celular ou computador. Para trazer
os dados de volta, em **Mais → Restaurar backup**, abra o arquivo: o
Radar mostra o resumo antes de aplicar e recusa arquivo alterado ou
inválido. Backups das versões anteriores restauram sem perda.

## Levar para outro aparelho: as opções, com custo e risco

Hoje vale a decisão: **só no aparelho, sem conta**. Nada de
sincronização automática está ligado. As opções são:

1. **Arquivo manual (o jeito atual).** Você faz o backup num aparelho e
   restaura no outro. Custo: zero. Risco: esquecer de fazer, perder o
   arquivo ou ficar com dados diferentes em cada aparelho.
2. **Sua nuvem própria.** Guardar o arquivo de backup na sua conta de
   nuvem (por exemplo, o Drive ou o iCloud que você já usa) e baixar no
   outro aparelho. Custo: o do seu plano, se passar do espaço grátis.
   Risco: quem tiver acesso à sua conta ou ao link vê o arquivo; continua
   manual — não junta os dados sozinho.
3. **Conta com sincronização (futuro, só se você decidir mudar).**
   Exigiria criar conta e um servidor guardando os dados. Custo:
   servidor e manutenção todo mês. Risco: senha, privacidade e conflito
   quando os dois aparelhos mudam ao mesmo tempo. Não está implementado;
   só entra se você pedir e aprovar custo e risco antes.

## Quando pode comprar lote — e a confiança

O Radar só libera **“Aprovar lote”** ou **“Testar piloto”** depois de
verificar as condições da decisão. Para a **amostra física contar como
completa**, registre o fornecedor exato, as notas de qualidade,
acabamento e avaliação geral, o prazo real de entrega e o custo final
com frete. Marque também os oito itens: fotos da frente/interior/
detalhes; medidas; material e cor; costuras e acabamento; forro,
bolsos e espaço interno; zíperes, fechos e ferragens; alças e pontos de
fixação; teste de uso. Item vazio ou não conferido mantém a amostra
**incompleta** e bloqueia piloto e lote. Amostras antigas sem esses
registros precisam ser conferidas novamente. As marcações são declarações
manuais: o Radar não inspeciona a bolsa, as fotos nem o fornecedor por
conta própria.

A pesquisa precisa estar atualizada e ter fontes, datas e evidência de
demanda; curtidas, visualizações e ranking **nunca viram venda**. O
fornecedor homologado deve ser o mesmo informado na amostra e precisa ter
checklist profissional vigente. A decisão financeira exige cenário
**REAL** completo, custos variáveis, taxas, devoluções, frete, embalagem,
anúncio, custo fixo, ponto de equilíbrio e plano de capital/giro. Uma
simulação parcial é apenas orientação e mostra o aviso **“NÃO USE PARA
APROVAR LOTE”**. Campo vazio é “não informado”; zero só vale quando foi
registrado explicitamente como valor real.

A **confiança** segue a mesma régua: sem data, pesquisa ou amostra física
completa, no máximo **Baixa**; sem fornecedor homologado, cenário real
completo ou plano de capital/giro, a confiança também fica limitada.
Alta só com todos os requisitos registrados. A homologação é uma
conferência manual — o Radar não valida documentos, reputação ou
capacidade do fornecedor em serviços externos.

Na conferência do fornecedor, registre apenas a **função** de quem
conferiu (proprietário(a), compras, conferência interna ou outra função
interna), não o nome pessoal. Registros antigos com nome livre são
limpos na migração e voltam para rascunho quando a função não pode ser
comprovada; precisam de nova conferência. Não guarde senha, documento,
dado bancário ou informação pessoal no Radar. Os backups ficam no aparelho
até você exportá-los e podem conter dados comerciais dos produtos.

## Curso Sabrina Nunes (em Mais)

O curso fica como item do menu **Mais**, seguindo a sequência lógica do
método em 8 estações de trabalho (produto, preço, vídeo, descoberta,
constância, comentários, live e medir/escalar), com a calculadora de
preço ligada. É o método aplicado ao Radar, não o curso montado dentro
dele. **Lembrete:** confirme a autorização para usar o nome e o método
do curso no sistema.

## Se algo parecer errado

Número que você não registrou não aparece: aparece “não informado”.
Se uma tela antiga for necessária, ela continua em “Ver detalhes” da
área — nenhuma ferramenta foi apagada. E, na dúvida entre comprar ou
esperar, siga o Faça agora da Hoje: ele já junta risco de dinheiro,
decisão travada, prazo, trilha e melhoria opcional, nessa ordem.

## Vídeos campeões (Funções 1–3)

Em **Vídeos → 🏆 Vídeos campeões → Buscar**, escolha bolsa ou mochila, tamanho P/M/G e um produto cadastrado ou escreva o nome. Selecione período e objetivo: visualizações, curtidas, compartilhamentos, salvamentos, comentários ou vendas/conversão. Depois de copiar o pedido, o Radar cria um ID para essa pesquisa. Ao importar os resultados, o ranking abre esse lote; você também pode escolher todos os lotes.

A conta TikTok pessoal criada para pesquisa só pode ser usada por você em navegação manual. O Radar não entra na conta nem consulta dados privados. Não informe senha, token, cookie ou código ao Muse. Views e interações públicas não comprovam vendas. O ranking de conversão usa **pedidos atribuídos** somente quando vierem de relatório autorizado do TikTok Shop Analytics. O rótulo indica que a origem foi declarada no arquivo importado; o Radar não autentica o relatório.

O importador aceita views, curtidas, salvamentos, compartilhamentos, comentários, impressões e cliques de produto, CTR, pedidos atribuídos, taxa de conversão, GMV, tempo médio assistido e taxa de conclusão. Abra **Detalhes e métricas avançadas** no cartão para ver o restante. Métrica vazia não vira zero; valores estimados são separados de dados públicos e de métricas de Shop Analytics declaradas.

### Buscar vídeos de referência (v8.1.0, Etapa 1)

Em **Buscar**, passo 3, há dois caminhos que se completam. **Modo A:** copie o pedido e cole para o Muse — vale só para aquela pesquisa, com a conta de pesquisa separada somente leitura (nunca curtir, comentar, seguir, publicar ou comprar, nunca a conta da loja); se aparecer verificação, pare. **Planilha:** toque em **Baixar Modelo CSV** (colunas `link_video,categoria,tamanho,nome_produto,visualizacoes,curtidas,salvamentos,compartilhamentos,comentarios,vendas_estimadas,receita_estimada`), preencha uma linha por vídeo ou exporte do Kalodata/FastMoss, declare a **fonte dos números** (planilha manual, Kalodata, FastMoss ou outra nomeada) e use **Importar Planilha CSV/XLSX**. O arquivo é lido **neste aparelho**, sem servidor nem envio. A prévia mostra quais colunas foram reconhecidas (inclusive nomes comuns do Kalodata/FastMoss em português e inglês), o erro de cada linha e só aplica as linhas válidas, sem duplicar link; **Desfazer a última importação** volta atrás na mesma sessão. Célula vazia é “não informado”, nunca zero; número sem origem declarada vira erro da linha. **Vendas e receita vindas de ferramenta são sempre estimativas rotuladas** (“estimativa de Kalodata — não é venda exibida”), e a ordenação por **conversão estimada** prioriza vendas estimadas e depois receita estimada. Filtros de bolsa/mochila, tamanho P/M/G e nome livre continuam no passo 1. Popularidade nunca é venda.

### Comparar com os campeões (v8.2.0, Etapa 2)

Em **Analisar meu vídeo**, escolha primeiro o objetivo — curtidas, salvamentos, compartilhamentos ou vendas. O Radar seleciona automaticamente até 5 campeões cadastrados de melhor desempenho nesse objetivo (compatíveis com tipo/tamanho quando possível), declarando quantos e quais, com métrica e origem; vendas de ferramenta entram como estimativa rotulada. Você pode ajustar a seleção. Copie o pedido e envie o seu vídeo junto no chat: a autorização vale só para aquela análise. O resultado importado traz nota por gancho dos primeiros 3 segundos, ritmo, demonstração do produto, CTA e legenda, positivos, negativos, plano de melhorias priorizado e métricas reais (vazio = não informado), sem promessa nem previsão. O botão **Gerar Nova Versão Melhorada** só prepara o pedido com as regras da Função 2 — nada é processado sem sua aprovação explícita antes de gerar, usar clone, enviar arquivos ou gastar créditos.

### Criar vídeo original (v8.7.5, Etapa 3)

Em cada cartão do ranking de **Buscar**, o botão **Criar vídeo original** abre **Criar vídeo** com aquele campeão como referência. Preserve somente **gancho, ritmo e ordem das cenas**; troque apresentadora, cenário (campo **Cenário novo**, obrigatório nesta variação) e produto pelo produto cadastrado fiel, com roteiro, fala, texto na tela e legenda **novos e substancialmente diferentes** — não é reescrita leve. Formatos a–d, concordância datada dela antes de clone/cada vídeo, prévia antes do final em c/d e autorização específica de envio continuam obrigatórios; mudar referência, produto, formato, destino ou arquivos apaga as confirmações. Em **6.6.1**, escolha **HeyGen**, **Kling AI** ou **CapCut** para baixar/copiar o textos prontos para colar com arquivos listados; sem concordância/autorização o pacote fica bloqueado e o Radar não envia nada. Conteúdo com clone/IA leva rótulo de IA e live nunca usa voz clonada ou gravada.

Em **Analisar meu vídeo**, o briefing compara com os melhores resultados do lote atual da pesquisa, de acordo com a meta escolhida. Se o lote não tem pedidos atribuídos autorizados, o Radar diz que não há benchmark de conversão; não troca essa ausência por popularidade. Antes de anexar o vídeo/voz da sua esposa a um serviço externo, confirme que ela autorizou aquele arquivo e aquele destino. O envio direto ao endpoint exige a caixa de autorização e uma segunda confirmação do destino. O Radar não envia o vídeo sem isso.

Em **Criar vídeo**, escolha primeiro a meta e depois um produto cadastrado para carregar o nome e os atributos confirmados. O Radar escolhe a referência do lote atual conforme a meta. Para vendas sem dados atribuídos, uma referência pública pode inspirar a estrutura, mas fica marcada como popularidade e não prova conversão. O padrão é um roteiro de gravação real com a voz dela, curto (15–25 segundos), com 4–6 cenas, três ganchos alternativos e uma CTA de acordo com o objetivo:

- Curtidas: identificação e reação real.
- Compartilhamentos: situação útil ou reconhecível para enviar a alguém.
- Salvamentos: demonstração consultável, como medidas ou o que cabe, usando fatos confirmados.
- Comentários: pergunta específica e honesta após a demonstração.
- Vendas/conversão: produto visível, benefício confirmado, uma objeção respondida e CTA clara para a oferta, sem prometer resultado.

A concordância dela com esta criação é obrigatória antes de copiar o pedido. Se houver envio de foto, vídeo ou voz, o destino e os arquivos precisam de autorização específica. Clone e conteúdo gerado por IA exigem os passos de confirmação e rotulagem já apresentados na tela. Não basta trocar algumas palavras de um vídeo de referência: o conceito, a sequência e as falas precisam ser materialmente originais.

Na interface guiada, **Buscar**, **Analisar meu vídeo** e **Criar vídeo** ficam em abas separadas. Use **Voltar** e **Continuar**; o texto permanece ao navegar. O ranking começa com cinco vídeos e **Ver mais** abre os seguintes.


## Plano & qualidade — v8.7.2

A aba **Mais → Gestão profissional → Plano & qualidade** conecta evidências, fornecedores, amostras, finanças e publicações. Ela organiza o trabalho e deixa pendências visíveis; aprovação final continua humana.

No celular, botões, campos, listas de escolha, caixas de marcar (pelo rótulo) e links-botão têm alvo de toque de pelo menos 56 px, para usar com uma mão. Ao tocar em **Copiar o pedido** em Vídeos campeões, o botão e o aviso confirmam na hora se copiou ou se o texto ficou selecionado para copiar na mão.

1. **Fornecedores e cotações:** um produto aceita vários fornecedores com IDs e revisões separados. Para comparar, preencha preço unitário, frete total, MOQ, prazo, origem e data. O custo posto exibido é preço unitário + frete dividido pelo MOQ; confirme impostos, taxas, embalagem e unidade nos documentos. A menor cotação não aprova compra.
2. **Inspeções:** selecione o ID exato da amostra, não apenas o produto. Uma nova inspeção cria uma revisão e preserva até duas revisões anteriores, incluindo medidas, defeitos e fotos. O prazo de entrega é comparado com o prazo da mesma amostra.
3. **Premissas financeiras:** o cenário base usa valores informados e conferidos pela equipe. A contribuição por pedido e o ponto de equilíbrio são projeções gerenciais; não são lucro realizado nem contabilidade reconciliada. Resultados observados por vídeo ficam em registros próprios e dependem do relatório e da atribuição da plataforma.
4. **Inteligência:** a tela de pesquisas e a esteira leem o mesmo limite de atualidade configurado no motor. Link, origem, data e vendas públicas ainda dependem de conferência humana.
5. **Planejador e métricas:** a pauta conserva o mesmo ID ao passar de Planejado para Produzido, Publicado e Medido. As edições mantêm revisões e mudanças de status. Métricas exigem plataforma, tráfego, janela, fonte e data; a coleta não pode anteceder a publicação.
6. **Comparador A–D:** só agrupa vídeos com produto, objetivo, plataforma, tráfego, janela e faixa de idade do vídeo iguais. Conclusão e tempo médio são ponderados por visualizações e mostram registros e denominadores. O resultado é descritivo, não prova causal nem declara vencedor com amostra pequena.
7. **Trilha e dossiê:** o dossiê reúne fornecedores, inspeção, premissas e eventos do produto. A trilha local registra IDs e impressões dos estados anterior/atual; exporte-a para revisão. Ela ajuda a detectar alterações acidentais, mas não é assinatura digital nem prova independente contra edição local.
8. **Backup e restauração:** exportação, snapshots locais, importação e restauração V4 usam o mecanismo transacional do núcleo: validação, cópia do estado atual e retorno automático quando uma gravação falha. A restauração informa coleções ausentes. SHA-256 ajuda a detectar alteração acidental; não é assinatura e os arquivos não são cifrados.

**Privacidade e operação:** o uso básico é local-first e funciona offline. Enviar vídeo para análise ou sincronizar dados são funções opcionais de rede; antes do envio, confira destino e conteúdo descritos na confirmação. A aplicação não autentica usuários nem prova a veracidade das informações inseridas.

**Manutenção:** o HTML final continua único e offline. A fonte da camada profissional fica em v81-profissional-plus.js; execute npm run build para atualizá-la dentro de index.html. Use npm run build:check para verificar o espelho.

**Limites da entrega:** a bateria de Chromium roda no CI com Playwright instalado. Este pacote não foi homologado em Safari/iPhone, Android físico, leitor de tela, compra real nem reconciliação com extratos. A versão não recebe nota 10 sem essa evidência.


**Objetivo da pesquisa (v8.7.2):** escolha 🎯 Todos os objetivos — melhores chances de venda, Vendas (conversão por sinais), Salvamentos, Curtidas, Compartilhamentos, Comentários ou Melhores vídeos no geral. Os termos das 3 consultas mudam conforme o objetivo. Se a busca pública retornar o número, a ordenação usa esse número; se não retornar, mantém a ordem da busca ou, em Vendas, ordena por sinais textuais públicos de intenção de compra. Sinal não é venda nem conversão confirmada.

**🎯 Todos os objetivos — melhores chances de venda (v8.7.2):** novo objetivo no seletor da Pesquisa avançada. As 3 consultas combinam os termos de todos os objetivos — vídeos com intenção de compra, salvamentos e comentários; produtos/anúncios com preço, link, carrinho e cupom; achadinhos com review, salvar e compartilhar — cada uma com `num=10`, sem repetir link, teto de 30, 3 créditos e falha parcial declarada. A ordem é por “chances de venda” usando só os sinais disponíveis: números da busca pública ou manuais (salvamentos e comentários pesam mais, depois compartilhamentos, curtidas e visualizações; vendas são estimativa rotulada) somadas aos sinais textuais públicos (preço, link, carrinho, TikTok Shop, achadinhos, cupom etc.). Ausência é **não informado**, nunca zero. Cada card explica por que entrou na posição, listando os sinais encontrados e o critério: **sinal, não venda confirmada**, e não é ranking oficial. O objetivo entra na chave do resultado guardado por 24 horas, no histórico e no backup formato 9. Nos resultados, o **Comparativo por tamanho** agrupa por pequena/média/grande/não declarado só pelo que o título/trecho declara (sem inventar tamanho), com quantidade, força dos sinais, faixa de preço exibida quando houver e recomendação cautelosa de amostra/piloto pequeno — nunca lote só por sinal. **Para usar na busca real, cole o Worker novo da v8.7.2 no Cloudflare e clique em Deploy** (o segredo `SERPER_API_KEY` continua o mesmo); sem isso, o Worker antigo recusa o objetivo `todos`.

**Vídeos salvos da pesquisa de 01/01/2027 (v8.7.2):** os 5 vídeos de bolsa feminina grande coletados no TikTok ficam em **Vídeos → Vídeos campeões → ranking**, com selo, **Data da pesquisa: 01/01/2027 (coleta)**, link, autor, curtidas, comentários e compartilhamentos exibidos; salvamentos, preço e vendas são “não informado”. Eles ficam fora do resultado guardado por 24 horas e do histórico do Worker, não saem em limpeza automática e viajam no backup formato 9. Só Rafa exclui, em **Ver detalhes → Excluir este vídeo**, com confirmação e desfazer; a exclusão fica registrada e o vídeo não volta sozinho. No ranking, **Baixar planilha CSV/XLSX atualizada (recentes + salvos)** gera arquivo nas colunas do modelo mais `autor`, `data_pesquisa`, `origem_metricas`, `preco`, `titulo`, `objetivo_pesquisa`, `periodo_dias` e `registro`; célula vazia é não informado.
**Contraste WCAG AA, ranking visível e resultados recentes (v8.7.2):** tema claro e escuro (inclusive o tema escuro do aparelho) conferidos com contraste WCAG AA — texto normal de pelo menos 4,5:1, texto grande e contornos de controles de pelo menos 3:1 — em títulos, botões, campos, links, placeholders, desativados/inativos, navegação, cartões, foco e na janela da Pesquisa avançada (corrigido o texto azul-marinho apagado sobre fundo escuro). Em **Vídeos → Vídeos campeões**, o **ranking aparece direto na tela** com os 5 vídeos salvos (link completo, métricas e data), e os resultados de uma nova Pesquisa avançada aparecem em **Resultados recentes**, recentes primeiro, sem duplicar link já no ranking e sem ressuscitar vídeo excluído. **Baixar planilha CSV/XLSX atualizada (recentes + salvos)** gera `videos-campeoes-atualizada.csv/.xlsx` com recentes primeiro, depois os salvos, incluindo métricas (manual rotulado na origem), modelo, especificação, data, objetivo e origem; célula vazia é não informado. Na v8.7.2 cole o código novo da busca no Cloudflare (proteção e limite diário).

**Salvar a planilha (v8.7.2):** se **Baixar planilha CSV/XLSX atualizada** ou **Baixar Modelo CSV** não baixar nada no cartão do Muse ou no iPhone (download bloqueado sem aviso), o arquivo fica **pronto na tela**, logo abaixo do botão, com **Salvar arquivo** (escolha **Salvar em Arquivos**), **Abrir arquivo**, **Baixar novamente** e **Copiar conteúdo da planilha** para colar no Excel/Planilhas. A tela diz que a planilha está pronta e onde conferir; não afirma que baixou sem o aparelho confirmar. Gerar a planilha não faz pesquisa nova nem gasta créditos. Na v8.7.2 cole o código novo da busca no Cloudflare (proteção, limite diário e objetivo 🎯 Todos).

## v8.7.2 — Criar vídeo original corrigido

O botão **Criar vídeo original** funciona no campeão do ranking, em cada resultado recente da Pesquisa avançada e na aba Criar vídeo. Campeão com id numérico (dado restaurado/importado) abre a tela normalmente; a confirmação aparece visível no passo 1 e, se a referência não for achada neste aparelho, a tela avisa em vez de ficar em silêncio. Resultado recente vira referência só com os números já declarados (manual ou busca pública; vazio é não informado, nunca zero), sem duplicar link já no ranking. Cenário novo obrigatório, concordância datada dela e autorização específica de envio seguem obrigatórios; nada é gerado nem enviado pelo Radar.
