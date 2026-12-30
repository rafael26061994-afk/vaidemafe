#!/usr/bin/env node
/*
 * Roda as verificações automatizadas do Radar Criativo Mafê:
 * 1) sintaxe de todos os blocos <script> do index.html (+ JSON embutido válido)
 * 2) espelho dados/videos.json idêntico à lista oficial do index.html
 * 3) smoke em navegador real (ferramentas/testes/smoke.js), se o Playwright estiver instalado
 *
 * Uso: node ferramentas/testes/rodar-todos.js [--sem-navegador]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const raiz = path.resolve(__dirname, '..', '..');
let falhas = 0;

function etapa(nome, fn) {
  try {
    fn();
    console.log(`✅ ${nome}`);
  } catch (e) {
    falhas++;
    console.log(`❌ ${nome} — ${String(e.message || e).split('\n').slice(0, 6).join('\n')}`);
  }
}

etapa('Sintaxe dos scripts embutidos no index.html', () => {
  const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
  const blocos = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  if (!blocos.length) throw new Error('Nenhum bloco <script> encontrado.');
  let js = 0, json = 0;
  blocos.forEach(([, attrs, codigo], i) => {
    if (/\bsrc=/.test(attrs)) throw new Error(`Bloco ${i + 1} carrega script externo (o painel deve ser arquivo único).`);
    const tipo = (attrs.match(/type=["']([^"']+)/) || [])[1] || '';
    if (tipo.includes('json')) {
      JSON.parse(codigo);
      json++;
    } else {
      // Compila sem executar: pega erro de sintaxe sem rodar o painel.
      new Function(codigo);
      js++;
    }
  });
  console.log(`   ${js} blocos JavaScript + ${json} blocos JSON válidos`);
});

etapa('Espelho dados/videos.json confere com o index.html', () => {
  execFileSync(process.execPath, [path.join(raiz, 'ferramentas', 'verificar-videos.js')],
    { stdio: 'inherit' });
});

etapa('Regressões de segurança e UX da v8.0.1', () => {
  execFileSync(process.execPath, [path.join(__dirname, 'v801-regressoes.js')],
    { stdio: 'inherit' });
});

if (!process.argv.includes('--sem-navegador')) {
  etapa('Smoke em navegador real (desktop, escuro e celular)', () => {
    execFileSync(process.execPath, [path.join(__dirname, 'smoke.js')], { stdio: 'inherit' });
  });
} else {
  console.log('⏭️  Smoke em navegador pulado (--sem-navegador).');
}

console.log(falhas ? `\n${falhas} etapa(s) com falha.` : '\nTodas as etapas aprovadas.');
process.exit(falhas ? 1 : 0);
