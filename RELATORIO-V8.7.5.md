# Radar Criativo Mafê v8.7.5 — correção: tocar em Criar vídeo original abre

Data: 01/01/2027 · Branch `v8.7.5-criar-video-original-abre`.
**Nada publicado no GitHub. Worker/Serper reais não chamados;
nenhum vídeo gerado, nenhum clone usado, nada enviado a outra IA.**
Regras de lote/confiança, consentimento datado, autorização
específica, dados e backup formato 9 sem mudança.

## O que o Rafa relatou

No cartão v8.7.4, tocar em **Criar vídeo original** não abriu.

## Reprodução e causa

- O Space/cartão real (`radar-criativo-mafe`, versão v69) estava
  byte a byte igual ao `index.html` da v8.7.4 — não era versão
  errada no cartão.
- Em Chromium 390×844 (abertura limpa, resultado recente, aba
  Criar, iframe como o cartão e toque imediato) a v8.7.4 abria.
  Ou seja: o caminho funcionava no teste local, mas dependia de
  uma sequência frágil no aparelho real:
  1. clique programático na aba Criar;
  2. rolagem **suave** (`behavior:'smooth'`) da navegação de
     passos brigando com a rolagem para o topo;
  3. montagem preguiçosa das abas/passos terminando **depois**
     do toque e podendo esconder a tela Criar de novo;
  4. qualquer erro ao redesenhar o formulário antes de abrir
     interrompia a abertura em silêncio.
- No cartão/iPhone, essa combinação pode terminar com a tela
  escondida ou fora do topo — para quem tocou, "não abriu".

## Correção (só a abertura; nenhuma regra mudou)

- `abrirCriarOriginal` agora força, sem animação: aba Criar
  selecionada, só o **passo 1** visível, vídeo escolhido e
  autorização dela atualizados, topo na tela — e **reafirma**
  em 80/250 ms caso a montagem termine depois do toque (sem
  puxar de volta quem já avançou de passo).
- Navegação de passos sem rolagem suave no caminho.
- Toque no botão tratado em captura (nenhuma camada antiga
  engole o toque) e, se preparar o vídeo falhar, a tela Criar
  abre mesmo assim no passo 1 com aviso visível — nunca silêncio.
- Topo um pouco mais compacto (sem reduzir alvos de 56px): em
  390×844 o **Continuar** termina em 749px, acima da navegação
  inferior, com vídeo escolhido e autorização dela na mesma tela.
- Avisos longos continuam em **Saiba mais** fechado; a
  concordância datada continua no **passo 5** e, sem ela, o
  pedido continua bloqueado (testado).

## Testes

- Nova suíte `ferramentas/testes/v875-criar-video-original-abre.js`
  (`npm run test:v875`): **9/9** — abertura limpa tocando no
  campeão salvo, toque imediato sem esperar a montagem, resultado
  recente, iframe 390×844 como o cartão, computador 1280px,
  trava sem concordância, console limpo e zero rede.
- Regressões: v874 26/26, v872 21/21, v830 16/16, v807 aprovada,
  v801 19/19; `node build.js --check` sincronizado.
- Suíte v80 (Função 2) segue com 5 falhas pré-existentes de
  expectativa antiga (conta 2 campeões, hoje são 7 com os 5
  vídeos salvos de 01/01/2027; e referências a V8.6.7) — não é
  desta correção e não foi mexida aqui.
- Capturas em `~/workspace/your_files/radar-v8.7.5-capturas/`.

## Limites conhecidos

- Sem teste em iPhone/Safari real nem leitor de tela; a
  conferência final é o toque do Rafa no cartão atualizado.
- Imprimir e copiar o próprio endereço continuam inertes dentro
  do iframe do cartão (limite do cartão, não do sistema).
