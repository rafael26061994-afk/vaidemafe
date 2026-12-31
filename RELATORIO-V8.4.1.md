# Radar Criativo Mafê v8.4.1 — Pesquisa avançada com endpoint fixo

- Botão 🔍 Pesquisa avançada conferido ao lado de ➕ Novo Vídeo, em 2. Planejar e na área Vídeos atual.
- Modal em 3 etapas: categoria (6 opções), plataforma (TikTok Shop, Shopee, Mercado Livre, Amazon, Outro com URL obrigatória exibida ao marcar) e período (3, 5, 7, 15, 30, 45, 60, 90 dias).
- Campo de endpoint removido: POST fixo para https://radar-mafe-search.rafael-26061994.workers.dev com Content-Type application/json e body exato {categoria, plataforma, customUrl, periodo} (periodo em dias, número).
- Loading: "Buscando modelos mais vendidos em tempo real...".
- Resultados de data.resultados: avisoTransparencia no topo; #posicao, titulo, trecho, dataDetectada e botão Abrir Anúncio Original (link, target _blank).
- Vazio: "Nenhum anúncio público foi encontrado para esta combinação exata de filtros e período". Erro: mensagem real do servidor/HTTP/conexão. Nenhum dado fictício, simulado ou estimado no JavaScript.
- 💾 Salvar na Memória do Radar grava em localStorage (mafe_v84_pesquisas_worker, com avisoTransparencia), coleção registrada no backup formato 9.
- Testes v841 22/22 em 390x844 e 1280px com endpoint interceptado (mock só no teste: sucesso, loading, vazio, erro 502); build --check sincronizado; regressões v801 19/19 e v830 16/16.
- Limites: Worker real não chamado nesta rodada (só mock); sem iPhone/Safari/Android/leitor de tela reais; não publicado no GitHub.
