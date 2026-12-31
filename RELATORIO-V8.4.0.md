# Radar Criativo Mafê v8.4.0 — Pesquisa avançada via Worker

- Botão 🔍 Pesquisa avançada ao lado de Novo Vídeo, em 2. Planejar e na área Vídeos atual.
- Modal em 3 etapas: categoria (6), plataforma (5, Outro exige URL) e período (3–90 dias).
- Endpoint Cloudflare Worker recolhível no topo, salvo no aparelho, padrão vazio.
- POST JSON `{categoria, plataforma, customUrl, periodo}`; loading; tabela posição/título/trecho/data/link original.
- Sem endpoint, erro ou retorno vazio: mensagem clara, nenhum dado fictício/simulado/estimado.
- Salvar na Memória do Radar grava histórico local registrado no backup formato 9.
- Testes v840 16/16 em 390×844 e 1280px com Worker interceptado só no teste; regressões v801 19/19 e v830 16/16.
- Limites: Worker real ainda não configurado/testado; sem iPhone/Safari/Android/leitor de tela reais; não publicado.
