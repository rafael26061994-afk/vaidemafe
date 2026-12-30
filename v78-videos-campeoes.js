#!/usr/bin/env node
/*
 * v7.8.1 — Função 1 Vídeos campeões + correção do cabeçalho mobile:
 * testes em navegador real.
 * Dados 100% fictícios e identificados como EXEMPLO; nenhum acesso
 * ao TikTok nem a rede externa (só file:// local).
 * Uso: node ferramentas/testes/v78-videos-campeoes.js [index.html] [pasta-capturas]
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
  : path.join(__dirname, 'saida', 'v78');
fs.mkdirSync(saida, { recursive: true });

let falhas = 0;
function ok(nome, cond, detalhe) {
  console.log(`${cond ? '✅' : '❌'} ${nome}${detalhe ? ' — ' + detalhe : ''}`);
  if (!cond) falhas++;
}

const EXEMPLO = [
  { link: 'https://www.tiktok.com/@loja.exemplo/video/1111111111111111111',
    autor: '@loja.exemplo', dataPublicacao: '2026-12-20', duracaoSeg: 35,
    categoria: 'mochila', tamanho: 'G', produto: 'EXEMPLO mochila fictícia A',
    preco: { valor: 89.9, origem: 'exibido no TikTok' },
    metricas: {
      visualizacoes: { valor: 120000, origem: 'exibido no TikTok' },
      curtidas: { valor: 8000, origem: 'exibido no TikTok' },
      salvamentos: { valor: null, origem: 'não informado' },
      compartilhamentos: { valor: 300, origem: 'exibido no TikTok' },
      comentarios: { valor: 120, origem: 'exibido no TikTok' },
      vendas: { valor: null, origem: 'não informado' } },
    gancho: 'EXEMPLO: abre a mochila e mostra o notebook dentro',
    estrutura: 'EXEMPLO: gancho, espaço interno, alças, chamada',
    falaResumida: 'EXEMPLO: cabe notebook e garrafa',
    cta: 'EXEMPLO: toque no carrinho', periodoDias: 7,
    coletadoEm: '2026-12-30', exemplo: true },
  { link: 'https://www.tiktok.com/@outra.exemplo/video/2222222222222222222',
    autor: '@outra.exemplo', dataPublicacao: '2026-12-22', duracaoSeg: 28,
    categoria: 'mochila', tamanho: 'G', produto: 'EXEMPLO mochila fictícia B',
    preco: { valor: 74.9, origem: 'estimado por ferramenta',
      ferramenta: 'FerramentaExemplo' },
    metricas: {
      visualizacoes: { valor: null, origem: 'não informado' },
      curtidas: { valor: 5000, origem: 'exibido no TikTok' },
      salvamentos: { valor: 900, origem: 'exibido no TikTok' },
      compartilhamentos: { valor: null, origem: 'não informado' },
      comentarios: { valor: 40, origem: 'exibido no TikTok' },
      vendas: { valor: 50, origem: 'estimado por ferramenta',
        ferramenta: 'FerramentaExemplo' } },
    gancho: 'EXEMPLO: compara com a mochila antiga',
    estrutura: 'EXEMPLO: comparação, bolsos, chamada',
    falaResumida: 'EXEMPLO: mais bolsos que a antiga',
    cta: 'EXEMPLO: link na sacolinha', periodoDias: 7,
    coletadoEm: '2026-12-30', exemplo: true },
  /* duplicado do A (mesmo link, com utm) */
  { link: 'https://www.tiktok.com/@loja.exemplo/video/1111111111111111111?utm_source=x',
    autor: '@loja.exemplo', produto: 'EXEMPLO duplicado',
    metricas: { visualizacoes: { valor: 1, origem: 'exibido no TikTok' } } },
  /* erro: número sem origem declarada */
  { link: 'https://www.tiktok.com/@erro.exemplo/video/3333333333333333333',
    autor: '@erro.exemplo', produto: 'EXEMPLO sem origem',
    metricas: { visualizacoes: 999 } },
  /* erro: link inválido */
  { link: 'nao-e-link', autor: '@erro.exemplo',
    produto: 'EXEMPLO link inválido', metricas: {} }
];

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
      h1: document.querySelector('h1').textContent.trim(),
      h1Wrap: getComputedStyle(document.querySelector('h1')).overflowWrap,
      linhasMarca: (() => { const n = document.querySelector('.v59-marca-nome');
        if (!n) return -1; const r = document.createRange();
        r.selectNodeContents(n); return r.getClientRects().length; })(),
      botoesCabecalho: [...document.querySelectorAll('.head button')]
        .filter(b => { const r = b.getBoundingClientRect();
          return r.width > 0 && r.height > 0; })
        .map(b => { const r = b.getBoundingClientRect();
          return { texto: b.textContent.trim().slice(0, 20),
            largura: Math.round(r.width), altura: Math.round(r.height),
            direita: Math.round(r.right) }; })
    }));
    ok('versão 8.0.0 e backup formato 9',
      /v8\.0\.1/.test(base.titulo) && base.versao === '8.0.4' &&
      base.formato === 9, `${base.titulo} · formato ${base.formato}`);
    ok('cinco áreas e dois modos preservados',
      base.areas.length === 5 && base.modos.length === 2,
      base.areas.join(' | ') + ' · ' + base.modos.join('/'));
    ok('abre na Hoje, sem rolagem horizontal no celular',
      base.areaAtual === 'hoje' && base.rolagem <= base.largura + 2,
      `rolagem ${base.rolagem}/${base.largura}`);
    ok('cabeçalho mobile: "Mafê Bolsas" em uma linha só (v7.8.1)',
      base.h1Wrap === 'normal' && base.linhasMarca === 1 &&
      /Mafê Bolsas/.test(base.h1),
      `${base.h1} · linhas do nome: ${base.linhasMarca}`);
    ok('cabeçalho mobile: botões visíveis ≥56x56px e dentro da tela',
      base.botoesCabecalho.length >= 5 &&
      base.botoesCabecalho.every(b => b.largura >= 56 && b.altura >= 56 &&
        b.direita <= base.largura),
      base.botoesCabecalho.map(b =>
        `${b.texto} ${b.largura}x${b.altura}`).join(' · '));
    await page.screenshot({ path: path.join(saida, '01-hoje-390.png') });

    await irArea(page, 'videos');
    const botao = await page.evaluate(() => {
      const b = document.querySelector('[data-v78-abrir]');
      const r = b.getBoundingClientRect();
      return { texto: b.textContent.trim(), altura: r.height,
        largura: r.width, visivel: r.width > 0 };
    });
    ok('botão grande 🏆 Vídeos campeões na área Vídeos',
      botao.visivel && botao.altura >= 56 &&
      /Vídeos campeões/.test(botao.texto) && /nenhum vídeo/.test(botao.texto),
      `${botao.texto} · ${Math.round(botao.altura)}px`);
    await page.click('[data-v78-abrir]');
    await page.waitForTimeout(300);
    instrumentarNavegacao(page);
    await page.screenshot({ path: path.join(saida, '02-videos-campeoes-vazio-390.png') });

    /* filtros + pedido */
    await page.click('[data-v78-filtro="categoria"][data-v78-valor="mochila"]');
    await page.click('[data-v78-filtro="tamanho"][data-v78-valor="G"]');
    await page.click('[data-v78-filtro="periodo"][data-v78-valor="7"]');
    await page.fill('#v78ProdutoLivre', 'mochila de notebook');
    await page.waitForTimeout(200);
    const pedido = await page.evaluate(() =>
      document.querySelector('[data-v78-pedido]').value);
    const regras = ['autorização para ESTA pesquisa',
      'conta de pesquisa separada', 'somente leitura', 'nunca curtir',
      'Nunca invente', 'origem de CADA número', 'exibido no TikTok',
      'estimado por ferramenta', 'não informado',
      'Popularidade nunca é venda', 'verificação, captcha', 'PARE',
      'mochila de notebook', 'últimos 7 dias', '"periodoDias": 7'];
    ok('pedido copiável leva filtros e todas as regras',
      regras.every(r => pedido.includes(r)),
      regras.filter(r => !pedido.includes(r)).join(', ') || 'todas presentes');

    /* importação JSON com prévia, erro por linha e duplicado */
    await page.fill('[data-v78-importar]', JSON.stringify(EXEMPLO));
    await page.click('[data-v78-conferir]');
    await page.waitForTimeout(250);
    const previa = await page.evaluate(() =>
      document.querySelector('[data-v78-previa]').textContent);
    ok('prévia: 2 válidos, 1 repetido, 2 com erro (erro por linha)',
      /2 válido\(s\), 1 repetido\(s\), 2 com erro/.test(previa) &&
      /origem não foi declarada/.test(previa) &&
      /não é um endereço/.test(previa) && /não será duplicado/.test(previa),
      previa.replace(/\s+/g, ' ').slice(0, 220));
    await page.screenshot({ path: path.join(saida, '03-previa-importacao-390.png') });
    await page.click('[data-v78-aplicar]');
    await page.waitForTimeout(300);
    let cartoes = await page.evaluate(() =>
      [...document.querySelectorAll('[data-v78-cartao] h4')]
        .map(h => h.textContent));
    ok('aplicou só os válidos, sem duplicar por link',
      cartoes.length === 2 && /fictícia A/.test(cartoes[0]),
      cartoes.join(' | '));
    const selos = await page.evaluate(() =>
      document.querySelector('[data-v78-cartoes]').textContent);
    ok('selos de origem e EXEMPLO FICTÍCIO nos cartões',
      selos.includes('exibido no TikTok') &&
      selos.includes('estimado por FerramentaExemplo') &&
      selos.includes('não informado') &&
      selos.includes('EXEMPLO FICTÍCIO'));
    const detalhesFechados = await page.evaluate(() =>
      [...document.querySelectorAll('details.v78-detalhes')]
        .every(d => !d.open));
    ok('detalhes recolhidos por padrão', detalhesFechados);

    /* ordenação: não informado no fim, nunca zero */
    await page.selectOption('[data-v78-ordem]', 'vendas');
    await page.waitForTimeout(200);
    cartoes = await page.evaluate(() =>
      [...document.querySelectorAll('[data-v78-cartao] h4')]
        .map(h => h.textContent));
    ok('ordenar por vendas: B (50 estimado) antes de A (não informado)',
      /fictícia B/.test(cartoes[0]) && /fictícia A/.test(cartoes[1]),
      cartoes.join(' | '));
    await page.selectOption('[data-v78-ordem]', 'visualizacoes');
    await page.waitForTimeout(200);
    await page.evaluate(() => {
      const d = document.querySelector('details.v78-detalhes');
      d.open = true; d.scrollIntoView();
    });
    await page.waitForTimeout(250);
    const detalhe = await page.evaluate(() =>
      document.querySelector('details.v78-detalhes').textContent);
    const esperados = ['20/12/2026', '35s', 'R$ 89,90', 'Gancho',
      'Estrutura', 'Fala resumida', 'CTA', 'toque no carrinho'];
    ok('detalhes: data, duração, preço com selo, gancho, estrutura, fala, CTA',
      esperados.every(t => detalhe.includes(t)),
      'faltando: ' + esperados.filter(t => !detalhe.includes(t)).join(', ') +
      ' · ' + detalhe.replace(/\s+/g, ' ').slice(0, 300));
    await page.screenshot({ path: path.join(saida, '04-ranking-exemplo-390.png') });

    /* botões/alvos >= 56px e sem rolagem horizontal com dados */
    const alvos = await page.evaluate(() => {
      const els = [...document.querySelectorAll(
        '#v78-campeoes button, #v78-campeoes select, ' +
        '#v78-campeoes input[type="text"], #v78-campeoes summary, ' +
        '#v78-campeoes .v78-link')].filter(e => e.offsetParent !== null);
      return { menores: els.map(e => Math.round(
          e.getBoundingClientRect().height)).filter(h => h < 56),
        rolagem: Math.max(document.documentElement.scrollWidth,
          document.body.scrollWidth), largura: window.innerWidth };
    });
    ok('todos os alvos da Função 1 com pelo menos 56px no celular',
      alvos.menores.length === 0, JSON.stringify(alvos.menores));
    ok('sem rolagem horizontal com o ranking aberto',
      alvos.rolagem <= alvos.largura + 2,
      `${alvos.rolagem}/${alvos.largura}`);

    /* desfazer e reaplicar */
    await page.evaluate(() =>
      document.querySelector('[data-v78-desfazer]').scrollIntoView());
    await page.click('[data-v78-desfazer]');
    await page.waitForTimeout(250);
    let n = await page.evaluate(() =>
      document.querySelectorAll('[data-v78-cartao]').length);
    ok('desfazer volta ao estado anterior (0 vídeos)', n === 0);
    await page.click('[data-v78-conferir]');
    await page.waitForTimeout(200);
    await page.click('[data-v78-aplicar]');
    await page.waitForTimeout(250);
    n = await page.evaluate(() =>
      document.querySelectorAll('[data-v78-cartao]').length);
    ok('reaplicar depois de desfazer funciona (2 vídeos)', n === 2);

    /* tabela TSV: 1 válido + 1 erro */
    const tsv = ['link\tautor\tproduto\tcategoria\ttamanho\tpreco\tpreco_origem\tvisualizacoes\tvisualizacoes_origem\tvendas\tvendas_origem\tgancho\tcta',
      'https://www.tiktok.com/@tabela.exemplo/video/4444444444444444444\t@tabela.exemplo\tEXEMPLO tabela C\tmochila\tG\t59,90\texibido no TikTok\t1,2 mil\texibido no TikTok\t\tnão informado\tEXEMPLO gancho tabela\tEXEMPLO cta',
      'https://www.tiktok.com/@tabela.exemplo/video/5555555555555555555\t@tabela.exemplo\tEXEMPLO tabela erro\tmochila\tG\t10\texibido no TikTok\tabc\texibido no TikTok\t\tnão informado\t\t']
      .join('\n');
    await page.fill('[data-v78-importar]', tsv);
    await page.click('[data-v78-conferir]');
    await page.waitForTimeout(250);
    const previaTsv = await page.evaluate(() =>
      document.querySelector('[data-v78-previa]').textContent);
    ok('tabela colada: prévia 1 válido, 1 erro de número',
      /1 válido\(s\), 0 repetido\(s\), 1 com erro/.test(previaTsv) &&
      /não é número/.test(previaTsv),
      previaTsv.replace(/\s+/g, ' ').slice(0, 200));
    await page.click('[data-v78-aplicar]');
    await page.waitForTimeout(250);
    const tabela = await page.evaluate(() => {
      const lista = JSON.parse(localStorage.getItem(
        'mafe_v78_videos_campeoes_v1') || '[]');
      const c = lista.find(r => /tabela C/.test(r.produto));
      return { total: lista.length,
        views: c && c.metricas.visualizacoes.valor,
        vendas: c && c.metricas.vendas.valor,
        preco: c && c.preco };
    });
    ok('tabela aplicada: "1,2 mil" = 1200, vendas vazia = não informado',
      tabela.total === 3 && tabela.views === 1200 &&
      tabela.vendas === null && tabela.preco === 59.9,
      JSON.stringify(tabela));

    /* backup formato 9 contém a coleção nova */
    const backup78 = await page.evaluate(async () => {
      const { payload } = await window.RadarV5.montarBackup();
      return JSON.stringify(payload);
    });
    const payload78 = JSON.parse(backup78);
    const colecao = JSON.parse(
      payload78.localData['mafe_v78_videos_campeoes_v1'] || '[]');
    ok('backup v8.0 formato 9 com a coleção de vídeos campeões',
      payload78.backupFormat === 9 && payload78.appVersion === '8.0.4' &&
      colecao.length === 3,
      `formato ${payload78.backupFormat} · ${colecao.length} registros`);

    /* Gestão profissional em Mais + manual único com a Função 1 */
    await irArea(page, 'mais');
    const mais = await page.evaluate(() => ({
      gestao: !!document.querySelector('#v77-hub'),
      texto: document.getElementById('v74-area-mais').textContent
    }));
    ok('Gestão profissional continua em Mais', mais.gestao &&
      /Gestão profissional/.test(mais.texto));
    ok('sem erros de página/console no celular', mob.erros.length === 0,
      mob.erros.slice(0, 3).join(' | '));
    await mob.context.close();

    /* ---------- computador, com EXEMPLO semeado ---------- */
    const desk = await abrir(browser,
      { viewport: { width: 1280, height: 900 } });
    await desk.page.evaluate(ex => {
      /* Semeia pelo próprio caminho de importação, sem dado real. */
      return ex;
    }, null);
    await irArea(desk.page, 'videos');
    await desk.page.click('[data-v78-abrir]');
    instrumentarNavegacao(desk.page);
    await desk.page.fill('[data-v78-importar]',
      JSON.stringify(EXEMPLO.slice(0, 2)));
    await desk.page.click('[data-v78-conferir]');
    await desk.page.waitForTimeout(200);
    await desk.page.click('[data-v78-aplicar]');
    await desk.page.waitForTimeout(300);
    const deskInfo = await desk.page.evaluate(() => ({
      cartoes: document.querySelectorAll('[data-v78-cartao]').length,
      rolagem: Math.max(document.documentElement.scrollWidth,
        document.body.scrollWidth),
      largura: window.innerWidth
    }));
    ok('computador: ranking com 2 cartões, sem rolagem horizontal',
      deskInfo.cartoes === 2 && deskInfo.rolagem <= deskInfo.largura + 2,
      JSON.stringify(deskInfo));
    await desk.page.screenshot({
      path: path.join(saida, '05-ranking-exemplo-computador.png') });
    ok('sem erros de página/console no computador',
      desk.erros.length === 0, desk.erros.slice(0, 3).join(' | '));
    await desk.context.close();

    /* ---------- backup cruzado com v7.9.0 ---------- */
    const antigas = [
      ['v7.9.0', path.join(raiz, '..', '..', 'your_files',
        'radar-mafe-v7.9.0.html')]
    ];
    for (const [rotulo, arquivo] of antigas) {
      if (!fs.existsSync(arquivo)) {
        ok(`backup cruzado ${rotulo}`, false, 'arquivo não encontrado: ' + arquivo);
        continue;
      }
      const antiga = await abrir(browser,
        { viewport: { width: 1000, height: 800 } }, arquivo);
      const leitura = await antiga.page.evaluate(async texto => {
        const info = await window.RadarV5.lerBackup(texto, 'backup-v78.json');
        const chave = 'mafe_v78_videos_campeoes_v1';
        return { formato: info.formato, versao: info.appVersion,
          integridade: info.integridade.estado,
          registros: JSON.parse(info.localData[chave] || '[]').length };
      }, backup78);
      ok(`backup da v8.0 lido pela ${rotulo} sem perda da coleção nova`,
        leitura.formato === 'v9' && leitura.integridade === 'integro' &&
        leitura.registros === 3, JSON.stringify(leitura));
      const backupAntigo = await antiga.page.evaluate(async () => {
        const { payload } = await window.RadarV5.montarBackup();
        return JSON.stringify(payload);
      });
      await antiga.context.close();
      const nova = await abrir(browser,
        { viewport: { width: 1000, height: 800 } });
      const leituraNova = await nova.page.evaluate(async texto => {
        const info = await window.RadarV5.lerBackup(texto, 'backup-antigo.json');
        return { formato: info.formato, versao: info.appVersion,
          integridade: info.integridade.estado,
          chaves: Object.keys(info.localData).length };
      }, backupAntigo);
      ok(`backup da ${rotulo} lido pela v8.0 (formato 9, íntegro)`,
        leituraNova.formato === 'v9' &&
        leituraNova.integridade === 'integro',
        JSON.stringify(leituraNova));
      await nova.context.close();
    }
  } finally {
    await browser.close();
  }
  console.log(falhas ? `\n${falhas} teste(s) da Função 1 com falha.`
    : '\nTodos os testes da Função 1 aprovados.');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
