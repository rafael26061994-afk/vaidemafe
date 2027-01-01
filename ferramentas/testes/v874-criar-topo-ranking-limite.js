#!/usr/bin/env node
/* v8.7.5 — Criar vídeo original abre no topo do passo 1 (vídeo
   escolhido + autorização dela + Continuar, um passo por vez,
   avisos em Saiba mais), ranking sem posição para quem não tem o
   número da ordem, limite do dia da busca visível na tela (vale
   depois do Deploy) e linguagem de loja. EXEMPLO fictício, sem
   rede: Worker real nunca chamado, só mock do código local. */
'use strict';
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');
const raiz = path.resolve(__dirname, '..', '..');
const indexPath = process.argv[2] ? path.resolve(process.argv[2])
  : path.join(raiz, 'index.html');
const saida = process.argv[3] ? path.resolve(process.argv[3])
  : path.join(__dirname, 'saida', 'v874');
fs.mkdirSync(saida, { recursive: true });
let falhas = 0, total = 0;
function ok(n, c, d) {
  total++; console.log(`${c ? '✅' : '❌'} ${n}${d ? ' — ' + d : ''}`);
  if (!c) falhas++;
}

/* Worker local (mock): limite por origem/dia já existe desde a
   v8.7.1; aqui só conferimos o código, sem chamar o real. */
async function testesWorker() {
  const codigo = fs.readFileSync(
    path.join(raiz, 'cloudflare', 'worker.js'), 'utf8');
  ok('Worker (código local): origem permitida + limite 20/dia por rede e 60 total, sem senha no HTML',
    /ORIGENS_PERMITIDAS/.test(codigo) &&
    /LIMITE_PADRAO_POR_IP = 20/.test(codigo) &&
    /LIMITE_PADRAO_TOTAL = 60/.test(codigo) &&
    /429/.test(codigo) && /403/.test(codigo));
  const worker = (await import(pathToFileURL(
    path.join(raiz, 'cloudflare', 'worker.js')).href)).default;
  let chamadas = 0;
  const fetchOriginal = global.fetch;
  global.fetch = async () => {
    chamadas++;
    return new Response(JSON.stringify({ organic: [{
      title: 'EXEMPLO bolsa',
      link: 'https://www.tiktok.com/@exemplo/video/1',
      snippet: 'EXEMPLO trecho',
    }], videos: [] }), { status: 200,
      headers: { 'Content-Type': 'application/json' } });
  };
  const corpo = JSON.stringify({ categoria: 'Bolsas femininas grandes',
    plataforma: 'TikTok Shop', customUrl: '', periodo: 30,
    objetivo: 'todos' });
  const chamar = (origem, env, ip) => worker.fetch(new Request(
    'https://radar-mafe-search.rafael-26061994.workers.dev', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json',
        ...(origem ? { Origin: origem } : {}),
        ...(ip ? { 'CF-Connecting-IP': ip } : {}) },
      body: corpo,
    }), env);
  try {
    const env = { SERPER_API_KEY: 'EXEMPLO-NAO-REAL' };
    let r = await chamar('https://site-estranho.example', env, '1.1.1.1');
    ok('Worker (mock): origem estranha recusada sem gastar crédito',
      r.status === 403 && chamadas === 0);
    r = await chamar('https://rafael26061994-afk.github.io', env, '1.1.1.1');
    const d = await r.json();
    ok('Worker (mock): declara 1 de 20 nesta rede e limite total 60',
      r.status === 200 && d.limiteBuscasHoje.limiteNestaRede === 20 &&
      d.limiteBuscasHoje.limiteTotal === 60);
    const kv = new Map();
    const envKv = { SERPER_API_KEY: 'EXEMPLO-NAO-REAL',
      LIMITE_BUSCAS_DIA_POR_IP: '1', LIMITE_BUSCAS_DIA_TOTAL: '5',
      RADAR_LIMITE: { get: async k => kv.get(k) ?? null,
        put: async (k, v) => { kv.set(k, v); } } };
    await chamar('https://muse.ai', envKv, '9.9.9.9');
    const antes = chamadas;
    r = await chamar('https://muse.ai', envKv, '9.9.9.9');
    ok('Worker (mock): limite do dia barra sem gastar crédito',
      r.status === 429 && chamadas === antes);
  } finally { global.fetch = fetchOriginal; }
}

const SEED = () => {
  const met = (v) => v === null
    ? { valor: null, origem: { tipo: 'nao_informado' } }
    : { valor: v, origem: { tipo: 'tiktok' } };
  localStorage.setItem('mafe_v78_videos_campeoes_v1', JSON.stringify([
    { id: 'ex-sem-vistas', link: 'https://www.tiktok.com/@exemplo/video/901',
      autor: '@exemplo', categoria: 'bolsa', tamanho: 'G',
      produto: 'EXEMPLO sem vistas, muitas curtidas',
      gancho: 'gancho exemplo', estrutura: 'ordem exemplo',
      metricas: { visualizacoes: met(null), curtidas: met(9999) } },
    { id: 'ex-com-vistas', link: 'https://www.tiktok.com/@exemplo/video/902',
      autor: '@exemplo', categoria: 'bolsa', tamanho: 'G',
      produto: 'EXEMPLO com vistas mil',
      gancho: 'abre a bolsa e mostra o que cabe',
      estrutura: 'gancho, demonstração, chamada',
      metricas: { visualizacoes: met(1000), curtidas: met(10) } },
    { id: 'ex-vistas-500', link: 'https://www.tiktok.com/@exemplo/video/903',
      autor: '@exemplo', categoria: 'bolsa', tamanho: 'M',
      produto: 'EXEMPLO com vistas quinhentas',
      metricas: { visualizacoes: met(500), curtidas: met(20) } },
  ]));
};

(async () => {
  const html = fs.readFileSync(indexPath, 'utf8');
  ok('v8.7.5 em título/APP_VERSION, backup formato 9, sem chave no HTML',
    /v8\.7\.5 — Pesquisa, vídeos e decisões/.test(html) &&
    /APP_VERSION='8\.7\.5'/.test(html) &&
    /BACKUP_FORMAT=9/.test(html) && !html.includes('SERPER_API_KEY'));
  ok('manual interno: limite visível e condicional ao Deploy',
    /Limite do dia na busca/.test(html) &&
    /não afirma que o limite já está ativo/.test(html));
  await testesWorker();

  const browser = await chromium.launch();
  try {
    for (const vp of [{ width: 390, height: 844, isMobile: true, hasTouch: true },
                      { width: 1280, height: 900 }]) {
      const rot = vp.width + 'px';
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch,
        acceptDownloads: true });
      const page = await ctx.newPage();
      const erros = [];
      page.on('pageerror', e => erros.push(e.message));
      page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
      page.on('request', r => {
        if (/^https?:/.test(r.url())) erros.push('rede: ' + r.url());
      });
      await page.addInitScript(SEED);
      await page.goto(pathToFileURL(indexPath).href,
        { waitUntil: 'load', timeout: 60000 });
      await page.waitForTimeout(1200);
      await page.locator('#v52Nav [data-v74-area="videos"]').first().click();
      await page.waitForTimeout(500);
      await page.locator('[data-v78-abrir]').first().click();
      await page.waitForTimeout(700);

      /* --- ranking honesto: ordem por visualizações --- */
      const rank = await page.evaluate(() => {
        const cartoes = [...document.querySelectorAll('[data-v78-cartao]')];
        return {
          contagem: document.querySelector('[data-v78-contagem]').textContent,
          titulos: cartoes.map(c => c.querySelector('h4').textContent.trim()),
          semPosicao: cartoes.filter(c =>
            c.hasAttribute('data-v874-sem-posicao')).length,
          primeiro: cartoes[0] ? cartoes[0].querySelector('h4').textContent : '',
        };
      });
      ok(rot + ': ranking por vistas — #1 é quem tem vistas, sem vistas sem posição',
        /#1/.test(rank.primeiro) && /EXEMPLO com vistas mil/.test(rank.primeiro) &&
        rank.titulos.some(t => /Sem visualizações — fora da ordem/.test(t) &&
          /EXEMPLO sem vistas/.test(t)) &&
        !rank.titulos.some(t => /#\d+ EXEMPLO sem vistas/.test(t)) &&
        /sem posição/.test(rank.contagem) && /nunca 1º sem número/.test(rank.contagem),
        JSON.stringify(rank));
      await page.screenshot({
        path: path.join(saida, '01-ranking-' + vp.width + '.png') });

      /* linguagem de loja na tela de Vídeos */
      const textoVideos = await page.evaluate(() =>
        document.getElementById('v78-campeoes').innerText);
      ok(rot + ': tela de Vídeos sem termos técnicos (Worker/Serper/API/Função)',
        !/Worker|Serper|\(API\)|Função [123]\b/.test(textoVideos));

      /* --- Criar vídeo original: topo do passo 1 --- */
      const btn = page.locator('[data-v78-variacao="ex-com-vistas"]').first();
      await btn.scrollIntoViewIfNeeded(); await btn.click();
      await page.waitForTimeout(900);
      const topo = await page.evaluate((altura) => {
        const caixa = (sel) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { texto: el.textContent.trim().slice(0, 300),
            top: Math.round(r.top), bottom: Math.round(r.bottom),
            visivel: r.width > 0 && r.height > 0 && !el.closest('[hidden]'),
            naTela: r.top >= -2 && r.bottom <= altura - 60 };
        };
        const passos = [...document.querySelectorAll('#v80-criar [data-v803-step]')];
        const saiba = document.querySelector('#v80-criar .v874-saiba');
        return {
          escolhido: caixa('[data-v874-escolhido]'),
          esposa: caixa('[data-v874-esposa]'),
          continuar: caixa('[data-v874-continuar]'),
          controles: caixa('#v80-criar .v803-step-controls'),
          passosVisiveis: passos.filter(s => !s.hidden).length,
          passoAtual: passos.findIndex(s => !s.hidden),
          saibaFechado: !!saiba && !saiba.open &&
            /Antes de tudo/.test(saiba.textContent),
          banner: document.querySelector('[data-v80-original-banner]').textContent,
        };
      }, vp.height);
      ok(rot + ': abre no topo do passo 1 com vídeo escolhido, autorização dela e Continuar na tela',
        topo.passoAtual === 0 && topo.passosVisiveis === 1 &&
        topo.escolhido && topo.escolhido.visivel && topo.escolhido.naTela &&
        /Vídeo escolhido/.test(topo.escolhido.texto) &&
        /EXEMPLO com vistas mil/.test(topo.escolhido.texto) &&
        topo.esposa && topo.esposa.visivel && topo.esposa.naTela &&
        /Autorização dela/.test(topo.esposa.texto) &&
        /passo 5/.test(topo.esposa.texto) &&
        topo.continuar && topo.continuar.visivel && topo.continuar.naTela &&
        /preparado/.test(topo.banner),
        JSON.stringify(topo));
      ok(rot + ': avisos longos em Saiba mais fechado, um passo por vez',
        topo.saibaFechado && topo.passosVisiveis === 1);
      await page.screenshot({
        path: path.join(saida, '02-criar-passo1-' + vp.width + '.png') });

      /* Continuar do topo avança um passo só */
      await page.locator('[data-v874-continuar]').click();
      await page.waitForTimeout(600);
      let estado = await page.evaluate(() => {
        const passos = [...document.querySelectorAll('#v80-criar [data-v803-step]')];
        return { atual: passos.findIndex(s => !s.hidden),
          visiveis: passos.filter(s => !s.hidden).length,
          titulo: (passos.find(s => !s.hidden).querySelector('h4') || {}).textContent };
      });
      ok(rot + ': Continuar do topo vai ao passo 2, um passo por vez',
        estado.atual === 1 && estado.visiveis === 1 &&
        /Passo 2/.test(estado.titulo || ''), JSON.stringify(estado));

      /* trava continua: sem concordância, pedido bloqueado no passo 6 */
      for (let i = 0; i < 4; i++) {
        const prox = page.locator('#v80-criar [data-v803-step-next]');
        await prox.scrollIntoViewIfNeeded(); await prox.click();
        await page.waitForTimeout(350);
      }
      const pedido = await page.locator('[data-v80-pedido]').inputValue();
      ok(rot + ': sem concordância dela o pedido continua bloqueado',
        /Pedido bloqueado/.test(pedido) && /concordância/.test(pedido));

      /* --- Pesquisa avançada: limite visível, sem afirmar ativo --- */
      await page.evaluate(() => abrirPesquisaAvancadaWorker());
      await page.waitForTimeout(600);
      const modal = await page.evaluate(() => {
        const el = document.querySelector('[data-v874-limite-dia]');
        const cab = document.querySelector('.v840-head');
        return { limite: el ? el.textContent : '',
          cabecalho: cab ? cab.innerText : '' };
      });
      ok(rot + ': Pesquisa avançada mostra limite do dia e só vale depois do Deploy',
        /20 buscas novas por dia nesta rede/.test(modal.limite) &&
        /60 no total/.test(modal.limite) &&
        /depois que você colar o código novo/.test(modal.limite) &&
        /não afirma que o limite já está ativo/.test(modal.limite) &&
        /Nenhuma senha fica no Radar/.test(modal.limite),
        modal.limite.slice(0, 200));
      ok(rot + ': cabeçalho da pesquisa em linguagem de loja',
        !/Worker|Serper|API|endpoint|cache/i.test(modal.cabecalho),
        modal.cabecalho.slice(0, 200));
      await page.screenshot({
        path: path.join(saida, '03-pesquisa-limite-' + vp.width + '.png') });
      await page.keyboard.press('Escape').catch(() => {});

      const pequenos = await page.evaluate(() =>
        [...document.querySelectorAll('[data-v874-continuar],#v80-criar .v874-saiba>summary')]
          .filter(e => { const r = e.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && r.height < 56; }).length);
      ok(rot + ': Continuar e Saiba mais ≥56px', pequenos === 0,
        pequenos + ' pequenos');
      ok(rot + ': sem erros de console e sem rede', erros.length === 0,
        erros.join('; '));
      await ctx.close();
    }
  } finally { await browser.close(); }
  console.log(`\n${total - falhas}/${total} testes da v8.7.5 aprovados.`);
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
