#!/usr/bin/env node
/* v8.7.5 — TikTok Shop com 3 consultas Serper.dev no Worker e modal só
 * TikTok Shop (categoria + período). Mocks EXEMPLO só no teste:
 * Worker real e Serper.dev real nunca são chamados. */
'use strict';
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');
const raiz = path.resolve(__dirname, '..', '..');
const indexPath = path.join(raiz, 'index.html');
const saida = path.join(__dirname, 'saida', 'v852');
fs.mkdirSync(saida, { recursive: true });
const ENDPOINT = 'https://radar-mafe-search.rafael-26061994.workers.dev';
let falhas = 0, total = 0;
function ok(n, c, d) { total++; console.log(`${c ? '✅' : '❌'} ${n}${d ? ' — ' + d : ''}`); if (!c) falhas++; }

function itens(prefixo, n, extra) {
  const lista = [];
  for (let i = 1; i <= n; i++) {
    lista.push({
      title: `EXEMPLO ${prefixo} ${i}`,
      link: `https://www.tiktok.com/@exemplo/video/${prefixo}${i}`,
      snippet: 'EXEMPLO trecho',
    });
  }
  return extra ? lista.concat(extra) : lista;
}
function respostaJson(corpo, status = 200) {
  return new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
}

(async () => {
  const worker = (await import(pathToFileURL(path.join(raiz, 'cloudflare', 'worker.js')).href)).default;
  const fetchOriginal = global.fetch;
  let chamadas = [];
  async function chamarWorker(plataforma, handler, periodo = 30) {
    chamadas = [];
    global.fetch = async (url, opts) => {
      const chamada = { url, opts, body: JSON.parse(opts.body) };
      chamadas.push(chamada);
      return handler(chamada, chamadas.length);
    };
    const resp = await worker.fetch(new Request(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://rafael26061994-afk.github.io' },
      body: JSON.stringify({ categoria: 'Bolsas femininas grandes', plataforma, customUrl: '', periodo }),
    }), { SERPER_API_KEY: 'EXEMPLO-NAO-REAL' });
    return { resp, dados: await resp.json() };
  }

  // 1) TikTok Shop: 3 consultas distintas, dedupe por link, posição sequencial.
  let r = await chamarWorker('TikTok Shop', (c) => {
    if (c.url.endsWith('/videos')) return respostaJson({ videos: itens('v', 10) });
    if (c.body.q.includes('produto')) return respostaJson({ organic: itens('p', 9, itens('v', 1)) });
    return respostaJson({ organic: itens('a', 9, itens('p', 1)) });
  });
  ok('Worker TikTok: 3 chamadas Serper (videos + 2 search)',
    chamadas.length === 3 &&
    chamadas[0].url === 'https://google.serper.dev/videos' &&
    chamadas[1].url === 'https://google.serper.dev/search' &&
    chamadas[2].url === 'https://google.serper.dev/search',
    chamadas.map((c) => c.url).join(','));
  ok('Worker TikTok: queries distintas vídeos/produtos/achadinhos, num=10, gl/hl/tbs/site',
    new Set(chamadas.map((c) => c.body.q)).size === 3 &&
    chamadas[0].body.q.includes('vídeo') && chamadas[1].body.q.includes('produto anúncio') &&
    chamadas[2].body.q.includes('achadinhos') &&
    chamadas.every((c) => c.body.num === 10 && c.body.gl === 'br' && c.body.hl === 'pt-br' &&
      c.body.tbs.startsWith('cdr:1') && c.body.q.includes('site:tiktok.com') &&
      c.opts.headers['X-API-KEY'] === 'EXEMPLO-NAO-REAL'),
    chamadas.map((c) => c.body.q).join(' | '));
  const links = r.dados.resultados.map((x) => x.link);
  ok('Worker TikTok: junta sem repetir link (28) com posição sequencial 1..28',
    r.resp.status === 200 && links.length === 28 && new Set(links).size === 28 &&
    r.dados.resultados.every((x, i) => x.posicao === i + 1) &&
    r.dados.resultados[0].consultaOrigem === 'vídeos da categoria' &&
    r.dados.resultados[10].consultaOrigem === 'produtos/anúncios da categoria' &&
    r.dados.resultados[19].consultaOrigem === 'achadinhos da categoria');
  ok('Worker TikTok: aviso declara 3 consultas/3 créditos, ordem pública, não informado, vendas privadas',
    r.dados.consultasSerper === 3 && r.dados.falhasParciais.length === 0 &&
    r.dados.avisoTransparencia.includes('3 consultas separadas no TikTok Shop') &&
    r.dados.avisoTransparencia.includes('consome 3 créditos') &&
    r.dados.avisoTransparencia.includes('não é ranking oficial de vendas') &&
    r.dados.avisoTransparencia.includes('“não informado”') &&
    r.dados.avisoTransparencia.includes('Vendas privadas de concorrentes não são fornecidas') &&
    r.dados.resultados[0].metricas.visualizacoes === null &&
    r.dados.resultados[0].metricas.vendas === null);

  // 2) Teto de 30 mesmo se a API devolver mais que o pedido.
  r = await chamarWorker('TikTok Shop', (c) => {
    if (c.url.endsWith('/videos')) return respostaJson({ videos: itens('v', 15) });
    if (c.body.q.includes('produto')) return respostaJson({ organic: itens('p', 15) });
    return respostaJson({ organic: itens('a', 15) });
  });
  ok('Worker TikTok: teto de 30 resultados',
    r.dados.resultados.length === 30 &&
    r.dados.resultados[29].posicao === 30 &&
    r.dados.avisoTransparencia.includes('teto de 30'));

  // 3) Falha parcial: 1 de 3 falha, retorna só o que veio, com aviso real.
  r = await chamarWorker('TikTok Shop', (c) => {
    if (c.body.q.includes('produto')) return respostaJson({ message: 'EXEMPLO falha simulada' }, 500);
    if (c.url.endsWith('/videos')) return respostaJson({ videos: itens('v', 2) });
    return respostaJson({ organic: itens('a', 2) });
  });
  ok('Worker TikTok: falha parcial declarada, sem inventar',
    r.resp.status === 200 && r.dados.resultados.length === 4 &&
    r.dados.falhasParciais.length === 1 &&
    r.dados.falhasParciais[0].consulta === 'produtos/anúncios da categoria' &&
    r.dados.avisoTransparencia.includes('falha parcial real: 1 de 3 consultas falharam') &&
    r.dados.avisoTransparencia.includes('EXEMPLO falha simulada') &&
    r.dados.avisoTransparencia.includes('nada foi inventado'));

  // 4) Todas falham: erro real, zero resultados.
  r = await chamarWorker('TikTok Shop', () => respostaJson({ message: 'EXEMPLO indisponível' }, 500));
  ok('Worker TikTok: todas falham = erro real sem resultados',
    r.resp.status === 502 && r.dados.resultados.length === 0 &&
    r.dados.erro.includes('Todas as 3 consultas') &&
    r.dados.erro.includes('EXEMPLO indisponível') &&
    r.dados.erro.includes('Nenhum resultado foi inventado'));

  // 5) Outra plataforma (compatibilidade interna do Worker): 1 consulta.
  r = await chamarWorker('Shopee', () => respostaJson({ organic: itens('s', 3) }));
  ok('Worker outra plataforma: 1 chamada, aviso de 1 consulta/1 crédito',
    chamadas.length === 1 && chamadas[0].url === 'https://google.serper.dev/search' &&
    chamadas[0].body.num === 10 && chamadas[0].body.q.includes('site:shopee.com.br') &&
    r.dados.consultasSerper === 1 && r.dados.resultados.length === 3 &&
    r.dados.avisoTransparencia.includes('1 consulta') &&
    r.dados.avisoTransparencia.includes('consome 1 crédito'));
  global.fetch = fetchOriginal;

  // 6) Frontend: modal só TikTok Shop, fluxo categoria → período.
  const LINK = 'https://www.tiktok.com/@exemplo/video/1234567890123456789?origem=exemplo';
  const browser = await chromium.launch();
  try {
    for (const vp of [{ width: 390, height: 844, isMobile: true, hasTouch: true }, { width: 1280, height: 900 }]) {
      const ctx = await browser.newContext({
        viewport: vp, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch,
        permissions: ['clipboard-read', 'clipboard-write'],
      });
      const page = await ctx.newPage();
      const erros = [];
      let payload = null;
      page.on('pageerror', (e) => erros.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
      await page.route(ENDPOINT, (route) => {
        payload = JSON.parse(route.request().postData() || '{}');
        return route.fulfill({
          status: 200, contentType: 'application/json',
          body: JSON.stringify({
            avisoTransparencia: 'EXEMPLO aviso: 3 consultas separadas no TikTok Shop, consome 3 créditos, não é ranking oficial de vendas.',
            consultasSerper: 3, falhasParciais: [],
            resultados: [{ posicao: 1, titulo: 'EXEMPLO Bolsa pública', trecho: 'EXEMPLO trecho', dataDetectada: '2026-12-31', link: LINK, fonte: 'Serper.dev (busca pública do Google)', origemMetricas: 'não informado pela Serper.dev', metricas: { visualizacoes: null, curtidas: null, salvamentos: null, compartilhamentos: null, comentarios: null, vendas: null } }],
          }),
        });
      });
      await page.goto(pathToFileURL(indexPath).href, { waitUntil: 'load', timeout: 60000 });
      await page.waitForTimeout(900);
      // Histórico antigo de outra plataforma já salvo no aparelho.
      await page.evaluate(() => {
        localStorage.setItem('mafe_v84_pesquisas_worker', JSON.stringify([{
          id: 'pesq-antiga-exemplo', criadoEm: '2026-12-30T00:00:00.000Z',
          categoria: 'Bolsas femininas grandes', plataforma: 'Shopee', customUrl: '',
          periodo: 30, resultados: [{ posicao: 1, titulo: 'EXEMPLO antigo Shopee', link: 'https://example.com/antigo' }],
          avisoTransparencia: 'EXEMPLO aviso antigo', origem: 'Worker radar-mafe-search + Serper.dev (busca pública)',
        }]));
      });
      const base = await page.evaluate(() => ({
        versao: RadarV5.APP_VERSION, formato: RadarV5.BACKUP_FORMAT,
        titulo: document.title, overflow: document.documentElement.scrollWidth - innerWidth,
      }));
      ok(`${vp.width}px: v8.7.5 backup 9 sem overflow`,
        base.versao === '8.7.5' && base.formato === 9 && /v8\.7\.5/.test(base.titulo) && base.overflow <= 2,
        JSON.stringify(base));
      await page.evaluate(() => abrirPesquisaAvancadaWorker());
      await page.waitForTimeout(200);
      const modal1 = await page.evaluate(() => {
        const m = document.querySelector('.v840-modal');
        return {
          texto: m.textContent,
          opcoesPlataforma: m.querySelectorAll('[data-v840-plataforma]').length,
          campoUrl: !!m.querySelector('#v840CustomUrl'),
          etapas: [...m.querySelectorAll('[data-v840-step]')].map((e) => e.textContent),
        };
      });
      ok(`${vp.width}px: modal só TikTok Shop, sem Shopee/Mercado Livre/Amazon/Outro`,
        modal1.opcoesPlataforma === 0 && !modal1.campoUrl &&
        !/Shopee|Mercado Livre|Amazon/.test(modal1.texto) &&
        modal1.texto.includes('Plataforma fixa: TikTok Shop') &&
        modal1.texto.includes('3 consultas (3 créditos)') &&
        modal1.etapas.join(',') === '1 Categoria,2 Objetivo,3 Período',
        JSON.stringify(modal1.etapas));
      await page.click('[data-v840-categoria="Bolsas femininas grandes"]');
      await page.click('#v840Next');
      const passo2 = await page.textContent('#v840Body');
      ok(`${vp.width}px: passo 2 é objetivo com TikTok Shop fixo`,
        passo2.includes('2. Objetivo da pesquisa') && passo2.includes('TikTok Shop') &&
        !/Shopee|Mercado Livre|Amazon/.test(passo2));
      await page.click('#v840Next');
      await page.click('[data-v840-periodo="7"]');
      await page.click('#v840Run');
      await page.waitForTimeout(500);
      ok(`${vp.width}px: payload plataforma TikTok Shop e customUrl vazio`,
        payload && payload.categoria === 'Bolsas femininas grandes' &&
        payload.plataforma === 'TikTok Shop' && payload.customUrl === '' && payload.periodo === 7 && payload.objetivo === 'vendas',
        JSON.stringify(payload));
      const info = await page.evaluate(() => {
        const card = document.querySelector('.v840-card');
        const url = card.querySelector('.v840-url');
        const copy = card.querySelector('.v840-copy');
        const open = card.querySelector('.v840-link');
        const alturas = [...document.querySelectorAll('.v840-modal button,.v840-url,.v840-link')]
          .filter((e) => e.offsetParent !== null).map((e) => e.getBoundingClientRect().height);
        return {
          textoUrl: url && url.textContent, copyTexto: copy && copy.textContent,
          openTexto: open && open.textContent, alturas,
          overflow: document.documentElement.scrollWidth - innerWidth,
          resultados: document.getElementById('v840Results').textContent,
        };
      });
      ok(`${vp.width}px: link visível/copiar/abrir preservados, aviso 3 consultas`,
        info.textoUrl === LINK && info.copyTexto.includes('Copiar link') &&
        info.openTexto === 'Abrir Anúncio Original' &&
        info.resultados.includes('3 consultas') && info.resultados.includes('não informado'));
      ok(`${vp.width}px: alvos >=56px sem overflow`,
        info.alturas.length > 0 && info.alturas.every((h) => h >= 55) && info.overflow <= 2,
        info.alturas.join(','));
      await page.click('.v840-copy');
      await page.waitForTimeout(300);
      const copiado = await page.evaluate(async () => ({
        clip: await navigator.clipboard.readText().catch(() => ''),
        botao: document.querySelector('.v840-copy').textContent,
      }));
      ok(`${vp.width}px: copiar link funciona`, copiado.clip === LINK && copiado.botao.includes('Link copiado'));
      await page.screenshot({ path: path.join(saida, `tres-consultas-tiktok-${vp.width}.png`) });
      await page.click('#v840Save');
      await page.waitForTimeout(300);
      const memoria = await page.evaluate(async () => {
        const hist = JSON.parse(localStorage.getItem('mafe_v84_pesquisas_worker') || '[]');
        let backupTexto = '';
        try {
          const b = await RadarV5.montarBackup();
          backupTexto = JSON.stringify(b.payload || b);
        } catch (e) { backupTexto = 'ERRO:' + e.message; }
        return { hist, backupTexto: backupTexto.slice(0, 200000) };
      });
      ok(`${vp.width}px: histórico antigo Shopee preservado e novo TikTok salvo`,
        memoria.hist.length === 2 && memoria.hist[0].plataforma === 'Shopee' &&
        memoria.hist[0].resultados[0].titulo === 'EXEMPLO antigo Shopee' &&
        memoria.hist[1].plataforma === 'TikTok Shop' && memoria.hist[1].customUrl === '');
      ok(`${vp.width}px: backup formato 9 legível com histórico antigo e novo`,
        memoria.backupTexto.includes('"backupFormat":9') &&
        memoria.backupTexto.includes('EXEMPLO antigo Shopee') &&
        memoria.backupTexto.includes('EXEMPLO Bolsa pública'),
        memoria.backupTexto.slice(0, 160));
      ok(`${vp.width}px: zero erros console`, erros.length === 0, erros.join(' | '));
      await ctx.close();
    }
  } finally { await browser.close(); }

  console.log(falhas ? `\n${falhas} falha(s) na v8.7.5.` : '\nTodos os testes da v8.7.5 aprovados.');
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
