#!/usr/bin/env node
/* v8.7.5 métricas manuais nos cards da pesquisa do Worker.
   Mocks EXEMPLO só no teste (interceptados); Worker/Serper reais nunca chamados. */
'use strict';
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');
const raiz = path.resolve(__dirname, '..', '..');
const indexPath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(raiz, 'index.html');
const saida = process.argv[3] ? path.resolve(process.argv[3]) : path.join(__dirname, 'saida', 'v862');
fs.mkdirSync(saida, { recursive: true });
const ENDPOINT = 'https://radar-mafe-search.rafael-26061994.workers.dev';
let falhas = 0, total = 0;
function ok(n, c, d) { total++; console.log(`${c ? '✅' : '❌'} ${n}${d ? ' — ' + d : ''}`); if (!c) falhas++; }

function resultadosExemplo() {
  const base = { trecho: 'EXEMPLO trecho', dataDetectada: '2026-12-31', criador: '@exemplo', duracao: '0:30', sinaisObjetivo: [], fonte: 'Serper.dev /videos', origemMetricas: 'Serper.dev /videos' };
  const vazio = { visualizacoes: null, curtidas: null, salvamentos: null, compartilhamentos: null, comentarios: null, vendas: null };
  return [
    { ...base, posicao: 1, posicaoBusca: 3, titulo: 'EXEMPLO card C curtidas API', link: 'https://www.tiktok.com/@exemplo/video/3', metricas: { ...vazio, curtidas: 5000 } },
    { ...base, posicao: 2, posicaoBusca: 1, titulo: 'EXEMPLO card A curtidas API', link: 'https://www.tiktok.com/@exemplo/video/1', metricas: { ...vazio, curtidas: 100 } },
    { ...base, posicao: 3, posicaoBusca: 2, titulo: 'EXEMPLO card B sem métricas', link: 'https://www.tiktok.com/@exemplo/video/2', metricas: { ...vazio } },
  ];
}

(async () => {
  const html = fs.readFileSync(indexPath, 'utf8');
  ok('v8.7.5: Adicionar/Editar métricas, origem manual e manual interno',
    /v8\.7\.5/.test(html) && html.includes('Adicionar métricas') && html.includes('Editar métricas') &&
    html.includes('Métricas manuais') && html.includes('estimativa declarada, nunca venda confirmada') &&
    html.includes('mafe_v862_metricas_manuais_worker'));

  const browser = await chromium.launch();
  try {
    for (const vp of [{ width: 390, height: 844, isMobile: true, hasTouch: true }, { width: 1280, height: 900 }]) {
      const ctx = await browser.newContext({ viewport: vp, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch });
      const page = await ctx.newPage();
      const erros = []; let chamadas = 0;
      page.on('pageerror', e => erros.push(e.message));
      page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
      await page.route(ENDPOINT, route => {
        chamadas++;
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
          avisoTransparencia: 'EXEMPLO aviso v862.',
          ordenacaoDescricao: 'EXEMPLO ordenação por curtidas retornadas pela API.',
          resultados: resultadosExemplo(),
        }) });
      });
      await page.goto(pathToFileURL(indexPath).href, { waitUntil: 'load', timeout: 60000 });
      await page.waitForTimeout(900);
      const base = await page.evaluate(() => ({
        versao: RadarV5.APP_VERSION, formato: RadarV5.BACKUP_FORMAT,
        overflow: document.documentElement.scrollWidth - innerWidth,
        limpo: !document.body.textContent.includes('EXEMPLO card'),
      }));
      ok(`${vp.width}px: v8.7.5 backup 9, abertura limpa sem exemplo, sem overflow`,
        base.versao === '8.7.5' && base.formato === 9 && base.limpo && base.overflow <= 2, JSON.stringify(base));

      async function pesquisarCurtidas() {
        await page.evaluate(() => abrirPesquisaAvancadaWorker());
        await page.waitForTimeout(120);
        await page.click('[data-v840-categoria="Bolsas femininas grandes"]');
        await page.click('#v840Next');
        await page.click('[data-v840-objetivo="curtidas"]');
        await page.click('#v840Next');
        await page.click('[data-v840-periodo="7"]');
        await page.click('#v840Run');
        await page.waitForTimeout(450);
      }
      await pesquisarCurtidas();
      let ordem = await page.evaluate(() => [...document.querySelectorAll('.v840-card h3')].map(e => e.textContent));
      let texto = await page.evaluate(() => document.getElementById('v840Results').textContent);
      ok(`${vp.width}px: forma antiga sem manuais abre; ausente é não informado, API rotulada`,
        ordem[0].includes('card C') && texto.includes('Curtidas: 5.000 (busca pública)') &&
        texto.includes('Visualizações: não informado') && texto.includes('Preço: não informado') &&
        texto.includes('Adicionar métricas') && !texto.includes('Curtidas: 0'));

      const cardB = page.locator('.v840-card', { hasText: 'EXEMPLO card B' });
      const alturas = await cardB.evaluate(card => ({
        abrir: card.querySelector('[data-v862-abrir]').getBoundingClientRect().height,
        abrirLargura: card.querySelector('[data-v862-abrir]').getBoundingClientRect().width,
      }));
      await cardB.locator('[data-v862-abrir]').click();
      await page.waitForTimeout(150);
      const formInfo = await cardB.evaluate(card => {
        const form = card.querySelector('[data-v862-form]');
        return {
          visivel: !form.hidden,
          campos: [...form.querySelectorAll('[data-v862-campo]')].map(i => i.dataset.v862Campo),
          alturas: [...form.querySelectorAll('input,button')].map(e => Math.round(e.getBoundingClientRect().height)),
        };
      });
      ok(`${vp.width}px: formulário abre com 7 campos, alvos >=56px`,
        alturas.abrir >= 55 && formInfo.visivel && formInfo.campos.length === 7 &&
        formInfo.campos.includes('vendas') && formInfo.campos.includes('preco') &&
        formInfo.alturas.every(h => h >= 55), JSON.stringify({ alturas, formInfo }));
      await page.screenshot({ path: path.join(saida, `formulario-metricas-${vp.width}.png`) });

      await cardB.locator('[data-v862-campo="visualizacoes"]').fill('80.5K');
      await cardB.locator('[data-v862-campo="curtidas"]').fill('80,5 mil');
      await cardB.locator('[data-v862-campo="salvamentos"]').fill('1200');
      await cardB.locator('[data-v862-campo="comentarios"]').fill('350');
      await cardB.locator('[data-v862-campo="vendas"]').fill('1,2 mil');
      await cardB.locator('[data-v862-campo="preco"]').fill('49,90');
      /* compartilhamentos fica vazio de propósito */
      await cardB.locator('[data-v862-salvar]').click();
      await page.waitForTimeout(300);
      ordem = await page.evaluate(() => [...document.querySelectorAll('.v840-card h3')].map(e => e.textContent));
      texto = await page.evaluate(() => document.getElementById('v840Results').textContent);
      ok(`${vp.width}px: salvar manual reordena por curtidas e rotula origem`,
        ordem[0].includes('card B') && texto.includes('Curtidas: 80.500 (manual)') &&
        texto.includes('Visualizações: 80.500 (manual)') && texto.includes('Salvamentos: 1.200 (manual)') &&
        texto.includes('Vendas estimadas: 1.200 (manual)') && texto.includes('Preço: R$ 49,90 (manual)') &&
        texto.includes('Compartilhamentos: não informado') && texto.includes('Curtidas: 5.000 (busca pública)') &&
        texto.includes('Editar métricas') && texto.includes('Critério da ordenação atual') &&
        texto.includes('estimativa declarada, nunca venda confirmada'), ordem.join(' | '));
      await page.evaluate(() => { const m = document.querySelector('.v840-modal'); const r = document.getElementById('v840Results'); if (m && r) m.scrollTop = Math.max(0, r.offsetTop - 8); });
      await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(saida, `resultados-metricas-${vp.width}.png`) });

      /* valor inválido não salva nem apaga o anterior */
      const cardB2 = page.locator('.v840-card', { hasText: 'EXEMPLO card B' });
      await cardB2.locator('[data-v862-abrir]').click();
      await cardB2.locator('[data-v862-campo="curtidas"]').fill('abc');
      await cardB2.locator('[data-v862-salvar]').click();
      await page.waitForTimeout(200);
      const invalido = await page.evaluate(() => ({
        erro: document.querySelector('[data-v862-erro]:not([hidden])')?.textContent || '',
        guardado: JSON.parse(localStorage.getItem('mafe_v862_metricas_manuais_worker') || '{}'),
      }));
      const guardadoB = Object.values(invalido.guardado)[0];
      ok(`${vp.width}px: valor inválido recusado sem apagar manual anterior`,
        invalido.erro.includes('Curtidas') && guardadoB && guardadoB.metricasManuais.curtidas === 80500,
        JSON.stringify(invalido).slice(0, 300));
      await cardB2.locator('[data-v862-campo="curtidas"]').fill('80500');
      await cardB2.locator('[data-v862-salvar]').click();
      await page.waitForTimeout(250);

      /* salvar histórico + backup formato 9 */
      await page.click('#v840Save');
      await page.waitForTimeout(250);
      const persist = await page.evaluate(async () => {
        const { payload } = await window.RadarV5.montarBackup();
        return {
          hist: JSON.parse(localStorage.getItem('mafe_v84_pesquisas_worker') || '[]'),
          cache: JSON.parse(localStorage.getItem('mafe_v86_cache_pesquisa_worker') || '{}'),
          backupFormato: payload.backupFormat, backupVersao: payload.appVersion,
          backupManuais: payload.localData['mafe_v862_metricas_manuais_worker'] || '',
          backupHist: payload.localData['mafe_v84_pesquisas_worker'] || '',
        };
      });
      const histB = persist.hist.at(-1).resultados.find(r => r.link.endsWith('/2'));
      const cacheB = Object.values(persist.cache)[0].resultados.find(r => r.link.endsWith('/2'));
      ok(`${vp.width}px: manual no histórico, cache e backup formato 9`,
        histB.metricasManuais.curtidas === 80500 && histB.metricasManuais.preco === 49.9 &&
        cacheB.metricasManuais.vendas === 1200 && persist.backupFormato === 9 &&
        persist.backupVersao === '8.7.5' && persist.backupManuais.includes('80500') &&
        persist.backupHist.includes('metricasManuais'));

      /* recarregar: cache reaproveita sem nova chamada, manual continua */
      await page.reload({ waitUntil: 'load' });
      await page.waitForTimeout(900);
      await pesquisarCurtidas();
      ordem = await page.evaluate(() => [...document.querySelectorAll('.v840-card h3')].map(e => e.textContent));
      texto = await page.evaluate(() => document.getElementById('v840Results').textContent);
      ok(`${vp.width}px: reabrir pelo cache mantém manual e ordem, sem gastar chamada`,
        chamadas === 1 && ordem[0].includes('card B') && texto.includes('Curtidas: 80.500 (manual)'),
        `chamadas=${chamadas} ordem=${ordem.join('|')}`);

      /* forçar busca nova: reaplica pelo link idêntico declarando */
      await page.click('#v840Force');
      await page.waitForTimeout(500);
      ordem = await page.evaluate(() => [...document.querySelectorAll('.v840-card h3')].map(e => e.textContent));
      texto = await page.evaluate(() => document.getElementById('v840Results').textContent);
      ok(`${vp.width}px: busca nova reaplica manual pelo link idêntico com aviso`,
        chamadas === 2 && ordem[0].includes('card B') &&
        texto.includes('reaplicadas pelo link idêntico') && texto.includes('Preço: R$ 49,90 (manual)'),
        `chamadas=${chamadas}`);

      /* limpar volta a não informado e reordena; desfazer restaura */
      const cardB3 = page.locator('.v840-card', { hasText: 'EXEMPLO card B' });
      await cardB3.locator('[data-v862-abrir]').click();
      await cardB3.locator('[data-v862-limpar]').click();
      await page.waitForTimeout(300);
      ordem = await page.evaluate(() => [...document.querySelectorAll('.v840-card h3')].map(e => e.textContent));
      texto = await page.evaluate(() => document.getElementById('v840Results').textContent);
      const cardBTexto = await page.locator('.v840-card', { hasText: 'EXEMPLO card B' }).textContent();
      ok(`${vp.width}px: limpar manual volta a não informado (não zero) e reordena`,
        ordem[0].includes('card C') && cardBTexto.includes('Curtidas: não informado') &&
        !cardBTexto.includes('80.500 (manual)') && !cardBTexto.includes('Editar métricas') && texto.includes('Desfazer última edição'),
        ordem.join(' | '));
      await page.click('[data-v862-desfazer]');
      await page.waitForTimeout(300);
      ordem = await page.evaluate(() => [...document.querySelectorAll('.v840-card h3')].map(e => e.textContent));
      texto = await page.evaluate(() => document.getElementById('v840Results').textContent);
      const fim = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - innerWidth,
        guardado: localStorage.getItem('mafe_v862_metricas_manuais_worker') || '',
      }));
      ok(`${vp.width}px: desfazer restaura manual, overflow zero`,
        ordem[0].includes('card B') && texto.includes('Curtidas: 80.500 (manual)') &&
        fim.guardado.includes('80500') && fim.overflow <= 2, JSON.stringify(fim).slice(0, 200));
      ok(`${vp.width}px: zero erros de console`, erros.length === 0, erros.join(' | '));
      await ctx.close();
    }
  } finally { await browser.close(); }
  console.log(falhas ? `\n${falhas} falha(s) na v8.7.5.` : '\nTodos os testes da v8.7.5 aprovados.');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
