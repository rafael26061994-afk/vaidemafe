# Relatório de entrega — Radar Criativo Mafê v8.0.1

**Base:** pacote `vaidemafe-v8.0.0.zip` recebido em 30/12/2026.  
**Escopo:** corrigir os pontos de maior risco encontrados na auditoria sem remover funcionalidades, sem introduzir conta/servidor e mantendo o painel em HTML único com dados locais.

## O que mudou

### 1. Amostra física realmente completa

A regra anterior considerava a amostra completa com apenas três notas. Agora são obrigatórios:

- fornecedor exato da amostra;
- nota de qualidade, acabamento e nota geral;
- prazo real de entrega entre 1 e 365 dias;
- custo final da amostra com frete informado;
- oito conferências: fotos, medidas, material/cor, costuras/acabamento, forro/bolsos, zíperes/ferragens, alças/fixações e teste de uso.

A falta de qualquer item deixa a amostra incompleta. Ela não libera `Testar piloto` nem `Aprovar lote`, e reduz a confiança. Registros antigos sem o novo checklist permanecem legíveis, mas precisam ser conferidos novamente. A amostra também precisa corresponder ao fornecedor do candidato quando esse vínculo existe.

### 2. Correção da integração entre módulos

O primeiro teste de navegador mostrou que a tela de cadastro conseguia salvar a amostra, mas o motor central de decisão acessava a função de validação em outro módulo isolado e podia lançar `ReferenceError`. O validador agora é exposto pelo módulo de amostras e consumido pelo motor e pelo painel de confiança. A regressão foi testada novamente com amostra incompleta e completa.

### 3. Privacidade de responsáveis

O formulário de fornecedor deixou de pedir nome pessoal e passou a pedir somente uma função interna. Na migração dos dados antigos:

- `responsibleName` e `nomeResponsavel` são removidos;
- um nome livre antigo não é interpretado como prova de função;
- uma homologação antiga sem função verificável volta para `rascunho` e requer nova conferência;
- registros de auditoria de homologação têm o trecho de responsável pessoal substituído por função genérica.

O Radar continua sem solicitar senhas. O backup pode conter informações comerciais e deve ser guardado com acesso controlado.

### 4. Aviso financeiro

Quando existe um resultado calculável, mas o cenário não é real, há custos ausentes ou o ponto de equilíbrio não pode ser medido, a tela mostra um aviso em destaque: **“SIMULAÇÃO PARCIAL — NÃO USE PARA APROVAR LOTE.”** O bloqueio do motor continua exigindo cenário real completo e plano de capital/giro.

### 5. Backup e uso mobile

- A ação `Desfazer restauração` fica visível no cartão principal de backup quando existe um ponto de restauração disponível.
- Botões, abas, links de navegação e controles expansíveis das áreas no mobile recebem alvo mínimo de 56px.
- O layout mantém as cinco áreas, os dois modos e a navegação em uma coluna no celular.

## Testes executados

| Verificação | Resultado |
|---|---:|
| Sintaxe de scripts embutidos | 59 JS + 2 JSON válidos |
| Espelho de vídeos | 26 × 34 = 884 valores conferidos |
| Regressões estáticas v8.0.1 | 19/19 aprovadas |
| Chromium 390 × 844 | cinco áreas navegadas nos modos Dia a dia e Completo; sem erros JS ou overflow horizontal; maior altura de página observada 2.482 px (2,94 telas) |
| Chromium 1280 × 900 | cinco áreas navegadas nos modos Dia a dia e Completo; sem erros JS ou overflow horizontal |
| Alvos de toque em áreas mobile verificadas | botões e controles expansíveis visíveis com altura ≥56px nos cinco espaços e nos dois modos |
| Amostra incompleta | salva como incompleta; decisão `Validar amostra`; confiança 30 |
| Amostra completa | reconhecida como completa; decisão permaneceu `Investigar` sem demais evidências e provas financeiras |
| Migração de responsável antigo | nome removido; homologação sem função verificável rebaixada para `rascunho` |
| Desfazer restauração | CTA visível quando existe marcador de restauração |

### Limitação do ambiente de navegador

A política do Chromium deste ambiente bloqueou a navegação direta tanto para `file://` quanto para o servidor HTTP local. Para testar a interface, o HTML foi inserido em `about:blank` com `page.set_content`; o `localStorage` foi simulado em memória. Portanto, o carregamento, as interações exercitadas, as dimensões e a lógica executada foram observados, mas isso **não equivale a testar persistência real no navegador do usuário nem a abertura por duplo clique**. A suíte Node completa com `playwright-core` não foi executada neste ambiente.

## O que não foi homologado

- Safari/iPhone e navegador Android físicos;
- leitor de tela real e uso prolongado com uma mão;
- todas as combinações de importação/restauração e reversão num aparelho físico;
- pesquisa atual real, documentos e capacidade de fornecedor, qualidade da primeira bolsa, custos/taxas reais e vendas;
- comportamento de ferramentas de IA externas, publicação no TikTok Shop e live real.

## Critério para declarar nota máxima

A versão corrige os defeitos de maior prioridade identificados na auditoria e os testes executados passaram. Não seria correto declarar nota 10 ou homologação comercial sem testes em aparelhos reais, teste completo de restauração/persistência no dispositivo e validação com uma bolsa, um fornecedor e custos reais. A recomendação é usar a v8.0.1 em teste controlado e não tratar uma amostra marcada manualmente como prova independente: as conferências ainda dependem da honestidade e da execução humana.
