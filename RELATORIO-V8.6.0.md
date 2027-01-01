# Radar Criativo Mafê v8.6.0 — Etapa 1: cache, Serper /videos e Google Flow

Implementação local autorizada por Rafa, sem publicar no GitHub e sem chamar
Worker/Serper reais. Todos os testes de rede usam mocks EXEMPLO interceptados.

## O que mudou

- **Cache de 24 horas no navegador** para a Pesquisa avançada: repetir a
  mesma categoria e período em até 24 horas mostra o resultado guardado
  neste aparelho, com selo de data/hora, sem chamar o Worker e sem gastar
  créditos do Serper.dev.
- Botão **Forçar Nova Busca** (mínimo de 56px) ignora o cache, chama o
  Worker de novo (3 créditos no TikTok Shop) e atualiza o cache.
- Período ou categoria diferente usa outra chave de cache; cache vencido
  após 24 horas não é usado; erro não entra no cache. O cache é local
  (`mafe_v86_cache_pesquisa_worker`) e não substitui o histórico salvo nem
  o backup formato 9.
- **Worker:** a primeira das 3 consultas do TikTok Shop é explicitamente
  pelo endpoint Serper `/videos`; as outras duas seguem pelo `/search`.
  Resultados de vídeo preservam criador/canal, data e duração quando a API
  os retorna, com fonte `Serper.dev /videos`; métrica ausente continua
  `null` / “não informado”, sem inventar vendas ou popularidade.
- **Google Flow** entrou no pacote de prompts da Variação Original, ao lado
  de HeyGen, Kling AI e CapCut, com instrução própria, arquivos listados e
  as mesmas regras de concordância datada, autorização específica de envio,
  produto fiel, prévia em c/d e rótulo de IA. Roteiro, fala, texto na tela
  e legenda continuam novos substanciais — não reescrita leve.
- Versão renumerada para **v8.6.0** em título, meta, `APP_VERSION`,
  manual interno/externo, `package.json`, cache offline e expectativas de
  teste. Backup formato 9, cinco áreas, dois modos e regras de lote,
  confiança, concordância e autorização preservados.

## Testes (mock, celular 390×844 e computador 1280px)

- Nova suíte v8.6.0: **19/19** — Worker `/videos` + 2×`/search`, primeira
  busca guarda cache, repetição usa cache com selo sem nova chamada,
  Forçar Nova Busca atualiza, período diferente e cache vencido chamam de
  novo, Google Flow no pacote com consentimento/autorização, alvos ≥56px,
  overflow zero e console zero nos dois tamanhos.
- Regressões: v8.5.2 **26/26**, v8.5.1 **12/12**, v8.5.0 **13/13**,
  v8.4.1 **22/22** (vazio/erro agora via Forçar Nova Busca, porque repetir
  os mesmos filtros usa o cache), Variação Original **16/16** e
  v8.0.1 **19/19**.
- `node build.js --check` sincronizado. Capturas conferidas visualmente:
  cache 390px/1280px e Google Flow 390px.

## Limites honestos

- Worker real e Serper.dev real **não** foram chamados nesta rodada; para
  valer no uso, Rafa precisa colar o `cloudflare/worker.js` novo no Worker
  `radar-mafe-search` e clicar em Deploy (o segredo `SERPER_API_KEY`
  continua o mesmo). O cache do Radar vale mesmo antes disso, porque é no
  navegador.
- Sem iPhone/Safari, Android nem leitor de tela reais; smoke histórico
  completo continua fora do verde como na base.
- Nada publicado no GitHub nesta etapa.
