# Radar Criativo Mafê v8.5.2 — TikTok Shop com 3 consultas Serper.dev

Pedido de Rafa: no TikTok Shop, o Worker faz 3 consultas separadas e junta
sem repetir link; pesquisa só TikTok Shop, sem outras plataformas no modal.

## O que mudou

- **Worker (`cloudflare/worker.js`)**: com plataforma TikTok Shop, faz 3
  consultas Serper.dev separadas, cada uma com `num=10` (a conta gratuita
  recusa `site:` com `num` maior que 10), `gl=br`, `hl=pt-br`, `tbs` do
  período e `site:tiktok.com`:
  1. vídeos da categoria (`/videos`);
  2. produtos/anúncios da categoria (`/search`);
  3. achadinhos da categoria (`/search`).
- Resultados juntados nesta ordem, **sem repetir link**, teto de 30,
  posição sequencial na ordem juntada e `consultaOrigem` por resultado.
  O `avisoTransparencia` declara as 3 consultas, o consumo de **3
  créditos**, que a posição é ordem da busca pública (não ranking oficial
  de vendas), métrica ausente como "não informado" e que vendas privadas
  de concorrentes não são fornecidas.
- **Falha parcial real**: se parte das 3 consultas falhar, o aviso declara
  quantas e quais falharam (com o erro real) e os resultados vêm só das
  que retornaram; se todas falharem, volta o erro real, sem inventar.
  A resposta também traz `consultas`, `consultasSerper` e
  `falhasParciais`.
- **Modal só TikTok Shop**: removidas Shopee, Mercado Livre, Amazon e
  Outro (e o campo de URL). Fluxo em 2 etapas — 1 Categoria, 2 Período —
  com "Plataforma fixa: TikTok Shop" e o aviso das 3 consultas/3 créditos
  no topo do modal. O payload continua
  `{categoria, plataforma: "TikTok Shop", customUrl: "", periodo}`.
- **Histórico antigo preservado**: pesquisas salvas de outras plataformas
  continuam legíveis na memória local e no backup formato 9, sem apagar
  dados. O Worker mantém compatibilidade interna com as outras
  plataformas (1 consulta, 1 crédito), mas o Radar não as oferece.
- Link completo visível/copiável da v8.5.1 preservado; versão renumerada
  para v8.5.2 (título, APP_VERSION, manual interno/externo, package.json,
  cache offline e expectativas de teste). Backup formato 9 e regras
  intactos; botões ≥56px.

## Como atualizar o Worker no Cloudflare

Cloudflare → Workers & Pages → `radar-mafe-search` → **Edit code** (versão
mais recente) → **Ctrl+A**, **Delete**, colar todo o `worker.js` novo →
**Deploy**. O segredo `SERPER_API_KEY` continua o mesmo.

## Testes (mock EXEMPLO, Worker/Serper reais não chamados)

- Nova suíte `ferramentas/testes/v852-tres-consultas-tiktok.js`: **26/26**
  — Worker: 3 chamadas com queries distintas `num=10`/`gl`/`hl`/`tbs`/
  `site:tiktok.com`, dedupe (28 sem repetir), posição sequencial, teto
  30, falha parcial declarada, todas falham = erro real, outra plataforma
  = 1 chamada; frontend 390×844 e 1280px: modal sem
  Shopee/Mercado Livre/Amazon/Outro, etapas Categoria→Período, payload
  TikTok Shop com `customUrl` vazio, link visível/copiar/abrir, alvos
  ≥56px, overflow zero, console zero, histórico antigo Shopee preservado
  na memória e no backup formato 9. Capturas em
  `ferramentas/testes/saida/v852/`.
- Regressões: v841 endpoint fixo **22/22**, v850 Worker Serper **13/13**,
  v851 link visível **12/12**, v801 **19/19**, v830 Variação Original
  **16/16**; `build --check` sincronizado.

## Limites

- Worker real não foi chamado nesta rodada (sem gastar crédito); para a
  pesquisa funcionar com as 3 consultas, Rafa precisa colar o Worker
  atualizado no Cloudflare e fazer Deploy (instrução acima).
- Sem iPhone/Safari/Android/leitor de tela reais; smoke histórico
  completo continua fora do verde, como na base.
- Não publicado no GitHub; publicação aguarda aprovação de Rafa.
