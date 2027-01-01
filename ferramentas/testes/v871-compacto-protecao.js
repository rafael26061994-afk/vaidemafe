#!/usr/bin/env node
/* v8.7.5 — Vídeos compacto (3 cartões + Ver mais, área em até
   3 telas em 390x844), Hoje com 3+ produtos inteiros, botão
   "Criar vídeo original", linguagem de loja e proteção do Worker
   (origem no servidor + limite diário por rede/total).
   Mocks só no teste: Worker/Serper reais nunca chamados. */
'use strict';
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');
const raiz = path.resolve(__dirname, '..', '..');
const indexPath = process.argv[2] ? path.resolve(process.argv[2])
  : path.join(raiz, 'index.html');
const saida = process.argv[3] ? path.resolve(process.argv[3])
  : path.join(__dirname, 'saida', 'v871');
fs.mkdirSync(saida, { recursive: true });
const ENDPOINT = 'https://radar-mafe-search.rafael-26061994.workers.dev';
let falhas = 0, total = 0;
function ok(n, c, d) {
  total++; console.log(`${c ? '✅' : '❌'} ${n}${d ? ' — ' + d : ''}`);
  if (!c) falhas++;
}

/* ---------- Worker: origem e limite diário (fetch mockado) ---------- */
async function testesWorker() {
  const worker = (await import(pathToFileURL(
    path.join(raiz, 'cloudflare', 'worker.js')).href)).default;
  let chamadas = 0;
  const fetchOriginal = global.fetch;
  global.fetch = async () => {
    chamadas++;
    return new Response(JSON.stringify({ organic: [{
      title: 'EXEMPLO bolsa', link: 'https://www.tiktok.com/@exemplo/video/1',
      snippet: 'EXEMPLO trecho',
    }], videos: [] }), { status: 200,
      headers: { 'Content-Type': 'application/json' } });
  };
  const corpo = JSON.stringify({ categoria: 'Bolsas femininas grandes',
    plataforma: 'TikTok Shop', customUrl: '', periodo: 30,
    objetivo: 'todos' });
  const chamar = (origem, env, ip) => worker.fetch(new Request(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json',
      ...(origem ? { Origin: origem } : {}),
      ...(ip ? { 'CF-Connecting-IP': ip } : {}) },
    body: corpo,
  }), env);
  try {
    const env = { SERPER_API_KEY: 'EXEMPLO-NAO-REAL' };
    let r = await chamar('https://site-estranho.example', env, '1.1.1.1');
    let d = await r.json();
    ok('Worker: origem estranha recusada no servidor, sem gastar crédito',
      r.status === 403 && chamadas === 0 &&
      /só funciona dentro do Radar/.test(d.erro), d.erro);
    r = await chamar('', env, '1.1.1.1'); d = await r.json();
    ok('Worker: sem origem recusado, sem gastar crédito',
      r.status === 403 && chamadas === 0);
    r = await chamar('https://rafael26061994-afk.github.io', env, '1.1.1.1');
    d = await r.json();
    ok('Worker: Radar publicado chama e declara buscas do dia',
      r.status === 200 && chamadas === 3 &&
      d.limiteBuscasHoje.usadasNestaRede === 1 &&
      d.limiteBuscasHoje.limiteNestaRede === 20 &&
      d.limiteBuscasHoje.limiteTotal === 60 &&
      /Buscas novas de hoje nesta rede: 1 de 20/.test(d.avisoTransparencia) &&
      r.headers.get('X-Buscas-Restantes-Hoje') === '19',
      JSON.stringify(d.limiteBuscasHoje));
    r = await chamar('null', env, '2.2.2.2');
    ok('Worker: arquivo local/cartão isolado (origem null) funciona',
      r.status === 200);
    r = await chamar('https://muse.ai', env, '3.3.3.3');
    ok('Worker: cartão/Space do Muse funciona', r.status === 200);
    r = await chamar('http://localhost:8080', env, '4.4.4.4');
    ok('Worker: localhost de teste funciona', r.status === 200);

    /* limite por rede com KV mockado (contagem exata) */
    const kv = new Map();
    const envKv = { SERPER_API_KEY: 'EXEMPLO-NAO-REAL',
      LIMITE_BUSCAS_DIA_POR_IP: '2', LIMITE_BUSCAS_DIA_TOTAL: '3',
      RADAR_LIMITE: {
        get: async k => kv.get(k) ?? null,
        put: async (k, v) => { kv.set(k, v); },
      } };
    const antes = chamadas;
    r = await chamar('https://rafael26061994-afk.github.io', envKv, '9.9.9.9');
    const ok1 = r.status === 200;
    r = await chamar('https://rafael26061994-afk.github.io', envKv, '9.9.9.9');
    const ok2 = r.status === 200;
    r = await chamar('https://rafael26061994-afk.github.io', envKv, '9.9.9.9');
    d = await r.json();
    ok('Worker: limite por rede barra a 3ª busca do dia sem gastar crédito',
      ok1 && ok2 && r.status === 429 && chamadas === antes + 6 &&
      /20|2 buscas novas hoje/.test(d.erro) &&
      /resultado guardado por 24 horas/.test(d.erro), d.erro);
    r = await chamar('https://rafael26061994-afk.github.io', envKv, '8.8.8.8');
    const okOutraRede = r.status === 200;
    r = await chamar('https://rafael26061994-afk.github.io', envKv, '7.7.7.7');
    d = await r.json();
    ok('Worker: limite total do dia barra mesmo outra rede',
      okOutraRede && r.status === 429 &&
      /limite total de 3/.test(d.erro), d.erro);
    ok('Worker: contagem guardada no KV por dia/rede/total',
      [...kv.keys()].some(k => k.includes(':ip:9.9.9.9')) &&
      [...kv.keys()].some(k => k.endsWith(':total')),
      [...kv.keys()].join(' | '));
  } finally { global.fetch = fetchOriginal; }
}

/* ---------- Interface: medidas 390x844 e computador ---------- */
const HIST = [{
  id: 'pesq-exemplo-v871', criadoEm: new Date().toISOString(),
  categoria: 'Bolsas femininas grandes', objetivo: 'todos',
  objetivoRotulo: 'Todos os objetivos — melhores chances de venda',
  plataforma: 'TikTok Shop', periodo: 30,
  avisoTransparencia: 'EXEMPLO', ordenacaoDescricao: 'EXEMPLO',
  resultados: Array.from({ length: 10 }, (_, i) => ({
    posicao: i + 1,
    titulo: 'EXEMPLO bolsa grande modelo tote ' + (i + 1) +
      ' achadinhos TikTok Shop',
    trecho: 'fecho de zíper, 35 x 28 cm, cabe tudo',
    link: 'https://www.tiktok.com/@exemplo/video/871' + i,
    dataDetectada: '2027-01-01', criador: '@exemplo',
    fonte: 'Serper.dev /videos (busca pública de vídeos do Google)',
    origemMetricas: 'Serper.dev /videos',
    metricas: { visualizacoes: 50000 + i, curtidas: 1000 + i,
      salvamentos: 300 + i, compartilhamentos: 40 + i,
      comentarios: 20 + i, vendas: null, preco: 49.9 },
  })),
}];

async function cenario(browser, vp, tema) {
  const ctx = await browser.newContext({ viewport: vp, colorScheme: tema,
    isMobile: vp.width === 390, hasTouch: vp.width === 390,
    acceptDownloads: true });
  const page = await ctx.newPage();
  const erros = []; let chamadas = 0;
  page.on('pageerror', e => erros.push(e.message));
  page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await page.route(ENDPOINT, route => { chamadas++; return route.abort(); });
  await page.addInitScript(hist => {
    try {
      localStorage.setItem('mafe_v84_pesquisas_worker', JSON.stringify(hist));
      const agora = new Date().toISOString();
      localStorage.setItem('mafe_v60_candidatos', JSON.stringify(
        [1, 2, 3, 4, 5].map(i => ({ id: 'ex871-c' + i,
          nome: 'EXEMPLO — Bolsa grande modelo tote ' + i,
          fornecedor: 'Fornecedor EXEMPLO', link: '',
          precoCotado: 40 + i, status: 'candidato',
          criadoEm: agora, atualizadoEm: agora }))));
      localStorage.setItem('mafe_v5_ultimo_backup', JSON.stringify(
        { em: agora, backupId: 'exemplo871', arquivo: 'exemplo.json',
          total: 6, impressoes: {} }));
    } catch (e) {}
  }, HIST);
  await page.goto(pathToFileURL(indexPath).href,
    { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(1300);
  const rotulo = `${tema} ${vp.width}px`;

  if (vp.width === 390) {
    const hoje = await page.evaluate(() => {
      if (window.RadarV73) window.RadarV73.render();
      window.scrollTo(0, 0);
      const h = document.getElementById('hoje-v73');
      const r = el => { const b = el.getBoundingClientRect();
        return { top: Math.round(b.top), bottom: Math.round(b.bottom),
          altura: Math.round(b.height) }; };
      return {
        principal: r(h.querySelector('[data-v73-acao-principal]')),
        itens: [...h.querySelectorAll('[data-v73-produto]')].map(r),
        navTop: Math.round(document.getElementById('v52Nav')
          .getBoundingClientRect().top),
      };
    });
    const inteiros = hoje.itens.filter(i => i.bottom <= hoje.navTop).length;
    ok('390x844 Hoje: Faça agora + pelo menos 3 produtos inteiros sem rolar',
      hoje.principal.bottom <= hoje.navTop && inteiros >= 3 &&
      hoje.itens.length === 5 && hoje.itens.every(i => i.altura >= 56),
      JSON.stringify({ ...hoje, inteiros }));
    await page.screenshot({ path: path.join(saida, 'hoje-390x844.png') });
  }

  await page.evaluate(() =>
    document.querySelector('#v52Nav [data-v74-area="videos"]').click());
  await page.waitForTimeout(600);
  const vid = await page.evaluate(() => {
    window.scrollTo(0, 0);
    const area = document.getElementById('v74-area-videos');
    const ranking = [...document.querySelectorAll('[data-v78-cartao]')];
    const recentes = [...document.querySelectorAll('[data-v866-recente]')];
    const botoes = [...document.querySelectorAll('[data-v78-variacao]')]
      .map(b => b.textContent.trim());
    const alvos = [...document.querySelectorAll(
      '[data-v866-ranking] button, [data-v866-ranking] .v78-link, ' +
      '[data-v866-ranking] summary, .v871-ferramentas > summary')]
      .filter(e => e.getBoundingClientRect().height > 0 &&
        !e.closest('[hidden]') && !e.closest('details:not([open])'))
      .map(e => Math.round(e.getBoundingClientRect().height));
    return {
      versao: RadarV5.APP_VERSION, formato: RadarV5.BACKUP_FORMAT,
      areas: document.querySelectorAll('#v52Nav [data-v74-area]').length,
      modos: document.querySelectorAll('[data-v74-modo]').length,
      areaH: Math.round(area.getBoundingClientRect().height),
      docH: document.documentElement.scrollHeight,
      ranking: ranking.length, recentes: recentes.length,
      cardH: ranking.map(c => Math.round(c.getBoundingClientRect().height)),
      recenteH: recentes.map(c => Math.round(c.getBoundingClientRect().height)),
      botoes, alvosPequenos: alvos.filter(h => h < 56),
      verMais: !!document.querySelector('[data-v78-ver-mais]:not([hidden])'),
      verMaisRecentes:
        !!document.querySelector('[data-v866-ver-mais-recentes]'),
      ferramentasAberta:
        document.querySelector('.v871-ferramentas')?.open,
      textoRanking: document.querySelector('[data-v866-ranking]')
        .textContent,
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
  ok(`${rotulo} Vídeos: v8.7.5, backup 9, 5 áreas, 2 modos, sem overflow`,
    vid.versao === '8.7.5' && vid.formato === 9 && vid.areas === 5 &&
    vid.modos >= 2 && vid.overflow <= 2, JSON.stringify({
      versao: vid.versao, formato: vid.formato, overflow: vid.overflow }));
  ok(`${rotulo} Vídeos: 3 cartões compactos por lista + Ver mais`,
    vid.ranking === 3 && vid.recentes === 3 && vid.verMais &&
    vid.verMaisRecentes && vid.cardH.every(h => h <= 380) &&
    vid.recenteH.every(h => h <= 340),
    JSON.stringify({ cardH: vid.cardH, recenteH: vid.recenteH }));
  if (vp.width === 390) {
    ok('390x844 Vídeos: área em até 3 telas antes de expandir',
      vid.areaH <= 3 * 844 && vid.ferramentasAberta === false,
      `área ${vid.areaH}px = ${(vid.areaH / 844).toFixed(2)} telas; ` +
      `página ${vid.docH}px = ${(vid.docH / 844).toFixed(2)} telas ` +
      '(com cabeçalho e navegação)');
  } else {
    ok(`${rotulo} Vídeos: ferramentas já abertas no computador`,
      vid.ferramentasAberta === true, `área ${vid.areaH}px`);
  }
  ok(`${rotulo}: botão "Criar vídeo original", sem o nome antigo`,
    vid.botoes.length === 3 &&
    vid.botoes.every(t => /Criar vídeo original/.test(t)) &&
    !/Anti-Plágio/.test(vid.textoRanking), vid.botoes.join(' | '));
  ok(`${rotulo}: alvos visíveis do ranking >= 56px`,
    vid.alvosPequenos.length === 0, JSON.stringify(vid.alvosPequenos));
  ok(`${rotulo}: origem de cada número em linguagem de loja`,
    /exibido no TikTok/.test(vid.textoRanking) &&
    /sem informação/.test(vid.textoRanking) &&
    /busca pública/.test(vid.textoRanking) &&
    !/\(API\)/.test(vid.textoRanking));
  await page.screenshot({
    path: path.join(saida, `videos-${vp.width}.png`) });
  await page.evaluate(() =>
    document.querySelector('[data-v78-cartoes]').scrollIntoView());
  await page.waitForTimeout(250);
  await page.screenshot({
    path: path.join(saida, `ranking-${vp.width}.png`) });

  /* Ver mais expande as duas listas */
  await page.evaluate(() =>
    document.querySelector('[data-v78-ver-mais]').click());
  await page.evaluate(() =>
    document.querySelector('[data-v866-ver-mais-recentes]').click());
  await page.waitForTimeout(400);
  const expandido = await page.evaluate(() => ({
    ranking: document.querySelectorAll('[data-v78-cartao]').length,
    recentes: document.querySelectorAll('[data-v866-recente]').length,
  }));
  ok(`${rotulo}: Ver mais abre os 5 salvos e os 10 recentes`,
    expandido.ranking === 5 && expandido.recentes === 10,
    JSON.stringify(expandido));

  /* planilha: recolhido abre e a entrega aparece */
  await page.evaluate(() => {
    const d = document.querySelector('.v871-ordenar-planilha');
    if (d) { d.open = true; d.scrollIntoView(); }
  });
  await page.waitForTimeout(250);
  await page.evaluate(() =>
    document.querySelector('[data-v863-baixar-xlsx]').click());
  await page.waitForTimeout(400);
  const entrega = await page.evaluate(() => {
    const host = document.querySelector('[data-v870-entrega]');
    return host ? {
      principal: host.querySelector('.v870-acao-principal')
        ?.textContent.trim(),
      visivel: host.getBoundingClientRect().height > 0,
    } : null;
  });
  ok(`${rotulo}: planilha XLSX pronta com Salvar arquivo`,
    !!entrega && entrega.visivel && entrega.principal === 'Salvar arquivo',
    JSON.stringify(entrega));
  await page.evaluate(() =>
    document.querySelector('[data-v870-entrega]')?.scrollIntoView());
  await page.waitForTimeout(250);
  await page.screenshot({
    path: path.join(saida, `download-planilha-${vp.width}.png`) });

  ok(`${rotulo}: Worker real não chamado e console limpo`,
    chamadas === 0 && erros.length === 0,
    JSON.stringify({ chamadas, erros: erros.slice(0, 3) }));
  await ctx.close();
}

(async () => {
  const html = fs.readFileSync(indexPath, 'utf8');
  const manual = fs.readFileSync(path.join(raiz, 'MANUAL.md'), 'utf8');
  const worker = fs.readFileSync(
    path.join(raiz, 'cloudflare', 'worker.js'), 'utf8');
  ok('código/manual: Criar vídeo original, sem o nome antigo',
    html.includes('Criar vídeo original') &&
    !/Anti-Plágio/.test(html) && !/Anti-Plágio/.test(manual) &&
    manual.includes('Criar vídeo original'));
  ok('código: limite diário e origem no Worker, sem chave no HTML',
    worker.includes('LIMITE_BUSCAS_DIA_POR_IP') &&
    worker.includes('RADAR_LIMITE') &&
    !html.includes('SERPER_API_KEY'));
  await testesWorker();
  const browser = await chromium.launch();
  try {
    await cenario(browser, { width: 390, height: 844 }, 'dark');
    await cenario(browser, { width: 1280, height: 900 }, 'light');
  } finally { await browser.close(); }
  console.log(`\n${total - falhas}/${total} verificações aprovadas`);
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
