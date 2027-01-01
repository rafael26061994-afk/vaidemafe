# Radar Criativo Mafê v8.6.4 — 🎯 Todos os objetivos (melhores chances de venda)

Data: 01/01/2027 · Branch local `v8.6.4-todos-objetivos` ·
**Não publicado no GitHub. Worker/Serper reais não chamados nesta rodada
(só mocks); nenhum crédito gasto.**

## O que mudou

- Novo objetivo **🎯 Todos os objetivos — melhores chances de venda**
  (`objetivo: "todos"`) no seletor da Pesquisa avançada (primeiro da
  lista, alvo ≥56px, explicação curta), entrando na chave do cache de
  24 horas, no histórico e no backup formato 9.
- **Worker** (`cloudflare/worker.js`, idêntico ao entregável
  `radar-mafe-worker-serper.js`): as 3 consultas combinam os termos de
  todos os objetivos — 1) vídeos com intenção de compra, salvamentos e
  comentários (`/videos`); 2) produtos/anúncios com preço, link,
  carrinho e cupom (`/search`); 3) achadinhos com review, salvar e
  compartilhar (`/search`) — cada uma `num=10`, dedupe por link, teto
  de 30, falha parcial declarada e aviso de transparência atualizado
  (3 créditos, ordem da busca pública reorganizada pelos sinais, não é
  ranking oficial).
- **Ordenação honesta por “chances de venda”** (Worker e Radar, com
  métricas manuais incluídas): salvamentos e comentários pesam mais,
  depois compartilhamentos, curtidas e visualizações; vendas retornadas
  ou manuais entram como **estimativa rotulada**; sinais textuais
  públicos (preço, link, carrinho, TikTok Shop, achadinhos, cupom,
  salvar, compartilhar, comentar, review, viral) somam. Ausência é
  **não informado**, nunca zero. Cada card do objetivo todos explica
  **por que está nesta posição**, listando sinais encontrados, métricas
  informadas com origem (API/manual), o que está não informado e o
  critério — **sinal, não venda confirmada**. Nenhuma métrica inventada.
- **📐 Comparativo por tamanho** nos resultados (todos os objetivos):
  agrupa por pequena/média/grande/**não declarado** só pelo tamanho
  detectado no título/trecho público (nunca deduzido da categoria),
  com quantidade, melhor posição, sinais somados, força média dos
  sinais (índice interno de ordenação, declarado como não-métrica),
  faixa de preço exibida quando houver (texto público ou manual) e
  **recomendação cautelosa** de amostra/piloto pequeno do tamanho com
  sinais médios mais fortes — nunca lote só por sinal; sem declaração
  ou com sinais fracos/empatados, declara que não há base para
  recomendar tamanho nem investir só por esta busca.
- Tamanho detectado e preço exibido no texto público aparecem em cada
  card. Preservados: 5 áreas, 2 modos, backup formato 9, regras de
  lote/confiança/consentimento, alvos ≥56px, cabeçalho em uma linha a
  390px, link visível/copiável, métricas manuais, os 5 vídeos salvos de
  01/01/2027 protegidos e planilha CSV/XLSX.
- Versão v8.6.4 em título, `APP_VERSION`, manual interno e externo,
  README, ABRIR-O-RADAR, `package.json`, cache offline
  (`radar-mafe-v8.6.4-1`) e expectativas de teste.

## Testes (mocks, sem rede real)

- Nova suíte `ferramentas/testes/v864-todos-objetivos.js`: **23/23** —
  Worker direto com fetch mockado (3 consultas combinadas `num=10`,
  dedupe, créditos/aviso, salvamentos/comentários+sinais vencendo
  curtidas/views isoladas, tamanho/preço detectados, explicação,
  falha parcial declarada) e Radar em Chromium 390×844 e 1280px
  (7 objetivos ≥56px, payload `todos`, ordem por chances, explicação
  em cada card, comparativo com grupos/faixa/recomendação, métrica
  manual reordenando, cache 24h separando objetivo, histórico e
  backup formato 9, cabeçalho em uma linha, overflow e console zero).
  Capturas conferidas visualmente.
- Regressões aprovadas: v863 vídeos salvos, v862 métricas manuais,
  v861 objetivo (atualizada para 7 objetivos), v860 cache/Google
  Flow, v852 três consultas, v851 link visível, v850 Worker Serper,
  v841 endpoint fixo, v830 Variação Original 16/16, v820 Auditoria
  Cruzada 11/11, v810 Buscador Híbrido/planilha e v801 19/19;
  `node build.js --check` sincronizado.

## Limites e próximo passo

- **Para o objetivo todos funcionar na busca real, Rafa precisa colar
  o Worker novo no Cloudflare e clicar em Deploy**: Workers & Pages →
  `radar-mafe-search` → Edit code (versão mais recente) → Ctrl+A →
  Delete → colar todo o `radar-mafe-worker-serper.js` → Deploy. O
  segredo `SERPER_API_KEY` continua o mesmo. Sem isso, o Worker antigo
  recusa `objetivo: "todos"` com erro real (nada é inventado). A
  primeira busca real depois do Deploy consome 3 créditos.
- A ordem é reorganização da busca pública por sinais declarados —
  não é ranking oficial de vendas do TikTok Shop, e popularidade não
  é venda. Tamanho/preço só quando declarados no título/trecho.
- Sem iPhone/Safari/Android/leitor de tela reais; smoke histórico
  completo fora do verde como na base. v8.6.4 **não publicada** no
  GitHub (aguarda aprovação de Rafa).
