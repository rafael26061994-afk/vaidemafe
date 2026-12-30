#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const htmlPath = path.join(root, 'index.html');
const sourcePath = path.join(__dirname, 'v81-profissional-plus.js');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const html = fs.readFileSync(htmlPath, 'utf8');
const source = fs.readFileSync(sourcePath, 'utf8').trim();
const open = '<script id="v81-professional-plus">';
const close = '</script>';
const start = html.indexOf(open);
const end = html.indexOf(close, start + open.length);
if (start < 0 || end < 0) throw new Error('Bloco profissional embutido não encontrado.');
if (!html.includes("const APP_VERSION='" + pkg.version + "'")) throw new Error('Versão do pacote e APP_VERSION não coincidem.');
const next = html.slice(0, start + open.length) + '\n' + source + '\n' + html.slice(end);
if (process.argv.includes('--check')) {
  if (next !== html) throw new Error('index.html diverge da fonte ferramentas/v81-profissional-plus.js. Rode npm run build.');
  console.log('Fonte profissional e HTML embutido sincronizados.');
} else {
  fs.writeFileSync(htmlPath, next, 'utf8');
  console.log('index.html atualizado a partir da fonte profissional.');
}
