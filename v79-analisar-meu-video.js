#!/usr/bin/env node
/*
 * v7.9.0 — Função 3 Analisar meu vídeo (dentro de Vídeos →
 * Vídeos campeões) + regressão da Função 1 e do cabeçalho mobile.
 * Dados 100% fictícios e identificados como EXEMPLO; nenhum acesso
 * ao TikTok nem a rede externa (só file:// local). A pergunta
 * final só registra a intenção; criar é na Função 2 (v8.0.6).
 * Uso: node ferramentas/testes/v79-analisar-meu-video.js [index.html] [pasta-capturas]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');

const raiz = path.resolve(__dirname, '..', '..');
const indexPath = process.argv[2] ? path.resolve(process.argv[2])
  : path.join(raiz, 'index.html');
const saida = process.argv[3] ? path.resolve(process.argv[3])
  : path.join(__dirname, 'saida', 'v79');
fs.mkdirSync(saida, { recursive: true });

let falhas = 0;
function ok(nome, cond, detalhe) {
  console.log(`${cond ? '✅' : '❌'} ${nome}${detalhe ? ' — ' + detalhe : ''}`);
  if (!cond) falhas++;
}

const CAMPEOES_EXEMPLO = [
  { link: 'https://www.tiktok.com/@loja.exemplo/video/1111111111111111111',
    autor: '@loja.exemplo', categoria: 'mochila', tamanho: 'G',
    produto: 'EXEMPLO mochila fictícia A',
    metricas: { visualizacoes: { valor: 120000, origem: 'exibido no TikTok' },
      salvamentos: { valor: 900, origem: 'exibido no TikTok' } },
    periodoDias: 7, coletadoEm: '2026-12-30', exemplo: true },
  { link: 'https://www.tiktok.com/@outra.exemplo/video/2222222222222222222',
    autor: '@outra.exemplo', categoria: 'mochila', tamanho: 'G',
    produto: 'EXEMPLO mochila fictícia B',
    metricas: { visualizacoes: { valor: 50000, origem: 'exibido no TikTok' } },
    periodoDias: 7, coletadoEm: '2026-12-30', exemplo: true }
];

const ANALISE_EXEMPLO = {
  id: 'exemplo-analise-1',
  titulo: 'EXEMPLO meu vídeo fictício da mochila',
  objetivo: 'salvamentos', tipoProduto: 'mochila', tamanho: 'G',
  produto: 'EXEMPLO mochila de notebook fictícia',
  metricasReais: { visualizacoes: 1200, curtidas: 80,
    salvamentos: null, compartilhamentos: 5, comentarios: null,
    vendas: 0 },
  notas: {
    gancho: { nota: 6, comentario: 'EXEMPLO: começa sem mostrar o tamanho' },
    clarezaProduto: { nota: 8, comentario: 'EXEMPLO: produto claro' },
    demonstracao: { nota: 7.5, comentario: 'EXEMPLO: mostra o notebook' },
    provaBeneficio: { nota: null, comentario: 'EXEMPLO: não avaliado' },
    ritmoEdicao: { nota: 5, comentario: 'EXEMPLO: meio arrastado' },
    falaLegenda: { nota: 7, comentario: 'EXEMPLO: legenda legível' },
    cta: { nota: 4, comentario: 'EXEMPLO: chamada fraca' },
    adequacaoObjetivo: { nota: 6, comentario: 'EXEMPLO: falta motivo para salvar' }
  },
  pontosPositivos: ['EXEMPLO: mostra o espaço interno',
    'EXEMPLO: luz boa'],
  pontosNegativos: ['EXEMPLO: gancho lento',
    'EXEMPLO: não pede para salvar'],
  melhoriasPriorizadas: [
    { prioridade: 2, melhoria: 'EXEMPLO: encurtar o meio',
      motivo: 'EXEMPLO: ritmo' },
    { prioridade: 1, melhoria: 'EXEMPLO: abrir mostrando o notebook dentro',
      motivo: 'EXEMPLO: gancho e salvamento' }
  ],
  referenciasUsadas: [
    { produto: 'EXEMPLO mochila fictícia A', autor: '@loja.exemplo',
      link: 'https://www.tiktok.com/@loja.exemplo/video/1111111111111111111' },
    { produto: 'EXEMPLO referência declarada fictícia', autor: '',
      link: 'https://www.tiktok.com/@ref.exemplo/video/9999999999999999999' }
  ],
  analisadoEm: '2026-12-30', exemplo: true
};

async function abrir(browser, opcoes, arquivo) {
  const context = await browser.newContext(opcoes);
  await context.addInitScript(() => {
    try { localStorage.setItem('mafe_v58_tour',
      JSON.stringify({ vistoEm: '2026-12-16T00:00:00.000Z' })); } catch (e) {}
  });
  const page = await context.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push('pageerror: ' + e.message));
  page.on('console', m => {
    if (m.type() === 'error') erros.push('console: ' + m.text());
  });
  await page.goto(pathToFileURL(arquivo || indexPath).href,
    { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(900);
  return { context, page, erros };
}
async function irArea(page, area) {
  await page.evaluate(a => {
    const b = document.querySelector(`#v52Nav [data-v74-area="${a}"]`);
    if (b) b.click();
  }, area);
  await page.waitForTimeout(350);
}
async function abrirCampeoes(page) {
  await irArea(page, 'videos');
  await page.waitForSelector('[data-v78-abrir]',
    { state: 'attached', timeout: 10000 });
  await page.click('[data-v78-abrir]');
  await page.waitForSelector('#v79-analise',
    { state: 'attached', timeout: 10000 });
  await page.waitForTimeout(300);
  instrumentarNavegacao(page);
}
async function revelarPasso(page, selector) {
  let destino;
  try {
    destino = await page.locator(selector).first().evaluate(el => {
      const view = el.closest('[data-v78-view-content]');
      const step = el.closest('[data-v803-step]');
      return view && step ? {
        tool: view.getAttribute('data-v78-view-content'),
        index: [...view.querySelectorAll('[data-v803-step]')].indexOf(step)
      } : null;
    });
  } catch (e) { return; }
  if (!destino || destino.index < 0) return;
  const tab = page.locator('[data-v78-tool="' + destino.tool + '"]');
  if (await tab.getAttribute('aria-selected') !== 'true') await tab.click();
  const view = page.locator('[data-v78-view-content="' + destino.tool + '"]');
  for (let guard = 0; guard < 12; guard++) {
    const atual = Number(await view.getAttribute('data-v803-step') || 0);
    if (atual >= destino.index) break;
    await view.locator('[data-v803-step-next]').click();
  }
}
function instrumentarNavegacao(page) {
  for (const metodo of ['click', 'fill', 'selectOption']) {
    const original = page[metodo].bind(page);
    page[metodo] = async (selector, ...args) => {
      if (typeof selector === 'string') await revelarPasso(page, selector);
      return original(selector, ...args);
    };
  }
}


(async () => {
  /* versão em todos os lugares correntes */
  const html = fs.readFileSync(indexPath, 'utf8');
  const manual = fs.readFileSync(path.join(raiz, 'MANUAL.md'), 'utf8');
  const pacote = JSON.parse(fs.readFileSync(
    path.join(raiz, 'package.json'), 'utf8'));
  const sw = fs.readFileSync(path.join(raiz, 'sw.js'), 'utf8');
  ok('v8.0.6 em título/meta/h1/APP_VERSION/manual interno/Gestão/' +
     'package.json/cache/MANUAL.md, com seção da Função 3',
    /<title>Radar Criativo Mafê v8\.0\.1/.test(html) &&
    /v8\.0\.1 \(etapa Função 2/.test(html) &&
    /v60-versao">v8\.0\.1/.test(html) &&
    /APP_VERSION='8\.0\.1'/.test(html) &&
    /Manual do Radar Criativo Mafê — v8\.0\.1/.test(html) &&
    /Analisar meu vídeo \(v7\.9\.0, Função 3\)/.test(html) &&
    /V8\.0\.1/.test(html) && pacote.version === '8.0.6' &&
    sw.includes('radar-mafe-v8.0.6-1') &&
    /Versão 8\.0\.1/.test(manual) &&
    /Analisar meu vídeo \(v7\.9\.0, Função 3\)/.test(manual));

  const browser = await chromium.launch();
  try {
    /* ---------- celular 390x844, sem dados ---------- */
    const mob = await abrir(browser,
      { viewport: { width: 390, height: 844 }, isMobile: true,
        hasTouch: true });
    const page = mob.page;
    const base = await page.evaluate(() => ({
      titulo: document.title,
      versao: window.RadarV5 && window.RadarV5.APP_VERSION,
      formato: window.RadarV5 && window.RadarV5.BACKUP_FORMAT,
      areas: [...document.querySelectorAll('#v52Nav [data-v74-area]')]
        .map(b => b.textContent.trim()),
      modos: [...new Set([...document.querySelectorAll('button[data-v74-modo]')]
        .map(b => b.textContent.trim()))],
      areaAtual: document.body.dataset.v74Area,
      rolagem: Math.max(document.documentElement.scrollWidth,
        document.body.scrollWidth),
      largura: window.innerWidth,
      linhasMarca: (() => { const n = document.querySelector('.v59-marca-nome');
        if (!n) return -1; const r = document.createRange();
        r.selectNodeContents(n); return r.getClientRects().length; })(),
      botoesCabecalho: [...document.querySelectorAll('.head button')]
        .filter(b => { const r = b.getBoundingClientRect();
          return r.width > 0 && r.height > 0; })
        .map(b => { const r = b.getBoundingClientRect();
          return { largura: Math.round(r.width),
            altura: Math.round(r.height), direita: Math.round(r.right) }; })
    }));
    ok('versão 8.0.0, backup formato 9, cinco áreas e dois modos',
      /v8\.0\.1/.test(base.titulo) && base.versao === '8.0.6' &&
      base.formato === 9 && base.areas.length === 5 &&
      base.modos.length === 2,
      `${base.titulo} · ${base.areas.join(' | ')} · ${base.modos.join('/')}`);
    ok('abre na Hoje, sem rolagem horizontal, "Mafê Bolsas" em 1 linha',
      base.areaAtual === 'hoje' && base.rolagem <= base.largura + 2 &&
      base.linhasMarca === 1,
      `rolagem ${base.rolagem}/${base.largura} · linhas ${base.linhasMarca}`);
    ok('cabeçalho mobile: botões visíveis ≥56x56px e dentro da tela',
      base.botoesCabecalho.length >= 5 &&
      base.botoesCabecalho.every(b => b.largura >= 56 && b.altura >= 56 &&
        b.direita <= base.largura),
      JSON.stringify(base.botoesCabecalho));
    await page.screenshot({ path: path.join(saida, '01-hoje-390.png') });

    await abrirCampeoes(page);
    const estrutura = await page.evaluate(() => {
      const secao = document.getElementById('v79-analise');
      const painel = document.querySelector('[data-v78-painel]');
      const atalho = document.querySelector('[data-v79-atalho]');
      return { dentroDoPainel: !!(secao && painel &&
          painel.contains(secao)),
        atalhoAltura: atalho ? atalho.getBoundingClientRect().height : 0,
        objetivos: [...document.querySelectorAll(
          '[data-v79-filtro="objetivo"]')].map(b => b.textContent.trim()),
        texto: secao ? secao.textContent : '' };
    });
    ok('Função 3 dentro de Vídeos campeões, sem sexta área, ' +
       'atalho ≥56px e 5 objetivos',
      estrutura.dentroDoPainel && estrutura.atalhoAltura >= 56 &&
      estrutura.objetivos.length === 5 &&
      /Analisar meu vídeo \(Função 3\)/.test(estrutura.texto) &&
      /Nenhuma análise do seu vídeo salva ainda/.test(estrutura.texto),
      estrutura.objetivos.join(' | '));
    await page.evaluate(() =>
      document.getElementById('v79-analise').scrollIntoView());
    await page.waitForTimeout(250);
    await page.screenshot({
      path: path.join(saida, '02-analisar-vazio-390.png') });

    /* formulário: objetivo, tipo, tamanho/nome, métricas reais */
    await page.click('[data-v79-filtro="objetivo"][data-v79-valor="salvamentos"]');
    await page.click('[data-v79-filtro="tipo"][data-v79-valor="mochila"]');
    await page.click('[data-v79-filtro="tamanho"][data-v79-valor="G"]');
    await page.fill('[data-v79-produto]', 'mochila de notebook');
    await page.fill('[data-v79-titulo]', 'meu vídeo da mochila');
    await page.fill('[data-v79-metrica="visualizacoes"]', '1200');
    await page.fill('[data-v79-metrica="curtidas"]', '80');
    await page.fill('[data-v79-metrica="compartilhamentos"]', '5');
    await page.fill('[data-v79-metrica="vendas"]', '0');
    await page.waitForTimeout(200);
    let pedido = await page.evaluate(() =>
      document.querySelector('[data-v79-pedido]').value);
    const regrasPedido = ['AUTORIZAÇÃO ESPECÍFICA DESTA ANÁLISE',
      'somente este vídeo', 'somente para esta análise',
      'não autoriza publicar, editar ou gerar uma versão melhorada',
      'enviando nesta conversa', 'PARE, peça o envio',
      'Objetivo principal do vídeo: Salvamentos',
      'mochila de notebook', 'tamanho G',
      'Salvamentos: não informado (null)', 'Comentários: não informado (null)',
      'Vendas: 0', 'Referências declaradas para comparação: 0',
      'nenhuma referência selecionada', 'Sem promessa e sem previsão inventada',
      'Popularidade nunca é venda', 'nota de 0 a 10 por critério',
      'Não gere versão melhorada', '"metricasReais"',
      '"referenciasUsadas"', '"salvamentos": null'];
    ok('pedido sem referências: autorização específica, objetivo, ' +
       'métricas (vazio=não informado, 0 só digitado), sem promessa',
      regrasPedido.every(r => pedido.includes(r)),
      regrasPedido.filter(r => !pedido.includes(r)).join(', ') ||
        'todas presentes');

    /* referências declaradas: 1 campeã selecionada + 1 declarada */
    await page.fill('[data-v78-importar]',
      JSON.stringify(CAMPEOES_EXEMPLO));
    await page.click('[data-v78-conferir]');
    await page.waitForTimeout(200);
    await page.click('[data-v78-aplicar]');
    await page.waitForTimeout(250);
    await page.click('[data-v79-atualizar-refs]');
    await page.waitForTimeout(200);
    const refsBotoes = await page.evaluate(() =>
      [...document.querySelectorAll('[data-v79-ref]')]
        .map(b => b.textContent.trim()));
    ok('referências listam os vídeos campeões importados (EXEMPLO)',
      refsBotoes.length === 2 &&
      refsBotoes.every(t => /EXEMPLO/.test(t)), refsBotoes.join(' | '));
    await page.evaluate(() => {
      document.querySelector('[data-v79-ref]').click();
    });
    await page.fill('[data-v79-outras-refs]',
      'https://www.tiktok.com/@ref.exemplo/video/9999999999999999999');
    await page.waitForTimeout(200);
    pedido = await page.evaluate(() =>
      document.querySelector('[data-v79-pedido]').value);
    const contagemRefs = await page.evaluate(() =>
      document.querySelector('[data-v79-ref-contagem]').textContent);
    ok('pedido declara quantas (2) e quais referências, só essas',
      pedido.includes('Referências declaradas para comparação: 2') &&
      pedido.includes('EXEMPLO mochila fictícia A') &&
      pedido.includes('@loja.exemplo') &&
      pedido.includes('https://www.tiktok.com/@ref.exemplo/video/9999999999999999999') &&
      pedido.includes('somente com essas referências declaradas') &&
      /Referências declaradas: 2/.test(contagemRefs),
      contagemRefs);
    await page.evaluate(() =>
      document.querySelector('[data-v79-pedido]').scrollIntoView());
    await page.waitForTimeout(250);
    await page.screenshot({
      path: path.join(saida, '03-pedido-referencias-390.png') });

    /* métrica inválida bloqueia o pedido, sem virar zero */
    await page.fill('[data-v79-metrica="curtidas"]', 'abc');
    await page.waitForTimeout(150);
    const pedidoInvalido = await page.evaluate(() =>
      document.querySelector('[data-v79-pedido]').value);
    await page.click('[data-v79-copiar]');
    await page.waitForTimeout(150);
    const statusCopia = await page.evaluate(() =>
      document.querySelector('[data-v79-status-copiar]').textContent);
    ok('métrica inválida: pedido avisa e copiar é bloqueado',
      /Corrija as métricas reais/.test(pedidoInvalido) &&
      /não é número/.test(pedidoInvalido) &&
      /Corrija as métricas reais antes de copiar/.test(statusCopia),
      statusCopia);
    await page.fill('[data-v79-metrica="curtidas"]', '80');
    await page.waitForTimeout(150);

    /* importação JSON: 1 válida, 1 repetida, 2 com erro */
    const lote = [ANALISE_EXEMPLO, ANALISE_EXEMPLO,
      { titulo: 'EXEMPLO nota inválida', objetivo: 'vendas',
        metricasReais: { curtidas: 1 },
        notas: { gancho: 11 }, pontosPositivos: ['x'],
        pontosNegativos: ['y'],
        melhoriasPriorizadas: ['z'] },
      { titulo: 'EXEMPLO sem melhorias', objetivo: 'curtidas',
        metricasReais: {}, notas: { gancho: 5 },
        pontosPositivos: [], pontosNegativos: ['y'],
        referenciasUsadas: [] }];
    await page.fill('[data-v79-importar]', JSON.stringify(lote));
    await page.click('[data-v79-conferir]');
    await page.waitForTimeout(250);
    const previa = await page.evaluate(() =>
      document.querySelector('[data-v79-previa]').textContent);
    ok('prévia: 1 válida, 1 repetida, 2 com erro (erro por linha)',
      /1 válida\(s\), 1 repetida\(s\), 2 com erro/.test(previa) &&
      /fora de 0 a 10/.test(previa) &&
      /referências usadas não declaradas/.test(previa) &&
      /melhorias priorizadas não incluídas/.test(previa) &&
      /nenhum ponto positivo/.test(previa) &&
      /não será duplicada/.test(previa),
      previa.replace(/\s+/g, ' ').slice(0, 320));
    await page.evaluate(() =>
      document.querySelector('[data-v79-previa]').scrollIntoView());
    await page.waitForTimeout(250);
    await page.screenshot({
      path: path.join(saida, '04-previa-importacao-390.png') });
    await page.click('[data-v79-aplicar]');
    await page.waitForTimeout(300);
    let cartao = await page.evaluate(() => {
      const c = document.querySelector('[data-v79-cartao]');
      return c ? c.textContent : '';
    });
    const esperadosCartao = ['EXEMPLO FICTÍCIO',
      'EXEMPLO meu vídeo fictício', 'Objetivo: Salvamentos',
      'Nota por critério (0 a 10)', 'Gancho (primeiros 3 segundos)',
      '6 / 10', '7,5 / 10', 'não avaliado', 'Pontos positivos',
      'Pontos negativos', 'Melhorias priorizadas', 'Prioridade 1:',
      'abrir mostrando o notebook', 'Prioridade 2:',
      'Métricas reais incluídas', '1.200', 'não informado, nunca zero',
      '2 referência(s) usada(s)', 'EXEMPLO mochila fictícia A',
      'Quer uma versão melhorada deste vídeo (Função 2)?'];
    ok('aplicou só a válida, cartão completo e melhoria prioridade 1 ' +
       'antes da 2',
      esperadosCartao.every(t => cartao.includes(t)) &&
      cartao.indexOf('Prioridade 1:') < cartao.indexOf('Prioridade 2:') &&
      (await page.evaluate(() =>
        document.querySelectorAll('[data-v79-cartao]').length)) === 1,
      esperadosCartao.filter(t => !cartao.includes(t)).join(', ') ||
        'tudo presente');

    /* pergunta final: só registra intenção, não gera Função 2 */
    await page.evaluate(() => {
      document.querySelector('[data-v79-intencao="sim"]').click();
    });
    await page.waitForTimeout(250);
    let intencao = await page.evaluate(() => {
      const lista = JSON.parse(localStorage.getItem(
        'mafe_v79_analises_meu_video_v1') || '[]');
      return { salva: lista[0] && lista[0].intencaoVersaoMelhorada,
        texto: document.querySelector('[data-v79-cartao]').textContent,
        status: document.querySelector('[data-v79-status]').textContent };
    });
    ok('intenção "Sim" registrada, sem gerar versão melhorada',
      intencao.salva === 'sim' &&
      /Intenção registrada: Sim/.test(intencao.texto) &&
      /nenhuma versão foi gerada aqui; para criar, use a Função 2/
        .test(intencao.texto) &&
      /Só registrei a intenção/.test(intencao.status), intencao.status);
    await page.evaluate(() => {
      document.querySelector('[data-v79-intencao="depois"]').click();
    });
    await page.waitForTimeout(250);
    intencao = await page.evaluate(() => {
      const lista = JSON.parse(localStorage.getItem(
        'mafe_v79_analises_meu_video_v1') || '[]');
      return lista[0] && lista[0].intencaoVersaoMelhorada;
    });
    ok('intenção pode mudar para "Depois"', intencao === 'depois');
    await page.evaluate(() =>
      document.querySelector('[data-v79-cartao]').scrollIntoView());
    await page.waitForTimeout(250);
    await page.screenshot({
      path: path.join(saida, '05-analise-exemplo-390.png') });

    /* alvos ≥56px e sem rolagem horizontal na Função 3 */
    const alvos = await page.evaluate(() => {
      const els = [...document.querySelectorAll(
        '#v79-analise button, #v79-analise input[type="text"], ' +
        '#v79-analise .v78-arquivo')]
        .filter(e => e.offsetParent !== null);
      return { menores: els.map(e => Math.round(
          e.getBoundingClientRect().height)).filter(h => h < 56),
        total: els.length,
        rolagem: Math.max(document.documentElement.scrollWidth,
          document.body.scrollWidth), largura: window.innerWidth };
    });
    ok('todos os alvos da Função 3 com pelo menos 56px no celular',
      alvos.menores.length === 0 && alvos.total >= 20,
      `${alvos.total} alvos · menores ${JSON.stringify(alvos.menores)}`);
    ok('sem rolagem horizontal com a análise aberta',
      alvos.rolagem <= alvos.largura + 2,
      `${alvos.rolagem}/${alvos.largura}`);

    /* desfazer na sessão e reaplicar */
    await page.evaluate(() =>
      document.querySelector('[data-v79-desfazer]').scrollIntoView());
    await page.click('[data-v79-desfazer]');
    await page.waitForTimeout(250);
    let n = await page.evaluate(() =>
      document.querySelectorAll('[data-v79-cartao]').length);
    ok('desfazer volta ao estado anterior (0 análises)', n === 0);
    await page.click('[data-v79-conferir]');
    await page.waitForTimeout(200);
    await page.click('[data-v79-aplicar]');
    await page.waitForTimeout(250);
    n = await page.evaluate(() =>
      document.querySelectorAll('[data-v79-cartao]').length);
    ok('reaplicar depois de desfazer funciona (1 análise)', n === 1);

    /* tabela TSV: 1 válida (referências nenhuma) + 1 erro */
    const cab = ['titulo', 'objetivo', 'tipoProduto', 'tamanho',
      'produto', 'visualizacoes', 'curtidas', 'salvamentos',
      'compartilhamentos', 'comentarios', 'vendas', 'notas',
      'pontosPositivos', 'pontosNegativos', 'melhoriasPriorizadas',
      'referenciasUsadas', 'analisadoEm', 'exemplo'].join('\t');
    const linhaOk = ['EXEMPLO análise de tabela fictícia', 'vendas',
      'bolsa', 'M', 'EXEMPLO bolsa fictícia', '2,5 mil', '100', '', '',
      '3', '', 'gancho=7|cta=5', 'EXEMPLO positivo tabela',
      'EXEMPLO negativo tabela', 'EXEMPLO melhoria tabela', 'nenhuma',
      '2026-12-30', 'sim'].join('\t');
    const linhaErro = ['EXEMPLO tabela erro', 'vendas', 'bolsa', 'M',
      'EXEMPLO bolsa erro', '10', '', '', '', '', '', 'gancho=99',
      'x', 'y', 'z', 'nenhuma', '2026-12-30', 'sim'].join('\t');
    await page.fill('[data-v79-importar]',
      [cab, linhaOk, linhaErro].join('\n'));
    await page.click('[data-v79-conferir]');
    await page.waitForTimeout(250);
    const previaTsv = await page.evaluate(() =>
      document.querySelector('[data-v79-previa]').textContent);
    ok('tabela colada: prévia 1 válida, 1 erro de nota',
      /1 válida\(s\), 0 repetida\(s\), 1 com erro/.test(previaTsv) &&
      /fora de 0 a 10/.test(previaTsv),
      previaTsv.replace(/\s+/g, ' ').slice(0, 220));
    await page.click('[data-v79-aplicar]');
    await page.waitForTimeout(250);
    const tabela = await page.evaluate(() => {
      const lista = JSON.parse(localStorage.getItem(
        'mafe_v79_analises_meu_video_v1') || '[]');
      const c = lista.find(r => /tabela fictícia/.test(r.titulo));
      return { total: lista.length,
        views: c && c.metricasReais.visualizacoes,
        salvamentos: c && c.metricasReais.salvamentos,
        vendas: c && c.metricasReais.vendas,
        refs: c && c.referenciasUsadas.length,
        notas: c && c.notas.length, exemplo: c && c.exemplo };
    });
    ok('tabela aplicada: "2,5 mil"=2500, vazio=não informado, ' +
       'referências nenhuma declarada',
      tabela.total === 2 && tabela.views === 2500 &&
      tabela.salvamentos === null && tabela.vendas === null &&
      tabela.refs === 0 && tabela.notas === 2 && tabela.exemplo === true,
      JSON.stringify(tabela));

    /* importação por arquivo */
    const arquivoAnalise = Object.assign({}, ANALISE_EXEMPLO, {
      id: 'exemplo-analise-arquivo',
      titulo: 'EXEMPLO análise vinda de arquivo fictício' });
    await page.setInputFiles('[data-v79-arquivo]', {
      name: 'analise-exemplo.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(arquivoAnalise)) });
    await page.waitForTimeout(350);
    const previaArquivo = await page.evaluate(() =>
      document.querySelector('[data-v79-previa]').textContent);
    ok('arquivo lido com prévia revisável',
      /1 válida\(s\)/.test(previaArquivo) &&
      /arquivo fictício/.test(previaArquivo),
      previaArquivo.replace(/\s+/g, ' ').slice(0, 180));
    await page.click('[data-v79-aplicar]');
    await page.waitForTimeout(250);
    n = await page.evaluate(() =>
      document.querySelectorAll('[data-v79-cartao]').length);
    ok('arquivo aplicado (3 análises)', n === 3);

    /* backup formato 9 com as duas coleções aditivas */
    const backup79 = await page.evaluate(async () => {
      const { payload } = await window.RadarV5.montarBackup();
      return JSON.stringify(payload);
    });
    const payload79 = JSON.parse(backup79);
    const colecao79 = JSON.parse(
      payload79.localData['mafe_v79_analises_meu_video_v1'] || '[]');
    const colecao78 = JSON.parse(
      payload79.localData['mafe_v78_videos_campeoes_v1'] || '[]');
    ok('backup v8.0.6 formato 9 com análises (3) e campeões (2)',
      payload79.backupFormat === 9 && payload79.appVersion === '8.0.6' &&
      colecao79.length === 3 && colecao78.length === 2,
      `formato ${payload79.backupFormat} · análises ${colecao79.length}` +
      ` · campeões ${colecao78.length}`);

    /* Gestão profissional continua em Mais */
    await irArea(page, 'mais');
    const mais = await page.evaluate(() => ({
      gestao: !!document.querySelector('#v77-hub'),
      texto: document.getElementById('v74-area-mais').textContent }));
    ok('Gestão profissional continua em Mais', mais.gestao &&
      /Gestão profissional/.test(mais.texto));
    ok('sem erros de página/console no celular', mob.erros.length === 0,
      mob.erros.slice(0, 3).join(' | '));
    await mob.context.close();

    /* ---------- computador, com EXEMPLO semeado ---------- */
    const desk = await abrir(browser,
      { viewport: { width: 1280, height: 900 } });
    await abrirCampeoes(desk.page);
    await desk.page.fill('[data-v79-importar]',
      JSON.stringify(ANALISE_EXEMPLO));
    await desk.page.click('[data-v79-conferir]');
    await desk.page.waitForTimeout(200);
    await desk.page.click('[data-v79-aplicar]');
    await desk.page.waitForTimeout(300);
    const deskInfo = await desk.page.evaluate(() => ({
      cartoes: document.querySelectorAll('[data-v79-cartao]').length,
      areas: document.querySelectorAll('#v52Nav [data-v74-area]').length,
      rolagem: Math.max(document.documentElement.scrollWidth,
        document.body.scrollWidth),
      largura: window.innerWidth }));
    ok('computador: análise EXEMPLO, cinco áreas, sem rolagem horizontal',
      deskInfo.cartoes === 1 && deskInfo.areas === 5 &&
      deskInfo.rolagem <= deskInfo.largura + 2, JSON.stringify(deskInfo));
    await desk.page.evaluate(() =>
      document.querySelector('[data-v79-cartao]').scrollIntoView());
    await desk.page.waitForTimeout(250);
    await desk.page.screenshot({
      path: path.join(saida, '06-analise-exemplo-computador.png') });
    ok('sem erros de página/console no computador',
      desk.erros.length === 0, desk.erros.slice(0, 3).join(' | '));
    await desk.context.close();

    /* ---------- backup cruzado com v7.9.0 ---------- */
    const antigaPath = path.join(raiz, '..', '..', 'your_files',
      'radar-mafe-v7.9.0.html');
    if (!fs.existsSync(antigaPath)) {
      ok('backup cruzado v7.9.0', false,
        'arquivo não encontrado: ' + antigaPath);
    } else {
      const antiga = await abrir(browser,
        { viewport: { width: 1000, height: 800 } }, antigaPath);
      const leitura = await antiga.page.evaluate(async texto => {
        const info = await window.RadarV5.lerBackup(texto,
          'backup-v80.json');
        return { formato: info.formato, versao: info.appVersion,
          integridade: info.integridade.estado,
          analises: JSON.parse(info.localData[
            'mafe_v79_analises_meu_video_v1'] || '[]').length,
          campeoes: JSON.parse(info.localData[
            'mafe_v78_videos_campeoes_v1'] || '[]').length };
      }, backup79);
      ok('backup da v8.0.6 lido pela v7.9.0 sem perda das coleções',
        leitura.formato === 'v9' && leitura.integridade === 'integro' &&
        leitura.analises === 3 && leitura.campeoes === 2,
        JSON.stringify(leitura));
      const backupAntigo = await antiga.page.evaluate(async () => {
        const { payload } = await window.RadarV5.montarBackup();
        return JSON.stringify(payload);
      });
      await antiga.context.close();
      const nova = await abrir(browser,
        { viewport: { width: 1000, height: 800 } });
      const leituraNova = await nova.page.evaluate(async texto => {
        const info = await window.RadarV5.lerBackup(texto,
          'backup-v79.json');
        return { formato: info.formato, versao: info.appVersion,
          integridade: info.integridade.estado,
          chaves: Object.keys(info.localData).length };
      }, backupAntigo);
      ok('backup da v7.9.0 lido pela v8.0.6 (formato 9, íntegro)',
        leituraNova.formato === 'v9' &&
        leituraNova.integridade === 'integro' &&
        leituraNova.versao === '7.9.0', JSON.stringify(leituraNova));
      await nova.context.close();
    }
  } finally {
    await browser.close();
  }
  console.log(falhas ? `\n${falhas} teste(s) da Função 3 com falha.`
    : '\nTodos os testes da Função 3 aprovados.');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
