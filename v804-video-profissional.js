#!/usr/bin/env node
'use strict';
const fs=require('fs');
const path=require('path');
const root=path.resolve(__dirname,'..','..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const checks=[];
function check(name,condition){checks.push({name,condition:!!condition});}
check('aplicativo e pacote estão na versão 8.0.6',pkg.version==='8.0.6'&&html.includes("const APP_VERSION='8.0.6'"));
check('cache offline foi atualizado',sw.includes('radar-mafe-v8.0.6-1'));
check('ranking oferece objetivo separado para views, curtidas, compartilhamentos, salvamentos, comentários e conversão',
  ['visualizacoes','curtidas','compartilhamentos','salvamentos','comentarios','vendas'].every(x=>html.includes('<option value="'+x+'">')));
check('objetivo de vendas ordena por pedidos atribuídos',html.includes("vendas:'pedidosAtribuidos'"));
check('pedidos, cliques e GMV só entram no ranking com origem Shop Analytics declarada',
  html.includes("if(['impressoesProduto','cliquesProduto','ctrProduto','pedidosAtribuidos'")&&html.includes("m.origem.tipo!=='shop_api_declarada'"));
check('métricas ampliadas aceitam impressões, cliques, CTR, conversão, GMV e retenção',
  ['impressoesProduto','cliquesProduto','ctrProduto','pedidosAtribuidos','taxaConversao','gmvAtribuido','tempoMedioVisualizacao','taxaConclusao'].every(x=>html.includes(x)));
check('pesquisa não pede credenciais e declara que conta pessoal não libera dados privados',
  html.includes('não peça senha, token, cookie, código de verificação')&&html.includes('A conta pessoal de pesquisa não libera esses dados'));
check('lote da pesquisa tem ID e data de importação',html.includes('getResearchSnapshot:function()')&&html.includes('importadoEm=i.registro.importadoEm||new Date().toISOString()'));
check('iniciar pesquisa usa redraw do escopo correto',html.includes("if(raiz){var s=raiz.querySelector('[data-v78-mostrar]');if(s)s.value=mostrar;desenhar();}")&&!html.includes("if(raiz){var s=raiz.querySelector('[data-v78-mostrar]');if(s)s.value=mostrar;desenharCartoesSomente();}"));
check('análise usa só o lote de pesquisa atual e não inventa conversão',
  html.includes('LOTE DA PESQUISA ATUAL')&&html.includes('SEM BENCHMARK DE CONVERSÃO NO LOTE ATUAL'));
check('objetivos de criação têm recomendações próprias',
  ['Curtidas:','Compartilhamentos:','Salvamentos:','Comentários:','Vendas/conversão:'].every(x=>html.includes(x)));
check('produto cadastrado carrega somente atributos confirmados',
  html.includes('data-v80-produto-salvo')&&html.includes("a.status==='confirmado'"));
check('criação rápida escolhe referência do objetivo e do lote atual',
  html.includes('function selecionarReferenciaPorObjetivo()')&&html.includes('getResearchSnapshot?window.RadarV78.getResearchSnapshot()'));
check('consentimento da esposa é específico, não persistido e obrigatório antes do upload',
  html.includes('id="svConsent"')&&html.includes("if($('svConsent'))$('svConsent').checked=false")&&html.includes('Envio bloqueado: confirme que sua esposa autorizou'));
check('endpoint ainda pede confirmação com destino antes de enviar',html.includes('Confirme que confia nesse serviço e está autorizado a enviar este conteúdo.'));
check('criação exige concordância específica dela',html.includes('registre a concordância explícita dela com ESTA criação'));
check('prompts proíbem paráfrase superficial e evasão de detecção',
  html.includes('Não basta trocar palavras, modelo ou produto')&&html.includes('sem paráfrase superficial'));
check('a pesquisa identifica que o Radar não autentica métricas importadas',html.includes('O Radar não autentica a origem dos dados que recebe.'));
check('abas e passos recebem cliques na fase de captura do painel',html.includes("panel.addEventListener('click',function(event){")&&html.includes("showStep(view,Number(view.dataset.v803Step||0)+(next?1:-1),true);\n    },true);"));
check('orienta a abrir o HTML em navegador que executa JavaScript',html.includes('A prévia de ZIP e a tela de arquivos do GitHub não executam o sistema.')&&html.includes('O Radar precisa de JavaScript para responder aos botões.'));
check('reporta falhas globais e rejeições de script no app',html.includes("window.addEventListener('error'")&&html.includes("window.addEventListener('unhandledrejection'")&&html.includes('radar-runtime-alert'));
let failures=checks.filter(x=>!x.condition);
checks.forEach(x=>console.log((x.condition?'OK ':'FAIL ')+x.name));
console.log((checks.length-failures.length)+'/'+checks.length+' verificações de vídeo profissional v8.0.6 aprovadas.');
process.exit(failures.length?1:0);
