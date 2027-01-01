#!/usr/bin/env node
/* v8.7.5 Etapa 1 — cache 24h no navegador, Forçar Nova Busca,
 * Worker com uma consulta Serper /videos e Google Flow no pacote.
 * Mocks EXEMPLO só no teste: Worker/Serper reais nunca são chamados. */
'use strict';
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');
const raiz = path.resolve(__dirname, '..', '..');
const indexPath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(raiz, 'index.html');
const saida = process.argv[3] ? path.resolve(process.argv[3]) : path.join(__dirname, 'saida', 'v860');
fs.mkdirSync(saida, { recursive: true });
const ENDPOINT = 'https://radar-mafe-search.rafael-26061994.workers.dev';
let falhas = 0, total = 0;
function ok(n, c, d) { total++; console.log(`${c ? '✅' : '❌'} ${n}${d ? ' — ' + d : ''}`); if (!c) falhas++; }
function respostaJson(corpo, status = 200) {
  return new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } });
}

(async () => {
  const html = fs.readFileSync(indexPath, 'utf8');
  ok('v8.7.5 em título/APP_VERSION/cache/Forçar/Google Flow',
    /v8\.7\.5/.test(html) && /APP_VERSION='8\.7\.5'/.test(html) &&
    html.includes('mafe_v86_cache_pesquisa_worker') &&
    html.includes('Forçar Nova Busca') && html.includes('Google Flow'));

  // Worker: primeira consulta é /videos e preserva criador/data/duração.
  const worker = (await import(pathToFileURL(path.join(raiz, 'cloudflare', 'worker.js')).href)).default;
  const fetchOriginal = global.fetch;
  const chamadas = [];
  global.fetch = async (url, opts) => {
    const chamada = { url, opts, body: JSON.parse(opts.body) };
    chamadas.push(chamada);
    if (url.endsWith('/videos')) return respostaJson({ videos: [{
      title: 'EXEMPLO vídeo público', link: 'https://www.tiktok.com/@exemplo/video/111',
      snippet: 'EXEMPLO trecho do vídeo', date: '2026-12-31', duration: '0:32',
      channel: '@exemplo', imageUrl: 'https://example.com/exemplo.jpg', position: 1,
    }] });
    return respostaJson({ organic: [{
      title: 'EXEMPLO anúncio público', link: 'https://www.tiktok.com/@exemplo/video/222',
      snippet: 'EXEMPLO trecho do anúncio',
    }] });
  };
  const resp = await worker.fetch(new Request(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://rafael26061994-afk.github.io' },
    body: JSON.stringify({ categoria: 'Bolsas femininas grandes', plataforma: 'TikTok Shop', customUrl: '', periodo: 7 }),
  }), { SERPER_API_KEY: 'EXEMPLO-NAO-REAL' });
  const dados = await resp.json();
  global.fetch = fetchOriginal;
  ok('Worker: 1 consulta /videos + 2 /search, num=10 e chave só no header',
    resp.status === 200 && chamadas.length === 3 &&
    chamadas[0].url === 'https://google.serper.dev/videos' &&
    chamadas[1].url === 'https://google.serper.dev/search' &&
    chamadas[2].url === 'https://google.serper.dev/search' &&
    chamadas.every((c) => c.body.num === 10 && c.opts.headers['X-API-KEY'] === 'EXEMPLO-NAO-REAL'),
    chamadas.map((c) => c.url).join(','));
  ok('Worker /videos: criador/data/duração/fonte preservados, métrica ausente null',
    dados.resultados[0].criador === '@exemplo' &&
    dados.resultados[0].dataDetectada === '2026-12-31' &&
    dados.resultados[0].duracao === '0:32' &&
    dados.resultados[0].consultaTipo === 'videos' &&
    dados.resultados[0].fonte.includes('Serper.dev /videos') &&
    dados.resultados[0].metricas.visualizacoes === null &&
    dados.resultados[0].metricas.vendas === null &&
    dados.avisoTransparencia.includes('Serper /videos'));

  const browser = await chromium.launch();
  try {
    for (const vp of [{ width: 390, height: 844, isMobile: true, hasTouch: true }, { width: 1280, height: 900 }]) {
      const ctx = await browser.newContext({
        viewport: vp, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch, acceptDownloads: true,
      });
      const page = await ctx.newPage();
      const erros = [];
      let chamadasRadar = 0;
      page.on('pageerror', (e) => erros.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
      await page.route(ENDPOINT, (route) => {
        chamadasRadar++;
        return route.fulfill({
          status: 200, contentType: 'application/json',
          body: JSON.stringify({
            avisoTransparencia: 'EXEMPLO aviso: 3 consultas, Serper /videos + /search, consome 3 créditos.',
            resultados: [{
              posicao: 1, titulo: `EXEMPLO resultado ${chamadasRadar}`,
              trecho: 'EXEMPLO trecho', dataDetectada: '2026-12-31',
              link: 'https://www.tiktok.com/@exemplo/video/123456789',
              criador: '@exemplo', duracao: '0:32',
              fonte: 'Serper.dev /videos (busca pública de vídeos do Google)',
              origemMetricas: 'não informado pela Serper.dev',
              metricas: { visualizacoes: null, curtidas: null, salvamentos: null, compartilhamentos: null, comentarios: null, vendas: null },
            }],
          }),
        });
      });
      await page.goto(pathToFileURL(indexPath).href, { waitUntil: 'load', timeout: 60000 });
      await page.waitForTimeout(900);
      const base = await page.evaluate(() => ({
        versao: RadarV5.APP_VERSION, formato: RadarV5.BACKUP_FORMAT,
        overflow: document.documentElement.scrollWidth - innerWidth,
      }));
      ok(`${vp.width}px: v8.7.5 backup 9 sem overflow`,
        base.versao === '8.7.5' && base.formato === 9 && base.overflow <= 2, JSON.stringify(base));

      async function pesquisar(categoria, periodo) {
        await page.evaluate(() => abrirPesquisaAvancadaWorker());
        await page.waitForTimeout(150);
        await page.click(`[data-v840-categoria="${categoria}"]`);
        await page.click('#v840Next');await page.click('#v840Next');
        await page.click(`[data-v840-periodo="${periodo}"]`);
        await page.click('#v840Run');
        await page.waitForTimeout(450);
      }

      await pesquisar('Bolsas femininas grandes', 7);
      let info = await page.evaluate(() => ({
        texto: document.getElementById('v840Results').textContent,
        status: document.getElementById('v840Status').textContent,
        forcarVisivel: !document.getElementById('v840Force').hidden,
        forcarAltura: document.getElementById('v840Force').getBoundingClientRect().height,
        cache: JSON.parse(localStorage.getItem('mafe_v86_cache_pesquisa_worker') || '{}'),
      }));
      ok(`${vp.width}px: primeira busca chama Worker 1 vez e guarda cache`,
        chamadasRadar === 1 && info.texto.includes('EXEMPLO resultado 1') &&
        Object.keys(info.cache).length === 1 && info.forcarVisivel && info.forcarAltura >= 55,
        `chamadas=${chamadasRadar} altura=${info.forcarAltura}`);

      await pesquisar('Bolsas femininas grandes', 7);
      info = await page.evaluate(() => ({
        texto: document.getElementById('v840Results').textContent,
        status: document.getElementById('v840Status').textContent,
        forcarVisivel: !document.getElementById('v840Force').hidden,
        overflow: document.documentElement.scrollWidth - innerWidth,
      }));
      ok(`${vp.width}px: mesma categoria+período usa cache 24h com selo, sem nova chamada`,
        chamadasRadar === 1 && info.texto.includes('EXEMPLO resultado 1') &&
        /Resultado guardado de \d{2}\/\d{2}\/\d{4}/.test(info.texto) &&
        info.texto.includes('sem gastar créditos') && info.forcarVisivel && info.overflow <= 2,
        `chamadas=${chamadasRadar} status=${info.status}`);
      await page.screenshot({ path: path.join(saida, `cache-24h-${vp.width}.png`) });

      await page.click('#v840Force');
      await page.waitForTimeout(450);
      info = await page.evaluate(() => ({
        texto: document.getElementById('v840Results').textContent,
        status: document.getElementById('v840Status').textContent,
      }));
      ok(`${vp.width}px: Forçar Nova Busca ignora cache e atualiza`,
        chamadasRadar === 2 && info.texto.includes('EXEMPLO resultado 2') &&
        !info.texto.includes('Resultado guardado de'), `chamadas=${chamadasRadar}`);

      await pesquisar('Bolsas femininas grandes', 30);
      ok(`${vp.width}px: período diferente não usa cache da outra chave`,
        chamadasRadar === 3, `chamadas=${chamadasRadar}`);

      // Cache vencido (>24h) não é usado.
      await page.evaluate(() => {
        const chave = 'Bolsas femininas grandes|TikTok Shop|vendas|7';
        const cache = JSON.parse(localStorage.getItem('mafe_v86_cache_pesquisa_worker') || '{}');
        cache[chave].criadoEm = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString();
        localStorage.setItem('mafe_v86_cache_pesquisa_worker', JSON.stringify(cache));
      });
      await pesquisar('Bolsas femininas grandes', 7);
      ok(`${vp.width}px: cache vencido após 24h chama Worker de novo`,
        chamadasRadar === 4, `chamadas=${chamadasRadar}`);

      if (vp.width === 390) {
        // Google Flow no pacote, com consentimento/autorização do fluxo real.
        await page.evaluate(() => { document.getElementById('v840Overlay').hidden = true; });
        await page.evaluate(() => {
          const b = document.querySelector('#v52Nav [data-v74-area="videos"]');
          if (b) b.click();
        });
        await page.waitForTimeout(300);
        await page.click('[data-v78-abrir]');
        await page.waitForTimeout(400);
        await page.evaluate(() => document.querySelectorAll('[data-v803-step]').forEach((s) => { s.hidden = false; }));
        const campeao = [{
          id: 'exemplo-campeao-google-flow',
          link: 'https://www.tiktok.com/@exemplo/video/1000000000000000001',
          autor: '@exemplo', categoria: 'bolsa', tamanho: 'M',
          produto: 'EXEMPLO campeã fictícia', exemplo: true, periodoDias: 7,
          coletadoEm: '2026-12-31', gancho: 'EXEMPLO gancho', estrutura: 'EXEMPLO ordem',
          metricas: { visualizacoes: { valor: 10000, origem: 'exibido no TikTok' } },
        }];
        await page.fill('[data-v78-importar]', JSON.stringify(campeao));
        await page.click('[data-v78-conferir]');
        await page.waitForTimeout(250);
        await page.click('[data-v78-aplicar]');
        await page.waitForTimeout(350);
        await page.evaluate(() => document.querySelectorAll('[data-v803-step]').forEach((s) => { s.hidden = false; }));
        await page.evaluate(() => document.querySelector('[data-v78-variacao]').click());
        await page.waitForTimeout(500);
        await page.evaluate(() => document.querySelectorAll('[data-v803-step]').forEach((s) => { s.hidden = false; }));
        await page.fill('[data-v80-cenario-novo]', 'EXEMPLO mesa clara nova da Mafê');
        await page.fill('[data-v80-produto]', 'EXEMPLO bolsa cadastrada fictícia');
        await page.fill('[data-v80-cor]', 'caramelo');
        await page.fill('[data-v80-material]', 'material fictício declarado');
        await page.fill('[data-v80-fotos-reais]', 'EXEMPLO foto-frente.jpg');
        await page.fill('[data-v80-arquivos]', 'EXEMPLO foto-frente.jpg');
        const botaoFlow = await page.evaluate(() => {
          const b = document.querySelector('[data-v80-pacote-ferramenta="Google Flow"]');
          return b ? { texto: b.textContent, altura: b.getBoundingClientRect().height } : null;
        });
        ok('Google Flow aparece no pacote com alvo >=56px',
          !!botaoFlow && botaoFlow.texto === 'Google Flow' && botaoFlow.altura >= 55,
          JSON.stringify(botaoFlow));
        await page.click('[data-v80-pacote-ferramenta="Google Flow"]');
        await page.waitForTimeout(300);
        await page.evaluate(() => document.querySelectorAll('[data-v803-step]').forEach((s) => { s.hidden = false; }));
        await page.click('[data-v80-confirmar-esposa]');
        await page.waitForTimeout(200);
        await page.click('[data-v80-autorizar-envio]');
        await page.waitForTimeout(200);
        const pacote = await page.evaluate(() => window.RadarV80.pacotePromptsTexto('Google Flow'));
        ok('pacote Google Flow com instrução própria, arquivos e regras',
          pacote.includes('textos prontos para colar') && pacote.includes('no Google Flow') &&
          pacote.includes('GOOGLE FLOW:') && pacote.includes('ARQUIVOS LISTADOS') &&
          pacote.includes('EXEMPLO foto-frente.jpg') && pacote.includes('Criar vídeo original'));
        await page.screenshot({ path: path.join(saida, 'google-flow-390.png') });
      }
      ok(`${vp.width}px: zero erros console`, erros.length === 0, erros.join(' | '));
      await ctx.close();
    }
  } finally { await browser.close(); }

  console.log(falhas ? `\n${falhas} falha(s) na v8.7.5.` : '\nTodos os testes da v8.7.5 aprovados.');
  process.exit(falhas ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
