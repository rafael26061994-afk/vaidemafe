# Radar Criativo Mafê v8.7.4 — topo do Criar vídeo, ranking honesto, limite visível e linguagem de loja

Data: 01/01/2027 · Branch `v8.7.4-criar-original-ranking-linguagem`.
**Nada publicado no GitHub. Worker/Serper reais não chamados e
nenhum crédito gasto; testes somente com dados EXEMPLO isolados e
mock do código local da busca.** Regras de lote/confiança/
consentimento, dados e backup formato 9 sem mudança. Nenhum vídeo
gerado, nenhum clone usado, nada enviado a outra IA.

Nota de base: o pedido citava base v8.7.3, mas no repositório local
a versão mais recente era a **v8.7.2** (branch
`v8.7.2-criar-video-original`, commit `f2bccb8`); não há v8.7.3
local. A v8.7.4 foi construída sobre a v8.7.2.

## 1. Criar vídeo original abre no topo do passo 1

- Tocar em **Criar vídeo original** (campeão, resultado recente ou
  aba Criar vídeo) abre o **topo do passo 1**: controles
  Voltar/Passo 1 de 8/Continuar, título, cartão **✅ Vídeo
  escolhido** (título, autor, número da referência com origem,
  gancho e **Abrir o vídeo escolhido**), aviso visível da
  **autorização dela** e botão grande **Continuar →** — tudo na
  primeira tela em 390×844 (medido no teste, acima da navegação
  inferior) e no computador.
- **Um passo por vez**: só o passo atual aparece (conferido no
  teste); passos renomeados Passo 1–8 em linguagem de loja.
- Avisos longos (“Antes de tudo”, explicação do modo) foram para
  **Saiba mais: regras antes de começar**, fechado.
- A **trava não mudou**: a concordância datada dela continua sendo
  registrada no **passo 5**, só para aquela criação/formato/
  destino/arquivos; sem ela o pedido continua bloqueado (testado).
  O topo só mostra o aviso e, depois de registrada, a data.

## 2. Ranking: sem o número da ordem, sem posição

- Posição (#1, #2…) só para vídeo que tem o número usado na ordem
  escolhida. Quem não tem esse número vai para o fim com o selo
  **“Sem [número] — fora da ordem”**, sem posição — **nunca 1º sem
  número, nunca zero**.
- A linha de contagem declara quantos têm o número e quantos estão
  sem posição; se ninguém tem o número, diz que **ninguém é 1º**
  nesta ordem.
- Vale também nos cartões da Pesquisa avançada por objetivo
  (salvamentos, curtidas etc.): sem o número do objetivo, o cartão
  diz “fora da ordem deste objetivo (não é 1º)”. A posição interna
  guardada nos dados não mudou.

## 3. Limite do servidor da busca: já existia, agora visível

- Conferido no código: desde a v8.7.1 o `cloudflare/worker.js` já
  tinha, no servidor e antes de gastar crédito, **origens
  permitidas** (Radar publicado, cartão/Space, arquivo local,
  localhost; origem estranha/ausente = 403) e **limite diário de
  20 buscas novas por rede e 60 no total** (429 com mensagem em
  linguagem de loja; contagem exata com o KV `RADAR_LIMITE`,
  aproximada sem ele). **Nenhuma senha/chave no HTML.**
- O código da busca **não mudou** nesta versão. O que mudou foi a
  visibilidade: a tela da **Pesquisa avançada** agora mostra o
  limite do dia, o manual interno/externo e as instruções
  (`cloudflare/README.md`) declaram o mesmo.
- **Não afirmamos que o limite já está ativo**: ele só fica valendo
  depois que o Rafa colar o código da busca no Cloudflare e clicar
  em **Deploy** (uma vez; a chave guardada continua a mesma). A
  tela diz isso com todas as letras.

## 4. Linguagem de loja

- Telas de Vídeos/Pesquisa/Criar sem Worker, Serper, API, Função
  1/2/3, prompt ou JSON na frente do usuário (detalhe técnico só em
  Saiba mais/manual); origem de cada número preservada
  ((manual), (busca pública), exibido no TikTok, estimativa de
  ferramenta nomeada, sem informação nunca zero).
- Telas legadas: benchmarks → referências, local-first/offline →
  guarda neste aparelho/sem internet, MOQ → quantidade mínima do
  fornecedor, gates → conferências, GMV/CTR → valor vendido/
  cliques por impressão.
- Varredura automática das cinco áreas em 390px: nenhum dos termos
  técnicos procurados no texto visível.

Preservados: 5 áreas, 2 modos, backup formato 9, alvos ≥56px,
contraste WCAG AA, ranking compacto 3 + Ver mais, cenário novo
obrigatório, consentimento datado e autorização específica de
envio, regras de lote/confiança.

## Testes

- Nova suíte `ferramentas/testes/v874-criar-topo-ranking-limite.js`
  (`npm run test:v874`): **26/26** em 390×844 e 1280px — topo do
  passo 1 na primeira tela, um passo por vez, Saiba mais fechado,
  trava sem concordância, ranking #1 só com número e sem posição
  para quem não tem, limite visível e condicional ao Deploy,
  linguagem de loja, mock do Worker (origem/limite), console limpo
  e zero rede.
- Regressões: v872 21/21, v871 30/30, v866 40/40, v867 35/35,
  v870 21/21, v830 16/16, v820 11/11, v810, v862, v864 23/23,
  v801 19/19, v807/v808/v78 aprovadas.
- `node build.js --check`: fonte e HTML embutido sincronizados.
- Capturas em `~/workspace/your_files/radar-v8.7.4-capturas/`
  (ranking, passo 1 do Criar e limite da pesquisa em 390×844 e
  1280px), conferidas visualmente.

## Limites conhecidos

- Sem teste em iPhone/Safari real nem leitor de tela.
- O limite da busca só vale depois do Deploy do Rafa no
  Cloudflare; o Worker real não foi chamado nesta versão.
- Imprimir e copiar o próprio endereço continuam inertes dentro do
  iframe do cartão (limite do cartão, não do sistema).
