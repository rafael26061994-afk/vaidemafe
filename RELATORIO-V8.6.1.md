# Radar Criativo Mafê v8.6.1 — objetivo da pesquisa

Implementação local, sem publicar no GitHub e sem chamar Worker/Serper reais.
Todos os testes de rede usam mocks EXEMPLO interceptados.

## O que mudou

- A Pesquisa avançada ganhou etapa **2. Objetivo**, entre Categoria e
  Período, com seis escolhas de pelo menos 56px:
  **Vendas (conversão por sinais)** (padrão), **Salvamentos**, **Curtidas**,
  **Compartilhamentos**, **Comentários** e **Melhores vídeos no geral**.
- O objetivo vai no payload ao Worker (`objetivo`), entra na chave do cache
  de 24 horas e fica salvo no histórico/backup formato 9. Trocar o objetivo
  não reaproveita cache de outro objetivo.
- **Worker:** os termos das 3 consultas Serper mudam conforme o objetivo
  (ex.: vendas usa comprar/carrinho/preço/promoção/oferta/loja;
  salvamentos usa salvar/dica/organização/cabe tudo/tutorial).
- **Ordenação honesta:** se a API retornar a métrica do objetivo, ordena por
  ela e resultado sem métrica fica depois como “não informado”, nunca zero.
  Se não retornar, mantém a ordem da busca e declara isso. Em **Vendas**,
  sem métrica de vendas retornada, ordena por sinais textuais públicos de
  intenção de compra (carrinho/loja, preço/oferta, TikTok Shop/achadinhos,
  review), listando os sinais em cada card. **Sinal não é venda nem
  conversão confirmada.** Em Melhores no geral, sem métricas, é só seleção
  da busca pública, sem prometer ranking de desempenho.
- Cada card mostra posição para o objetivo, posição na ordem juntada da
  busca e a descrição da ordenação no topo dos resultados.

## Testes (mock, celular 390×844 e computador 1280px)

- Nova suíte v8.6.1: **16/16** — termos e ordenação por sinais em Vendas,
  ordenação por salvamentos retornados com ausente depois, objetivo inválido
  recusado, 6 opções ≥56px, payload/cache/histórico com objetivo, cache
  separado por objetivo, overflow e console zero.
- Regressões aprovadas: v8.6.0, v8.5.2, v8.5.1, v8.5.0, v8.4.1,
  Variação Original 16/16 e v8.0.1 19/19.
- `node build.js --check` sincronizado. Capturas em
  `ferramentas/testes/saida/v861/`.

## Limites honestos

- Worker/Serper reais não foram chamados. Para valer no uso, colar o
  `cloudflare/worker.js` novo no Worker `radar-mafe-search` e clicar em
  Deploy; o segredo `SERPER_API_KEY` continua o mesmo.
- A busca pública normalmente não retorna métricas estruturadas; nesse caso
  o objetivo orienta termos e sinais, sem inventar ranking.
- Sem iPhone/Safari, Android nem leitor de tela reais; smoke histórico
  completo continua fora do verde como na base.
- Nada publicado no GitHub nesta etapa.
