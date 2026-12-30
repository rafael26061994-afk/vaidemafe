#!/usr/bin/env node
/*
 * Confere, campo a campo, a lista oficial de vídeos de referência embutida no
 * index.html (`const videos = [...]`) contra o espelho dados/videos.json.
 *
 * Uso:
 *   node ferramentas/verificar-videos.js          -> só confere (sai com erro se divergir)
 *   node ferramentas/verificar-videos.js --gerar  -> regenera dados/videos.json a partir do index.html
 *
 * A fonte oficial é a lista do index.html (é o que o painel lê, inclusive offline).
 */
'use strict';
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '..');
const htmlPath = path.join(raiz, 'index.html');
const jsonPath = path.join(raiz, 'dados', 'videos.json');

// Extrai o array `const videos = [ ... ];` respeitando strings e escapes,
// sem executar código do painel.
function extrairVideos(html) {
  const marcador = 'const videos = [';
  const inicio = html.indexOf(marcador);
  if (inicio < 0) throw new Error('Não encontrei "const videos = [" no index.html.');
  let i = inicio + marcador.length - 1; // posição do '['
  let profundidade = 0;
  let emString = null;
  let escapado = false;
  for (; i < html.length; i++) {
    const c = html[i];
    if (emString) {
      if (escapado) escapado = false;
      else if (c === '\\') escapado = true;
      else if (c === emString) emString = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') emString = c;
    else if (c === '[' || c === '{') profundidade++;
    else if (c === ']' || c === '}') {
      profundidade--;
      if (profundidade === 0) {
        return JSON.parse(html.slice(inicio + marcador.length - 1, i + 1));
      }
    }
  }
  throw new Error('Array de vídeos não terminou (colchetes desbalanceados).');
}

function comparar(esperado, atual, caminho, diferencas) {
  if (Object.is(esperado, atual)) return;
  const tipoE = Array.isArray(esperado) ? 'array' : typeof esperado;
  const tipoA = Array.isArray(atual) ? 'array' : typeof atual;
  if (esperado === null || atual === null || tipoE !== tipoA || tipoE !== 'object' && tipoE !== 'array') {
    diferencas.push(`${caminho}: index.html=${JSON.stringify(esperado)} × videos.json=${JSON.stringify(atual)}`);
    return;
  }
  const chaves = new Set([...Object.keys(esperado), ...Object.keys(atual)]);
  for (const chave of chaves) {
    comparar(esperado[chave], atual[chave], `${caminho}.${chave}`, diferencas);
  }
}

function main() {
  const gerar = process.argv.includes('--gerar');
  const html = fs.readFileSync(htmlPath, 'utf8');
  const videos = extrairVideos(html);
  if (!Array.isArray(videos) || videos.length === 0) {
    throw new Error('A lista de vídeos do index.html está vazia ou inválida.');
  }
  const ids = videos.map(v => v && v.ID);
  const duplicados = ids.filter((id, idx) => ids.indexOf(id) !== idx);
  if (duplicados.length) throw new Error(`IDs duplicados no index.html: ${[...new Set(duplicados)].join(', ')}`);

  if (gerar) {
    fs.mkdirSync(path.dirname(jsonPath), { recursive: true });
    fs.writeFileSync(jsonPath, JSON.stringify(videos, null, 2) + '\n', 'utf8');
    console.log(`dados/videos.json regenerado a partir do index.html: ${videos.length} vídeos.`);
    return;
  }

  if (!fs.existsSync(jsonPath)) {
    console.error('dados/videos.json não existe. Gere com: node ferramentas/verificar-videos.js --gerar');
    process.exit(1);
  }
  const espelho = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  const diferencas = [];
  comparar(videos, espelho, 'videos', diferencas);
  if (diferencas.length) {
    console.error(`Divergências entre index.html e dados/videos.json (${diferencas.length}):`);
    for (const d of diferencas.slice(0, 50)) console.error(' - ' + d);
    if (diferencas.length > 50) console.error(` ... e mais ${diferencas.length - 50}.`);
    console.error('Se a mudança foi intencional no index.html, regenere o espelho com --gerar.');
    process.exit(1);
  }
  const campos = videos.reduce((n, v) => n + Object.keys(v).length, 0);
  console.log(`✅ idênticas: ${videos.length} vídeos × ${videos[0] ? Object.keys(videos[0]).length : 0} campos (${campos} valores conferidos)`);
}

try {
  main();
} catch (erro) {
  console.error('Erro ao verificar vídeos:', erro.message);
  process.exit(1);
}
