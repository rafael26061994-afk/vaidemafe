# Radar Criativo Mafê v8.7.1 — Vídeos compacto e busca protegida

Data: 01/01/2027 · Branch `v8.7.1-compacto-protecao` (base v8.7.0).
**Nada publicado no GitHub. Worker/Serper reais não chamados e
nenhum crédito gasto; testes somente com mocks e dados EXEMPLO
isolados.** Regras de lote/confiança/consentimento, dados e backup
formato 9 sem mudança.

## Medições (390×844, dados de teste isolados)

Base v8.7.0 medida antes: área Vídeos com 18.103px (21,8 telas de
página), cartões do ranking com 1.185px e recentes com 944px
(5 salvos + 10 recentes visíveis de uma vez).

Depois da v8.7.1:

- **Vídeos: área com 2.478px = 2,94 telas** antes de expandir
  (limite: 3 telas = 2.532px). A página inteira mede 2.783px =
  3,30 telas contando cabeçalho, navegação fixa e respiro inferior.
- **Ranking e recentes: 3 cartões compactos por lista** (ranking
  322px, recentes 300px no celular; 321px/281px no computador),
  com **Ver mais vídeos** e **Ver mais recentes** abrindo o resto
  (5 salvos e 10 recentes conferidos no teste).
- **Hoje: Faça agora inteiro + 4 produtos inteiros sem rolar**
  (5 produtos de teste; ação termina em 345px, produtos inteiros
  até 734px, navegação começa em 788px). Pedido era pelo menos 3.
- Alvos visíveis do ranking ≥ 56px; botões do modal da Pesquisa
  avançada também corrigidos para ≥ 56px no computador (estavam
  com 48px desde a v8.7.0). Contraste WCAG AA mantido (suíte v866).
- Capturas em `~/workspace/your_files/radar-v8.7.1-capturas/`
  (Hoje, Vídeos, ranking e download da planilha em 390px, mais
  Vídeos/ranking/download em 1280px), conferidas visualmente.

Como coube: cartão mostra no máximo 4 números em destaque (os que
existem, por importância para a loja), os demais nomeados com valor
na linha "Também:", ausentes nomeados em "sem informação: … (nunca
zero)" e a origem agrupada ("Números: exibido no TikTok"). Ordenar/
mostrar/planilha recolhidos em **Ordenar, mostrar e baixar
planilha** e ferramentas secundárias em **Ferramentas de Vídeos**
no celular (no computador nascem abertos). Nada foi removido:
abrir uma seção por atalho/link abre também o recolhido, e gerar a
planilha abre o recolhido mostrando a entrega.

## Proteção da busca (Worker)

Antes **não havia limite**: o CORS só controlava o navegador;
quem soubesse o endereço poderia chamar de qualquer programa e
gastar os créditos da Serper.dev. Agora, conferido no servidor
antes de gastar crédito:

- **Quem pode chamar:** só o Radar publicado
  (`rafael26061994-afk.github.io`), o cartão/Space
  (`muse.ai`), arquivo local/cartão isolado (origem `null`) e
  `localhost`. Origem estranha ou ausente: erro claro 403, zero
  crédito gasto. Nenhuma senha/chave no HTML (conferido no teste).
- **Limite diário:** **20 buscas novas/dia por rede (IP)** e
  **60 buscas novas/dia no total** (dia vira à meia-noite de São
  Paulo). Repetir pesquisa guardada por 24 horas não conta nem
  gasta crédito. No limite, erro 429 com mensagem em linguagem de
  loja e `Retry-After`; cada resposta declara quantas buscas do
  dia já foram e quantas restam, também no aviso da tela.
  Gasto máximo: 60 créditos/dia por rede, 180/dia no total.
- **Contagem:** com o binding KV `RADAR_LIMITE`, exata e única;
  sem binding, cache do Cloudflare por região (aproximada, já
  ativa só colando o código). Se a contagem falhar, a busca é
  liberada para não travar o uso do Rafa.
- Origem pode ser imitada fora do navegador; quem segura o gasto
  é o limite diário — declarado no código e nas instruções.

**Deploy necessário (uma vez, sem gastar crédito):** colar o
`cloudflare/worker.js` novo no Worker `radar-mafe-search` e clicar
em **Deploy** (a chave `SERPER_API_KEY` continua a mesma).
Recomendado: criar o namespace KV `radar-mafe-limite` e ligar como
variável `RADAR_LIMITE` em Settings → Bindings. Passo a passo em
`cloudflare/README.md`. Limites ajustáveis pelas variáveis
`LIMITE_BUSCAS_DIA_POR_IP` / `LIMITE_BUSCAS_DIA_TOTAL`; origem nova
do cartão, se um dia mudar, em `ORIGENS_EXTRAS`.

## Nome e linguagem

- **"Criar Variação Original (Anti-Plágio)" virou "Criar vídeo
  original"** no botão, no pedido, nos textos prontos para colar,
  no manual interno, nos documentos e nos testes (nenhuma
  ocorrência do nome antigo em interface/manual/testes).
- Termos técnicos em linguagem de loja, sem perder a origem:
  Buscador Híbrido → **Buscar vídeos de referência**; Auditoria
  Cruzada → **Comparar com os campeões**; pacote de prompts →
  **textos prontos para colar**; (API) → **(busca pública)**;
  cache de 24h → **resultado guardado por 24 horas**; conversão
  estimada → **vendas estimadas pela ferramenta**; GMV/CTR com
  explicação ("valor vendido atribuído (GMV)", "cliques por
  impressão (CTR)"); métricas avançadas → **números detalhados**.
  Origens preservadas e explicadas no manual: (manual) = você
  preencheu; (busca pública) = veio da busca pública do Google
  (Serper.dev); exibido no TikTok; estimativa de ferramenta
  nomeada, nunca venda confirmada; sem informação, nunca zero.

Preservados: cinco áreas, dois modos, backup formato 9, 5 vídeos
salvos, recentes primeiro, planilha CSV/XLSX, objetivo Todos,
modelo/especificação, números manuais, resultado guardado por
24 horas e regras de lote/confiança/consentimento.

## Testes (mocks, celular e computador)

- Nova suíte `ferramentas/testes/v871-compacto-protecao.js`
  (`npm run test:v871`): **30/30** — origem estranha/sem origem
  recusadas sem gastar crédito, origens do Rafa aceitas, limite
  por rede e total com KV mockado, medições de Hoje/Vídeos,
  3+3 cartões, Ver mais, alvos ≥ 56px, planilha, console limpo e
  zero chamadas ao Worker real.
- Regressões: v870 21/21, v867 35/35, v866 40/40, v865 24/24,
  v864 23/23, v863, v862, v860, v852, v850, v830 16/16, v820
  11/11, v810, v808, v801 19/19 e v78 aprovadas (contagens
  ajustadas para 3 cartões + Ver mais onde a tela mudou).
- v79/v80 seguem com 5 falhas pré-existentes da base (contagem de
  campeões incluindo os 5 salvos); conferido na v8.7.0 com as
  mesmas 5 falhas na v80. Smoke histórico completo não executado.
- `npm run build:check`: fonte profissional e HTML sincronizados.

## Limites

- Chromium automatizado não substitui iPhone/Safari real, Android
  ou leitor de tela.
- A proteção do Worker só vale depois do Deploy no Cloudflare;
  sem o KV, a contagem diária é aproximada por região.
- Dentro do cartão, imprimir e copiar o próprio endereço continuam
  inertes pela limitação conhecida do iframe.
