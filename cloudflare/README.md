# Worker de pesquisa do Radar — Serper.dev

Este é o código pronto para colar no Worker existente
`radar-mafe-search`, cujo endereço usado pelo Radar é:

`https://radar-mafe-search.rafael-26061994.workers.dev`

Ele recebe categoria, plataforma, URL personalizada e período do Radar,
consulta a busca pública pela **Serper.dev** e devolve somente os campos
que a API retornar. Não estima vendas nem popularidade.

**v8.6.1 — TikTok Shop com 3 consultas:** quando a plataforma é TikTok
Shop, o Worker faz 3 consultas Serper.dev separadas, cada uma com
`num=10` (a conta gratuita recusa `site:` com `num` maior que 10),
`gl=br`, `hl=pt-br`, filtro de período (`tbs`) e `site:tiktok.com`:

1. vídeos da categoria, pelo endpoint Serper `/videos`;
2. produtos/anúncios da categoria, pelo `/search`;
3. achadinhos da categoria, pelo `/search`.

Os resultados são juntados nesta ordem, sem repetir link, com teto de
30 e posição sequencial na ordem juntada. Isso **consome 3 créditos**
da Serper.dev por pesquisa no TikTok Shop. Shopee, Mercado Livre,
Amazon e Outro continuam aceitas internamente pelo Worker com
1 consulta (1 crédito) por compatibilidade, mas o modal do Radar é
**só TikTok Shop** (categoria, objetivo e período, plataforma fixa) e não oferece
essas opções. Pesquisas antigas salvas de outras plataformas continuam
legíveis no histórico/backup do Radar. Se parte das 3
consultas falhar, o aviso de transparência declara a **falha parcial
real** e os resultados vêm só das consultas que retornaram; se todas
falharem, o Worker devolve o erro real, sem inventar resultados.

## Como configurar (uma vez)

1. No Cloudflare, abra **Workers & Pages** e selecione o Worker
   `radar-mafe-search`.
2. Abra **Settings → Variables and Secrets** (variáveis e segredos).
3. Adicione um **Secret** chamado exatamente `SERPER_API_KEY` e cole a
   chave da sua conta Serper.dev. Não coloque a chave no Radar, no GitHub
   nem em conversa.
4. Volte ao Worker, abra **Edit code** (versão mais recente), selecione
   tudo com **Ctrl+A**, apague com **Delete**, cole todo o conteúdo de
   `worker.js` desta pasta e clique em **Deploy**. Ao atualizar o código,
   o segredo `SERPER_API_KEY` continua o mesmo — não precisa mexer nele.
5. Abra o Radar, toque em **🔍 Pesquisa avançada**, escolha categoria, objetivo e
   período (plataforma fixa: TikTok Shop) e execute a pesquisa.

## O que esperar

- No Radar, repetir a mesma categoria, objetivo e período em até 24 horas usa o
  cache de 24 horas do navegador, com selo de data/hora e sem chamar este
  Worker nem gastar créditos. **Forçar Nova Busca** chama o Worker de novo
  (3 créditos no TikTok Shop).

- TikTok Shop junta vídeos, produtos/anúncios e achadinhos da categoria
  (3 consultas, sem repetir link, teto de 30). O Radar só pesquisa no
  TikTok Shop; as demais plataformas só existem como compatibilidade
  interna do Worker (1 consulta), sem opção no modal.
- A posição é sequencial na ordem juntada da busca pública, **não**
  ranking oficial de vendas.
- Métrica que a Serper.dev não retornar aparece como **não informado**.
- Vendas privadas de concorrentes não vêm desta API.
- Se o segredo não estiver configurado, o Radar mostra essa mensagem de
  erro real em vez de inventar resultados.

## Segurança e limite de uso (v8.7.5 — código do limite desde a v8.7.1)

Antes, quem soubesse o endereço do Worker poderia chamar a busca de
qualquer lugar e gastar os créditos da Serper.dev: o CORS antigo só
controlava o navegador, não quem chama o servidor. O código do Worker desta pasta confere no servidor, antes de gastar
qualquer crédito — **mas só depois do Deploy abaixo**: sem colar este
código no Cloudflare e clicar em Deploy, não afirmamos que a proteção
já está ativa no Worker publicado.

- **Quem pode chamar:** só o Radar publicado
  (`https://rafael26061994-afk.github.io`), o cartão/Space do Muse
  (`https://muse.ai`), o arquivo HTML aberto localmente e
  `localhost` para teste. Chamada de outro site/programa, ou sem
  origem, é recusada com erro claro e **não gasta crédito**.
- **Quantas buscas por dia:** no máximo **20 buscas novas por dia
  por rede (IP)** e **60 buscas novas por dia no total**. O dia vira
  à meia-noite de São Paulo. Repetir a mesma pesquisa em até
  24 horas usa o resultado guardado no Radar e **não conta** no
  limite nem gasta crédito. Ao atingir o limite, o Radar mostra a
  mensagem com o limite e avisa que amanhã renova. Isso segura o
  gasto mesmo se alguém imitar a origem permitida fora do navegador.
- Cada pesquisa nova do TikTok Shop consome 3 créditos da
  Serper.dev (1 por consulta); com os limites acima, o gasto máximo
  é de 60 créditos/dia por rede e 180 créditos/dia no total.
- A chave continua só como segredo do Cloudflare. **Nenhuma senha
  ou chave vai para o Radar, para o HTML ou para o GitHub.**

### O que fazer no Cloudflare (uma vez)

1. Cole o `worker.js` novo e clique em **Deploy** (passos acima).
   Só isso já liga a conferência de origem e o limite diário, com a
   contagem guardada no cache do Cloudflare por região
   (aproximada: cada região conta a sua parte).
2. **Recomendado, para a contagem ficar exata:** crie o
   armazenamento KV e ligue ao Worker:
   - Cloudflare → **Workers & Pages** → **KV** → **Create
     namespace**, nome `radar-mafe-limite`.
   - Abra o Worker `radar-mafe-search` → **Settings** →
     **Bindings** → **Add** → **KV namespace**.
   - Nome da variável: exatamente `RADAR_LIMITE`; escolha o
     namespace `radar-mafe-limite` e salve/**Deploy**.
   Com o KV, a contagem por rede e total é uma só para o mundo
   inteiro. Sem o KV, nada quebra: vale a contagem aproximada.
3. Opcional, para mudar os limites: em **Settings → Variables and
   Secrets**, adicione as variáveis `LIMITE_BUSCAS_DIA_POR_IP` e/ou
   `LIMITE_BUSCAS_DIA_TOTAL` com o número desejado. Se um dia o
   cartão mudar de endereço, adicione a origem nova em
   `ORIGENS_EXTRAS` (separadas por vírgula).


**Objetivo da pesquisa (v8.6.4):** escolha 🎯 Todos os objetivos — melhores chances de venda (`objetivo: "todos"`), Vendas (conversão por sinais), Salvamentos, Curtidas, Compartilhamentos, Comentários ou Melhores vídeos no geral. Os termos das 3 consultas mudam conforme o objetivo. Se a busca pública retornar o número, a ordenação usa esse número; se não retornar, mantém a ordem da busca ou, em Vendas, ordena por sinais textuais públicos de intenção de compra. Sinal não é venda nem conversão confirmada.

**🎯 Todos os objetivos — melhores chances de venda (v8.6.4):** novo objetivo no seletor da Pesquisa avançada. As 3 consultas combinam os termos de todos os objetivos — vídeos com intenção de compra, salvamentos e comentários; produtos/anúncios com preço, link, carrinho e cupom; achadinhos com review, salvar e compartilhar — cada uma com `num=10`, sem repetir link, teto de 30, 3 créditos e falha parcial declarada. A ordem é por “chances de venda” usando só os sinais disponíveis: números da busca pública ou manuais (salvamentos e comentários pesam mais, depois compartilhamentos, curtidas e visualizações; vendas são estimativa rotulada) somadas aos sinais textuais públicos (preço, link, carrinho, TikTok Shop, achadinhos, cupom etc.). Ausência é **não informado**, nunca zero. Cada card explica por que entrou na posição, listando os sinais encontrados e o critério: **sinal, não venda confirmada**, e não é ranking oficial. O objetivo entra na chave do resultado guardado por 24 horas, no histórico e no backup formato 9. Nos resultados, o **Comparativo por tamanho** agrupa por pequena/média/grande/não declarado só pelo que o título/trecho declara (sem inventar tamanho), com quantidade, força dos sinais, faixa de preço exibida quando houver e recomendação cautelosa de amostra/piloto pequeno — nunca lote só por sinal. **Para usar na busca real, cole o Worker novo da v8.6.4 no Cloudflare e clique em Deploy** (o segredo `SERPER_API_KEY` continua o mesmo); sem isso, o Worker antigo recusa o objetivo `todos`.

**Atualização v8.6.4 (obrigatória para o objetivo todos):** Cloudflare → Workers & Pages → `radar-mafe-search` → Edit code (versão mais recente) → Ctrl+A → Delete → cole todo o `worker.js` novo → **Deploy**. Não mexa no segredo `SERPER_API_KEY`.
