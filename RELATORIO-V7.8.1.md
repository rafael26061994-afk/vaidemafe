# Radar Criativo Mafê v7.8.1 — correção do cabeçalho mobile

Data: 30/12/2026 · Branch local `v7.8.0-videos-campeoes`, sobre a v7.8.0 (`a194af7`) · **Não publicado, Space não atualizado, Função 2/3 não iniciadas.**

## O que mudou

Só o cabeçalho no celular (CSS) e a versão. Em 390×844, “Mafê Bolsas” ficava em duas linhas (“Mafê” / “Bolsas”) porque o bloco da marca tinha largura fixa de 74px. Agora a marca usa a largura do próprio nome, sem quebra (`white-space:nowrap`, sem `max-width`), e o espaço veio de respiros menores nos grupos de controles (zoom/tema e alternador Dia a dia/Completo), sem encolher alvo de toque.

Medido em Chromium 390×844, sem dados:

- Nome “Mafê Bolsas”: **1 linha** (`Range.getClientRects().length === 1`), 70px de largura, marca inteira com 89px.
- Sem rolagem horizontal: **390/390**.
- Botões visíveis do cabeçalho, todos **56×56px** e dentro da tela: −, +, tema, Dia a dia e Completo (último termina em 386px).
- Altura do cabeçalho: 71px (antes 75px).
- Computador 1280px inalterado, sem rolagem horizontal e sem erros de console.

Nenhuma regra, função ou dado mudou: Função 1 “Vídeos campeões”, lote/confiança, cinco áreas/dois modos, Gestão profissional em Mais, manual único, Hoje, arquivar, Registrar rápido e backup formato 9 preservados.

## Testes

- `node ferramentas/testes/v78-videos-campeoes.js index.html <pasta-capturas>` — **28/28** (Função 1 completa + as duas verificações novas do cabeçalho; backup formato 9 cruzado com v7.7.2 e v7.6.3 nos dois sentidos; capturas 390px e computador, dados EXEMPLO fictícios identificados).
- `node ferramentas/testes/rodar-todos.js --sem-navegador` — sintaxe 57 JS + 2 JSON e espelho de vídeos 26×34 aprovados.
- Smoke de regressão (`ferramentas/testes/smoke.js`, versão esperada 7.8.1): não fecha verde, como já acontecia na base v7.8.0/v7.7.2. Melhor rodada: **186 ✅** até o timeout de 240s na fase 6.7. As verificações de cabeçalho do smoke (fase 59 e identidade v5.9) **passam** após o alinhamento do bloco da marca (altura 71px, menor alvo 56px, topos 7/7/6). Falhas restantes são flakes pré-existentes da base (fase 54 “sem botão Registrar”, fase 5.9 backup/comentário), sem relação com esta correção de CSS.

## Capturas

Em `radar-v7.8.1-capturas/` nos entregáveis: `01-hoje-390.png` (cabeçalho corrigido), `02-videos-campeoes-vazio-390.png`, `03-previa-importacao-390.png`, `04-ranking-exemplo-390.png` e `05-ranking-exemplo-computador.png`.

## Limites honestos

Sem iPhone/Safari, Android nem leitor de tela reais (Chromium 390×844 e 1280px). No computador, o rótulo “Escuro” do botão de tema continua parcialmente cortado como já estava na v7.8.0 — fora do escopo desta correção.
