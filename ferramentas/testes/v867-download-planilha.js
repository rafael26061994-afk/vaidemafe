#!/usr/bin/env node
/* v8.6.7 — download da planilha no cartão/iframe (iPhone):
   painel com compartilhar/salvar, abrir, baixar de novo e copiar
   conteúdo; retorno honesto (pronta, não "baixada" sem confirmação).
   Mocks EXEMPLO só no teste; Worker/Serper reais nunca chamados. */
'use strict';
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');
const raiz = path.resolve(__dirname, '..', '..');
const indexPath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(raiz, 'index.html');
const saida = process.argv[3] ? path.resolve(process.argv[3]) : path.join(__dirname, 'saida', 'v867');
fs.mkdirSync(saida, { recursive: true });
const ENDPOINT = 'https://radar-mafe-search.rafael-26061994.workers.dev';
let falhas = 0, total = 0;
function ok(n, c, d) { total++; console.log(`${c ? '✅' : '❌'} ${n}${d ? ' — ' + d : ''}`); if (!c) falhas++; }

const HIST = [{
  id: 'pesq-exemplo-v867', criadoEm: '2027-01-01T12:00:00.000Z',
  categoria: 'Bolsas femininas grandes', objetivo: 'todos',
  objetivoRotulo: '🎯 Todos os objetivos', plataforma: 'TikTok Shop',
  periodo: 30, avisoTransparencia: 'EXEMPLO', ordenacaoDescricao: 'EXEMPLO',
  resultados: [{ posicao: 1, titulo: 'EXEMPLO bolsa modelo Tote Aurora couro sintético',
    trecho: 'fecho de zíper, 35 x 28 cm', link: 'https://www.tiktok.com/@exemplo/video/867',
    dataDetectada: '2027-01-01', criador: '@exemplo', fonte: 'Serper.dev /videos',
    origemMetricas: 'Serper.dev /videos',
    metricas: { visualizacoes: null, curtidas: 123, salvamentos: null, compartilhamentos: null, comentarios: null, vendas: null, preco: null } }],
}];
const MOCKS = hist => {
  try { localStorage.setItem('mafe_v84_pesquisas_worker', JSON.stringify(hist)); } catch (e) {}
  window.__shareMock = null; window.__copiedMock = null;
  try {
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: d => !!(d && d.files && d.files.length) });
    Object.defineProperty(navigator, 'share', { configurable: true, value: async d => {
      const f = d.files[0];
      window.__shareMock = { name: f.name, type: f.type, size: f.size, title: d.title };
    }});
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async t => { window.__copiedMock = t; } } });
  } catch (e) {}
};

async function cenario(browser, tema, vp) {
  const ctx = await browser.newContext({ viewport: vp, colorScheme: tema,
    isMobile: vp.width === 390, hasTouch: vp.width === 390, acceptDownloads: true });
  const page = await ctx.newPage(); const erros = []; let chamadas = 0;
  page.on('pageerror', e => erros.push(e.message));
  page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await page.route(ENDPOINT, route => { chamadas++; return route.abort(); });
  await page.addInitScript(MOCKS, HIST);
  await page.goto(pathToFileURL(indexPath).href, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(1100);
  const rotulo = `${tema} ${vp.width}px`;
  await page.evaluate(() => document.querySelector('#v52Nav [data-v74-area="videos"]').click());
  await page.waitForTimeout(400);
  const base = await page.evaluate(() => ({
    versao: RadarV5.APP_VERSION, formato: RadarV5.BACKUP_FORMAT,
    areas: document.querySelectorAll('#v52Nav [data-v74-area]').length,
    cartoes: document.querySelectorAll('[data-v78-cartao]').length,
    recentes: document.querySelectorAll('[data-v866-recente]').length,
    overflow: document.documentElement.scrollWidth - innerWidth,
  }));
  ok(`${rotulo}: v8.6.7 backup 9, 5 áreas, 5 salvos, recente preservado, sem overflow`,
    base.versao === '8.6.7' && base.formato === 9 && base.areas === 5 &&
    base.cartoes === 5 && base.recentes === 1 && base.overflow <= 2, JSON.stringify(base));

  for (const tipo of ['csv', 'xlsx']) {
    const dlPromise = page.waitForEvent('download', { timeout: 4000 }).catch(() => null);
    await page.evaluate(t => document.querySelector(`[data-v863-baixar-${t}]`).click(), tipo);
    const dl = await dlPromise;
    await page.waitForTimeout(300);
    let dlInfo = null;
    if (dl) {
      const p = path.join(saida, `download-${tema}-${vp.width}.${tipo}`);
      await dl.saveAs(p);
      const buf = fs.readFileSync(p);
      dlInfo = { nome: dl.suggestedFilename(), tamanho: buf.length,
        assinatura: buf.slice(0, 2).toString('latin1'),
        texto: tipo === 'csv' ? buf.toString('utf8') : '' };
    }
    const painel = await page.evaluate(() => {
      const host = document.querySelector('[data-v867-entrega-planilha] [data-v867-entrega]');
      if (!host) return null;
      const botoes = [...host.querySelectorAll('button, a.v78-btn')].map(e => ({
        texto: e.textContent.trim(), h: Math.round(e.getBoundingClientRect().height),
        href: e.getAttribute('href') || '', download: e.getAttribute('download') || '' }));
      return { texto: host.textContent, botoes,
        area: host.querySelector('[data-v867-texto]').value,
        status: document.querySelector('[data-v863-status-planilha]').textContent };
    });
    ok(`${rotulo} ${tipo}: painel de entrega visível com compartilhar/abrir/baixar/copiar >=56px`,
      !!painel && painel.botoes.length === 4 && painel.botoes.every(b => b.h >= 56) &&
      /Compartilhar \/ salvar arquivo/.test(painel.texto) && /Abrir arquivo/.test(painel.texto) &&
      /Copiar conteúdo/.test(painel.texto),
      JSON.stringify(painel && painel.botoes));
    ok(`${rotulo} ${tipo}: retorno honesto (pronta, sem afirmar baixada) e conteúdo com recente+salvo+modelo`,
      !!painel && /pronta/.test(painel.status) && !/baixada:/.test(painel.status) &&
      painel.area.includes('link_video') && painel.area.includes('modelo') &&
      painel.area.includes('@exemplo/video/867') &&
      painel.area.includes('7679415878013734151') &&
      painel.area.indexOf('@exemplo/video/867') < painel.area.indexOf('7679415878013734151'),
      painel && painel.status.slice(0, 90));
    ok(`${rotulo} ${tipo}: links abrir/baixar são Blob persistente com nome certo`,
      !!painel && painel.botoes.some(b => b.href.startsWith('blob:') && b.download === `videos-campeoes-atualizada.${tipo}`) &&
      painel.botoes.some(b => b.href.startsWith('blob:') && !b.download),
      JSON.stringify(painel && painel.botoes.map(b => [b.download, b.href.slice(0, 5)])));
    if (dlInfo) ok(`${rotulo} ${tipo}: download direto no navegador comum gera arquivo válido`,
      dlInfo.nome === `videos-campeoes-atualizada.${tipo}` && dlInfo.tamanho > 200 &&
      (tipo === 'csv' ? dlInfo.texto.includes('link_video') : dlInfo.assinatura === 'PK'),
      JSON.stringify({ nome: dlInfo.nome, tamanho: dlInfo.tamanho, assinatura: dlInfo.assinatura }));
    await page.evaluate(() => document.querySelector('[data-v867-entrega-planilha] [data-v867-compartilhar]').click());
    await page.waitForTimeout(250);
    const share = await page.evaluate(() => window.__shareMock);
    ok(`${rotulo} ${tipo}: compartilhar entrega o arquivo (mock)`,
      !!share && share.name === `videos-campeoes-atualizada.${tipo}` && share.size > 200,
      JSON.stringify(share));
    await page.evaluate(() => document.querySelector('[data-v867-entrega-planilha] [data-v867-copiar]').click());
    await page.waitForTimeout(250);
    const copied = await page.evaluate(() => ({ t: window.__copiedMock,
      s: document.querySelector('[data-v867-status-entrega]').textContent }));
    ok(`${rotulo} ${tipo}: copiar conteúdo funciona (mock) com feedback`,
      !!copied.t && copied.t.includes('link_video') && /copiado/.test(copied.s),
      copied.s);
    await page.evaluate(() => document.querySelector('[data-v867-entrega-planilha]').scrollIntoView());
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(saida, `entrega-${tipo}-${tema}-${vp.width}.png`) });
  }

  /* Modelo CSV pelo mesmo painel */
  await page.evaluate(() => document.querySelector('[data-v78-abrir]').click());
  await page.waitForTimeout(350);
  await page.evaluate(() => document.querySelector('[data-v78-modelo-csv]').click());
  await page.waitForTimeout(300);
  const modelo = await page.evaluate(() => {
    const host = document.querySelector('[data-v867-entrega-modelo] [data-v867-entrega]');
    return host ? { texto: host.textContent,
      area: host.querySelector('[data-v867-texto]').value,
      status: document.querySelector('[data-v78-status-modelo]').textContent } : null;
  });
  ok(`${rotulo}: Modelo CSV também fica pronto com alternativas`,
    !!modelo && modelo.area.startsWith('link_video,categoria,tamanho') &&
    /pronto/.test(modelo.status) && /Compartilhar/.test(modelo.texto),
    modelo && modelo.status.slice(0, 80));
  ok(`${rotulo}: Worker/Serper reais não chamados e console limpo`,
    chamadas === 0 && erros.length === 0, JSON.stringify({ chamadas, erros: erros.slice(0, 3) }));
  await ctx.close();
}

(async () => {
  const html = fs.readFileSync(indexPath, 'utf8');
  ok('v8.6.7: painel de entrega, compartilhar/copiar e manual interno no código',
    html.includes('data-v867-entrega-planilha') && html.includes('Compartilhar / salvar arquivo') &&
    html.includes('Download da planilha no cartão/iPhone (v8.6.7)') &&
    html.includes("APP_VERSION='8.6.7'") && !html.includes('atualizada baixada:'));

  const browser = await chromium.launch();
  try {
    await cenario(browser, 'dark', { width: 390, height: 844 });
    await cenario(browser, 'light', { width: 1280, height: 900 });

    /* Iframe sem allow-downloads/allow-popups = cartão que bloqueia */
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 },
      colorScheme: 'dark', isMobile: true, hasTouch: true, acceptDownloads: true });
    const page = await ctx.newPage(); const erros = []; let chamadas = 0;
    page.on('pageerror', e => erros.push(e.message));
    await page.route(ENDPOINT, route => { chamadas++; return route.abort(); });
    await page.addInitScript(MOCKS, HIST);
    const src = pathToFileURL(indexPath).href;
    const wrapper = path.join(saida, 'cartao-iframe.html');
    fs.writeFileSync(wrapper, `<!doctype html><meta charset="utf-8">` +
      `<iframe id="cartao" sandbox="allow-scripts allow-same-origin" src="${src}" ` +
      `style="width:390px;height:844px;border:0"></iframe>`);
    await page.goto(pathToFileURL(wrapper).href, { waitUntil: 'load', timeout: 60000 });
    await page.waitForTimeout(2500);
    const frame = page.frames().find(f => f.url().includes('index.html'));
    if (frame) await frame.waitForSelector('#v52Nav [data-v74-area="videos"]', { timeout: 30000 });
    ok('iframe cartão: Radar carregou dentro do iframe bloqueado', !!frame);
    if (frame) {
      await frame.evaluate(() => document.querySelector('#v52Nav [data-v74-area="videos"]').click());
      await frame.waitForTimeout(400);
      await frame.evaluate(() => document.querySelector('[data-v863-baixar-xlsx]').click());
      await frame.waitForTimeout(400);
      const dentro = await frame.evaluate(() => {
        const host = document.querySelector('[data-v867-entrega-planilha] [data-v867-entrega]');
        return { painel: !!host, texto: host ? host.textContent : '',
          status: document.querySelector('[data-v863-status-planilha]').textContent,
          area: host ? host.querySelector('[data-v867-texto]').value : '' };
      });
      ok('iframe cartão: mesmo com download bloqueado, planilha fica pronta com alternativas',
        dentro.painel && /Compartilhar \/ salvar arquivo/.test(dentro.texto) &&
        /pronta/.test(dentro.status) && dentro.area.includes('link_video'),
        dentro.status.slice(0, 100));
      await frame.evaluate(() => document.querySelector('[data-v867-compartilhar]').click());
      await frame.waitForTimeout(300);
      await frame.evaluate(() => document.querySelector('[data-v867-copiar]').click());
      await frame.waitForTimeout(300);
      const fb = await frame.evaluate(() => ({ share: window.__shareMock,
        copied: (window.__copiedMock || '').slice(0, 40),
        status: document.querySelector('[data-v867-status-entrega]').textContent }));
      ok('iframe cartão: compartilhar (mock) e copiar funcionam sem download',
        !!fb.share && fb.share.name === 'videos-campeoes-atualizada.xlsx' &&
        fb.copied.includes('link_video') && /copiado/.test(fb.status), JSON.stringify(fb));
      await page.screenshot({ path: path.join(saida, 'iframe-cartao-390.png') });
    }
    ok('iframe cartão: Worker real não chamado, sem erro de página',
      chamadas === 0 && erros.length === 0, JSON.stringify({ chamadas, erros: erros.slice(0, 3) }));
    await ctx.close();
  } finally { await browser.close(); }
  console.log(`\n${total - falhas}/${total} verificações aprovadas`);
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
