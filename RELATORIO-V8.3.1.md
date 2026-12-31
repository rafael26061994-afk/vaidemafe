# Radar Criativo Mafê v8.3.1 — adoção do hotfix

Adotado em 2026-12-31, com autorização de Rafa, a partir do pacote
`radar-mafe-v8.3.0-atualizado.zip` (certificação externa), renumerado
para v8.3.1 para não confundir com a v8.3.0 já publicada.

## O que entrou do pacote
- Favicon embutido (ícone na aba do navegador) — única mudança no
  código do painel (398 bytes); nenhuma tela, regra ou fluxo mudou.
- `build` corrigido: `node build.js` / `npm run build` apontam para a
  raiz e o HTML fica sincronizado com a fonte profissional.
- Cache offline renovado (`radar-mafe-v8.3.1-2`).
- Documentação: `ABRIR-O-RADAR.md` reescrito, README com a versão no
  topo, manual com caminho de manutenção corrigido e
  `RELATORIO-FINAL.md` de certificação.

## Ajustes da adoção
- Renumeração completa para 8.3.1 (título, APP_VERSION, manual
  interno e externo, package.json, cache, testes).
- Expectativas de cache dos testes v79/v80 corrigidas para `-2`.

## Testes (Chromium, celular 390x844 e computador 1280)
- build --check sincronizado; v801 19/19; Função 1, Função 2 e
  Função 3 aprovadas; v807 e v808 aprovadas; Buscador Híbrido
  aprovado com backup cruzado v8.0.8; Auditoria Cruzada 11/11;
  Variação Original 16/16.
- Backup formato 9, regras de lote/confiança/concordância intactos.

## Limites
- Sem iPhone/Safari/Android/leitor de tela reais; smoke histórico
  completo continua fora do verde, como na base.
- Nenhuma melhoria de desempenho ou de criação de vídeo nesta versão.
- Não publicado no GitHub nesta etapa (aguarda aprovação de Rafa).
