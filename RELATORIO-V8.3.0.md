# Radar Criativo Mafê v8.3.0 — Etapa 3: Variação Original Anti-Plágio

Sobre a v8.2.0. Nada publicado no GitHub e Space/cartão não atualizados
nesta etapa. Nenhum vídeo foi gerado, nenhum clone foi usado e nenhum
arquivo foi enviado a outra IA.

## O que entrou

- Botão **🎬 Criar Variação Original (Anti-Plágio)** em cada cartão de
  campeão do ranking (Vídeos → Vídeos campeões → Buscar). O clique abre
  **Criar vídeo** com a referência, o tipo e o tamanho preenchidos e o
  título da variação, apagando confirmações anteriores.
- A variação preserva **somente gancho, ritmo e ordem das cenas**.
  Apresentadora/modelo, cenário e produto são trocados; roteiro, fala,
  texto na tela e legenda devem ser **novos e substancialmente
  diferentes** — o pedido diz expressamente que não é reescrita leve
  nem troca de palavras do original.
- Campo **Cenário novo** obrigatório quando a criação vem do botão
  Anti-Plágio; sem ele, o pedido e o pacote ficam bloqueados.
- Produto cadastrado fiel (nome, tipo, tamanho, cor, material,
  capacidade e fotos reais; vazio = não informado), formatos **a–d**,
  concordância explícita e datada dela antes de clone e de cada vídeo,
  prévia antes do final em **c/d** com nova concordância, autorização
  específica de envio nomeando destino e arquivos, rótulo de IA e live
  nunca com voz clonada ou gravada — tudo preservado da Função 2.
  Mudar referência, produto, formato, destino ou arquivos apaga as
  confirmações.
- **Pacote de prompts exportável** em 6.6.1 para **HeyGen**, **Kling AI**
  e **CapCut**: escolher a ferramenta muda o destino e apaga as
  confirmações anteriores; baixar (.md) ou copiar só funciona com
  concordância registrada e, havendo arquivos, autorização específica
  para aquele destino. O pacote lista os arquivos, a autorização (ou a
  ausência dela, com ordem de parar antes de enviar) e todas as regras
  anti-plágio, de fidelidade, rótulo e live. O Radar não envia nada.
- Manual único atualizado dentro e fora do sistema. Cinco áreas, dois
  modos, backup formato 9, regras de lote/confiança/consentimento,
  botões ≥56px e cabeçalho em uma linha preservados. Os campos novos
  (`variacaoOriginal`, `cenarioNovo`) viajam na coleção existente de
  criações, de forma aditiva.

## Testes

- Nova suíte `ferramentas/testes/v830-variacao-original.js`: **16/16**
  em Chromium 390×844 e 1280px — botão em cada campeão, clique abre
  Criar com referência, bloqueios sem cenário/concordância/autorização,
  pacote CapCut baixado e conferido, troca de destino apaga
  confirmações, formato c só roteiro+prévia, pacote Kling, alvos
  ≥56px, sem rolagem horizontal, console limpo nos dois tamanhos.
- Regressões aprovadas: v801 19/19, v807, v808, Função 1 (v78),
  Função 3 (v79), Função 2 (v80), Buscador Híbrido (v810) e Auditoria
  Cruzada (v820) 11/11, incluindo backup formato 9 cruzado com versões
  anteriores nas suítes que o exercitam.
- Espelho de vídeos: 26 vídeos × 34 campos idênticos.
- Capturas conferidas visualmente em
  `workspace/your_files/radar-v8.3.0-capturas/` (01–03), com dados
  EXEMPLO fictícios identificados.

## Limites honestos

- Sem teste em iPhone/Safari, Android ou leitor de tela reais.
- O smoke histórico completo não foi executado nesta etapa; segue com
  timeout/falhas antigas já declarados nas etapas anteriores.
- O pacote é um arquivo de prompts: HeyGen/Kling/CapCut não foram
  acessados, nenhum crédito foi gasto e a qualidade/originalidade do
  resultado final depende da ferramenta e da conferência humana da
  prévia contra as fotos reais e contra a referência.
- A concordância e a autorização são registros declarados no Radar; o
  sistema não confere a conversa com ela nem o envio fora do aparelho.
