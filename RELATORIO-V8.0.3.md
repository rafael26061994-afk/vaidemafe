# Radar Criativo Mafê v8.0.3 — relatório de correções e validação

## Escopo

Este pacote reúne as correções da auditoria v8.0.2 e os ajustes pedidos para celular. Não alterei registros salvos, critérios de compra, checklist de inspeção, regras de negócio, permissões nem travas de autorização.

## Correções e melhorias

1. **Vídeos campeões:** três abas exclusivas (Buscar, Analisar meu vídeo, Criar vídeo); um passo aberto por vez; Voltar/Continuar preservam o texto e reiniciam a rolagem do passo.
2. **Controles sem resposta:** corrigi um fechamento extra no script da Função 1. O erro de sintaxe impedia o módulo de Vídeos campeões de carregar. Adicionei checagem de sintaxe no runner e mantive os botões com alvos de toque explícitos.
3. **Celular 390×844:** cada conteúdo de passo rola dentro de uma área limitada, e a suíte mede a altura do conjunto e ausência de rolagem horizontal. O ranking começa com cinco vídeos e oferece Ver mais.
4. **Hoje:** os cartões dos produtos mantêm alvo de toque de 56 px; no celular, títulos e motivos longos são resumidos para caberem três cartões com menos rolagem. O teste de navegador mede o terceiro cartão contra a barra inferior.
5. **Tema Claro/Escuro:** o botão passou a ter largura fixa de 88 px e texto em uma linha, para o rótulo não sair do retângulo.
6. **Resposta do Muse:** as duas ocorrências “Cole o JSON que o Muse devolveu” foram trocadas por “Cole a resposta do Muse”.
7. **Amostras:** produtos com dados faltantes avisam que a amostra precisa das conferências atuais e listam os campos que faltam. A mesma validação continua ativa.
8. **Correções profissionais mantidas:** fornecedores e cotações com IDs/histórico; inspeções ligadas à amostra e fornecedor corretos; métricas após publicação; comparações por coorte; limites centrais de atualidade; simulações financeiras claramente rotuladas; recuperação via importador central; conexões externas opcionais com destino/escopo informado.

## Verificações realizadas nesta sessão

- Regressões estáticas: **19/19** aprovadas.
- Contratos profissionais: **31/31** aprovados.
- Build check: fonte profissional sincronizada com o HTML.
- Catálogo: **26 vídeos × 34 campos (884 valores)** idênticos entre JSON e HTML.
- Sintaxe: **61 scripts JavaScript e 2 JSON** embutidos, mais **17 arquivos JavaScript** do projeto/testes.
- A suíte `v803-ui-guiada.js` foi ligada ao runner e ao workflow do GitHub. Ela cobre cliques, tema, Hoje com três cartões, passos guiados, preservação de texto, ranking e capturas em `ferramentas/testes/saida/v803-ui-guiada/`.

## Validação pendente

Chromium e as capturas não foram executados nesta sessão. A política do navegador bloqueou abrir o HTML local, e este ambiente não disponibiliza o Playwright executável. Assim, os cliques e o ajuste visual ainda não têm resultado confirmado em navegador. O workflow está configurado para rodar Chromium e arquivar as capturas após uma execução permitida.

O ZIP está preparado para revisão. Nada foi publicado no GitHub. Safari/iPhone, Android, leitor de tela, aparelho físico, persistência real e operação comercial continuam sem homologação.
