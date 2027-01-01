# Radar Criativo Mafê v8.6.3 — vídeos salvos da pesquisa de 01/01/2027

Data: 01/01/2027 · Branch local `v8.6.3-videos-salvos-pesquisa` ·
**Não publicado no GitHub. Worker/Serper reais não chamados nesta rodada.**

## O que mudou

- Os 5 vídeos de bolsa feminina grande coletados no TikTok em
  01/01/2027 (hashtag #bolsafemininagrande, Populares), com a
  autorização de Rafa, entram na coleção permanente de
  **Vídeos campeões** (`mafe_v78_videos_campeoes_v1`), fora do
  cache de 24h e do histórico do Worker:
  1. Cintia Pessoa (@cintiapeople) — 80.500 curtidas, 440
     comentários, 6.162 compartilhamentos —
     https://www.tiktok.com/@cintiapeople/video/7679415878013734151
  2. Cintia Pessoa (@cintiapeople) — 11.300 curtidas, 101
     comentários, 1.180 compartilhamentos —
     https://www.tiktok.com/@cintiapeople/video/7689800499708742930
  3. Cintia Pessoa (@cintiapeople) — 11.500 curtidas, 93
     comentários, 1.236 compartilhamentos —
     https://www.tiktok.com/@cintiapeople/video/7704522818427358471
  4. Lua Alves (@lualvescampos) — 4.494 curtidas, 42 comentários,
     325 compartilhamentos —
     https://www.tiktok.com/@lualvescampos/video/7716877270056570133
  5. Clara (@tipsdaclara) — 6.430 curtidas, 97 comentários, 814
     compartilhamentos —
     https://www.tiktok.com/@tipsdaclara/video/7664708471392046357
- Cada card mostra selo “📌 Salvo da pesquisa de 01/01/2027 · não
  sai em limpeza automática” e **Data da pesquisa: 01/01/2027
  (coleta)** visível, sem abrir detalhes. Métricas com selo
  “exibido no TikTok”; salvamentos, preço, vendas e demais
  ausentes são “não informado”, nunca zero. Popularidade não é
  venda.
- **Proteção:** nenhuma limpeza automática remove os salvos
  (cache/histórico do Worker podem expirar/limpar sem tocá-los).
  Só Rafa exclui, em Ver detalhes → **Excluir este vídeo**, com
  confirmação inline (Cancelar mantém), desfazer na sessão e
  registro da exclusão em
  `mafe_v863_videos_salvos_excluidos` (backup formato 9), para o
  vídeo excluído não voltar sozinho ao recarregar/restaurar.
- **Planilha:** no ranking, botões **Baixar planilha CSV** e
  **Baixar planilha XLSX** dos vídeos salvos, nas 11 colunas do
  modelo mais `autor`, `data_pesquisa` (01/01/2027) e
  `origem_metricas`; célula vazia = não informado. XLSX gerado
  no aparelho, sem biblioteca externa, validado com openpyxl
  (6 linhas × 14 colunas).
- Versão v8.6.3 em título, APP_VERSION, manual interno/externo,
  README, ABRIR-O-RADAR, package.json, cache offline e
  expectativas de teste. Backup formato 9, 5 áreas, 2 modos,
  alvos ≥56px e regras intactos. Worker não foi alterado.

## Testes

- Nova suíte `ferramentas/testes/v863-videos-salvos-pesquisa.js`:
  **25/25** em Chromium 390×844 e 1280px — 5 salvos visíveis com
  data da pesquisa, links/autores/métricas exatos, downloads
  CSV/XLSX, limpeza de cache/histórico sem excluir, backup
  formato 9, confirmação/cancelar/excluir/não voltar/desfazer,
  overflow e console zero. Capturas conferidas visualmente.
- Regressões: v862 métricas manuais, v861 objetivo, v860
  cache/Google Flow, v852 três consultas, v830 Variação
  Original 16/16, v820 Auditoria Cruzada 11/11, v810 Buscador
  Híbrido, v78 Vídeos campeões e v801 19/19 aprovadas
  (contagens ajustadas pelos 5 salvos permanentes);
  `build --check` sincronizado.

## Limites

- Sem iPhone/Safari/Android/leitor de tela reais; smoke
  histórico completo fora do verde como na base.
- Métricas são as exibidas na coleta de 01/01/2027 e mudam com o
  tempo; salvamentos/preço/vendas não foram exibidos.
- Limpar os dados do site no navegador apaga tudo que está no
  aparelho, inclusive os salvos e o registro de exclusão —
  backup formato 9 continua sendo a rede de segurança.
