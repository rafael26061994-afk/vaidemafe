# Abrir e atualizar o Radar Criativo Mafê v8.7.5

**v8.7.5 — Criar vídeo original no topo, ranking honesto e limite
visível:** tocar em **Criar vídeo original** (num campeão, num
resultado recente ou na aba Criar vídeo) abre o **topo do passo 1**
mostrando o **vídeo escolhido**, o aviso da **autorização dela** e o
botão **Continuar** na primeira tela, um passo por vez; os avisos
longos ficam em **Saiba mais** e a concordância dela continua sendo
registrada no **passo 5**, só para aquela criação — sem isso o pedido
fica bloqueado. No **ranking** e nos cartões da Pesquisa avançada,
posição (#1, #2…) só para quem tem o número usado na ordem; quem não
tem vai para o fim **sem posição**, nunca 1º sem número e nunca zero.
A tela da **Pesquisa avançada** mostra o **limite do dia da busca:
20 buscas novas por dia nesta rede e 60 no total** (repetir pesquisa
guardada por 24 horas não conta nem gasta crédito). Esse limite só
fica valendo **depois** de colar o código novo da busca no Cloudflare
e clicar em **Deploy** (instruções em `cloudflare/README.md`); sem
esse Deploy, o Radar não afirma que o limite já está ativo. Nenhuma
senha fica no Radar. As telas de Vídeos estão em linguagem de loja,
mantendo a origem de cada número.

**Vídeos compactos e busca protegida (v8.7.2):** ranking e resultados
recentes mostram os 3 primeiros vídeos em cartões compactos, com
**Ver mais**; o botão de cada campeão é **Criar vídeo original**. A
busca da Pesquisa avançada só aceita chamadas do Radar e tem limite
de 20 buscas novas por dia por rede e 60 no total — cole o código
novo da busca no Cloudflare uma vez (instruções em
`cloudflare/README.md`).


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


## Worker Serper.dev (v8.7.2)

O código pronto para colar no Cloudflare e as instruções do segredo `SERPER_API_KEY` estão em `cloudflare/worker.js` e `cloudflare/README.md`. Na v8.7.2, no TikTok Shop o Worker faz 3 consultas Serper.dev separadas (vídeos pelo `/videos`, produtos/anúncios e achadinhos da categoria pelo `/search`; 3 créditos, até 10 resultados cada), junta sem repetir link (teto de 30) e declara falha parcial real se parte falhar. O modal do Radar é só TikTok Shop (categoria, objetivo e período, plataforma fixa); pesquisas antigas de outras plataformas continuam legíveis no histórico/backup. Para atualizar: Cloudflare → Worker `radar-mafe-search` → Edit code (versão mais recente) → Ctrl+A, Delete, colar o `worker.js` novo → Deploy. O segredo `SERPER_API_KEY` continua o mesmo. No Radar, repetir a mesma categoria, objetivo e período em até 24 horas usa o resultado guardado com selo de data/hora, sem gastar créditos; **Forçar Nova Busca** atualiza e gasta 3 créditos. Os textos prontos para colar do Criar vídeo original incluem HeyGen, Kling AI, Google Flow e CapCut. Na v8.7.2, cada card da pesquisa tem **Adicionar/Editar métricas** para preencher visualizações, curtidas, salvamentos, compartilhamentos, comentários, vendas estimadas e preço vistos no anúncio (aceita 80,5 mil / 80.5K / 80500 e 49,90), rotulados **(manual)** e separados da **(busca pública)**; vazio é “não informado”, nunca zero, a ordenação pelo objetivo considera manual+busca pública declarando o critério, venda manual é estimativa declarada, dá para limpar e desfazer, e tudo viaja no resultado guardado/histórico/backup formato 9, reaplicando em busca nova só pelo link idêntico com aviso. **Na v8.7.2 é preciso colar o Worker novo no Cloudflare e clicar em Deploy para o objetivo 🎯 Todos os objetivos funcionar na busca real (segredo `SERPER_API_KEY` continua o mesmo).**

**🎯 Todos os objetivos — melhores chances de venda (v8.7.2):** novo objetivo no seletor da Pesquisa avançada. As 3 consultas combinam os termos de todos os objetivos — vídeos com intenção de compra, salvamentos e comentários; produtos/anúncios com preço, link, carrinho e cupom; achadinhos com review, salvar e compartilhar — cada uma com `num=10`, sem repetir link, teto de 30, 3 créditos e falha parcial declarada. A ordem é por “chances de venda” usando só os sinais disponíveis: números da busca pública ou manuais (salvamentos e comentários pesam mais, depois compartilhamentos, curtidas e visualizações; vendas são estimativa rotulada) somadas aos sinais textuais públicos (preço, link, carrinho, TikTok Shop, achadinhos, cupom etc.). Ausência é **não informado**, nunca zero. Cada card explica por que entrou na posição, listando os sinais encontrados e o critério: **sinal, não venda confirmada**, e não é ranking oficial. O objetivo entra na chave do resultado guardado por 24 horas, no histórico e no backup formato 9. Nos resultados, o **Comparativo por tamanho** agrupa por pequena/média/grande/não declarado só pelo que o título/trecho declara (sem inventar tamanho), com quantidade, força dos sinais, faixa de preço exibida quando houver e recomendação cautelosa de amostra/piloto pequeno — nunca lote só por sinal. **Para usar na busca real, cole o Worker novo da v8.7.2 no Cloudflare e clique em Deploy** (o segredo `SERPER_API_KEY` continua o mesmo); sem isso, o Worker antigo recusa o objetivo `todos`.

**Vídeos salvos da pesquisa de 01/01/2027 (v8.7.2):** os 5 vídeos de bolsa feminina grande coletados no TikTok ficam em **Vídeos → Vídeos campeões → ranking**, com selo **📌 Salvo da pesquisa de 01/01/2027**, link, autor, curtidas, comentários e compartilhamentos exibidos; salvamentos, preço e vendas são “não informado”. Eles ficam fora do resultado guardado por 24 horas e do histórico do Worker, não saem em limpeza automática e viajam no backup formato 9. Só Rafa exclui, em **Ver detalhes → Excluir este vídeo**, com confirmação e desfazer; a exclusão fica registrada e o vídeo não volta sozinho. No ranking, **Baixar planilha CSV/XLSX atualizada (recentes + salvos)** gera arquivo nas colunas do modelo mais `autor`, `data_pesquisa`, `origem_metricas`, `preco`, `titulo`, `objetivo_pesquisa`, `periodo_dias` e `registro`; célula vazia é não informado.

**Modelo e especificação (v8.7.2):** cards da Pesquisa avançada mostram modelo/especificação só quando declarados no título/trecho da busca pública (rotulado) ou preenchidos por você (manual); ausente é **não informado**, nunca chute. Comparativo por tamanho lista os modelos declarados; planilha ganhou `modelo`/`especificacao` (célula vazia = não informado). Na v8.7.2 cole o código novo da busca no Cloudflare (proteção e limite diário).
**Contraste WCAG AA, ranking visível e resultados recentes (v8.7.2):** tema claro e escuro (inclusive o tema escuro do aparelho) conferidos com contraste WCAG AA — texto normal de pelo menos 4,5:1, texto grande e contornos de controles de pelo menos 3:1 — em títulos, botões, campos, links, placeholders, desativados/inativos, navegação, cartões, foco e na janela da Pesquisa avançada (corrigido o texto azul-marinho apagado sobre fundo escuro). Em **Vídeos → Vídeos campeões**, o **ranking aparece direto na tela** com os 5 vídeos salvos (link completo, métricas e data), e os resultados de uma nova Pesquisa avançada aparecem em **Resultados recentes**, recentes primeiro, sem duplicar link já no ranking e sem ressuscitar vídeo excluído. **Baixar planilha CSV/XLSX atualizada (recentes + salvos)** gera `videos-campeoes-atualizada.csv/.xlsx` com recentes primeiro, depois os salvos, incluindo métricas (manual rotulado na origem), modelo, especificação, data, objetivo e origem; célula vazia é não informado. Na v8.7.2 cole o código novo da busca no Cloudflare (proteção e limite diário).

**Salvar a planilha (v8.7.2):** se **Baixar planilha CSV/XLSX atualizada** ou **Baixar Modelo CSV** não baixar nada no cartão do Muse ou no iPhone (download bloqueado sem aviso), o arquivo fica **pronto na tela**, logo abaixo do botão, com **Salvar arquivo** (escolha **Salvar em Arquivos**), **Abrir arquivo**, **Baixar novamente** e **Copiar conteúdo da planilha** para colar no Excel/Planilhas. A tela diz que a planilha está pronta e onde conferir; não afirma que baixou sem o aparelho confirmar. Gerar a planilha não faz pesquisa nova nem gasta créditos. Na v8.7.2 cole o código novo da busca no Cloudflare (proteção, limite diário e objetivo 🎯 Todos).

