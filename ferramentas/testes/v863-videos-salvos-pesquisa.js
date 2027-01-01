#!/usr/bin/env node
/* v8.7.5 — 5 vídeos reais coletados em 01/01/2027 salvos em
   Vídeos campeões, fora do cache, excluíveis só por Rafa. */
'use strict';
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');
const raiz = path.resolve(__dirname, '..', '..');
const indexPath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(raiz, 'index.html');
const saida = process.argv[3] ? path.resolve(process.argv[3]) : path.join(__dirname, 'saida', 'v863');
fs.mkdirSync(saida, { recursive: true });
let falhas = 0, total = 0;
function ok(n, c, d) { total++; console.log(`${c ? '✅' : '❌'} ${n}${d ? ' — ' + d : ''}`); if (!c) falhas++; }
const ESPERADOS = [
  ['7679415878013734151', '@cintiapeople', 80500, 440, 6162],
  ['7689800499708742930', '@cintiapeople', 11300, 101, 1180],
  ['7704522818427358471', '@cintiapeople', 11500, 93, 1236],
  ['7716877270056570133', '@lualvescampos', 4494, 42, 325],
  ['7664708471392046357', '@tipsdaclara', 6430, 97, 814],
];
(async () => {
  const html = fs.readFileSync(indexPath, 'utf8');
  ok('v8.7.5: salvos, data da pesquisa e exclusão registrada no código/manual',
    /v8\.7\.5/.test(html) && html.includes('📌 Salvo da pesquisa de 01/01/2027') &&
    html.includes('não saem sozinhos') &&
    html.includes('mafe_v863_videos_salvos_excluidos') &&
    html.includes('Vídeos salvos da pesquisa de 01/01/2027') &&
    html.includes('Baixar planilha CSV atualizada (recentes + salvos)') &&
    html.includes('Baixar planilha XLSX atualizada (recentes + salvos)') &&
    html.includes('data_pesquisa'));
  const browser = await chromium.launch();
  try {
    for (const vp of [{ width: 390, height: 844, isMobile: true, hasTouch: true }, { width: 1280, height: 900 }]) {
      const ctx = await browser.newContext({ viewport: vp, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch });
      const page = await ctx.newPage();
      const erros = [];
      page.on('pageerror', e => erros.push(e.message));
      page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
      await page.goto(pathToFileURL(indexPath).href, { waitUntil: 'load', timeout: 60000 });
      await page.waitForTimeout(1000);
      await page.evaluate(() => {
        const b = [...document.querySelectorAll('button')].find(x => /Vídeos/.test(x.textContent) && x.offsetParent);
        if (b) b.click();
      });
      await page.waitForTimeout(300);
      await page.click('[data-v78-abrir]');
      await page.evaluate(()=>{document.querySelectorAll('[data-v803-step]').forEach(x=>x.hidden=false)});
      await page.waitForTimeout(700);
      await page.evaluate(()=>{document.querySelectorAll('[data-v803-step]').forEach(x=>x.hidden=false);document.querySelector('[data-v78-cartoes]').scrollIntoView()});
      await page.waitForTimeout(300);
      const dados = await page.evaluate(() => {
        const lista = JSON.parse(localStorage.getItem('mafe_v78_videos_campeoes_v1') || '[]');
        const salvos = lista.filter(r => r.salvoPesquisa20270101);
        return {
          versao: RadarV5.APP_VERSION, formato: RadarV5.BACKUP_FORMAT,
          overflow: document.documentElement.scrollWidth - innerWidth,
          salvos: salvos.map(r => ({ link: r.link, autor: r.autor, coletadoEm: r.coletadoEm,
            curtidas: r.metricas.curtidas, comentarios: r.metricas.comentarios,
            compartilhamentos: r.metricas.compartilhamentos,
            salvamentos: r.metricas.salvamentos.valor, vendas: r.metricas.vendas.valor,
            preco: r.preco, protegido: r.protegidoLimpezaAutomatica })),
          cartoes: document.querySelectorAll('[data-v78-cartao]').length,
          texto: document.querySelector('[data-v78-cartoes]').textContent,
          datas: [...document.querySelectorAll('[data-v78-cartao]')].filter(c =>
            c.textContent.includes('Salvo da pesquisa de 01/01/2027')).length,
          alturas: [...document.querySelectorAll('[data-v78-cartao] .v78-link')]
            .map(a => Math.round(a.getBoundingClientRect().height)),
        };
      });
      ok(`${vp.width}px: v8.7.5 backup 9, 3 salvos visíveis (Ver mais abre os 5) com data da pesquisa, sem overflow`,
        dados.versao === '8.7.5' && dados.formato === 9 && dados.salvos.length === 5 &&
        dados.cartoes === 3 && dados.datas === 3 && dados.overflow <= 2 &&
        dados.alturas.every(h => h >= 56), JSON.stringify({ n: dados.salvos.length, cartoes: dados.cartoes, datas: dados.datas, overflow: dados.overflow }));
      ok(`${vp.width}px: links/autores/métricas exatos, origem TikTok, ausentes não informados`,
        ESPERADOS.every(e => {
          const r = dados.salvos.find(x => x.link.includes(e[0]));
          return r && r.autor.includes(e[1]) && r.curtidas.valor === e[2] &&
            r.comentarios.valor === e[3] && r.compartilhamentos.valor === e[4] &&
            r.curtidas.origem.tipo === 'tiktok' && r.coletadoEm === '2027-01-01' &&
            r.salvamentos === null && r.vendas === null && r.preco === null && r.protegido;
        }) && dados.texto.includes('80.500') && dados.texto.includes('exibido no TikTok') &&
        dados.texto.includes('não informado'));
      await page.screenshot({ path: path.join(saida, `videos-salvos-${vp.width}.png`), fullPage: false });
      await page.evaluate(() => { const d = document.querySelector('.v871-ordenar-planilha'); if (d) d.open = true; });
      for (const tipo of ['csv', 'xlsx']) {
        const espera = page.waitForEvent('download');
        await page.click(`[data-v863-baixar-${tipo}]`);
        const download = await espera;
        const destino = path.join(saida, `planilha-${vp.width}.${tipo}`);
        await download.saveAs(destino);
        const conteudo = fs.readFileSync(destino);
        ok(`${vp.width}px: download ${tipo.toUpperCase()} da planilha com data da pesquisa`,
          download.suggestedFilename() === `videos-campeoes-atualizada.${tipo}` &&
          conteudo.length > 200 &&
          (tipo === 'xlsx' ? conteudo.slice(0, 2).toString() === 'PK'
            : conteudo.toString('utf8').includes('data_pesquisa') &&
              conteudo.toString('utf8').includes('01/01/2027') &&
              conteudo.toString('utf8').includes('80500')));
      }

      /* Limpeza automática simulada: cache/histórico do Worker fora,
         campeões permanecem após recarregar. */
      await page.evaluate(() => {
        Object.keys(localStorage).filter(k => /v840|v860|cache|historico/i.test(k))
          .forEach(k => localStorage.removeItem(k));
      });
      await page.reload({ waitUntil: 'load' });
      await page.waitForTimeout(1000);
      const aposLimpeza = await page.evaluate(() =>
        JSON.parse(localStorage.getItem('mafe_v78_videos_campeoes_v1') || '[]')
          .filter(r => r.salvoPesquisa20270101).length);
      ok(`${vp.width}px: limpeza de cache/histórico não exclui os salvos`, aposLimpeza === 5);

      /* Backup formato 9 leva salvos + registro de exclusão. */
      const backup = await page.evaluate(async () => {
        const { payload } = await window.RadarV5.montarBackup();
        return { formato: payload.backupFormat, versao: payload.appVersion,
          salvos: JSON.parse(payload.localData['mafe_v78_videos_campeoes_v1'] || '[]')
            .filter(r => r.salvoPesquisa20270101).length,
          temExcluidos: 'mafe_v863_videos_salvos_excluidos' in payload.localData };
      });
      ok(`${vp.width}px: backup formato 9 com os 5 salvos`, backup.formato === 9 &&
        backup.versao === '8.7.5' && backup.salvos === 5, JSON.stringify(backup));

      /* Excluir só com confirmação; cancelar mantém; confirmar exclui;
         não volta ao recarregar; desfazer restaura. */
      await page.evaluate(() => {
        const b = [...document.querySelectorAll('button')].find(x => /Vídeos/.test(x.textContent) && x.offsetParent);
        if (b) b.click();
      });
      await page.waitForTimeout(300);
      const painel = await page.evaluate(() => document.querySelector('[data-v78-painel]').hidden);
      if (painel) await page.click('[data-v78-abrir]');
      await page.evaluate(()=>{document.querySelectorAll('[data-v803-step]').forEach(x=>x.hidden=false)});
      await page.waitForTimeout(700);
      await page.evaluate(()=>{document.querySelectorAll('[data-v803-step]').forEach(x=>x.hidden=false);document.querySelector('[data-v78-cartoes]').scrollIntoView()});
      await page.waitForTimeout(300);
      const primeiro = page.locator('[data-v78-cartao]').first();
      await primeiro.locator('details.v78-detalhes summary').click();
      await primeiro.locator('[data-v78-apagar-pedir]').click();
      const confirmacao = await primeiro.evaluate(c => ({
        visivel: !c.querySelector('[data-v78-confirmar-apagar]').hidden,
        texto: c.querySelector('[data-v78-confirmar-apagar]').textContent,
        alturas: [...c.querySelectorAll('[data-v78-confirmar-apagar] button')]
          .map(b => Math.round(b.getBoundingClientRect().height)),
      }));
      ok(`${vp.width}px: exclusão pede confirmação com alvos ≥56px`,
        confirmacao.visivel && /Excluir este vídeo salvo/.test(confirmacao.texto) &&
        confirmacao.alturas.every(h => h >= 56), JSON.stringify(confirmacao.alturas));
      await primeiro.locator('[data-v78-apagar-cancelar]').click();
      let restantes = await page.evaluate(() =>
        JSON.parse(localStorage.getItem('mafe_v78_videos_campeoes_v1') || '[]')
          .filter(r => r.salvoPesquisa20270101).length);
      ok(`${vp.width}px: cancelar mantém os 5`, restantes === 5);
      await primeiro.locator('[data-v78-apagar-pedir]').click();
      await primeiro.locator('[data-v78-apagar]').click();
      await page.waitForTimeout(300);
      restantes = await page.evaluate(() =>
        JSON.parse(localStorage.getItem('mafe_v78_videos_campeoes_v1') || '[]')
          .filter(r => r.salvoPesquisa20270101).length);
      ok(`${vp.width}px: confirmar exclui 1 (restam 4)`, restantes === 4);
      await page.reload({ waitUntil: 'load' });
      await page.waitForTimeout(1000);
      restantes = await page.evaluate(() =>
        JSON.parse(localStorage.getItem('mafe_v78_videos_campeoes_v1') || '[]')
          .filter(r => r.salvoPesquisa20270101).length);
      ok(`${vp.width}px: excluído por Rafa não volta sozinho ao recarregar`, restantes === 4);
      await page.evaluate(() => {
        const b = [...document.querySelectorAll('button')].find(x => /Vídeos/.test(x.textContent) && x.offsetParent);
        if (b) b.click();
      });
      await page.waitForTimeout(300);
      const painel2 = await page.evaluate(() => document.querySelector('[data-v78-painel]').hidden);
      if (painel2) await page.click('[data-v78-abrir]');
      await page.evaluate(()=>{document.querySelectorAll('[data-v803-step]').forEach(x=>x.hidden=false)});
      await page.waitForTimeout(700);
      await page.evaluate(()=>{document.querySelectorAll('[data-v803-step]').forEach(x=>x.hidden=false)});
      await page.click('[data-v78-desfazer]');
      await page.waitForTimeout(300);
      restantes = await page.evaluate(() =>
        JSON.parse(localStorage.getItem('mafe_v78_videos_campeoes_v1') || '[]')
          .filter(r => r.salvoPesquisa20270101).length);
      ok(`${vp.width}px: desfazer restaura o vídeo excluído (5)`, restantes === 5);
      ok(`${vp.width}px: zero erros de console`, erros.length === 0, erros.join(' | '));
      await ctx.close();
    }
  } finally { await browser.close(); }
  console.log(falhas ? `\n${falhas} falha(s) na v8.7.5.` : '\nTodos os testes da v8.7.5 aprovados.');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
