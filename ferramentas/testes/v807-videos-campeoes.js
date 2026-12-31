#!/usr/bin/env node
/* v8.3.1 — regressão dos erros de Vídeos campeões: abas Buscar/
   Analisar/Criar, passos Voltar/Continuar, zero erro de console,
   cabeçalho sem rolagem horizontal em 390x844 e computador. */
'use strict';
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');
const raiz = path.resolve(__dirname, '..', '..');
const indexPath = process.argv[2] ? path.resolve(process.argv[2])
  : path.join(raiz, 'index.html');
const saida = process.argv[3] ? path.resolve(process.argv[3])
  : path.join(__dirname, 'saida', 'v807');
fs.mkdirSync(saida, { recursive: true });
let falhas = 0;
function ok(nome, cond, detalhe) {
  console.log(`${cond ? '✅' : '❌'} ${nome}${detalhe ? ' — ' + detalhe : ''}`);
  if (!cond) falhas++;
}
(async () => {
  const browser = await chromium.launch();
  for (const vp of [{ width: 390, height: 844 }, { width: 1280, height: 900 }]) {
    const ctx = await browser.newContext({ viewport: vp, isMobile: vp.width < 600, hasTouch: vp.width < 600 });
    const page = await ctx.newPage();
    const erros = [];
    page.on('pageerror', e => erros.push(e.message));
    page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
    await page.goto(pathToFileURL(indexPath).href);
    await page.waitForTimeout(1300);
    const base = await page.evaluate(() => ({
      versao: window.RadarV5 && window.RadarV5.APP_VERSION,
      formato: window.RadarV5 && window.RadarV5.BACKUP_FORMAT,
      overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth,
      areas: document.querySelectorAll('#v52Nav [data-v74-area]').length
    }));
    ok(`${vp.width}px: v8.3.1, backup 9, cinco áreas, sem rolagem horizontal`,
      base.versao === '8.3.1' && base.formato === 9 && base.areas === 5 && base.overflow <= 2,
      JSON.stringify(base));
    await page.evaluate(() => document.querySelector('#v52Nav [data-v74-area="videos"]').click());
    await page.waitForTimeout(400);
    await page.click('[data-v78-abrir]');
    await page.waitForTimeout(900);
    for (const tab of ['buscar', 'analisar', 'criar']) {
      await page.click(`[data-v78-tool="${tab}"]`);
      await page.waitForTimeout(450);
      const estado = await page.evaluate(t => {
        const views = [...document.querySelectorAll('[data-v78-view-content]')];
        const ativa = views.find(v => v.getAttribute('data-v78-view-content') === t);
        const passos = ativa ? [...ativa.querySelectorAll('[data-v803-step]')] : [];
        return {
          soAtiva: views.every(v => v.hidden === (v.getAttribute('data-v78-view-content') !== t)),
          altura: ativa ? Math.round(ativa.getBoundingClientRect().height) : 0,
          passos: passos.length,
          visiveis: passos.filter(s => !s.hidden && s.getBoundingClientRect().height > 0).length,
          continuar: !!(ativa && ativa.querySelector('[data-v803-step-next]'))
        };
      }, tab);
      ok(`${vp.width}px: aba ${tab} mostra só ela, 1 passo visível, com Continuar`,
        estado.soAtiva && estado.altura > 200 && estado.passos >= 2 &&
        estado.visiveis === 1 && estado.continuar, JSON.stringify(estado));
      if (vp.width === 390) await page.screenshot({ path: path.join(saida, `aba-${tab}-390.png`) });
    }
    /* Continuar/Voltar de verdade na aba Buscar */
    await page.click('[data-v78-tool="buscar"]');
    await page.waitForTimeout(400);
    const antes = await page.evaluate(() =>
      document.querySelector('[data-v78-view-content="buscar"]').dataset.v803Step);
    await page.click('[data-v78-view-content="buscar"] [data-v803-step-next]');
    await page.waitForTimeout(350);
    const depois = await page.evaluate(() => ({
      passo: document.querySelector('[data-v78-view-content="buscar"]').dataset.v803Step,
      pedidoVisivel: document.querySelector('[data-v78-pedido]').getBoundingClientRect().height > 0
    }));
    ok(`${vp.width}px: Continuar avança o passo e mostra o pedido`,
      antes === '0' && depois.passo === '1' && depois.pedidoVisivel,
      JSON.stringify(depois));
    ok(`${vp.width}px: zero erros de console/página`, erros.length === 0,
      [...new Set(erros)].join(' | ') || 'nenhum');
    if (vp.width === 1280) await page.screenshot({ path: path.join(saida, 'buscar-computador.png') });
    await ctx.close();
  }
  await browser.close();
  console.log(falhas ? `\n${falhas} falha(s) na v8.3.1.` : '\nTodos os testes da v8.3.1 aprovados.');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
