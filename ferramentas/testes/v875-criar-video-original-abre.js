#!/usr/bin/env node
/* v8.7.5 — toque em Criar vídeo original abre de verdade no topo
   do passo 1 (campeão salvo, resultado recente, aba Criar, toque
   imediato e dentro de iframe como o cartão), um passo por vez,
   avisos em Saiba mais, autorização dela visível e trava sem
   concordância datada intacta. Sem rede, sem Worker real. */
'use strict';
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');
const raiz = path.resolve(__dirname, '..', '..');
const indexPath = process.argv[2] ? path.resolve(process.argv[2])
  : path.join(raiz, 'index.html');
const saida = process.argv[3] ? path.resolve(process.argv[3])
  : path.join(__dirname, 'saida', 'v875');
fs.mkdirSync(saida, { recursive: true });
let falhas = 0, total = 0;
function ok(n, c, d) {
  total++; console.log(`${c ? '✅' : '❌'} ${n}${d ? ' — ' + d : ''}`);
  if (!c) falhas++;
}
async function estado(page) {
  return page.evaluate(() => {
    const q = s => document.querySelector(s);
    const caixa = s => {
      const el = q(s); if (!el) return null;
      const r = el.getBoundingClientRect();
      return { texto: el.textContent.trim().slice(0, 300),
        top: Math.round(r.top), bottom: Math.round(r.bottom),
        visivel: r.width > 0 && r.height > 0 && !el.closest('[hidden]') };
    };
    const passos = [...document.querySelectorAll('#v80-criar [data-v803-step]')];
    const saiba = q('#v80-criar .v874-saiba');
    return {
      versao: (document.title.match(/v8\.7\.5/) || [])[0] || '',
      passoAtual: passos.findIndex(s => !s.hidden),
      passosVisiveis: passos.filter(s => !s.hidden).length,
      escolhido: caixa('[data-v874-escolhido]'),
      esposa: caixa('[data-v874-esposa]'),
      continuar: caixa('[data-v874-continuar]'),
      controles: caixa('#v80-criar .v803-step-controls'),
      saibaFechado: !!saiba && !saiba.open,
      tabCriar: q('[data-v78-tool="criar"]') &&
        q('[data-v78-tool="criar"]').getAttribute('aria-selected'),
      banner: q('[data-v80-original-banner]') &&
        q('[data-v80-original-banner]').textContent,
    };
  });
}
function topoOk(e, altura) {
  return e.passoAtual === 0 && e.passosVisiveis === 1 &&
    e.tabCriar === 'true' &&
    e.controles && e.controles.visivel && e.controles.top >= -2 &&
    e.controles.top < 120 &&
    e.escolhido && e.escolhido.visivel &&
    /Vídeo escolhido/.test(e.escolhido.texto) &&
    e.esposa && e.esposa.visivel &&
    /Autorização dela/.test(e.esposa.texto) &&
    /passo 5/.test(e.esposa.texto) &&
    e.continuar && e.continuar.visivel &&
    e.continuar.bottom <= altura - 60 &&
    e.saibaFechado;
}
async function abrirCampeoes(page, espera) {
  await page.locator('#v52Nav [data-v74-area="videos"]').first().tap();
  await page.waitForTimeout(350);
  await page.locator('[data-v78-abrir]').first().tap();
  if (espera) await page.waitForTimeout(espera);
}
(async () => {
  const html = fs.readFileSync(indexPath, 'utf8');
  ok('v8.7.5 em título/APP_VERSION, backup formato 9, sem chave no HTML',
    /v8\.7\.5 — Pesquisa, vídeos e decisões/.test(html) &&
    /APP_VERSION='8\.7\.5'/.test(html) &&
    /BACKUP_FORMAT=9/.test(html) && !html.includes('SERPER_API_KEY'));
  const trecho803 = html.slice(html.indexOf('v803-video-guided-navigation'),
    html.indexOf('v803-mobile-finishing-fixes'));
  ok('abertura determinística sem rolagem suave no caminho',
    /forcarTopoCriarOriginal/.test(html) &&
    !/behavior:'smooth'/.test(trecho803));

  const browser = await chromium.launch();
  try {
    /* 1) abertura limpa, toque no campeão salvo (como o Rafa) */
    let ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true, hasTouch: true });
    let page = await ctx.newPage();
    const erros = [];
    page.on('pageerror', e => erros.push(e.message));
    page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
    page.on('request', r => {
      if (/^https?:/.test(r.url())) erros.push('rede: ' + r.url());
    });
    await page.goto(pathToFileURL(indexPath).href,
      { waitUntil: 'load', timeout: 60000 });
    await page.waitForTimeout(1200);
    await abrirCampeoes(page, 800);
    await page.screenshot({ path: path.join(saida, '01-antes-390x844.png') });
    const btn = page.locator('[data-v78-variacao]').first();
    await btn.scrollIntoViewIfNeeded();
    await btn.tap();
    await page.waitForTimeout(1000);
    let e = await estado(page);
    ok('390x844 limpo: toque no campeão abre topo do passo 1 completo',
      topoOk(e, 844) && /preparado/.test(e.banner || ''),
      JSON.stringify(e));
    await page.screenshot({ path: path.join(saida, '02-passo1-390x844.png') });

    /* trava: sem concordância, pedido bloqueado no passo 6 */
    for (let i = 0; i < 5; i++) {
      const prox = page.locator('#v80-criar [data-v803-step-next]');
      await prox.scrollIntoViewIfNeeded(); await prox.tap();
      await page.waitForTimeout(300);
    }
    const pedido = await page.locator('[data-v80-pedido]').inputValue();
    ok('trava intacta: sem concordância dela o pedido fica bloqueado',
      /Pedido bloqueado/.test(pedido) && /concordância/.test(pedido));
    ok('console limpo e zero rede no fluxo limpo', erros.length === 0,
      erros.join(' | '));
    await ctx.close();

    /* 2) toque imediato, sem esperar a montagem preguiçosa */
    ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true, hasTouch: true });
    page = await ctx.newPage();
    await page.goto(pathToFileURL(indexPath).href,
      { waitUntil: 'load', timeout: 60000 });
    await page.waitForTimeout(400);
    await abrirCampeoes(page, 0);
    const btn2 = page.locator('[data-v78-variacao]').first();
    await btn2.scrollIntoViewIfNeeded();
    await btn2.tap();
    await page.waitForTimeout(1200);
    e = await estado(page);
    ok('390x844 toque imediato: abre topo do passo 1 mesmo assim',
      topoOk(e, 844), JSON.stringify(e));
    await ctx.close();

    /* 3) resultado recente + botão da aba Criar */
    ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true, hasTouch: true });
    page = await ctx.newPage();
    await page.addInitScript(() => {
      localStorage.setItem('mafe_v84_pesquisas_worker', JSON.stringify([{
        criadoEm: new Date().toISOString(),
        categoria: 'Bolsas femininas grandes', objetivo: 'todos',
        periodo: 30,
        resultados: [{ posicao: 1, titulo: 'EXEMPLO recente bolsa',
          link: 'https://www.tiktok.com/@exemplo/video/777',
          criador: '@exemplo', fonte: 'busca pública',
          metricas: { curtidas: 10 } }],
      }]));
    });
    await page.goto(pathToFileURL(indexPath).href,
      { waitUntil: 'load', timeout: 60000 });
    await page.waitForTimeout(1200);
    await abrirCampeoes(page, 800);
    const recente = page.locator('[data-v78-variacao-recente]').first();
    await recente.scrollIntoViewIfNeeded();
    await recente.tap();
    await page.waitForTimeout(1000);
    e = await estado(page);
    ok('390x844 recente: abre topo do passo 1 com o vídeo escolhido',
      topoOk(e, 844) && /EXEMPLO recente bolsa/.test(e.escolhido.texto),
      JSON.stringify(e));
    await page.screenshot({ path: path.join(saida, '03-recente-390x844.png') });
    await ctx.close();

    /* 4) dentro de iframe, como o cartão/Space */
    const wrap = path.join(saida, 'cartao.html');
    fs.writeFileSync(wrap,
      '<!doctype html><meta name=viewport content="width=device-width,' +
      'initial-scale=1"><body style="margin:0">' +
      '<div style="height:90px">cartão</div>' +
      '<iframe src="' + pathToFileURL(indexPath).href + '" ' +
      'style="width:390px;height:754px;border:0;display:block"></iframe>');
    ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true, hasTouch: true });
    page = await ctx.newPage();
    await page.goto(pathToFileURL(wrap).href,
      { waitUntil: 'load', timeout: 60000 });
    await page.waitForTimeout(1800);
    const frame = page.frames()[1];
    await abrirCampeoes(frame, 800);
    const btnF = frame.locator('[data-v78-variacao]').first();
    await btnF.scrollIntoViewIfNeeded();
    await btnF.tap();
    await page.waitForTimeout(1200);
    e = await estado(frame);
    ok('iframe 390x844 (cartão): toque abre topo do passo 1',
      topoOk(e, 844), JSON.stringify(e));
    await page.screenshot({ path: path.join(saida, '04-cartao-390x844.png') });
    await ctx.close();

    /* 5) computador */
    ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    page = await ctx.newPage();
    await page.goto(pathToFileURL(indexPath).href,
      { waitUntil: 'load', timeout: 60000 });
    await page.waitForTimeout(1200);
    await page.locator('#v52Nav [data-v74-area="videos"]').first().click();
    await page.waitForTimeout(350);
    await page.locator('[data-v78-abrir]').first().click();
    await page.waitForTimeout(800);
    const btnP = page.locator('[data-v78-variacao]').first();
    await btnP.scrollIntoViewIfNeeded();
    await btnP.click();
    await page.waitForTimeout(1000);
    e = await estado(page);
    ok('1280px: toque abre topo do passo 1 completo',
      topoOk(e, 900), JSON.stringify(e));
    await page.screenshot({ path: path.join(saida, '05-passo1-1280.png') });
    await ctx.close();
  } finally { await browser.close(); }
  console.log(falhas ? `\n${falhas} falha(s) na v8.7.5.`
    : '\nTodos os testes da v8.7.5 aprovados.');
  process.exit(falhas ? 1 : 0);
})().catch(err => { console.error(err); process.exit(1); });
