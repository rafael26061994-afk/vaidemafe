#!/usr/bin/env node
/*
 * Regressões estáticas da v8.3.1: trava de amostra, privacidade,
 * aviso financeiro, alvos de toque e desfazer restauração visível.
 * Não altera dados do usuário nem executa o painel.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const raiz = path.resolve(__dirname, '..', '..');
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(raiz, 'package.json'), 'utf8'));
const sw = fs.readFileSync(path.join(raiz, 'sw.js'), 'utf8');
let total = 0, falhas = 0;
function check(nome, ok, detalhe='') {
  total++;
  if (!ok) falhas++;
  console.log(`${ok ? '✅' : '❌'} ${nome}${detalhe ? ' — ' + detalhe : ''}`);
}
function has(txt) { return html.includes(txt); }

check('versão do pacote é 8.3.1 (hotfix compatível)', pkg.version === '8.3.1');
check('versão apresentada no painel é 8.3.1', /const APP_VERSION='8\.3\.1'/.test(html) && /v8\.3\.1/.test(html));
check('cache offline foi atualizado após a correção', sw.includes('radar-mafe-v8.3.1-2'));
check('amostra exige fornecedor', has("if(!String(a.fornecedor||'').trim())faltam.push('fornecedor da amostra')"));
check('amostra exige prazo real positivo', has("numeroFaixa(a.prazoDias,1,365,true)===null"));
check('amostra exige custo final informado', has("numeroFaixa(a.custoFinal,0,1000000,false)===null"));
check('amostra exige os oito itens de inspeção física', ['fotosRegistradas','medidasConferidas','materialCorConferidos','costurasAcabamento','forroInterno','ziperFerragens','alcasFixacao','testeUso'].every(k => has(`chave:'${k}'`)));
check('gate de qualidade exige amostra completa', /var qualidadeOk=amostraCompletaOk&&/.test(html));
check('validador de amostra é compartilhado entre os módulos', has('camposFaltantesAmostra:camposFaltantesAmostra') && has('window.RadarV67.camposFaltantesAmostra(amostra)') && has('window.RadarV67.camposFaltantesAmostra(a).length===0'));
check('confiança baixa quando falta amostra completa', /!amostraCompletaOk\|\|acabamento===null/.test(html));
check('texto da confiança explica os requisitos reais da amostra', has('amostra física completa (fornecedor, notas, prazo, custo final e oito verificações)'));
check('fornecedor aprovado é comparado ao fornecedor da amostra', /var fornecedor=\(amostra&&amostra\.fornecedor\)/.test(html));
check('responsável pessoal migra para função e nome é removido', has('function sanitizeSupplierPrivacy()') && has('delete row.responsibleName') && has('responsibleRole'));
check('homologação antiga sem função comprovada volta para rascunho', has("if(!roleExistente&&row.status==='homologado'){row.status='rascunho';changed=true;}"));
check('trilha antiga redige nome mesmo com ação legada diferente', has('Redige qualquer detalhe legado com responsável em texto livre') && has("if(/respons[aá]vel\\s*:/i.test(String(row.detail||'')))"));
check('formulário não pede nome do responsável', has('Função de quem conferiu (obrigatório)') && !has("field('Responsável pela conferência (obrigatório)'"));
check('simulação parcial recebe alerta explícito', has('SIMULAÇÃO PARCIAL — NÃO USE PARA APROVAR LOTE.') && has('role="alert"'));
check('ação de desfazer fica no cartão principal de backup', has('data-v76-undo-ajuda') && has('data-v76-undo'));
check('botões, abas, resumos expansíveis e links de navegação mobile recebem 56px', /@media\(max-width:768px\)\{button,\[role=button\],\.area-tab,summary,nav a\{min-height:56px!important/.test(html) && has('summary{display:flex;align-items:center}'));
console.log(`\n${total - falhas}/${total} verificações da v8.3.1 aprovadas.`);
process.exit(falhas ? 1 : 0);
