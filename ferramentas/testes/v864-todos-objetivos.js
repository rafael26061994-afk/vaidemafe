#!/usr/bin/env node
/* v8.7.5 — objetivo 🎯 Todos os objetivos (melhores chances de venda),
   ordenação honesta por sinais, explicação por card e comparativo por
   tamanho. Mocks EXEMPLO só no teste; Worker/Serper reais nunca chamados. */
'use strict';
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');
const raiz = path.resolve(__dirname, '..', '..');
const indexPath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(raiz, 'index.html');
const saida = process.argv[3] ? path.resolve(process.argv[3]) : path.join(__dirname, 'saida', 'v864');
fs.mkdirSync(saida, { recursive: true });
const ENDPOINT = 'https://radar-mafe-search.rafael-26061994.workers.dev';
let falhas = 0, total = 0;
function ok(n, c, d) { total++; console.log(`${c ? '✅' : '❌'} ${n}${d ? ' — ' + d : ''}`); if (!c) falhas++; }
function respostaJson(corpo) { return new Response(JSON.stringify(corpo), { status: 200, headers: { 'Content-Type': 'application/json' } }); }

const ITENS = {
  A: { title: 'EXEMPLO bolsa grande achadinhos TikTok Shop R$ 49,90 carrinho', link: 'https://www.tiktok.com/@exemplo/video/101', snippet: 'salvar dica review vale a pena compartilhar manda para amiga comentar', saves: 2000, comments: 300, shares: 500, likes: 10000, views: 100000 },
  B: { title: 'EXEMPLO bolsa pequena', link: 'https://www.tiktok.com/@exemplo/video/102', snippet: 'bolsa', likes: 999999, views: 9999999 },
  C: { title: 'EXEMPLO bolsa média TikTok Shop preço R$ 69,90 cupom link', link: 'https://www.tiktok.com/@exemplo/video/103', snippet: 'comprar pelo carrinho loja oferta', saves: 500, comments: 100 },
  D: { title: 'EXEMPLO bolsa grande espaçosa cabe tudo', link: 'https://www.tiktok.com/@exemplo/video/104', snippet: 'achadinhos review R$ 59,90', saves: 800, comments: 150, shares: 200 },
  E: { title: 'EXEMPLO bolsa transversal', link: 'https://www.tiktok.com/@exemplo/video/105', snippet: 'viral tendência', likes: 5000 },
};

(async () => {
  const html = fs.readFileSync(indexPath, 'utf8');
  ok('v8.7.5: objetivo todos, comparativo e explicação no código/manual interno',
    /v8\.7\.5/.test(html) && html.includes('Todos os objetivos — melhores chances de venda') &&
    html.includes('Comparativo por tamanho') && html.includes('Por que está nesta posição') &&
    html.includes('Sinal, não venda confirmada') && html.includes("valor:'todos'"));

  /* ---- Worker direto (fetch mockado, sem rede) ---- */
  const worker = (await import(pathToFileURL(path.join(raiz, 'cloudflare', 'worker.js')).href)).default;
  const fetchOriginal = global.fetch; const chamadas = [];
  global.fetch = async (url, opts) => {
    const body = JSON.parse(opts.body); chamadas.push({ url, body });
    if (url.endsWith('/videos')) return respostaJson({ videos: [ITENS.B, ITENS.A] });
    if (body.q.includes('produto anúncio')) return respostaJson({ organic: [ITENS.C, ITENS.D] });
    return respostaJson({ organic: [ITENS.E, ITENS.A] }); /* duplicado de A: dedupe */
  };
  let resp = await worker.fetch(new Request(ENDPOINT, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://rafael26061994-afk.github.io' },
    body: JSON.stringify({ categoria: 'Bolsas femininas grandes', plataforma: 'TikTok Shop', customUrl: '', periodo: 7, objetivo: 'todos' }),
  }), { SERPER_API_KEY: 'EXEMPLO-NAO-REAL' });
  let dados = await resp.json();
  const qs = chamadas.map(c => c.body.q).join(' | ');
  ok('Worker todos: 3 consultas combinadas num=10, dedupe, teto e créditos declarados',
    resp.status === 200 && chamadas.length === 3 && chamadas.every(c => c.body.num === 10) &&
    qs.includes('salvamentos') && qs.includes('cupom') && qs.includes('carrinho') &&
    qs.includes('achadinhos') && qs.includes('compartilhar') &&
    dados.objetivo === 'todos' && dados.resultados.length === 5 &&
    dados.avisoTransparencia.includes('3 créditos') &&
    dados.avisoTransparencia.includes('não é ranking oficial') &&
    dados.avisoTransparencia.includes('Todos os objetivos'),
    JSON.stringify({ qs, n: dados.resultados.length }));
  const porLink = Object.fromEntries(dados.resultados.map(r => [r.link.slice(-3), r]));
  ok('Worker todos: salvamentos/comentários+sinais vencem curtidas/views isoladas; explicação e tamanho/preço detectados',
    dados.resultados[0].link.endsWith('/101') && porLink['102'].posicao > 2 &&
    porLink['101'].tamanhoDetectado === 'grande' && porLink['102'].tamanhoDetectado === 'pequena' &&
    porLink['103'].tamanhoDetectado === 'média' && porLink['105'].tamanhoDetectado === 'não declarado' &&
    porLink['101'].precoTextoPublico === 49.9 &&
    porLink['101'].explicacaoPosicao.includes('Sinal, não venda confirmada') &&
    porLink['101'].explicacaoPosicao.includes('salvamentos: 2000 (busca pública)') &&
    porLink['102'].metricas.salvamentos === null &&
    dados.ordenacaoDescricao.includes('nunca zero'),
    JSON.stringify(dados.resultados.map(r => [r.posicao, r.link.slice(-3), r.tamanhoDetectado])));

  /* falha parcial declarada */
  chamadas.length = 0;
  global.fetch = async (url, opts) => {
    const body = JSON.parse(opts.body); chamadas.push({ url, body });
    if (url.endsWith('/videos')) return respostaJson({ videos: [ITENS.A] });
    if (body.q.includes('produto anúncio')) return new Response(JSON.stringify({ message: 'EXEMPLO falha' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
    return respostaJson({ organic: [ITENS.E] });
  };
  resp = await worker.fetch(new Request(ENDPOINT, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://rafael26061994-afk.github.io' },
    body: JSON.stringify({ categoria: 'Bolsas femininas grandes', plataforma: 'TikTok Shop', customUrl: '', periodo: 7, objetivo: 'todos' }),
  }), { SERPER_API_KEY: 'EXEMPLO-NAO-REAL' });
  dados = await resp.json(); global.fetch = fetchOriginal;
  ok('Worker todos: falha parcial declarada, só resultados reais das que retornaram',
    resp.status === 200 && dados.resultados.length === 2 &&
    dados.avisoTransparencia.includes('falha parcial real') &&
    dados.falhasParciais.length === 1, JSON.stringify(dados.falhasParciais));

  /* ---- Radar (endpoint interceptado) ---- */
  function resultadosRadar() {
    const base = { dataDetectada: '2027-01-01', criador: '@exemplo', duracao: '0:30', fonte: 'Serper.dev /videos', origemMetricas: 'Serper.dev /videos' };
    const vazio = { visualizacoes: null, curtidas: null, salvamentos: null, compartilhamentos: null, comentarios: null, vendas: null, preco: null };
    const mk = (it, pos, m) => ({ ...base, posicao: pos, posicaoBusca: pos, titulo: it.title, trecho: it.snippet, link: it.link, sinaisObjetivo: [], metricas: { ...vazio, ...m } });
    /* ordem embaralhada de propósito: o Radar reordena no objetivo todos */
    return [
      mk(ITENS.B, 1, { curtidas: 999999, visualizacoes: 9999999 }),
      mk(ITENS.E, 2, { curtidas: 5000 }),
      mk(ITENS.C, 3, { salvamentos: 500, comentarios: 100 }),
      mk(ITENS.D, 4, { salvamentos: 800, comentarios: 150, compartilhamentos: 200 }),
      mk(ITENS.A, 5, { salvamentos: 2000, comentarios: 300, compartilhamentos: 500, curtidas: 10000, visualizacoes: 100000 }),
    ];
  }
  const browser = await chromium.launch();
  try {
    for (const vp of [{ width: 390, height: 844, isMobile: true, hasTouch: true }, { width: 1280, height: 900 }]) {
      const ctx = await browser.newContext({ viewport: vp, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch });
      const page = await ctx.newPage(); const erros = []; let payload = null, chamadasRadar = 0;
      page.on('pageerror', e => erros.push(e.message));
      page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
      await page.route(ENDPOINT, route => {
        chamadasRadar++; payload = JSON.parse(route.request().postData());
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
          avisoTransparencia: 'EXEMPLO aviso todos: 3 créditos, ordem da busca pública, não é ranking oficial.',
          ordenacaoDescricao: 'EXEMPLO chances de venda por sinais; sinal, não venda confirmada.',
          objetivo: 'todos', resultados: resultadosRadar(),
        }) });
      });
      await page.goto(pathToFileURL(indexPath).href, { waitUntil: 'load', timeout: 60000 });
      await page.waitForTimeout(900);
      const base = await page.evaluate(() => ({
        versao: RadarV5.APP_VERSION, formato: RadarV5.BACKUP_FORMAT,
        overflow: document.documentElement.scrollWidth - innerWidth,
        areas: document.querySelectorAll('#v52Nav [data-v74-area]').length,
        limpo: !document.body.textContent.includes('EXEMPLO bolsa grande achadinhos'),
      }));
      ok(`${vp.width}px: v8.7.5 backup 9, 5 áreas, abertura limpa, sem overflow`,
        base.versao === '8.7.5' && base.formato === 9 && base.areas === 5 && base.limpo && base.overflow <= 2,
        JSON.stringify(base));
      if (vp.width === 390) {
        const cab = await page.evaluate(() => {
          const els = [...document.querySelectorAll('.head *')].filter(e => e.children.length === 0 && /Mafê Bolsas/.test(e.textContent || ''));
          const el = els[0]; if (!el) return { achou: false };
          const b = el.getBoundingClientRect();
          const lh = parseFloat(getComputedStyle(el).lineHeight) || b.height;
          return { achou: true, h: Math.round(b.height), lh: Math.round(lh) };
        });
        ok('390px: cabeçalho "Mafê Bolsas" em uma linha', cab.achou && cab.h <= cab.lh + 4, JSON.stringify(cab));
      }
      await page.evaluate(() => abrirPesquisaAvancadaWorker()); await page.waitForTimeout(150);
      await page.click('[data-v840-categoria="Bolsas femininas grandes"]'); await page.click('#v840Next');
      const objetivos = await page.evaluate(() => [...document.querySelectorAll('[data-v840-objetivo]')].map(e => ({
        valor: e.dataset.v840Objetivo, texto: e.textContent, altura: e.getBoundingClientRect().height,
      })));
      ok(`${vp.width}px: 7 objetivos >=56px, todos primeiro com explicação curta`,
        objetivos.length === 7 && objetivos.every(x => x.altura >= 55) &&
        objetivos[0].valor === 'todos' && objetivos[0].texto.includes('Todos os objetivos — melhores chances de venda') &&
        objetivos[0].texto.includes('Sinal, não venda confirmada'),
        JSON.stringify(objetivos.map(o => [o.valor, Math.round(o.altura)])));
      await page.screenshot({ path: path.join(saida, `objetivos-${vp.width}.png`) });
      await page.click('[data-v840-objetivo="todos"]'); await page.click('#v840Next');
      await page.click('[data-v840-periodo="7"]'); await page.click('#v840Run'); await page.waitForTimeout(500);
      let ordem = await page.evaluate(() => [...document.querySelectorAll('.v840-card h3')].map(e => e.textContent));
      let texto = await page.evaluate(() => document.getElementById('v840Results').textContent);
      const explicacoes = await page.evaluate(() => document.querySelectorAll('.v864-explicacao').length);
      ok(`${vp.width}px: payload todos, ordem por chances, explicação em cada card, ausente não informado`,
        payload.objetivo === 'todos' && ordem[0].includes('bolsa grande achadinhos') &&
        explicacoes === 5 && texto.includes('Por que está nesta posição') &&
        texto.includes('Sinal, não venda confirmada') && texto.includes('Salvamentos: 2.000 (busca pública)') &&
        texto.includes('Vendas estimadas: não informado') && !texto.includes('Salvamentos: 0') &&
        texto.includes('Tamanho detectado no título/trecho: grande') &&
        texto.includes('Tamanho detectado no título/trecho: não declarado') &&
        texto.includes('Preço exibido no texto público: R$ 49,90'),
        ordem.join(' | '));
      const comp = await page.evaluate(() => document.querySelector('[data-v864-comparativo]')?.textContent || '');
      ok(`${vp.width}px: comparativo por tamanho com grupos, faixa de preço e recomendação cautelosa`,
        comp.includes('Comparativo por tamanho') && comp.includes('Tamanho grande') &&
        comp.includes('Tamanho média') && comp.includes('Tamanho pequena') &&
        comp.includes('Tamanho não declarado') && comp.includes('R$ 49,90') && comp.includes('R$ 59,90') &&
        comp.includes('Recomendação cautelosa') && comp.includes('amostra/piloto pequeno') &&
        comp.includes('não lote') && comp.includes('nunca é inventado'),
        comp.slice(0, 400));
      await page.evaluate(() => { const m = document.querySelector('.v840-modal'); const r = document.querySelector('[data-v864-comparativo]'); if (m && r) m.scrollTop = Math.max(0, r.offsetTop - 8); });
      await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(saida, `comparativo-${vp.width}.png`) });

      /* métrica manual forte reordena no objetivo todos */
      const cardE = page.locator('.v840-card', { hasText: 'bolsa transversal' });
      await cardE.locator('[data-v862-abrir]').click(); await page.waitForTimeout(150);
      await cardE.locator('[data-v862-campo="salvamentos"]').fill('5 milhões');
      await cardE.locator('[data-v862-campo="comentarios"]').fill('500 mil');
      await cardE.locator('[data-v862-salvar]').click(); await page.waitForTimeout(350);
      ordem = await page.evaluate(() => [...document.querySelectorAll('.v840-card h3')].map(e => e.textContent));
      texto = await page.evaluate(() => document.getElementById('v840Results').textContent);
      ok(`${vp.width}px: métrica manual reordena chances e entra na explicação como (manual)`,
        ordem[0].includes('bolsa transversal') && texto.includes('Salvamentos: 5.000.000 (manual)') &&
        texto.includes('Critério da ordenação atual'), ordem.join(' | '));

      /* salvar histórico + backup; cache separa objetivo */
      await page.click('#v840Save'); await page.waitForTimeout(250);
      const persist = await page.evaluate(async () => {
        const { payload } = await window.RadarV5.montarBackup();
        return {
          hist: JSON.parse(localStorage.getItem('mafe_v84_pesquisas_worker') || '[]'),
          cacheKeys: Object.keys(JSON.parse(localStorage.getItem('mafe_v86_cache_pesquisa_worker') || '{}')),
          backupFormato: payload.backupFormat, backupVersao: payload.appVersion,
          backupHist: payload.localData['mafe_v84_pesquisas_worker'] || '',
        };
      });
      ok(`${vp.width}px: todos no cache 24h, histórico e backup formato 9`,
        persist.cacheKeys.some(k => k.includes('|todos|')) &&
        persist.hist.at(-1).objetivo === 'todos' &&
        persist.hist.at(-1).objetivoRotulo.includes('Todos os objetivos') &&
        persist.backupFormato === 9 && persist.backupVersao === '8.7.5' &&
        persist.backupHist.includes('"objetivo":"todos"'),
        JSON.stringify(persist.cacheKeys));
      await page.evaluate(() => abrirPesquisaAvancadaWorker()); await page.waitForTimeout(120);
      await page.click('[data-v840-categoria="Bolsas femininas grandes"]'); await page.click('#v840Next');
      await page.click('[data-v840-objetivo="todos"]'); await page.click('#v840Next');
      await page.click('[data-v840-periodo="7"]'); await page.click('#v840Run'); await page.waitForTimeout(350);
      texto = await page.evaluate(() => document.getElementById('v840Results').textContent);
      ok(`${vp.width}px: repetir todos em 24h usa cache sem nova chamada, manual preservado`,
        chamadasRadar === 1 && texto.includes('Resultado guardado') &&
        texto.includes('Salvamentos: 5.000.000 (manual)'), `chamadas=${chamadasRadar}`);
      await page.click('#v840Back'); await page.click('[data-v840-objetivo="vendas"]');
      await page.click('#v840Next'); await page.click('#v840Run'); await page.waitForTimeout(450);
      ok(`${vp.width}px: trocar de objetivo não usa cache do todos`,
        chamadasRadar === 2 && payload.objetivo === 'vendas', `chamadas=${chamadasRadar}`);
      const fim = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth - innerWidth }));
      ok(`${vp.width}px: overflow zero e zero erros de console`,
        fim.overflow <= 2 && erros.length === 0, erros.join(' | '));
      await ctx.close();
    }
  } finally { await browser.close(); }
  console.log(falhas ? `\n${falhas}/${total} falha(s) na v8.7.5.` : `\nTodos os ${total} testes da v8.7.5 aprovados.`);
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
