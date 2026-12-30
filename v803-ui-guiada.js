#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');
const root = path.resolve(__dirname, '..', '..');
const output = path.join(__dirname, 'saida', 'v803-ui-guiada');
fs.mkdirSync(output, { recursive: true });
let total = 0, failed = 0;
function check(name, condition, detail) {
  total++; if (!condition) failed++;
  console.log((condition ? 'OK ' : 'FAIL ') + name + (detail ? ' — ' + detail : ''));
}
async function moveToStep(page, tool, target) {
  const view = page.locator('[data-v78-view-content="' + tool + '"]');
  for (let guard = 0; guard < 12; guard++) {
    const current = Number(await view.getAttribute('data-v803-step') || 0);
    if (current === target) return;
    await view.locator(current > target ? '[data-v803-step-back]' : '[data-v803-step-next]').click();
  }
}
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await context.addInitScript(() => { try { localStorage.setItem('mafe_v58_tour', JSON.stringify({ vistoEm: new Date().toISOString() })); } catch (e) {} });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(pathToFileURL(path.join(root, 'index.html')).href, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(900);
  const theme = page.locator('#theme');
  const themeFit = async () => page.evaluate(() => { const b=document.querySelector('#theme'),r=b.getBoundingClientRect();return {fits:b.scrollWidth<=b.clientWidth+2&&b.scrollHeight<=b.clientHeight+2,width:Math.round(r.width),text:b.textContent.trim()}; });
  const lightThemeFit = await themeFit();
  check('Claro/Escuro: rótulo fica dentro do botão', lightThemeFit.fits && lightThemeFit.width >= 80, lightThemeFit.text + ' · ' + lightThemeFit.width + 'px');
  const beforeTheme = await theme.getAttribute('aria-pressed');
  await theme.click();
  const darkThemeFit = await themeFit();
  check('tema alterna no toque e mantém o rótulo dentro do botão', await theme.getAttribute('aria-pressed') !== beforeTheme && darkThemeFit.fits, darkThemeFit.text);
  await page.screenshot({ path: path.join(output, 'tema-escuro-botao-390x844.png'), fullPage: false });
  await theme.click();
  const todayLayout = await page.evaluate(() => {
    const today=document.querySelector('#hoje-v73');
    const block=[...today.querySelectorAll('.v73-bloco')].find(x=>(x.querySelector('h3')||{}).textContent==='Produtos');
    if(!block)return {ok:false,reason:'bloco Produtos ausente'};
    const empty=block.querySelector('.v73-vazio');if(empty)empty.remove();
    const count=block.querySelector('[data-v762-contagem]');
    const anchor=count||block.querySelector('h3');
    for(let i=1;i<=3;i++){const b=document.createElement('button');b.type='button';b.className='v73-produto';b.setAttribute('aria-label','Ver detalhes de EXEMPLO produto '+i);b.innerHTML='<span class="v73-sinal" aria-hidden="true">🟡</span><span><b>EXEMPLO produto '+i+'</b><span><strong>Observar.</strong> Ainda falta base para avançar.</span></span>';anchor.insertAdjacentElement('afterend',b);}
    const rows=[...block.querySelectorAll('.v73-produto')],nav=document.querySelector('#v52Nav'),rects=rows.map(x=>x.getBoundingClientRect());
    return {ok:rows.length===3&&rects.every(r=>r.height>=56)&&rects[2].bottom<=nav.getBoundingClientRect().top+2,count:rows.length,heights:rects.map(r=>Math.round(r.height)),bottom:Math.round(rects[2].bottom),nav:Math.round(nav.getBoundingClientRect().top)};
  });
  check('Hoje 390×844: três produtos cabem sem rolar', todayLayout.ok, JSON.stringify(todayLayout));
  await page.screenshot({ path: path.join(output, 'hoje-tres-produtos-390x844.png'), fullPage: false });
  await page.locator('#v52Nav [data-v74-area="videos"]').click();
  await page.locator('[data-v78-abrir]').click();
  await page.waitForSelector('#v79-analise');
  await page.waitForSelector('#v80-criar');
  await page.waitForSelector('[data-v78-tool="buscar"]');
  const toolCases = [
    { key: 'buscar', steps: 4, input: '#v78ProdutoLivre', value: 'Preservar busca teste', file: 'buscar' },
    { key: 'analisar', steps: 6, input: '[data-v79-produto]', value: 'Preservar análise teste', file: 'analisar' },
    { key: 'criar', steps: 7, input: '[data-v80-titulo]', value: 'Preservar criação teste', file: 'criar' }
  ];
  for (const item of toolCases) {
    await page.locator('[data-v78-tool="' + item.key + '"]').click();
    const view = page.locator('[data-v78-view-content="' + item.key + '"]');
    const state = await page.evaluate(key => {
      const tabs = [...document.querySelectorAll('[data-v78-tool]')];
      const views = [...document.querySelectorAll('[data-v78-view-content]')];
      return { selected: tabs.filter(t => t.getAttribute('aria-selected') === 'true').length,
        active: views.filter(v => !v.hidden).map(v => v.getAttribute('data-v78-view-content')),
        allHidden: views.filter(v => v.getAttribute('data-v78-view-content') !== key).every(v => v.hidden) };
    }, item.key);
    check(item.key + ': somente uma ferramenta visível', state.selected === 1 && state.active.length === 1 && state.active[0] === item.key && state.allHidden, state.active.join(','));
    const stepCount = await view.locator('[data-v803-step]').count();
    check(item.key + ': passos separados', stepCount === item.steps, String(stepCount));
    await view.locator(item.input).fill(item.value);
    await view.locator('[data-v803-step-next]').click();
    await view.locator('[data-v803-step-back]').click();
    const preserved = await view.locator(item.input).inputValue();
    check(item.key + ': voltar preserva o texto digitado', preserved === item.value, preserved);
    await moveToStep(page, item.key, 0);
    let maxHeight = 0, horizontalOverflow = false;
    for (let i = 0; i < item.steps; i++) {
      const metrics = await page.evaluate(key => {
        const active = document.querySelector('[data-v78-view-content="' + key + '"]');
        const box = active.querySelector('[data-v803-step-viewport]').getBoundingClientRect();
        const controls = active.querySelector('.v803-step-controls').getBoundingClientRect();
        const note = active.querySelector('.v803-step-note').getBoundingClientRect();
        const tabs = document.querySelector('.v803-tool-tabs').getBoundingClientRect();
        return { total: Math.max(box.bottom, controls.bottom, note.bottom) - tabs.top,
          viewport: box.height, pageWidth: document.documentElement.scrollWidth,
          width: window.innerWidth };
      }, item.key);
      maxHeight = Math.max(maxHeight, metrics.total);
      horizontalOverflow = horizontalOverflow || metrics.pageWidth > metrics.width + 2;
      await page.screenshot({ path: path.join(output, item.file + '-passo-' + String(i + 1).padStart(2, '0') + '-390x844.png'), fullPage: false });
      if (i < item.steps - 1) await view.locator('[data-v803-step-next]').click();
    }
    check(item.key + ': nenhum passo excede três telas em 390x844', maxHeight <= 3 * 844, Math.round(maxHeight) + 'px');
    check(item.key + ': sem rolagem horizontal em 390x844', !horizontalOverflow);
  }
  await page.locator('[data-v78-tool="buscar"]').click();
  await moveToStep(page, 'buscar', 2);
  const entries = Array.from({ length: 7 }, (_, i) => ({
    link: 'https://www.tiktok.com/@exemplo/video/' + String(i + 1).padStart(19, '0'),
    produto: 'EXEMPLO vídeo fictício ' + (i + 1), exemplo: true,
    metricas: { visualizacoes: { valor: 1000 - i, origem: 'exibido no TikTok' } }
  }));
  await page.locator('[data-v78-importar]').fill(JSON.stringify(entries));
  await page.locator('[data-v78-conferir]').click();
  const preview = await page.locator('[data-v78-previa]').innerText();
  check('ranking: prévia valida os sete registros fictícios', /7 válido(s)/.test(preview), preview.slice(0, 80));
  await page.locator('[data-v78-aplicar]').click();
  await moveToStep(page, 'buscar', 0);
  await page.locator('[data-v78-objetivo]').selectOption('vendas');
  const salesOrder = await page.locator('[data-v78-ordem]').inputValue();
  const salesNotice = await page.locator('[data-v78-contagem]').innerText();
  check('ranking por vendas usa pedidos atribuídos e não inventa conversões', salesOrder === 'pedidosAtribuidos' && /Sem pedidos atribuídos/.test(salesNotice), salesOrder + ' · ' + salesNotice);
  await page.locator('[data-v78-objetivo]').selectOption('visualizacoes');
  await moveToStep(page, 'buscar', 3);
  const first = await page.locator('[data-v78-cartao]').count();
  const more = page.locator('[data-v78-ver-mais]');
  check('ranking: inicia com cinco vídeos e Ver mais', first === 5 && await more.isVisible(), String(first));
  await page.screenshot({ path: path.join(output, 'ranking-cinco-e-ver-mais-390x844.png'), fullPage: false });
  await more.click();
  const expanded = await page.locator('[data-v78-cartao]').count();
  check('ranking: Ver mais revela os dois restantes', expanded === 7, String(expanded));
  await page.screenshot({ path: path.join(output, 'ranking-sete-390x844.png'), fullPage: false });
  check('sem erros de JavaScript', errors.length === 0, errors.join(' | '));
  console.log((total - failed) + '/' + total + ' verificações de interface guiada aprovadas. Capturas: ' + output);
  await context.close(); await browser.close();
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e.stack || e); process.exit(1); });
