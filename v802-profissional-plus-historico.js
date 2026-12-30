#!/usr/bin/env node
/*
 * Homologação estática da camada incremental profissional v8.0.2.
 * Não altera dados do usuário e não substitui a execução em navegador.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const raiz = path.resolve(__dirname, '..', '..');
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(raiz, 'ferramentas', 'v81-profissional-plus.js'), 'utf8');
const sw = fs.readFileSync(path.join(raiz, 'sw.js'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(raiz, 'package.json'), 'utf8'));
const manual = fs.readFileSync(path.join(raiz, 'MANUAL.md'), 'utf8');
let total = 0, falhas = 0;
function check(nome, ok, detalhe='') {
  total++;
  if (!ok) falhas++;
  console.log(`${ok ? '✅' : '❌'} ${nome}${detalhe ? ' — ' + detalhe : ''}`);
}
function hasBoth(token) { return js.includes(token) && html.includes(token); }
const inline = (html.match(/<script id="v81-professional-plus">([\s\S]*?)<\/script>/) || [])[1] || '';

check('Versão do pacote e aplicação é 8.0.2', pkg.version === '8.0.2' && /const APP_VERSION='8\.0\.2'/.test(html));
check('Cache offline foi versionado', sw.includes('radar-mafe-v8.0.2-1'));
check('Cinco áreas principais preservadas', ['Hoje','Produtos','Vídeos','Dinheiro','Mais'].every(x => html.includes(x)));
check('Nova capacidade ficou dentro da Gestão profissional', html.includes("tabButton('proplus','Plano & qualidade')") && html.includes("currentTab === 'proplus'"));
check('Camada de manutenção e script embutido estão sincronizados', inline.trim() === js.trim());
check('Esteira mostra as etapas de decisão existentes', ['Cadastro do produto','Pesquisa atual e demanda','Amostra + ficha + fotos','Fornecedor homologado','Cenário financeiro REAL','Plano de piloto / reposição','Aprovação final'].every(x => js.includes(x)));
check('Dossiê reúne evidências e decisão por produto', js.includes('function printDossier') && js.includes('Esteira e pendências') && js.includes('Financeiro REAL') && js.includes('Imprimir / salvar como PDF'));
check('Ficha técnica mestre inclui características físicas', ['material','cor','larguraCm','alturaCm','profundidadeCm','pesoGramas','capacidade','fechamento','compartimentos','alcas'].every(x => js.includes("'"+x+"'")));
check('Ficha mestre alimenta os pedidos A–D', (html.match(/fichaMestreNoPrompt\(/g)||[]).length >= 2 && html.includes('FICHA TÉCNICA MESTRE CONFIRMADA NO RADAR'));
check('Amostra exige três fotos reais e dados de inspeção', js.includes("['front','inside','detail']") && js.includes('inspectionConfirmed===true') && js.includes('delivery>=1') && js.includes('rating<=5'));
check('Defeito não resolvido ou sem reinspeção bloqueia a amostra', js.includes('defectResolved===true') && js.includes('reinspectionConfirmed===true') && js.includes('defectResolution'));
check('Medidas da amostra são comparadas com a ficha mestre', js.includes('medidas/peso da amostra divergem da ficha técnica'));
check('Fornecedor da amostra deve ser o fornecedor homologado', js.includes("V.norm(approved.supplierName)!==V.norm(sample.fornecedor)"));
check('Simulador exige financeiro REAL completo e isolado', js.includes('V.latestRealFinance(id)') && js.includes('Cenário REAL incompleto') && js.includes('não altera o financeiro REAL'));
check('Pesquisa competitiva expõe idade, datas ausentes e futuras', js.includes('coletas antigas') && js.includes('datas futuras') && js.includes('Registros sem data'));
check('Comparador separa formatos A, B, C e D e métricas próprias', js.includes('Comparador de formatos A, B, C e D') && js.includes("rows.filter(function(r){return r.status==='published';})"));
check('Métricas exigem fonte, data e valores válidos', js.includes('Métricas reais exigem a fonte do relatório') && js.includes('Métricas não podem ser negativas') && js.includes('A data de coleta das métricas não pode estar no futuro'));
check('Pedidos atribuídos não são inferidos de visualizações', js.includes('Pedidos atribuídos') && js.includes('Popularidade pública não aparece como venda da Mafê'));
check('Planejador guarda calendário, formato, gancho e CTA', js.includes('Agenda de produção e publicação') && js.includes('Gancho / abertura') && js.includes('CTA'));
check('Dossiê pode ser impresso/salvo em PDF sem servidor', js.includes('window.print()') && !js.includes('fetch('));
check('Pontos de recuperação usam SHA-256 quando disponível', js.includes('RadarV5.sha256js') && js.includes('SHA-256 JavaScript'));
check('Prévia compara contagem de coleções antes de restaurar', js.includes('function countCollection') && js.includes('atual ') && js.includes('ponto '));
check('Restauração cria cópia automática do estado anterior', js.includes('Cópia automática antes da restauração') && js.includes('var prior=buildSnapshot()'));
check('Restauração remove coleções que não existiam no ponto', js.includes('else global.localStorage.removeItem(k)') && js.includes('Coleções ausentes no ponto serão esvaziadas'));
check('Interface atualiza a lista logo após criar/restaurar ponto', js.includes('card.outerHTML=backupHtml()') && js.includes('details[details.length-1].open=true'));
check('Restauração restringe coleções a uma lista conhecida', js.includes('STORAGE_KEYS.indexOf(k)<0'));
check('Central de qualidade testa regras e alvos de toque', js.includes('function runQA') && js.includes('Alvos principais de toque com pelo menos 56 px'));
check('Modo de alcance é opcional e não oculta controles', js.includes('toggleOneHand') && js.includes('v81-one-hand') && js.includes('O modo não oculta controles'));
check('Controles e campos da camada têm alvo mínimo de 56 px', /\.v81-btn\{min-height:56px/.test(html) && /\.v81-field input,#v77-hub \.v81-field select,#v77-hub \.v81-field textarea\{width:100%;min-height:56px/.test(html));
check('Movimento reduzido e foco de teclado contemplados', html.includes('prefers-reduced-motion:reduce') && html.includes(':focus-visible'));
check('Manual descreve os recursos da versão', manual.toLowerCase().includes('plano & qualidade') && manual.toLowerCase().includes('dossiê') && manual.toLowerCase().includes('recuperação'));
check('Camada profissional permanece local e sem dependência remota', js.includes('Tudo é local') && !js.includes('fetch(') && !js.includes('XMLHttpRequest') && !js.includes('WebSocket'));
console.log(`\n${total - falhas}/${total} verificações adicionais da v8.0.2 aprovadas.`);
process.exit(falhas ? 1 : 0);
