# Abrir e atualizar o Radar Criativo Mafê v8.6.3

## Abrir no computador

1. Extraia o ZIP inteiro para uma pasta.
2. Abra `index.html` no Chrome ou Edge.
3. Os dados ficam neste aparelho/navegador. O uso diário não exige conta nem internet.

## Abrir no celular

No Android, extraia o pacote e abra `index.html` em um navegador compatível. No iPhone/iPad, o comportamento de arquivos locais depende das limitações do Safari/iOS; para uso mais consistente, publique os arquivos pelo GitHub Pages e abra o endereço no Safari. O teste em aparelho físico ainda é necessário antes de considerar o iPhone homologado.

## Publicar ou atualizar pelo GitHub Pages

1. Faça backup no Radar antes de atualizar.
2. No repositório usado pelo site, substitua os arquivos do pacote mantendo seus nomes e caminhos.
3. Publique o conteúdo da pasta raiz pelo GitHub Pages. Preserve os nomes e a estrutura do ZIP. Não renomeie `index.html`, `sw.js`, `manifest.webmanifest`, `icon-192.png`, `icon-512.png` ou `videos.json`.
4. Abra o endereço publicado e atualize a página. O identificador do cache offline mudou para esta revisão; na primeira abertura com internet, o navegador busca a versão atualizada.
5. Confira Hoje, Produtos e Vídeos. Depois, faça um novo backup.

## Importante

- Não apague os dados do navegador durante a atualização. O ZIP não substitui nem apaga os dados locais.
- Guarde os backups fora do aparelho. A restauração deve ser conferida antes de aplicar.
- O Radar não cria conta, não sincroniza aparelhos e não envia dados automaticamente.
- O botão `npm run build` é para manutenção do código; abrir o Radar não exige Node.js nem instalação.


## Worker Serper.dev (v8.6.3)

O código pronto para colar no Cloudflare e as instruções do segredo `SERPER_API_KEY` estão em `cloudflare/worker.js` e `cloudflare/README.md`. Na v8.6.3, no TikTok Shop o Worker faz 3 consultas Serper.dev separadas (vídeos pelo `/videos`, produtos/anúncios e achadinhos da categoria pelo `/search`; 3 créditos, até 10 resultados cada), junta sem repetir link (teto de 30) e declara falha parcial real se parte falhar. O modal do Radar é só TikTok Shop (categoria, objetivo e período, plataforma fixa); pesquisas antigas de outras plataformas continuam legíveis no histórico/backup. Para atualizar: Cloudflare → Worker `radar-mafe-search` → Edit code (versão mais recente) → Ctrl+A, Delete, colar o `worker.js` novo → Deploy. O segredo `SERPER_API_KEY` continua o mesmo. No Radar, repetir a mesma categoria, objetivo e período em até 24 horas usa cache local com selo de data/hora, sem gastar créditos; **Forçar Nova Busca** atualiza e gasta 3 créditos. O pacote de prompts da Variação Original inclui HeyGen, Kling AI, Google Flow e CapCut. Na v8.6.3, cada card da pesquisa tem **Adicionar/Editar métricas** para preencher visualizações, curtidas, salvamentos, compartilhamentos, comentários, vendas estimadas e preço vistos no anúncio (aceita 80,5 mil / 80.5K / 80500 e 49,90), rotulados **(manual)** e separados da **(API)**; vazio é “não informado”, nunca zero, a ordenação pelo objetivo considera manual+API declarando o critério, venda manual é estimativa declarada, dá para limpar e desfazer, e tudo viaja no cache/histórico/backup formato 9, reaplicando em busca nova só pelo link idêntico com aviso. **O Worker atual continua valendo na v8.6.3: não precisa colar código novo.**

**Vídeos salvos da pesquisa de 01/01/2027 (v8.6.3):** os 5 vídeos de bolsa feminina grande coletados no TikTok ficam em **Vídeos → Vídeos campeões → ranking**, com selo, **Data da pesquisa: 01/01/2027 (coleta)**, link, autor, curtidas, comentários e compartilhamentos exibidos; salvamentos, preço e vendas são “não informado”. Eles ficam fora do cache de 24h e do histórico do Worker, não saem em limpeza automática e viajam no backup formato 9. Só Rafa exclui, em **Ver detalhes → Excluir este vídeo**, com confirmação e desfazer; a exclusão fica registrada e o vídeo não volta sozinho. No ranking, **Baixar planilha CSV/XLSX dos vídeos salvos** gera arquivo nas colunas do modelo mais `autor`, `data_pesquisa` e `origem_metricas`; célula vazia é não informado.
