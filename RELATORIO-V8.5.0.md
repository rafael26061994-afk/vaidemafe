# Radar Criativo Mafê v8.5.0 — Etapa 1 Worker + Serper.dev

- Novo `cloudflare/worker.js`, pronto para colar no Worker existente `radar-mafe-search`, e `cloudflare/README.md` com instruções.
- A chave fica somente como segredo `SERPER_API_KEY` no Cloudflare; nenhuma conta foi acessada e nenhuma chave foi incluída.
- TikTok Shop consulta a busca pública de vídeos da Serper.dev; Shopee, Mercado Livre, Amazon e Outro consultam a busca pública do domínio correspondente, sempre Brasil/português e com filtro do período escolhido.
- O Worker valida categoria/plataforma/período/URL, limita CORS às origens do Radar/local, deduplica links e devolve `resultados` + `avisoTransparencia`.
- Frontend: resultados agora são cards com posição na busca pública, título, trecho, data, criador/duração quando retornados, link original, origem Serper.dev e selos de visualizações/curtidas/salvamentos/compartilhamentos/comentários/vendas.
- Métrica ausente é **não informado** (null), nunca zero ou estimativa. Posição é ordem da busca, não ranking oficial de vendas; vendas privadas de concorrentes não vêm da Serper.dev.
- Salvar na Memória preserva cards, métricas e origem no histórico local/backup formato 9.
- Testes mock: nova suíte v850 13/13 (Worker unitário + Chromium 390×844/1280), v841 22/22, v801 19/19, v830 16/16 e build sincronizado.
- Limites: Worker real não foi alterado nem chamado com chave real nesta rodada; Rafa precisa colar o código, configurar o segredo e fazer Deploy no Cloudflare. Sem iPhone/Safari/Android/leitor de tela reais. Nada publicado no GitHub.
