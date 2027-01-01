#!/usr/bin/env node
/* v8.7.5 Etapa 2 — Auditoria Cruzada em Vídeos campeões → Buscar:
   modelo CSV, importação CSV/XLSX no aparelho com prévia, fonte
   declarada, mapeamento Kalodata/FastMoss, estimativas rotuladas,
   ordenação por conversão estimada, desfazer, abas, 390x844 e
   1280, backup cruzado com a v8.0.8. Dados 100% fictícios. */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');

const raiz = path.resolve(__dirname, '..', '..');
const indexPath = process.argv[2] ? path.resolve(process.argv[2])
  : path.join(raiz, 'index.html');
const saida = process.argv[3] ? path.resolve(process.argv[3])
  : path.join(__dirname, 'saida', 'v810');
const antigoPath = process.argv[4] ? path.resolve(process.argv[4])
  : path.join(raiz, '..', '..', 'your_files', 'radar-mafe-v8.0.8.html');
fs.mkdirSync(saida, { recursive: true });

let falhas = 0;
function ok(nome, cond, detalhe) {
  console.log(`${cond ? '✅' : '❌'} ${nome}${detalhe ? ' — ' + detalhe : ''}`);
  if (!cond) falhas++;
}
const MODELO = 'link_video,categoria,tamanho,nome_produto,modelo,' +
  'especificacao,visualizacoes,curtidas,salvamentos,' +
  'compartilhamentos,comentarios,vendas_estimadas,receita_estimada';

/* --- gerador mínimo de .xlsx (zip deflate) só para o teste --- */
const CRC_T = (() => { const t = []; for (let n = 0; n < 256; n++) {
  let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
  t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xFFFFFFFF;
  for (const b of buf) c = CRC_T[(c ^ b) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0; }
function zipDeflate(arquivos) {
  const locais = [], centrais = []; let offset = 0;
  for (const [nome, texto] of arquivos) {
    const dados = Buffer.from(texto, 'utf8');
    const comp = zlib.deflateRawSync(dados);
    const nomeBuf = Buffer.from(nome, 'utf8');
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8); local.writeUInt32LE(crc32(dados), 14);
    local.writeUInt32LE(comp.length, 18);
    local.writeUInt32LE(dados.length, 22);
    local.writeUInt16LE(nomeBuf.length, 26);
    locais.push(local, nomeBuf, comp);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6); central.writeUInt16LE(8, 10);
    central.writeUInt32LE(crc32(dados), 16);
    central.writeUInt32LE(comp.length, 20);
    central.writeUInt32LE(dados.length, 24);
    central.writeUInt16LE(nomeBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    centrais.push(central, nomeBuf);
    offset += 30 + nomeBuf.length + comp.length;
  }
  const dir = Buffer.concat(centrais);
  const fim = Buffer.alloc(22);
  fim.writeUInt32LE(0x06054b50, 0);
  fim.writeUInt16LE(arquivos.length, 8);
  fim.writeUInt16LE(arquivos.length, 10);
  fim.writeUInt32LE(dir.length, 12);
  fim.writeUInt32LE(offset, 16);
  return Buffer.concat([...locais, dir, fim]);
}
function xlsxExemplo() {
  const textos = ['Video Link', 'Category', 'Size', 'Product Name',
    'Views', 'Likes', 'Saves', 'Shares', 'Comments', 'Sales', 'Revenue',
    'bolsa', 'G', 'EXEMPLO FICTÍCIO bolsa D', 'EXEMPLO FICTÍCIO bolsa B',
    'EXEMPLO FICTÍCIO bolsa C', 'abrir vídeo',
    'https://www.tiktok.com/@exemplo.b/video/2222222222222222222',
    'https://www.tiktok.com/@exemplo.c/video/3333333333333333333'];
  const ss = '<?xml version="1.0" encoding="UTF-8"?><sst ' +
    'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    textos.map(t => `<si><t>${t}</t></si>`).join('') + '</sst>';
  const cel = (ref, v, t) => t === 's'
    ? `<c r="${ref}" t="s"><v>${v}</v></c>`
    : `<c r="${ref}"><v>${v}</v></c>`;
  const linha = (n, vals) => `<row r="${n}">` + vals.map((v, i) =>
    cel(String.fromCharCode(65 + i) + n, v[0], v[1])).join('') + '</row>';
  const folha = '<?xml version="1.0" encoding="UTF-8"?><worksheet ' +
    'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<sheetData>' +
    linha(1, textos.slice(0, 11).map((_, i) => [i, 's'])) +
    linha(2, [[16, 's'], [11, 's'], [12, 's'], [13, 's'], [50000],
      [4000], [900], [300], [120], [120], [6000]]) +
    linha(3, [[17, 's'], [11, 's'], [12, 's'], [14, 's'], [30000],
      [2000], [500], [100], [60], [300], [9000]]) +
    linha(4, [[18, 's'], [11, 's'], [12, 's'], [15, 's'], [999999],
      [9000], [2000], [800], [400]]) +
    '</sheetData><hyperlinks><hyperlink ref="A2" r:id="rId1"/>' +
    '</hyperlinks></worksheet>';
  const rels = '<?xml version="1.0" encoding="UTF-8"?><Relationships ' +
    'xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/' +
    'officeDocument/2006/relationships/hyperlink" ' +
    'Target="https://www.tiktok.com/@exemplo.a/video/1111111111111111111" ' +
    'TargetMode="External"/></Relationships>';
  return zipDeflate([
    ['[Content_Types].xml', '<?xml version="1.0"?><Types/>'],
    ['xl/workbook.xml', '<?xml version="1.0"?><workbook/>'],
    ['xl/sharedStrings.xml', ss],
    ['xl/worksheets/sheet1.xml', folha],
    ['xl/worksheets/_rels/sheet1.xml.rels', rels]
  ]);
}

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
  await page.waitForTimeout(1000);
  return { context, page, erros };
}
async function irVideosCampeoes(page) {
  await page.evaluate(() =>
    document.querySelector('#v52Nav [data-v74-area="videos"]').click());
  await page.waitForTimeout(400);
  await page.click('[data-v78-abrir]');
  await page.waitForTimeout(800);
}
async function expandirPassos(page) {
  await page.evaluate(() =>
    document.querySelectorAll('[data-v803-step]')
      .forEach(s => { s.hidden = false; }));
  await page.waitForTimeout(300);
}

(async () => {
  const browser = await chromium.launch();
  try {
    /* ============ celular 390x844, sem dados ============ */
    const mob = await abrir(browser, { viewport: { width: 390, height: 844 },
      isMobile: true, hasTouch: true });
    const base = await mob.page.evaluate(() => ({
      titulo: document.title,
      versao: window.RadarV5 && window.RadarV5.APP_VERSION,
      formato: window.RadarV5 && window.RadarV5.BACKUP_FORMAT,
      areas: document.querySelectorAll('#v52Nav [data-v74-area]').length,
      overflow: Math.max(document.documentElement.scrollWidth,
        document.body.scrollWidth) - innerWidth,
      modelo: window.RadarV78 && window.RadarV78.MODELO_CSV
    }));
    ok('390px: v8.7.5, backup 9, cinco áreas, sem rolagem horizontal',
      /v8\.7\.5/.test(base.titulo) && base.versao === '8.7.5' &&
      base.formato === 9 && base.areas === 5 && base.overflow <= 2,
      JSON.stringify(base).slice(0, 200));
    ok('colunas exatas do modelo CSV', base.modelo === MODELO, base.modelo);
    await irVideosCampeoes(mob.page);
    await mob.page.screenshot({
      path: path.join(saida, '01-buscar-sem-dados-390x844.png') });
    const cab = await mob.page.evaluate(() => {
      const h1 = document.querySelector('.head h1');
      const r = h1.getBoundingClientRect();
      return { altura: Math.round(r.height),
        texto: h1.textContent.replace(/\s+/g, ' ').trim(),
        overflow: Math.max(document.documentElement.scrollWidth,
          document.body.scrollWidth) - innerWidth };
    });
    ok('390px: cabeçalho em uma linha, sem rolagem horizontal',
      cab.altura <= 30 && /Mafê Bolsas/.test(cab.texto) &&
      cab.overflow <= 2, JSON.stringify(cab));
    await expandirPassos(mob.page);
    const alvos = await mob.page.evaluate(() => {
      const medir = sel => { const el = document.querySelector(sel);
        return el ? Math.round(el.getBoundingClientRect().height) : 0; };
      return { modelo: medir('[data-v78-modelo-csv]'),
        fonte: medir('[data-v78-fonte]'),
        arquivo: medir('.v78-arquivo'),
        conferir: medir('[data-v78-conferir]'),
        ordem: medir('[data-v78-ordem]') };
    });
    ok('390px: botões/campos novos com alvo ≥56px',
      Object.values(alvos).every(v => v >= 56), JSON.stringify(alvos));

    /* baixar o modelo e conferir o conteúdo */
    const [download] = await Promise.all([
      mob.page.waitForEvent('download', { timeout: 10000 }),
      mob.page.click('[data-v78-modelo-csv]')
    ]);
    const destino = path.join(os.tmpdir(), 'modelo-v810.csv');
    await download.saveAs(destino);
    const conteudo = fs.readFileSync(destino, 'utf8')
      .replace(/^\ufeff/, '').trim();
    ok('baixar Modelo CSV: nome e conteúdo exatos',
      download.suggestedFilename() === 'modelo-videos-campeoes.csv' &&
      conteudo === MODELO, download.suggestedFilename() + ' · ' + conteudo);

    /* Modo A: pedido copiável com as regras */
    const pedido = await mob.page.evaluate(() =>
      window.RadarV78.pedidoTexto());
    ok('Modo A: autorização por pesquisa, conta separada só leitura, ' +
       'parar em verificação, origem, popularidade nunca venda',
      /autorização para ESTA pesquisa/.test(pedido) &&
      /conta de pesquisa separada, somente leitura/.test(pedido) &&
      /nunca a conta da loja/.test(pedido) &&
      /PARE/.test(pedido) && /origem de CADA número/.test(pedido) &&
      /Popularidade nunca é venda/.test(pedido) &&
      /estimativas rotuladas/.test(pedido));

    /* número sem origem = erro; outra sem nome = erro */
    const semOrigem = await mob.page.evaluate(() => {
      const csv = 'link_video,categoria,visualizacoes,vendas_estimadas\n' +
        'https://www.tiktok.com/@x/video/1,bolsa,1000,50';
      const a = window.RadarV78.analisarImportacao(csv,
        { fonte: { tipo: '', nome: '' } });
      const b = window.RadarV78.analisarImportacao(csv,
        { fonte: { tipo: 'ferramenta', nome: '' } });
      const c = window.RadarV78.analisarImportacao(csv,
        { fonte: { tipo: 'manual', nome: '' } });
      return { a: a.itens[0].status + ':' + a.itens[0].erros.join('|'),
        b: b.erro || '', c: c.itens[0].status + ':' +
          c.itens[0].erros.join('|') };
    });
    ok('número sem origem declarada é erro da linha',
      /^erro:/.test(semOrigem.a) && /origem/.test(semOrigem.a),
      semOrigem.a);
    ok('outra ferramenta sem nome é erro antes da prévia',
      /declare o nome/.test(semOrigem.b), semOrigem.b);
    ok('vendas estimadas sem nome da fonte é erro mesmo manual',
      /^erro:/.test(semOrigem.c) && /nome da ferramenta/.test(semOrigem.c),
      semOrigem.c);

    /* mapeamento Kalodata/FastMoss PT/EN */
    const mapa = await mob.page.evaluate(() =>
      window.RadarV78.mapeamentoColunas(['Video Link', 'Product Name',
        'Views', 'Likes', 'Collect Count', 'Share Count', 'Comment Count',
        'Sales', 'Revenue', 'Coluna Estranha']));
    ok('mapeamento de colunas Kalodata/FastMoss (EN) + ignorada',
      mapa.reconhecidas.length === 9 &&
      mapa.ignoradas.join() === 'Coluna Estranha' &&
      mapa.reconhecidas.some(c => c.campo === 'salvamentos') &&
      mapa.reconhecidas.some(c => c.campo === 'receitaEstimada'),
      JSON.stringify(mapa).slice(0, 220));

    /* CSV misto: válido + duplicado + erro + vazio=não informado */
    const csvMisto = MODELO + '\n' +
      'https://www.tiktok.com/@exemplo.d/video/4444444444444444444,' +
      'mochila,M,EXEMPLO FICTÍCIO mochila D,80000,3000,700,150,90,,\n' +
      'https://www.tiktok.com/@exemplo.d/video/4444444444444444444' +
      '?utm_source=x,mochila,M,EXEMPLO duplicado,1,1,1,1,1,,\n' +
      'nao-e-link,bolsa,G,EXEMPLO erro,10,1,1,1,1,,\n' +
      'https://www.tiktok.com/@exemplo.e/video/5555555555555555555,' +
      'bolsa,P,EXEMPLO FICTÍCIO bolsa E,,,,,,,\n';
    await mob.page.selectOption('[data-v78-fonte]', 'manual');
    await mob.page.setInputFiles('[data-v78-arquivo]', {
      name: 'exemplo-misto.csv', mimeType: 'text/csv',
      buffer: Buffer.from(csvMisto, 'utf8') });
    await mob.page.waitForTimeout(500);
    const previaCsv = await mob.page.evaluate(() =>
      document.querySelector('[data-v78-previa]').textContent);
    ok('CSV misto: prévia 2 válidos, 1 repetido, 1 erro, com mapeamento',
      /2 válido\(s\), 1 repetido\(s\), 1 com erro/.test(previaCsv) &&
      /Colunas reconhecidas/.test(previaCsv) &&
      /planilha manual/.test(previaCsv) &&
      /link_video → link do vídeo/.test(previaCsv),
      previaCsv.replace(/\s+/g, ' ').slice(0, 240));
    await mob.page.click('[data-v78-aplicar]');
    await mob.page.waitForTimeout(400);
    const aplicado = await mob.page.evaluate(() => {
      const lista = JSON.parse(localStorage.getItem(
        'mafe_v78_videos_campeoes_v1') || '[]');
      const e = lista.find(r => /bolsa E/.test(r.produto));
      return { total: lista.length,
        vazio: e && e.metricas.visualizacoes.valor,
        origemD: ((lista.find(r => /mochila D/.test(r.produto)) || {}).metricas?.visualizacoes.origem || {}).tipo };
    });
    ok('aplicar só válidas, sem duplicar; vazio = não informado',
      aplicado.total === 7 && aplicado.vazio === null &&
      aplicado.origemD === 'manual', JSON.stringify(aplicado));
    await mob.page.click('[data-v78-desfazer]');
    await mob.page.waitForTimeout(400);
    const desfeito = await mob.page.evaluate(() =>
      JSON.parse(localStorage.getItem(
        'mafe_v78_videos_campeoes_v1') || '[]').length);
    ok('desfazer da sessão volta ao estado anterior', desfeito === 5,
      'restaram ' + desfeito);

    /* XLSX gerado (deflate, shared strings, hyperlink) via upload */
    await mob.page.selectOption('[data-v78-fonte]', 'Kalodata');
    await mob.page.setInputFiles('[data-v78-arquivo]', {
      name: 'kalodata-exemplo.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.' +
        'spreadsheetml.sheet',
      buffer: xlsxExemplo() });
    await mob.page.waitForTimeout(900);
    const previaXlsx = await mob.page.evaluate(() =>
      document.querySelector('[data-v78-previa]').textContent);
    ok('XLSX: prévia 3 válidos, fonte Kalodata, estimativas na linha',
      /3 válido\(s\), 0 repetido\(s\), 0 com erro/.test(previaXlsx) &&
      /estimativas de Kalodata/.test(previaXlsx) &&
      /vendas estimadas 300 \(estimativa de Kalodata\)/.test(previaXlsx) &&
      /Video Link → link do vídeo/.test(previaXlsx),
      previaXlsx.replace(/\s+/g, ' ').slice(0, 300));
    await mob.page.evaluate(() =>
      document.querySelector('[data-v78-previa]')
        .scrollIntoView({ block: 'start' }));
    await mob.page.waitForTimeout(300);
    await mob.page.screenshot({
      path: path.join(saida, '05-previa-importacao-xlsx-390x844.png') });
    await mob.page.click('[data-v78-aplicar]');
    await mob.page.waitForTimeout(400);
    const mostrarValor = await mob.page.evaluate(() =>
      document.querySelector('[data-v78-mostrar]').value);
    ok('após aplicar, “Mostrar” fica em “pesquisa atual” (não em branco)',
      mostrarValor === 'pesquisa_atual', mostrarValor);

    /* ordenação conversão estimada: B(300) > A(120) > C(sem) */
    await mob.page.evaluate(() => { const d = document.querySelector('.v871-ordenar-planilha'); if (d) d.open = true; });
    await mob.page.selectOption('[data-v78-ordem]', 'conversaoEstimada');
    await mob.page.waitForTimeout(400);
    const ordemCards = await mob.page.evaluate(() =>
      [...document.querySelectorAll('[data-v78-cartao] h4')]
        .map(h => h.textContent));
    ok('ordenação conversão estimada prioriza vendas estimadas',
      /bolsa B/.test(ordemCards[0]) && /bolsa D/.test(ordemCards[1]) &&
      /bolsa C/.test(ordemCards[2]), ordemCards.join(' | '));
    const cartao = await mob.page.evaluate(() => {
      const c = document.querySelector('[data-v78-cartao]');
      return { texto: c.textContent.replace(/\s+/g, ' '),
        link: c.querySelector('.v78-link').href };
    });
    ok('card completo: métricas, link original e origem de cada número',
      /Vendas est\./.test(cartao.texto) &&
      /estimativa de Kalodata — não é venda exibida/.test(cartao.texto) &&
      /valor est\./.test(cartao.texto) &&
      /vistas/.test(cartao.texto) &&
      cartao.link ===
        'https://www.tiktok.com/@exemplo.b/video/2222222222222222222',
      cartao.texto.slice(0, 260));
    const linkA = await mob.page.evaluate(() => {
      const lista = JSON.parse(localStorage.getItem(
        'mafe_v78_videos_campeoes_v1') || '[]');
      const a = lista.find(r => /bolsa D/.test(r.produto));
      const c = lista.find(r => /bolsa C/.test(r.produto));
      return { linkA: a && a.link,
        vendasA: a && a.metricas.vendasEstimadas.valor,
        vendasPlanas: a && a.metricas.vendas.valor,
        receitaA: a && a.metricas.receitaEstimada.valor,
        vendasC: c && c.metricas.vendasEstimadas.valor,
        fonte: a && a.fonteDeclarada };
    });
    ok('XLSX hyperlink vira link; Sales/Revenue viram estimativas; ' +
       'sem vendas = não informado',
      linkA.linkA ===
        'https://www.tiktok.com/@exemplo.a/video/1111111111111111111' &&
      linkA.vendasA === 120 && linkA.vendasPlanas === null &&
      linkA.receitaA === 6000 && linkA.vendasC === null &&
      linkA.fonte === 'Kalodata', JSON.stringify(linkA));

    /* filtros bolsa/mochila P/M/G nome livre + objetivo */
    await mob.page.evaluate(() =>
      window.RadarV78.definirFiltros({ categoria: 'bolsa', tamanho: 'G',
        produto: 'bolsa B' }));
    await mob.page.selectOption('[data-v78-mostrar]', 'filtros');
    await mob.page.waitForTimeout(400);
    const filtrado = await mob.page.evaluate(() =>
      [...document.querySelectorAll('[data-v78-cartao] h4')]
        .map(h => h.textContent));
    ok('filtros categoria + tamanho + nome livre',
      filtrado.length === 1 && /bolsa B/.test(filtrado[0]),
      filtrado.join(' | '));
    await mob.page.evaluate(() =>
      window.RadarV78.definirFiltros({ categoria: 'bolsa', tamanho: '',
        produto: '' }));
    await mob.page.selectOption('[data-v78-mostrar]', 'todos');
    await mob.page.selectOption('[data-v78-objetivo]',
      'conversaoEstimada');
    await mob.page.waitForTimeout(400);
    const objetivo = await mob.page.evaluate(() =>
      [...document.querySelectorAll('[data-v78-cartao] h4')]
        .map(h => h.textContent));
    ok('objetivo conversão estimada exclui quem não tem estimativa',
      objetivo.length === 2 && /bolsa B/.test(objetivo[0]),
      objetivo.join(' | '));
    await mob.page.screenshot({
      path: path.join(saida, '02-exemplo-ficticio-390x844.png') });

    /* XLSX inválido vira erro claro, sem travar */
    const xlsxRuim = await mob.page.evaluate(async () => {
      const r = await window.RadarV78.analisarPlanilhaXlsx(
        new Uint8Array([1, 2, 3]).buffer,
        { fonte: { tipo: 'ferramenta', nome: 'Kalodata' } });
      return r.erro || '';
    });
    ok('XLSX inválido: erro claro na prévia',
      /não consegui ler o \.xlsx/.test(xlsxRuim), xlsxRuim);

    /* abas campeões */
    for (const tab of ['analisar', 'criar', 'buscar']) {
      await mob.page.click(`[data-v78-tool="${tab}"]`);
      await mob.page.waitForTimeout(450);
      const estado = await mob.page.evaluate(t => {
        const views = [...document
          .querySelectorAll('[data-v78-view-content]')];
        return views.every(v =>
          v.hidden === (v.getAttribute('data-v78-view-content') !== t));
      }, tab);
      ok(`390px: aba ${tab} mostra só ela`, estado);
    }
    const fimMob = await mob.page.evaluate(() => ({
      overflow: Math.max(document.documentElement.scrollWidth,
        document.body.scrollWidth) - innerWidth }));
    ok('390px: overflow zero no fim', fimMob.overflow <= 2,
      JSON.stringify(fimMob));
    ok('390px: zero erros de console/página', mob.erros.length === 0,
      [...new Set(mob.erros)].join(' | ') || 'nenhum');

    /* backup da v8.7.5 (formato 9, com estimativas) */
    const backupNovo = await mob.page.evaluate(async () => {
      const { payload } = await window.RadarV5.montarBackup();
      return JSON.stringify(payload);
    });
    const payloadNovo = JSON.parse(backupNovo);
    ok('backup v8.7.5 formato 9 com a coleção de campeões',
      payloadNovo.backupFormat === 9 &&
      payloadNovo.appVersion === '8.7.5' &&
      JSON.parse(payloadNovo.localData[
        'mafe_v78_videos_campeoes_v1'] || '[]').length === 8);
    await mob.context.close();

    /* ============ computador 1280 ============ */
    const desk = await abrir(browser,
      { viewport: { width: 1280, height: 900 } });
    await irVideosCampeoes(desk.page);
    await desk.page.screenshot({
      path: path.join(saida, '03-buscar-sem-dados-1280.png') });
    await expandirPassos(desk.page);
    await desk.page.selectOption('[data-v78-fonte]', 'FastMoss');
    const csvFast = 'link_video,categoria,tamanho,nome_produto,' +
      'visualizacoes,curtidas,salvamentos,compartilhamentos,' +
      'comentarios,vendas_estimadas,receita_estimada,fonte\n' +
      'https://www.tiktok.com/@exemplo.f/video/6666666666666666666,' +
      'bolsa,G,EXEMPLO FICTÍCIO bolsa FastMoss,120000,8000,1500,400,' +
      '200,450,22500,FastMoss\n';
    await desk.page.setInputFiles('[data-v78-arquivo]', {
      name: 'fastmoss-exemplo.csv', mimeType: 'text/csv',
      buffer: Buffer.from(csvFast, 'utf8') });
    await desk.page.waitForTimeout(500);
    await desk.page.click('[data-v78-aplicar]');
    await desk.page.waitForTimeout(400);
    await desk.page.selectOption('[data-v78-ordem]',
      'conversaoEstimada');
    await desk.page.waitForTimeout(300);
    const deskInfo = await desk.page.evaluate(() => ({
      cartoes: document.querySelectorAll('[data-v78-cartao]').length,
      texto: document.querySelector('[data-v78-cartao]')
        .textContent.replace(/\s+/g, ' '),
      overflow: Math.max(document.documentElement.scrollWidth,
        document.body.scrollWidth) - innerWidth
    }));
    ok('1280px: CSV FastMoss aplicado, estimativa rotulada, sem overflow',
      deskInfo.cartoes === 1 &&
      /estimativa de FastMoss — não é venda exibida/
        .test(deskInfo.texto) && deskInfo.overflow <= 2,
      deskInfo.texto.slice(0, 200));
    await desk.page.screenshot({
      path: path.join(saida, '04-exemplo-ficticio-1280.png') });
    ok('1280px: zero erros de console/página', desk.erros.length === 0,
      [...new Set(desk.erros)].join(' | ') || 'nenhum');
    await desk.context.close();

    /* ============ backup cruzado com v8.0.8 ============ */
    if (!fs.existsSync(antigoPath)) {
      ok('backup cruzado v8.0.8', false,
        'arquivo não encontrado: ' + antigoPath);
    } else {
      const antiga = await abrir(browser,
        { viewport: { width: 1000, height: 800 } }, antigoPath);
      const leitura = await antiga.page.evaluate(async texto => {
        const info = await window.RadarV5.lerBackup(texto, 'b.json');
        const lista = JSON.parse(info.localData[
          'mafe_v78_videos_campeoes_v1'] || '[]');
        return { formato: info.formato,
          integridade: info.integridade.estado,
          registros: lista.length,
          estimativa: (lista.find(r => r.metricas?.vendasEstimadas?.valor === 120) || {}).metricas?.vendasEstimadas?.valor };
      }, backupNovo);
      ok('backup v8.7.5 lido pela v8.0.8 sem perda (formato 9)',
        leitura.formato === 'v9' && leitura.integridade === 'integro' &&
        leitura.registros === 8 && leitura.estimativa === 120,
        JSON.stringify(leitura));
      const backupAntigo = await antiga.page.evaluate(async () => {
        const { payload } = await window.RadarV5.montarBackup();
        return JSON.stringify(payload);
      });
      await antiga.context.close();
      const nova = await abrir(browser,
        { viewport: { width: 1000, height: 800 } });
      const leituraNova = await nova.page.evaluate(async texto => {
        const info = await window.RadarV5.lerBackup(texto, 'b2.json');
        return { formato: info.formato, versao: info.appVersion,
          integridade: info.integridade.estado };
      }, backupAntigo);
      ok('backup v8.0.8 lido pela v8.7.5 (formato 9, íntegro)',
        leituraNova.formato === 'v9' &&
        leituraNova.versao === '8.0.8' &&
        leituraNova.integridade === 'integro',
        JSON.stringify(leituraNova));
      await nova.context.close();
    }
  } finally {
    await browser.close();
  }
  console.log(falhas ? `\n${falhas} teste(s) da v8.7.5 com falha.`
    : '\nTodos os testes da v8.7.5 aprovados.');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
