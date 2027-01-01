# Radar Criativo Mafê v8.7.2 — Criar vídeo original funcionando

Data: 01/01/2027 · Branch `v8.7.2-criar-video-original` (base v8.7.1).
**Nada publicado no GitHub. Worker/Serper reais não chamados e
nenhum crédito gasto; testes somente com dados EXEMPLO isolados.**
Regras de lote/confiança/consentimento, dados e backup formato 9
sem mudança. Nenhum vídeo gerado, nenhum clone usado, nada enviado
a outra IA.

## Defeitos da v8.7.1 e correção

1. Campeão restaurado/importado com id numérico: o botão guardava o
   id como texto e a busca com igualdade estrita não achava o vídeo,
   retornando em silêncio. Correção: busca tolerante a id
   número/texto.
2. Resultados recentes da Pesquisa avançada não tinham botão
   "🎬 Criar vídeo original". Correção: botão nos resultados
   recentes e também na aba Criar vídeo.
3. A confirmação de preparação ia para um elemento oculto e a aba
   Criar vídeo não ativava o modo original. Correção: confirmação
   visível no passo 1; referência não encontrada avisa na tela em
   vez de silêncio.

Preservados: cenário novo obrigatório, confirmações anteriores
apagadas ao ativar, consentimento datado da esposa e autorização
específica de envio antes de qualquer pedido; 5 áreas, 2 modos,
alvos ≥56px, contraste WCAG AA, ranking com 3 cartões compactos +
Ver mais, linguagem de loja.

## Testes

- Nova suíte `v872-criar-video-original`: 21/21 em 390×844 e 1280px
  (campeão com id numérico, recente, aba Criar direta, referência
  inexistente com aviso, bloqueio sem consentimento/autorização,
  botões ≥56px, console limpo, sem rede).
- Regressões: v830 16/16, v871 30/30, v866 40/40, v867 35/35,
  v870 21/21, v801 19/19, v820 11/11, v808/v807/v78 aprovadas.
- `node build.js --check`: fonte e HTML embutido sincronizados.

## Limites conhecidos

- Imprimir e copiar o próprio endereço continuam inertes dentro do
  iframe do cartão (limite do cartão, não do sistema).
- Sem teste em iPhone/Safari real nem leitor de tela.
- Worker real não chamado nesta versão.
