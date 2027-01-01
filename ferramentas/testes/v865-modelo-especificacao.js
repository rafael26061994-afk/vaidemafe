#!/usr/bin/env node
/* v8.7.5 — modelo do produto e especificação nos resultados da
   Pesquisa avançada (só declarado no título/trecho da API ou manual,
   ausente = não informado), comparativo por tamanho e planilha
   CSV/XLSX. Mocks EXEMPLO só no teste; Worker/Serper reais nunca
   chamados, nenhum crédito. */
'use strict';
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');
const raiz = path.resolve(__dirname, '..', '..');
const indexPath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(raiz, 'index.html');
const saida = process.argv[3] ? path.resolve(process.argv[3]) : path.join(__dirname, 'saida', 'v865');
fs.mkdirSync(saida, { recursive: true });
const ENDPOINT = 'https://radar-mafe-search.rafael-26061994.workers.dev';
let falhas = 0, total = 0;
function ok(n, c, d) { total++; console.log(`${c ? '✅' : '❌'} ${n}${d ? ' — ' + d : ''}`); if (!c) falhas++; }

const ITENS = [
  { titulo: 'EXEMPLO bolsa grande modelo Tote Aurora achadinhos TikTok Shop R$ 49,90 carrinho',
    trecho: 'em couro sintético, fecho de zíper, 3 bolsos internos, 35 x 28 x 12 cm, salvar review',
    link: 'https://www.tiktok.com/@exemplo/video/201', salvamentos: 2000, comentarios: 300 },
  { titulo: 'EXEMPLO bolsa pequena viral', trecho: 'bolsa bonita tendência',
    link: 'https://www.tiktok.com/@exemplo/video/202', curtidas: 5000 },
  { titulo: 'EXEMPLO bolsa média "Lua" TikTok Shop preço R$ 69,90 cupom',
    trecho: 'alça transversal removível, bolso frontal, comprar pelo carrinho',
    link: 'https://www.tiktok.com/@exemplo/video/203', salvamentos: 500, comentarios: 100 },
  { titulo: 'EXEMPLO bolsa grande ref: G-204 espaçosa cabe tudo',
    trecho: 'achadinhos review R$ 59,90 impermeável',
    link: 'https://www.tiktok.com/@exemplo/video/204', salvamentos: 800, comentarios: 150 },
];
function resultadosRadar() {
  const vazio = { visualizacoes: null, curtidas: null, salvamentos: null, compartilhamentos: null, comentarios: null, vendas: null, preco: null };
  return ITENS.map((it, i) => ({
    posicao: i + 1, posicaoBusca: i + 1, titulo: it.titulo, trecho: it.trecho, link: it.link,
    dataDetectada: '2027-01-01', criador: '@exemplo', duracao: '0:30',
    fonte: 'Serper.dev /videos', origemMetricas: 'Serper.dev /videos', sinaisObjetivo: [],
    metricas: { ...vazio, salvamentos: it.salvamentos ?? null, comentarios: it.comentarios ?? null, curtidas: it.curtidas ?? null },
  }));
}

(async () => {
  const html = fs.readFileSync(indexPath, 'utf8');
  ok('v8.7.5: modelo/especificação declarados, manual e planilha no código/manual interno',
    /v8\.7\.5/.test(html) && html.includes('Modelo do produto') &&
    html.includes('declarado no título/trecho') && html.includes('Modelos declarados neste tamanho') &&
    html.includes('data-v865-campo') && html.includes('modelo,especificacao') &&
    html.includes('origem_modelo_especificacao') && html.includes('nunca chute'));

  const browser = await chromium.launch();
  try {
    for (const vp of [{ width: 390, height: 844, isMobile: true, hasTouch: true }, { width: 1280, height: 900 }]) {
      const ctx = await browser.newContext({ viewport: vp, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch, acceptDownloads: true });
      const page = await ctx.newPage(); const erros = []; let chamadas = 0;
      page.on('pageerror', e => erros.push(e.message));
      page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
      await page.route(ENDPOINT, route => {
        chamadas++;
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
          avisoTransparencia: 'EXEMPLO aviso: 3 créditos, ordem da busca pública, não é ranking oficial.',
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
        modeloCsv: window.RadarV78 && window.RadarV78.MODELO_CSV,
      }));
      ok(`${vp.width}px: v8.7.5 backup 9, 5 áreas, modelo CSV com modelo/especificacao, sem overflow`,
        base.versao === '8.7.5' && base.formato === 9 && base.areas === 5 && base.overflow <= 2 &&
        base.modeloCsv.includes('nome_produto,modelo,especificacao,visualizacoes'),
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

      /* planilha: importação reconhece modelo/especificacao; vazio = não informado */
      const imp = await page.evaluate(() => {
        const csv = 'link_video,categoria,tamanho,nome_produto,modelo,especificacao,visualizacoes\n' +
          'https://www.tiktok.com/@exemplo/video/301,bolsa,G,Bolsa EXEMPLO,Tote Aurora,"couro sintético, zíper",\n' +
          'https://www.tiktok.com/@exemplo/video/302,bolsa,M,Bolsa EXEMPLO 2,,,\n';
        const r = window.RadarV78.analisarImportacao(csv, { fonte: { tipo: 'manual', nome: '' } });
        return {
          erro: r.erro || '', itens: (r.itens || []).map(i => ({
            status: i.status, modelo: i.registro && i.registro.modelo,
            especificacao: i.registro && i.registro.especificacao,
            origem: i.registro && i.registro.modeloEspecificacaoOrigem,
            produto: i.registro && i.registro.produto,
          })),
          mapa: r.mapeamento && r.mapeamento.reconhecidas.map(x => x.campo),
        };
      });
      ok(`${vp.width}px: importação CSV mapeia modelo/especificacao com origem, vazio não informado`,
        !imp.erro && imp.itens.length === 2 && imp.itens[0].modelo === 'Tote Aurora' &&
        imp.itens[0].especificacao.includes('couro sintético') &&
        imp.itens[0].origem.includes('planilha manual') &&
        imp.itens[1].modelo === '' && imp.itens[1].especificacao === '' &&
        imp.mapa.includes('modelo') && imp.mapa.includes('especificacao'),
        JSON.stringify(imp));

      await page.evaluate(() => abrirPesquisaAvancadaWorker()); await page.waitForTimeout(150);
      await page.click('[data-v840-categoria="Bolsas femininas grandes"]'); await page.click('#v840Next');
      await page.click('[data-v840-objetivo="todos"]'); await page.click('#v840Next');
      await page.click('[data-v840-periodo="7"]'); await page.click('#v840Run'); await page.waitForTimeout(500);
      let texto = await page.evaluate(() => document.getElementById('v840Results').textContent);
      const comp = await page.evaluate(() => document.querySelector('[data-v864-comparativo]')?.textContent || '');
      ok(`${vp.width}px: modelo/especificação declarados rotulados; ausente não informado, sem chute`,
        texto.includes('Modelo do produto: Tote Aurora (declarado no título/trecho)') &&
        texto.includes('material: couro sintético') && texto.includes('fecho: fecho de zíper') &&
        texto.includes('dimensões: 35 x 28 x 12 cm') &&
        texto.includes('Modelo do produto: Lua (declarado no título/trecho)') &&
        texto.includes('alça transversal removível') &&
        texto.includes('Modelo do produto: ref: G-204 (declarado no título/trecho)') &&
        texto.includes('Modelo do produto: não informado') &&
        texto.includes('Especificação: não informado'),
        texto.slice(0, 600));
      ok(`${vp.width}px: comparativo lista modelos declarados por tamanho`,
        comp.includes('Modelos declarados neste tamanho') &&
        comp.includes('Tote Aurora (declarado no título/trecho)') &&
        comp.includes('Lua (declarado no título/trecho)') &&
        comp.includes('Modelos declarados neste tamanho: não informado'),
        comp.slice(0, 500));
      await page.evaluate(() => { const m = document.querySelector('.v840-modal'); const r = document.querySelector('[data-v864-comparativo]'); if (m && r) m.scrollTop = Math.max(0, r.offsetTop - 8); });
      await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(saida, `comparativo-modelos-${vp.width}.png`) });

      /* manual no card sem declaração */
      const cardB = page.locator('.v840-card', { hasText: 'bolsa pequena viral' });
      await cardB.locator('[data-v862-abrir]').click(); await page.waitForTimeout(150);
      const alturas = await cardB.evaluate(c => [...c.querySelectorAll('[data-v865-campo], [data-v862-salvar]')]
        .map(e => Math.round(e.getBoundingClientRect().height)));
      await cardB.locator('[data-v865-campo="modelo"]').fill('Mini Nuvem');
      await cardB.locator('[data-v865-campo="especificacao"]').fill('matelassê, alça de corrente');
      await cardB.locator('[data-v862-salvar]').click(); await page.waitForTimeout(350);
      texto = await page.evaluate(() => document.getElementById('v840Results').textContent);
      const comp2 = await page.evaluate(() => document.querySelector('[data-v864-comparativo]')?.textContent || '');
      ok(`${vp.width}px: modelo/especificação manuais ≥56px, rotulados (manual) e no comparativo`,
        alturas.length === 3 && alturas.every(h => h >= 55) &&
        texto.includes('Modelo do produto: Mini Nuvem (manual)') &&
        texto.includes('Especificação: matelassê, alça de corrente (manual)') &&
        comp2.includes('Mini Nuvem (manual)'), JSON.stringify(alturas));
      await page.evaluate(() => { const m = document.querySelector('.v840-modal'); const c = document.querySelector('.v840-card'); if (m && c) m.scrollTop = Math.max(0, c.offsetTop - 8); });
      await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(saida, `resultados-modelo-${vp.width}.png`) });

      /* histórico + backup + registro por link */
      await page.click('#v840Save'); await page.waitForTimeout(250);
      const persist = await page.evaluate(async () => {
        const { payload } = await window.RadarV5.montarBackup();
        return {
          hist: JSON.parse(localStorage.getItem('mafe_v84_pesquisas_worker') || '[]'),
          manuais: JSON.parse(localStorage.getItem('mafe_v862_metricas_manuais_worker') || '{}'),
          cache: JSON.parse(localStorage.getItem('mafe_v86_cache_pesquisa_worker') || '{}'),
          backupFormato: payload.backupFormat, backupVersao: payload.appVersion,
          backupManuais: payload.localData['mafe_v862_metricas_manuais_worker'] || '',
        };
      });
      const histItem = persist.hist.at(-1);
      const histB = histItem.resultados.find(r => r.link.endsWith('/202'));
      const cacheItem = Object.values(persist.cache)[0];
      const cacheB = cacheItem && cacheItem.resultados.find(r => r.link.endsWith('/202'));
      ok(`${vp.width}px: manual no cache 24h, histórico, registro por link e backup formato 9`,
        histB.modeloManual === 'Mini Nuvem' && histB.especificacaoManual.includes('matelassê') &&
        histItem.resultados.find(r => r.link.endsWith('/201')).modelo === 'Tote Aurora' &&
        cacheB && cacheB.modeloManual === 'Mini Nuvem' &&
        persist.manuais['https://www.tiktok.com/@exemplo/video/202'].modeloManual === 'Mini Nuvem' &&
        persist.backupFormato === 9 && persist.backupVersao === '8.7.5' &&
        persist.backupManuais.includes('Mini Nuvem'),
        JSON.stringify({ histB, chaves: Object.keys(persist.manuais) }));

      /* cache 24h sem nova chamada; depois forçar: reaplica só pelo link idêntico com aviso */
      await page.evaluate(() => abrirPesquisaAvancadaWorker()); await page.waitForTimeout(120);
      await page.click('[data-v840-categoria="Bolsas femininas grandes"]'); await page.click('#v840Next');
      await page.click('[data-v840-objetivo="todos"]'); await page.click('#v840Next');
      await page.click('[data-v840-periodo="7"]'); await page.click('#v840Run'); await page.waitForTimeout(350);
      texto = await page.evaluate(() => document.getElementById('v840Results').textContent);
      ok(`${vp.width}px: repetir em 24h usa cache, modelo manual preservado`,
        chamadas === 1 && texto.includes('Resultado guardado') &&
        texto.includes('Modelo do produto: Mini Nuvem (manual)'), `chamadas=${chamadas}`);
      await page.click('#v840Force'); await page.waitForTimeout(500);
      texto = await page.evaluate(() => document.getElementById('v840Results').textContent);
      ok(`${vp.width}px: busca nova reaplica manual só pelo link idêntico, com aviso`,
        chamadas === 2 && texto.includes('Modelo/especificação manuais reaplicados pelo link idêntico') &&
        texto.includes('Modelo do produto: Mini Nuvem (manual)'), `chamadas=${chamadas}`);

      /* planilha dos vídeos salvos: colunas novas, células vazias */
      await page.evaluate(() => { document.getElementById('v840Overlay').hidden = true; });
      await page.evaluate(() => {
        const b = [...document.querySelectorAll('button')].find(x => /Vídeos/.test(x.textContent) && x.offsetParent);
        if (b) b.click();
      });
      await page.waitForTimeout(300);
      const painelOculto = await page.evaluate(() => document.querySelector('[data-v78-painel]')?.hidden);
      if (painelOculto) await page.click('[data-v78-abrir]');
      await page.evaluate(() => { document.querySelectorAll('[data-v803-step]').forEach(x => x.hidden = false); });
      await page.waitForTimeout(400);
      for (const tipo of ['csv', 'xlsx']) {
        const espera = page.waitForEvent('download');
        await page.evaluate(t => document.querySelector(`[data-v863-baixar-${t}]`).click(), tipo);
        const download = await espera;
        const destino = path.join(saida, `planilha-salvos-${vp.width}.${tipo}`);
        await download.saveAs(destino);
        const conteudo = fs.readFileSync(destino);
        const txt = tipo === 'csv' ? conteudo.toString('utf8') : '';
        ok(`${vp.width}px: planilha ${tipo.toUpperCase()} dos salvos com modelo/especificacao/origem, vazio = não informado`,
          download.suggestedFilename() === `videos-campeoes-atualizada.${tipo}` &&
          (tipo === 'xlsx' ? conteudo.slice(0, 2).toString() === 'PK' && conteudo.length > 200
            : txt.includes('nome_produto;modelo;especificacao;origem_modelo_especificacao;visualizacoes') &&
              txt.split(/\r?\n/).filter(l => l.includes('tiktok.com')).length === 9 &&
              txt.includes('Bolsa feminina grande — vídeo de referência;;;;')),
          txt.split(/\r?\n/)[0] || String(conteudo.length));
      }
      const fim = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth - innerWidth }));
      ok(`${vp.width}px: overflow zero e zero erros de console`,
        fim.overflow <= 2 && erros.length === 0, erros.join(' | '));
      await ctx.close();
    }
  } finally { await browser.close(); }
  console.log(falhas ? `\n${falhas}/${total} falha(s) na v8.7.5.` : `\nTodos os ${total} testes da v8.7.5 aprovados.`);
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
