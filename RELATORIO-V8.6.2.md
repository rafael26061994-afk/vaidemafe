# Radar Criativo Mafê v8.6.2 — métricas manuais na pesquisa

Implementação local, sem publicar no GitHub e sem chamar Worker/Serper reais
(nenhum crédito gasto). Todos os testes de rede usam mocks EXEMPLO
interceptados.

## O que mudou

- Cada card de resultado da Pesquisa avançada (Worker) ganhou o botão
  **➕ Adicionar métricas** — vira **✏️ Editar métricas** quando já há
  número manual — com alvo de 56px e largura total do card, fácil com
  uma mão.
- O formulário abre no próprio card, com campos grandes (56px) um
  abaixo do outro: **visualizações, curtidas, salvamentos,
  compartilhamentos, comentários, vendas estimadas e preço**.
  Aceita `80,5 mil`, `80.5K`, `80500`, `1,2 mil` e preço como `49,90`
  (guardado como número; preço em R$). Valor que não dá para entender
  é recusado com explicação, sem apagar o que já estava salvo.
- **Origem sempre declarada:** número preenchido pelo Rafa aparece como
  `Curtidas: 80.500 (manual)`; número da API aparece como
  `Curtidas: 5.000 (API)`; campo vazio continua **“não informado”**,
  nunca zero. O valor da API nunca é apagado: limpar o manual volta
  para a API ou para “não informado”.
- **Ordenação pelo objetivo considera manual + API** e declara o
  critério no topo da lista (ex.: objetivo Curtidas ordena por
  curtidas manuais/API, maior primeiro, sem número fica depois).
  Venda manual é **estimativa declarada, nunca venda confirmada**.
- **Limpar e desfazer:** “Limpar métricas manuais” volta ao estado
  anterior (API ou “não informado”) e reordena; “Desfazer última
  edição de métricas”, acima dos resultados, restaura os valores
  anteriores.
- **Persistência:** as métricas manuais ficam guardadas junto ao
  resultado no cache de 24 horas, no histórico da pesquisa
  (atualizado no lugar se a pesquisa já foi salva) e num registro por
  link (`mafe_v862_metricas_manuais_worker`) — tudo viajando no
  **backup formato 9**, sem mudar o formato: backups antigos, sem
  esse registro, continuam restaurando e abrindo normalmente.
  Ao reabrir pelo cache/histórico, as métricas continuam lá. Numa
  busca nova (cache vencido ou Forçar Nova Busca), são reaplicadas
  **só pelo link idêntico**, com aviso na tela para conferir se ainda
  valem — nenhum vínculo é inventado.
- Versão renumerada para **v8.6.2** em título, `APP_VERSION`, manual
  interno e externo (`MANUAL.md`, `README.md`, `ABRIR-O-RADAR.md`),
  `package.json`, cache offline (`radar-mafe-v8.6.2-1`) e
  expectativas de teste. Backup continua formato 9, 5 áreas, 2 modos,
  botões ≥56px e regras de lote/confiança/consentimento intactas.

## Worker

**O Worker atual continua valendo — Rafa não precisa colar código
novo** nem gastar crédito para usar as métricas manuais. Nenhuma
mudança em `cloudflare/worker.js`: a v8.6.2 é só no Radar
(frontend), sobre os resultados que o Worker já retorna.

## Testes (mock, celular 390×844 e computador 1280px)

- Nova suíte v8.6.2: **23/23** — abertura limpa sem dados de exemplo,
  forma antiga sem manuais abrindo com “não informado”, formulário
  com 7 campos e alvos ≥56px, salvar `80,5 mil`/`80.5K`/`49,90` com
  origem (manual) visível e vazio ≠ zero, reordenação por curtidas
  manuais/API com critério declarado, valor inválido recusado sem
  apagar o anterior, persistência em histórico/cache/backup formato
  9, reabertura pelo cache sem nova chamada, busca nova reaplicando
  pelo link idêntico com aviso, limpar voltando a “não informado”,
  desfazer restaurando, overflow zero e console zero nos dois
  tamanhos.
- Regressões aprovadas: v8.6.1 objetivo 18/18, v8.6.0 cache 19/19,
  v8.5.2 três consultas 28/28, v8.5.1 link visível 12/12, v8.5.0
  Worker Serper 13/13, v8.4.1 endpoint fixo 22/22, Variação
  Original 16/16 e v8.0.1 19/19.
- `node build.js --check` sincronizado. Capturas em
  `ferramentas/testes/saida/v862/`.

## Limites honestos

- Worker/Serper reais não foram chamados (só mocks); a primeira
  pesquisa real com métricas manuais ainda é do uso do Rafa.
- Sem iPhone/Safari, Android nem leitor de tela reais; smoke
  histórico completo continua fora do verde como na base.
- Nada publicado no GitHub nesta etapa: commit e tag locais na
  branch `v8.6.2-metricas-manuais`.
