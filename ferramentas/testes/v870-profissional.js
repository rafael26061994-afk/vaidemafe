#!/usr/bin/env node
/* v8.7.5 — interface profissional consistente e entrega de
   planilha clara: uma ação principal, alternativas organizadas e
   cópia manual recolhida. Mocks só no teste; Worker real nunca
   chamado e nenhum crédito gasto. */
'use strict';
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');
const raiz = path.resolve(__dirname, '..', '..');
const indexPath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(raiz, 'index.html');
const saida = process.argv[3] ? path.resolve(process.argv[3]) : path.join(__dirname, 'saida', 'v870');
fs.mkdirSync(saida, { recursive: true });
const ENDPOINT = 'https://radar-mafe-search.rafael-26061994.workers.dev';
let falhas = 0, total = 0;
function ok(n, c, d) { total++; console.log(`${c ? '✅' : '❌'} ${n}${d ? ' — ' + d : ''}`); if (!c) falhas++; }

const HIST = [{
  id: 'pesq-exemplo-v870', criadoEm: '2027-01-01T12:00:00.000Z',
  categoria: 'Bolsas femininas grandes', objetivo: 'todos',
  objetivoRotulo: 'Todos os objetivos', plataforma: 'TikTok Shop', periodo: 30,
  avisoTransparencia: 'EXEMPLO', ordenacaoDescricao: 'EXEMPLO',
  resultados: [{ posicao: 1, titulo: 'EXEMPLO bolsa modelo Tote Aurora',
    trecho: 'fecho de zíper, 35 x 28 cm',
    link: 'https://www.tiktok.com/@exemplo/video/870',
    dataDetectada: '2027-01-01', criador: '@exemplo',
    fonte: 'Serper.dev /videos', origemMetricas: 'Serper.dev /videos',
    metricas: { visualizacoes: null, curtidas: 123, salvamentos: null,
      compartilhamentos: null, comentarios: null, vendas: null, preco: null } }],
}];

async function cenario(browser, tema, vp) {
  const ctx = await browser.newContext({ viewport: vp, colorScheme: tema,
    isMobile: vp.width === 390, hasTouch: vp.width === 390, acceptDownloads: true });
  const page = await ctx.newPage(); const erros = []; let chamadas = 0;
  page.on('pageerror', e => erros.push(e.message));
  page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await page.route(ENDPOINT, route => { chamadas++; return route.abort(); });
  await page.addInitScript(hist => {
    try { localStorage.setItem('mafe_v84_pesquisas_worker', JSON.stringify(hist)); } catch (e) {}
    window.__shareMock = null; window.__copiedMock = null;
    Object.defineProperty(navigator, 'canShare', { configurable: true,
      value: d => !!(d && d.files && d.files.length) });
    Object.defineProperty(navigator, 'share', { configurable: true,
      value: async d => { window.__shareMock = d.files[0].name; } });
    Object.defineProperty(navigator, 'clipboard', { configurable: true,
      value: { writeText: async t => { window.__copiedMock = t; } } });
  }, HIST);
  await page.goto(pathToFileURL(indexPath).href, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(1100);
  if (tema === 'light') await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
  await page.waitForTimeout(200);
  const rotulo = `${tema} ${vp.width}px`;

  const base = await page.evaluate(() => ({
    versao: RadarV5.APP_VERSION, formato: RadarV5.BACKUP_FORMAT,
    areas: document.querySelectorAll('#v52Nav [data-v74-area]').length,
    modos: document.querySelectorAll('[data-v74-modo]').length,
    overflow: document.documentElement.scrollWidth - innerWidth,
    titulo: document.title,
    estilo: !!document.getElementById('v870-profissional'),
  }));
  ok(`${rotulo}: v8.7.5, backup 9, 5 áreas, 2 modos, sem overflow`,
    base.versao === '8.7.5' && base.formato === 9 && base.areas === 5 &&
    base.modos >= 2 && base.overflow <= 2 && base.estilo &&
    /v8\.7\.5/.test(base.titulo), JSON.stringify(base));

  /* Todas as áreas abrem e mantêm hierarquia/alvos profissionais. */
  for (const area of ['hoje', 'produtos', 'videos', 'dinheiro', 'mais']) {
    await page.evaluate(a => document.querySelector(`#v52Nav [data-v74-area="${a}"]`).click(), area);
    await page.waitForTimeout(280);
    const cena = await page.evaluate(() => {
      const visivel = e => e && e.getBoundingClientRect().height > 0 &&
        getComputedStyle(e).display !== 'none' && !e.closest('[hidden]');
      const botoes = [...document.querySelectorAll('button, a.btn, a.v78-btn')]
        .filter(visivel).slice(0, 80);
      return {
        overflow: document.documentElement.scrollWidth - innerWidth,
        titulos: [...document.querySelectorAll('h2,h3')].filter(visivel).length,
        botoesPequenos: botoes.filter(b => b.getBoundingClientRect().height < (innerWidth <= 768 ? 56 : 40))
          .map(b => b.textContent.trim().slice(0, 28)),
      };
    });
    ok(`${rotulo} ${area}: abre sem overflow, com títulos e alvos adequados`,
      cena.overflow <= 2 && cena.titulos > 0 && cena.botoesPequenos.length === 0,
      JSON.stringify(cena));
    await page.screenshot({ path: path.join(saida, `${area}-${tema}-${vp.width}.png`) });
  }

  await page.evaluate(() => document.querySelector('#v52Nav [data-v74-area="videos"]').click());
  await page.waitForTimeout(350);
  await page.evaluate(() => document.querySelector('[data-v863-baixar-xlsx]').click());
  await page.waitForTimeout(350);
  const entrega = await page.evaluate(() => {
    const host = document.querySelector('[data-v870-entrega-planilha] [data-v870-entrega]');
    if (!host) return null;
    const acoes = [...host.querySelectorAll('button, a.v78-btn')].map(e => ({
      texto: e.textContent.trim(), h: Math.round(e.getBoundingClientRect().height),
      download: e.getAttribute('download') || '', href: e.getAttribute('href') || '',
    }));
    const detalhes = host.querySelector('.v870-copia-manual');
    return { texto: host.textContent, acoes,
      principal: host.querySelector('.v870-acao-principal')?.textContent.trim(),
      detalhesFechado: detalhes && !detalhes.open,
      area: host.querySelector('[data-v870-texto]').value,
      status: document.querySelector('[data-v863-status-planilha]').textContent };
  });
  ok(`${rotulo}: entrega clara com Salvar arquivo como ação principal`,
    !!entrega && entrega.principal === 'Salvar arquivo' &&
    entrega.acoes.length === 4 && entrega.acoes.every(a => a.h >= 56) &&
    /Arquivo pronto/.test(entrega.texto) && /Salvar em Arquivos/.test(entrega.texto) &&
    /Abrir arquivo/.test(entrega.texto) && /Baixar novamente/.test(entrega.texto),
    JSON.stringify(entrega && entrega.acoes));
  ok(`${rotulo}: cópia manual recolhida e conteúdo preservado`,
    !!entrega && entrega.detalhesFechado && entrega.area.includes('link_video') &&
    entrega.area.includes('@exemplo/video/870') &&
    /pronta/.test(entrega.status) && !/baixada:/.test(entrega.status),
    entrega && entrega.status.slice(0, 100));

  await page.evaluate(() => document.querySelector('[data-v870-compartilhar]').click());
  await page.waitForTimeout(250);
  await page.evaluate(() => document.querySelector('[data-v870-copiar]').click());
  await page.waitForTimeout(250);
  const feedback = await page.evaluate(() => ({
    share: window.__shareMock,
    copied: (window.__copiedMock || '').includes('link_video'),
    status: document.querySelector('[data-v870-status-entrega]').textContent,
  }));
  ok(`${rotulo}: salvar e copiar funcionam com retorno claro`,
    feedback.share === 'videos-campeoes-atualizada.xlsx' && feedback.copied &&
    /copiado/i.test(feedback.status), JSON.stringify(feedback));
  await page.evaluate(() => document.querySelector('[data-v870-entrega-planilha]').scrollIntoView());
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(saida, `entrega-${tema}-${vp.width}.png`) });
  ok(`${rotulo}: Worker real não chamado e console limpo`,
    chamadas === 0 && erros.length === 0, JSON.stringify({ chamadas, erros: erros.slice(0, 3) }));
  await ctx.close();
}

(async () => {
  const html = fs.readFileSync(indexPath, 'utf8');
  ok('v8.7.5: camada profissional, entrega clara e manual no código',
    html.includes('id="v870-profissional"') &&
    html.includes('Salvar arquivo') &&
    html.includes('Ver conteúdo para copiar manualmente') &&
    html.includes('Interface profissional') &&
    html.includes("APP_VERSION='8.7.5'"));
  const browser = await chromium.launch();
  try {
    await cenario(browser, 'dark', { width: 390, height: 844 });
    await cenario(browser, 'light', { width: 1280, height: 900 });
  } finally { await browser.close(); }
  console.log(`\n${total - falhas}/${total} verificações aprovadas`);
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
