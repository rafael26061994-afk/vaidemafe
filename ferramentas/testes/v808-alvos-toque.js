#!/usr/bin/env node
/* v8.6.7 — alvos de toque >=56px no celular nas sub-telas citadas
   pela auditoria (trilha, fornecedores, Dinheiro, Novo vídeo, Guia,
   Curso, Calendário, Pesquisa Avançada), feedback visível do
   "Copiar o pedido", Hoje com 5 produtos, cabeçalho em uma linha,
   contenção da aba Analisar após uso sequencial e zero erros de
   console/rolagem horizontal em 390px e 1280px. */
'use strict';
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');
const raiz = path.resolve(__dirname, '..', '..');
const indexPath = process.argv[2] ? path.resolve(process.argv[2])
  : path.join(raiz, 'index.html');
const saida = process.argv[3] ? path.resolve(process.argv[3])
  : path.join(__dirname, 'saida', 'v808');
fs.mkdirSync(saida, { recursive: true });
let falhas = 0;
function ok(nome, cond, detalhe) {
  console.log(`${cond ? '✅' : '❌'} ${nome}${detalhe ? ' — ' + detalhe : ''}`);
  if (!cond) falhas++;
}

/* ---- estático: scripts apontam para suítes existentes ---- */
const pkg = JSON.parse(fs.readFileSync(path.join(raiz, 'package.json'), 'utf8'));
const scriptsTeste = Object.entries(pkg.scripts)
  .filter(([nome]) => nome.startsWith('test'));
const quebrados = scriptsTeste.filter(([, cmd]) =>
  [...cmd.matchAll(/ferramentas\/testes\/([\w.-]+\.js)/g)]
    .some(m => !fs.existsSync(path.join(raiz, 'ferramentas', 'testes', m[1]))));
ok('scripts test* apontam só para suítes existentes',
  quebrados.length === 0 && pkg.version === '8.6.7',
  quebrados.map(([n]) => n).join(',') || 'nenhum quebrado');

const MEDIR = (seletor) => {
  const root = seletor ? document.querySelector(seletor) : document;
  if (!root) return { erro: 'sem root ' + seletor, nPeq: 999, total: 0 };
  const vis = el => {
    const b = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return b.width > 0 && b.height > 0 && cs.display !== 'none' &&
      cs.visibility !== 'hidden' && !el.closest('[hidden]');
  };
  const itens = [...root.querySelectorAll(
    'input,select,textarea,a[href],button')].filter(vis).map(el => {
    const b = el.getBoundingClientRect();
    const lab = el.closest('label');
    const lb = lab ? lab.getBoundingClientRect() : null;
    return {
      tag: el.tagName, type: el.type || '',
      txt: (el.textContent || el.placeholder ||
        el.getAttribute('aria-label') || '').trim().slice(0, 40),
      h: Math.round(b.height), labH: lb ? Math.round(lb.height) : null
    };
  });
  const pequenos = itens.filter(i => i.h < 55.5 &&
    !((i.type === 'checkbox' || i.type === 'radio') && i.labH >= 55.5));
  return {
    total: itens.length, nPeq: pequenos.length,
    exemplos: pequenos.slice(0, 5),
    overflow: Math.max(document.documentElement.scrollWidth,
      document.body.scrollWidth) - innerWidth
  };
};

(async () => {
  const browser = await chromium.launch();
  /* ---------- celular 390x844 ---------- */
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    permissions: ['clipboard-read', 'clipboard-write']
  });
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(e.message));
  page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await page.goto(pathToFileURL(indexPath).href);
  await page.waitForTimeout(1500);

  const base = await page.evaluate(() => ({
    versao: window.RadarV5 && window.RadarV5.APP_VERSION,
    formato: window.RadarV5 && window.RadarV5.BACKUP_FORMAT,
    areas: document.querySelectorAll('#v52Nav [data-v74-area]').length,
    overflow: Math.max(document.documentElement.scrollWidth,
      document.body.scrollWidth) - innerWidth
  }));
  ok('390px: v8.6.7, backup 9, cinco áreas, sem rolagem horizontal',
    base.versao === '8.6.7' && base.formato === 9 && base.areas === 5 &&
    base.overflow <= 2, JSON.stringify(base));

  const cab = await page.evaluate(() => {
    const els = [...document.querySelectorAll('.head *')]
      .filter(e => e.children.length === 0 &&
        /Mafê Bolsas/.test(e.textContent || ''));
    const el = els[0];
    if (!el) return { achou: false };
    const b = el.getBoundingClientRect();
    const lh = parseFloat(getComputedStyle(el).lineHeight) || b.height;
    return { achou: true, h: Math.round(b.height), lh: Math.round(lh),
      texto: el.textContent.trim() };
  });
  ok('390px: cabeçalho "Mafê Bolsas" em uma linha',
    cab.achou && cab.h <= cab.lh + 4, JSON.stringify(cab));

  async function abrir(area, secao) {
    await page.evaluate(a =>
      document.querySelector(`#v52Nav [data-v74-area="${a}"]`).click(), area);
    await page.waitForTimeout(350);
    if (secao) {
      await page.evaluate(s => {
        const b = document.querySelector(`[data-v74-abrir="${s}"]`);
        if (b) b.click();
        else {
          const d = document.querySelector(`[data-v74-secao="${s}"]`);
          if (d) { let p = d; while (p) {
            if (p.tagName === 'DETAILS') p.open = true; p = p.parentElement; } }
        }
      }, secao);
      await page.waitForTimeout(600);
    }
  }
  async function medirTela(rotulo, area, secao, expandir) {
    await abrir(area, secao);
    if (expandir) {
      await page.evaluate(s => {
        const d = document.querySelector(`[data-v74-secao="${s}"]`);
        if (d) d.querySelectorAll('details').forEach(x => { x.open = true; });
      }, secao);
      await page.waitForTimeout(500);
    }
    const r = await page.evaluate(MEDIR, `[data-v74-secao="${secao}"]`);
    ok(`390px: ${rotulo} — campos/selects/checkbox(rótulo)/links ≥56px`,
      r.total > 0 && r.nPeq === 0 && r.overflow <= 2,
      `${r.total} controles, ${r.nPeq} pequenos ` +
      JSON.stringify(r.exemplos || []));
    return r;
  }

  await medirTela('trilha Começando do zero', 'produtos', 'comecando-do-zero');
  await medirTela('Fornecedores e amostras', 'produtos', 'placar-fornecedores');
  await medirTela('Pesquisa Avançada (links de fonte)', 'produtos',
    'pesquisa-avancada');
  await medirTela('Dinheiro — Contas', 'dinheiro', 'financeiro-v70');
  await medirTela('Dinheiro — Preço e lucro', 'dinheiro', 'preco-e-lucro');
  await medirTela('Calendário com avatar', 'videos', 'calendario-avatar');
  await medirTela('Curso Sabrina Nunes (etapas abertas)', 'mais',
    'curso-sabrina-nunes', true);
  await medirTela('Guia passo a passo', 'mais', 'guia-passo-a-passo', true);

  /* Novo vídeo (Mais) */
  await abrir('mais', null);
  await page.evaluate(() => {
    const b = document.querySelector('[data-v74-acao="novo-video"]');
    if (b) b.click();
  });
  await page.waitForTimeout(800);
  const nv = await page.evaluate(MEDIR, null);
  ok('390px: Novo vídeo — campos/selects ≥56px na tela',
    nv.nPeq === 0 && nv.overflow <= 2,
    `${nv.total} controles, ${nv.nPeq} pequenos ` +
    JSON.stringify(nv.exemplos || []));

  await page.evaluate(() => {
    const d = document.getElementById('newVideoModal');
    if (d && d.open) d.close();
  });
  await page.waitForTimeout(400);

  /* Copiar o pedido com feedback visível + aba Analisar contida */
  await abrir('videos', null);
  await page.click('[data-v78-abrir]');
  await page.waitForTimeout(900);
  for (let i = 0; i < 3; i++) {
    const visivel = await page.evaluate(() => {
      const b = document.querySelector('[data-v78-copiar]');
      return b && b.getBoundingClientRect().height > 0 &&
        !b.closest('[hidden]');
    });
    if (visivel) break;
    await page.evaluate(() => {
      const v = document.querySelector('[data-v78-view-content="buscar"]');
      const b = v && v.querySelector('[data-v803-step-next]');
      if (b) b.click();
    });
    await page.waitForTimeout(350);
  }
  await page.evaluate(() => {
    const b = document.querySelector('[data-v78-copiar]');
    b.scrollIntoView(); b.click();
  });
  const imediato = await page.evaluate(() => ({
    btn: document.querySelector('[data-v78-copiar]').textContent,
    status: document.querySelector('[data-v78-status-copiar]').textContent,
    live: document.querySelector('[data-v78-status-copiar]')
      .getAttribute('aria-live')
  }));
  ok('390px: Copiar o pedido dá feedback imediato visível/aria-live',
    /Copiando|Copiado|selecionado/.test(imediato.btn + imediato.status) &&
    imediato.live === 'polite', JSON.stringify(imediato));
  await page.waitForTimeout(900);
  const depois = await page.evaluate(() => ({
    btn: document.querySelector('[data-v78-copiar]').textContent,
    status: document.querySelector('[data-v78-status-copiar]').textContent
  }));
  ok('390px: Copiar o pedido confirma "copiado" (ou seleção manual)',
    /copiado|selecionado/i.test(depois.btn + depois.status),
    JSON.stringify(depois));

  /* Uso sequencial nas três abas: Analisar não expõe rubrica gigante */
  for (const tab of ['analisar', 'criar', 'buscar', 'analisar']) {
    await page.click(`[data-v78-tool="${tab}"]`);
    await page.waitForTimeout(450);
    for (let i = 0; i < 8; i++) {
      const avancou = await page.evaluate(t => {
        const v = document.querySelector(`[data-v78-view-content="${t}"]`);
        const b = v && v.querySelector('[data-v803-step-next]');
        if (b && !b.disabled) {
          const antes = v.dataset.v803Step; b.click();
          return v.dataset.v803Step !== antes;
        }
        return false;
      }, tab);
      await page.waitForTimeout(300);
      if (!avancou) break;
    }
    for (let i = 0; i < 8; i++) {
      const voltou = await page.evaluate(t => {
        const v = document.querySelector(`[data-v78-view-content="${t}"]`);
        const b = v && v.querySelector('[data-v803-step-back]');
        if (b && !b.disabled) {
          const antes = v.dataset.v803Step; b.click();
          return v.dataset.v803Step !== antes;
        }
        return false;
      }, tab);
      await page.waitForTimeout(250);
      if (!voltou) break;
    }
  }
  const analise = await page.evaluate(() => {
    const vis = el => {
      const b = el.getBoundingClientRect();
      return b.width > 0 && b.height > 0 && !el.closest('[hidden]');
    };
    const v = document.querySelector('[data-v78-view-content="analisar"]');
    return {
      ctrl: [...v.querySelectorAll('input,select,textarea,button,a[href]')]
        .filter(vis).length,
      passosVisiveis: [...v.querySelectorAll('[data-v803-step]')]
        .filter(s => !s.hidden).length,
      overflow: Math.max(document.documentElement.scrollWidth,
        document.body.scrollWidth) - innerWidth
    };
  });
  ok('390px: após uso sequencial, Analisar contida (1 passo, poucos controles)',
    analise.passosVisiveis === 1 && analise.ctrl <= 40 &&
    analise.overflow <= 2, JSON.stringify(analise));

  /* Hoje com 5 produtos (dados EXEMPLO, perfil isolado) */
  await page.evaluate(() => {
    const agora = new Date().toISOString();
    localStorage.setItem('mafe_v60_candidatos', JSON.stringify(
      [1, 2, 3, 4, 5].map(i => ({ id: 'ex808-c' + i,
        nome: 'EXEMPLO — Bolsa ' + i, fornecedor: 'Fornecedor EXEMPLO',
        link: '', precoCotado: 40 + i, status: 'candidato',
        criadoEm: agora, atualizadoEm: agora }))));
    localStorage.setItem('mafe_v5_produtos', JSON.stringify([
      { id: 'ex808-pr1', nome: 'EXEMPLO — Bolsa 1', custo: 41,
        preco: 99.9, estoque: 5, criadoEm: agora, atualizadoEm: agora }]));
    localStorage.setItem('mafe_v5_ultimo_backup', JSON.stringify(
      { em: agora, backupId: 'exemplo808', arquivo: 'exemplo.json',
        total: 6, impressoes: {} }));
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => window.RadarV70 &&
    window.RadarV70.analiseCentral().avaliadas.length === 5,
    null, { timeout: 20000, polling: 700 });
  await page.evaluate(() => { window.RadarV73.render(); window.scrollTo(0, 0); });
  await page.waitForTimeout(500);
  const hoje = await page.evaluate(() => {
    const r = el => { const b = el.getBoundingClientRect();
      return { top: Math.round(b.top), bottom: Math.round(b.bottom),
        altura: Math.round(b.height) }; };
    const h = document.getElementById('hoje-v73');
    const itens = [...h.querySelectorAll('[data-v73-produto]')];
    return {
      principal: r(h.querySelector('[data-v73-acao-principal]')),
      itens: itens.map(r),
      navTop: Math.round(document.getElementById('v52Nav')
        .getBoundingClientRect().top),
      overflow: Math.max(document.documentElement.scrollWidth,
        document.body.scrollWidth) - innerWidth
    };
  });
  const inteiros = hoje.itens.filter(i => i.bottom <= hoje.navTop).length;
  ok('390x844: Hoje 5 produtos — Faça agora + ≥3 produtos sem rolar',
    hoje.principal.bottom <= hoje.navTop && inteiros >= 3 &&
    hoje.itens.length === 5 &&
    hoje.itens.every(i => i.altura >= 56) && hoje.overflow <= 2,
    JSON.stringify({ ...hoje, inteiros }));
  await page.screenshot({ path: path.join(saida, 'hoje-5-produtos-390.png') });
  ok('390px: zero erros de console/página', erros.length === 0,
    [...new Set(erros)].join(' | ') || 'nenhum');
  await ctx.close();

  /* ---------- computador 1280x900 ---------- */
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page2 = await ctx2.newPage();
  const erros2 = [];
  page2.on('pageerror', e => erros2.push(e.message));
  page2.on('console', m => { if (m.type() === 'error') erros2.push(m.text()); });
  await page2.goto(pathToFileURL(indexPath).href);
  await page2.waitForTimeout(1500);
  const pc = await page2.evaluate(() => ({
    versao: window.RadarV5 && window.RadarV5.APP_VERSION,
    formato: window.RadarV5 && window.RadarV5.BACKUP_FORMAT,
    areas: document.querySelectorAll('#v52Nav [data-v74-area]').length,
    overflow: Math.max(document.documentElement.scrollWidth,
      document.body.scrollWidth) - innerWidth
  }));
  ok('1280px: v8.6.7, backup 9, cinco áreas, sem rolagem horizontal',
    pc.versao === '8.6.7' && pc.formato === 9 && pc.areas === 5 &&
    pc.overflow <= 2, JSON.stringify(pc));
  await page2.screenshot({ path: path.join(saida, 'hoje-computador.png') });
  ok('1280px: zero erros de console/página', erros2.length === 0,
    [...new Set(erros2)].join(' | ') || 'nenhum');
  await ctx2.close();
  await browser.close();
  console.log(falhas ? `\n${falhas} falha(s) na v8.6.7.` :
    '\nTodas as verificações da v8.6.7 aprovadas.');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
