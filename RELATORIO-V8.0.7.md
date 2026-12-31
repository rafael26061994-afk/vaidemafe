# Radar Criativo Mafê v8.0.7 — correção de Vídeos campeões

Base: ZIP `vaidemafe-main` enviado por Rafa (v8.0.6). Auditoria em
Chromium real, 390×844 e 1280×900, nas cinco áreas e nas três
ferramentas de Vídeos campeões.

## Erros encontrados e corrigidos

1. **`dicaObjetivo is not defined`** ao abrir Vídeos campeões: a
   Função 2 usava função definida só no escopo da Função 3. Definida
   localmente na Função 2.
2. **`metricaReferencia is not defined`** na Função 3 ao listar
   referências importadas. Definida localmente, sem tratar
   visualização como venda.
3. **`METRICAS is not defined`** na Função 2 a cada interação,
   quebrando formulário, pedido e bloqueios. Definida localmente.
4. **Abas Buscar/Analisar/Criar não separavam**: a navegação guiada
   montava antes das seções Analisar/Criar existirem e nunca
   reorganizava; as três apareciam empilhadas. Agora observa a
   chegada/redesenho das seções e reorganiza, preservando a aba e
   o passo atuais e os IDs originais que cada função usa.
5. **Passo 1 invisível**: os passos eram `<section>` e a regra das
   cinco áreas esconde seções; filtros existiam mas não apareciam.
   Passos viraram `<div>`.
6. **Trocar objetivo apagava a referência escolhida** quando não
   havia a métrica do objetivo. A escolha manual é mantida.
7. **Cabeçalho estourava 390px** (rolagem horizontal de 28px,
   "Completo" cortado): botão de tema em 56px com rótulo visível e
   percentual de zoom oculto no celular; botões seguem ≥56px e
   "Mafê Bolsas" em uma linha.
8. **Voltar/Continuar cobertos** pelas abas fixas e longe do topo:
   controles no topo de cada ferramenta, abas sem sticky, botão
   sem corte de texto.
9. **Pedido de pesquisa** voltou a declarar explicitamente:
   autorização para ESTA pesquisa, conta de pesquisa separada
   somente leitura (nunca curtir/comentar/seguir/publicar/comprar,
   nunca a conta da loja), origem de CADA número, popularidade
   nunca é venda e PARE em verificação/captcha.

Nenhuma regra de lote, confiança, concordância ou autorização foi
afrouxada. Backup formato 9, cinco áreas e dois modos preservados.

## Testes (Chromium real)

- Função 1 Buscar: 26/26. Função 3 Analisar: 28/28.
  Função 2 Criar: 36/36.
- Novo teste v8.0.7: 12/12 (abas isoladas, 1 passo visível,
  Continuar avança, zero erros de console, sem rolagem
  horizontal, 390px e computador).
- Regressões sem navegador: todas as etapas aprovadas
  (19/19 na bateria v8.0.1 atualizada para v8.0.7).
- Espelho de vídeos: 26 × 34 campos idêntico.
- Smoke histórico: 147 verificações aprovadas até timeout pré-existente na fase 6.2 (não fecha verde, como nas bases anteriores); expectativas de versão do smoke atualizadas para v8.0.7.

Limites: sem iPhone/Safari, Android nem leitor de tela reais.
Nada publicado no GitHub nesta etapa.
