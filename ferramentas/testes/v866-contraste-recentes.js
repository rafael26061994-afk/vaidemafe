#!/usr/bin/env node
/* v8.7.5 — contraste WCAG AA (claro/escuro, tema do aparelho),
   ranking de Vídeos campeões sempre visível com os 5 salvos,
   resultados recentes da Pesquisa avançada (recentes primeiro,
   sem duplicar, sem ressuscitar excluído) e planilha atualizada
   recentes+salvos. Mocks EXEMPLO só no teste; Worker/Serper reais
   nunca chamados, nenhum crédito. */
'use strict';
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');
const raiz = path.resolve(__dirname, '..', '..');
const indexPath = process.argv[2] ? path.resolve(process.argv[2]) : path.join(raiz, 'index.html');
const saida = process.argv[3] ? path.resolve(process.argv[3]) : path.join(__dirname, 'saida', 'v866');
fs.mkdirSync(saida, { recursive: true });
const ENDPOINT = 'https://radar-mafe-search.rafael-26061994.workers.dev';
let falhas = 0, total = 0;
function ok(n, c, d) { total++; console.log(`${c ? '✅' : '❌'} ${n}${d ? ' — ' + d : ''}`); if (!c) falhas++; }

const AUDIT = `(() => {
 function parse(c){const m=c.match(/rgba?\\(([^)]+)\\)/);if(!m)return null;const p=m[1].split(',').map(Number);return{r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}}
 function comp(f,b){return{r:f.r*f.a+b.r*(1-f.a),g:f.g*f.a+b.g*(1-f.a),b:f.b*f.a+b.b*(1-f.a),a:1}}
 function lum(c){const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b)}
 function ratio(a,b){const x=lum(a),y=lum(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)}
 function bg(el){let acc={r:255,g:255,b:255,a:1};const layers=[];for(let e=el;e;e=e.parentElement){const c=parse(getComputedStyle(e).backgroundColor);if(c&&c.a>0)layers.push(c);if(c&&c.a>=1)break}
   for(let i=layers.length-1;i>=0;i--)acc=comp(layers[i],acc);return acc}
 function vis(el){const s=getComputedStyle(el);if(s.display==='none'||s.visibility==='hidden')return false;const r=el.getBoundingClientRect();return r.width>0&&r.height>0}
 const out=[];
 for(const el of document.querySelectorAll('body *')){
   if(!vis(el)||el.closest('[hidden]'))continue;
   const tag=el.tagName.toLowerCase();
   let texto='';
   for(const n of el.childNodes)if(n.nodeType===3)texto+=n.textContent;
   texto=texto.trim();
   const isField=['input','select','textarea'].includes(tag);
   if(isField)texto=(el.value||el.placeholder||'(campo vazio)').trim();
   if(!texto)continue;
   const s=getComputedStyle(el);
   let fg=parse(s.color);if(!fg)continue;
   const b=bg(el),op=parseFloat(s.opacity);
   if(op<1)fg=comp({...fg,a:fg.a*op},b);else if(fg.a<1)fg=comp(fg,b);
   const fs2=parseFloat(s.fontSize),fw=parseInt(s.fontWeight)||400;
   const req=(fs2>=24||(fs2>=18.66&&fw>=700))?3:4.5;
   const r=ratio(fg,b);
   if(r<req)out.push({tag,cls:String(el.className||'').slice(0,50),texto:texto.slice(0,40),ratio:+r.toFixed(2),req});
   if(isField&&el.placeholder){
     const ps=getComputedStyle(el,'::placeholder');let pf=parse(ps.color);
     if(pf){const po=parseFloat(ps.opacity);let f2=pf;
       if(po<1)f2=comp({...pf,a:pf.a*po},b);else if(pf.a<1)f2=comp(pf,b);
       const rr=ratio(f2,b);
       if(rr<4.5)out.push({tag:tag+'::placeholder',cls:'',texto:el.placeholder.slice(0,40),ratio:+rr.toFixed(2),req:4.5});}
   }
 }
 return out;
})()`;

function resultadosMock() {
  const vazio = { visualizacoes: null, curtidas: null, salvamentos: null, compartilhamentos: null, comentarios: null, vendas: null, preco: null };
  return [
    { posicao: 1, posicaoBusca: 1, titulo: 'EXEMPLO bolsa grande modelo Tote Aurora achadinhos TikTok Shop R$ 49,90',
      trecho: 'couro sintético, fecho de zíper, 35 x 28 x 12 cm, salvar review',
      link: 'https://www.tiktok.com/@exemplo/video/901', dataDetectada: '2027-01-01',
      criador: '@exemplo', duracao: '0:30', fonte: 'Serper.dev /videos',
      origemMetricas: 'Serper.dev /videos', sinaisObjetivo: [],
      metricas: { ...vazio, curtidas: 5000, salvamentos: 2000, comentarios: 300 } },
    { posicao: 2, posicaoBusca: 2, titulo: 'EXEMPLO duplicado do vídeo já salvo',
      trecho: 'mesmo link de um dos 5 salvos',
      link: 'https://www.tiktok.com/@cintiapeople/video/7679415878013734151',
      dataDetectada: '2027-01-01', criador: '@cintiapeople', duracao: '0:30',
      fonte: 'Serper.dev /videos', origemMetricas: 'Serper.dev /videos',
      sinaisObjetivo: [], metricas: { ...vazio, curtidas: 999 } },
    { posicao: 3, posicaoBusca: 3, titulo: 'EXEMPLO bolsa média "Lua" TikTok Shop preço R$ 69,90',
      trecho: 'alça transversal removível, bolso frontal',
      link: 'https://www.tiktok.com/@exemplo/video/902', dataDetectada: '2027-01-01',
      criador: '@exemplo', duracao: '0:20', fonte: 'Serper.dev /videos',
      origemMetricas: 'Serper.dev /videos', sinaisObjetivo: [],
      metricas: { ...vazio, curtidas: 100 } },
  ];
}
const HIST_ANTIGO = [{
  id: 'pesq-worker-exemplo-antiga', criadoEm: '2026-12-30T10:00:00.000Z',
  categoria: 'Bolsas femininas grandes', objetivo: 'vendas',
  objetivoRotulo: '💰 Vendas (conversão por sinais)', plataforma: 'TikTok Shop',
  periodo: 30, avisoTransparencia: 'EXEMPLO', ordenacaoDescricao: 'EXEMPLO',
  resultados: [{ posicao: 1, titulo: 'EXEMPLO resultado antigo da pesquisa',
    trecho: 'registro anterior', link: 'https://www.tiktok.com/@exemplo/video/900',
    dataDetectada: '2026-12-30', criador: '@exemplo', fonte: 'Serper.dev /videos',
    origemMetricas: 'Serper.dev /videos',
    metricas: { visualizacoes: null, curtidas: 42, salvamentos: null, compartilhamentos: null, comentarios: null, vendas: null, preco: null } }],
}];

(async () => {
  const html = fs.readFileSync(indexPath, 'utf8');
  ok('v8.7.5: contraste WCAG, ranking visível, recentes e planilha no código/manual interno',
    /v8\.7\.5/.test(html) && html.includes('v866-contraste-wcag') &&
    html.includes('data-v866-recentes') && html.includes('Resultados recentes') &&
    html.includes('Baixar planilha CSV atualizada (recentes + salvos)') &&
    html.includes('Contraste e ranking visível (v8.7.5)') &&
    html.includes('mafe-pesquisa-atualizada'));

  const browser = await chromium.launch();
  try {
    for (const tema of ['dark', 'light']) {
      for (const vp of [{ width: 390, height: 844 }, { width: 1280, height: 900 }]) {
        const ctx = await browser.newContext({
          viewport: vp, colorScheme: tema,
          isMobile: vp.width === 390, hasTouch: vp.width === 390,
          acceptDownloads: true,
        });
        const page = await ctx.newPage(); const erros = []; let chamadas = 0;
        page.on('pageerror', e => erros.push(e.message));
        page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
        await page.route(ENDPOINT, route => {
          chamadas++;
          return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
            avisoTransparencia: 'EXEMPLO aviso: ordem da busca pública, não é ranking oficial.',
            ordenacaoDescricao: 'EXEMPLO ordem por sinais.', objetivo: 'todos',
            resultados: resultadosMock(),
          }) });
        });
        await page.addInitScript(hist => {
          try { localStorage.setItem('mafe_v84_pesquisas_worker', JSON.stringify(hist)); } catch (e) {}
        }, HIST_ANTIGO);
        await page.goto(pathToFileURL(indexPath).href, { waitUntil: 'load', timeout: 60000 });
        await page.waitForTimeout(1100);
        if (tema === 'light') await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
        await page.waitForTimeout(200);
        const rotulo = `${tema} ${vp.width}px`;

        const base = await page.evaluate(() => ({
          versao: RadarV5.APP_VERSION, formato: RadarV5.BACKUP_FORMAT,
          areas: document.querySelectorAll('#v52Nav [data-v74-area]').length,
          modos: document.querySelectorAll('[data-v74-modo]').length,
          overflow: document.documentElement.scrollWidth - innerWidth,
          temaBody: document.body.dataset.theme,
        }));
        ok(`${rotulo}: v8.7.5 backup 9, 5 áreas, 2 modos, tema no body, sem overflow`,
          base.versao === '8.7.5' && base.formato === 9 && base.areas === 5 &&
          base.modos >= 2 && base.overflow <= 2 && base.temaBody === tema,
          JSON.stringify(base));

        /* contraste: 5 áreas x 2 modos (detalhes abertos no Completo) */
        let falhasContraste = [];
        for (const modo of ['dia-a-dia', 'completo']) {
          await page.evaluate(m => { const b = document.querySelector('[data-v74-modo="' + m + '"]'); if (b) b.click(); }, modo);
          await page.waitForTimeout(250);
          for (const area of ['hoje', 'produtos', 'videos', 'dinheiro', 'mais']) {
            await page.evaluate(a => { const b = document.querySelector('#v52Nav [data-v74-area="' + a + '"]'); if (b) b.click(); }, area);
            await page.waitForTimeout(220);
            if (modo === 'completo') await page.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; }));
            await page.waitForTimeout(150);
            const f = await page.evaluate(AUDIT);
            falhasContraste.push(...f.map(x => ({ cena: modo + '/' + area, ...x })));
          }
        }
        ok(`${rotulo}: contraste WCAG AA nas 5 áreas x 2 modos (texto/placeholder/disabled)`,
          falhasContraste.length === 0,
          JSON.stringify(falhasContraste.slice(0, 5)));

        /* volta ao Dia a dia, área Vídeos: ranking direto, sem abrir painel */
        await page.evaluate(() => {
          const m = document.querySelector('[data-v74-modo="dia-a-dia"]'); if (m) m.click();
          const b = document.querySelector('#v52Nav [data-v74-area="videos"]'); if (b) b.click();
        });
        await page.waitForTimeout(400);
        const ranking = await page.evaluate(() => {
          const painel = document.querySelector('[data-v78-painel]');
          const cartoes = [...document.querySelectorAll('[data-v78-cartao]')];
          const visiveis = cartoes.filter(c => c.getBoundingClientRect().height > 0 &&
            getComputedStyle(c).display !== 'none' && !c.closest('[hidden]'));
          const texto = document.querySelector('[data-v866-ranking]')?.textContent || '';
          const recentes = [...document.querySelectorAll('[data-v866-recente]')];
          return {
            painelOculto: painel ? painel.hidden : null,
            cartoes: cartoes.length, visiveis: visiveis.length,
            temLink: texto.includes('https://www.tiktok.com/@cintiapeople/video/7679415878013734151'),
            temMetrica: texto.includes('80.500'), temData: texto.includes('01/01/2027'),
            recentesAntes: recentes.length,
            recenteTexto: recentes.map(c => c.textContent).join(' '),
          };
        });
        ok(`${rotulo}: ranking visível direto (painel fechado), 3 salvos compactos com link/números/data; recente antigo já aparece`,
          ranking.painelOculto === true && ranking.cartoes === 3 && ranking.visiveis === 3 &&
          ranking.temLink && ranking.temMetrica && ranking.temData &&
          ranking.recentesAntes === 1 && ranking.recenteTexto.includes('EXEMPLO resultado antigo'),
          JSON.stringify({ ...ranking, recenteTexto: ranking.recenteTexto.slice(0, 80) }));

        /* alvos >=56px no ranking + cabeçalho 1 linha (390) */
        const alvos = await page.evaluate(() => {
          const els = [...document.querySelectorAll('[data-v866-ranking] button, [data-v866-ranking] select, [data-v866-ranking] .v78-link, [data-v866-ranking] summary')]
            .filter(e => e.getBoundingClientRect().height > 0 && !e.closest('[hidden]') && !e.closest('details:not([open])'));
          return els.map(e => ({ t: e.textContent.trim().slice(0, 30), h: Math.round(e.getBoundingClientRect().height) }));
        });
        ok(`${rotulo}: alvos do ranking >= 56px`,
          alvos.length > 0 && alvos.every(a => a.h >= 56), JSON.stringify(alvos.filter(a => a.h < 56)));
        if (vp.width === 390) {
          const cab = await page.evaluate(() => {
            const els = [...document.querySelectorAll('.head *')].filter(e => /Mafê Bolsas/.test(e.textContent || ''));
            const el = els[els.length - 1];
            if (!el) return { achou: false };
            const r = el.getBoundingClientRect();
            return { achou: true, altura: Math.round(r.height), largura: Math.round(r.width),
              overflow: document.documentElement.scrollWidth - innerWidth };
          });
          ok(`${rotulo}: cabeçalho Mafê Bolsas em uma linha, sem overflow`,
            cab.achou && cab.altura <= 34 && cab.overflow <= 2, JSON.stringify(cab));
        }
        await page.evaluate(() => document.querySelector('[data-v866-ranking]')?.scrollIntoView());
        await page.waitForTimeout(250);
        await page.screenshot({ path: path.join(saida, `campeoes-ranking-${tema}-${vp.width}.png`) });

        /* nova pesquisa (mock): modal contraste + recentes atualizados */
        await page.evaluate(() => abrirPesquisaAvancadaWorker());
        await page.waitForTimeout(350);
        let fModal = await page.evaluate(AUDIT);
        const modal1 = await page.evaluate(() => {
          const titulo = document.getElementById('v840Title');
          const cs = getComputedStyle(titulo);
          const opt = document.querySelector('.v840-option');
          const next = document.getElementById('v840Next');
          return { tituloCor: cs.color, optAltura: Math.round(opt.getBoundingClientRect().height),
            nextDesativado: next.disabled };
        });
        await page.screenshot({ path: path.join(saida, `pesquisa-categoria-${tema}-${vp.width}.png`) });
        await page.evaluate(() => document.querySelector('[data-v840-categoria]').click());
        await page.waitForTimeout(200);
        await page.evaluate(() => document.getElementById('v840Next').click());
        await page.waitForTimeout(200);
        fModal.push(...await page.evaluate(AUDIT));
        await page.evaluate(() => document.getElementById('v840Next').click());
        await page.waitForTimeout(200);
        fModal.push(...await page.evaluate(AUDIT));
        await page.evaluate(() => {
          const p = document.querySelector('[data-v840-periodo="30"]'); if (p) p.click();
        });
        await page.waitForTimeout(200);
        await page.evaluate(() => document.getElementById('v840Run').click());
        await page.waitForTimeout(900);
        fModal.push(...await page.evaluate(AUDIT));
        /* edição manual no primeiro card */
        await page.evaluate(() => {
          const b = document.querySelector('[data-v862-abrir]'); if (b) b.click();
        });
        await page.waitForTimeout(250);
        fModal.push(...await page.evaluate(AUDIT));
        await page.evaluate(() => {
          const card = document.querySelector('[data-v862-card="0"]');
          card.querySelector('[data-v862-campo="curtidas"]').value = '12345';
          card.querySelector('[data-v865-campo="modelo"]').value = 'Mini Nuvem';
          card.querySelector('[data-v862-salvar]').click();
        });
        await page.waitForTimeout(400);
        await page.evaluate(() => document.getElementById('v840Save').click());
        await page.waitForTimeout(400);
        ok(`${rotulo}: contraste WCAG AA no modal (categoria/objetivo/período/resultados/form), alvos >=56px`,
          fModal.length === 0 && modal1.optAltura >= 56 && modal1.nextDesativado === true,
          JSON.stringify({ f: fModal.slice(0, 4), modal1, chamadas }));

        await page.evaluate(() => { document.getElementById('v840Overlay').hidden = true; });
        await page.waitForTimeout(300);
        const recentes = await page.evaluate(() => {
          const cards = [...document.querySelectorAll('[data-v866-recente]')];
          return {
            n: cards.length,
            titulos: cards.map(c => (c.querySelector('h4') || {}).textContent || ''),
            texto: cards.map(c => c.textContent).join('\n'),
            ranking: document.querySelectorAll('[data-v78-cartao]').length,
            notaDup: (document.querySelector('[data-v866-recentes]') || {}).textContent || '',
          };
        });
        ok(`${rotulo}: nova pesquisa aparece em Vídeos campeões, recentes primeiro, sem duplicar salvo`,
          recentes.n === 3 && recentes.ranking === 3 &&
          recentes.titulos[0].includes('Tote Aurora') &&
          recentes.titulos[2].includes('resultado antigo') &&
          recentes.texto.includes('Mini Nuvem (manual)') &&
          recentes.texto.includes('12.345') && recentes.texto.includes('(manual)') &&
          recentes.notaDup.includes('já no ranking'),
          JSON.stringify({ n: recentes.n, titulos: recentes.titulos, chamadas }));
        await page.evaluate(() => document.querySelector('[data-v866-recentes]')?.scrollIntoView());
        await page.waitForTimeout(250);
        await page.screenshot({ path: path.join(saida, `campeoes-recentes-${tema}-${vp.width}.png`) });

        /* planilha atualizada CSV/XLSX */
        for (const tipo of ['csv', 'xlsx']) {
          const espera = page.waitForEvent('download');
          await page.evaluate(t => document.querySelector(`[data-v863-baixar-${t}]`).click(), tipo);
          const download = await espera;
          const destino = path.join(saida, `planilha-atualizada-${tema}-${vp.width}.${tipo}`);
          await download.saveAs(destino);
          const conteudo = fs.readFileSync(destino);
          const txt = tipo === 'csv' ? conteudo.toString('utf8') : '';
          const linhas = txt.split(/\r?\n/).filter(l => l.includes('tiktok.com'));
          ok(`${rotulo}: planilha ${tipo.toUpperCase()} atualizada (recentes+salvos, manual/modelo/data/origem)`,
            download.suggestedFilename() === `videos-campeoes-atualizada.${tipo}` &&
            (tipo === 'xlsx' ? conteudo.slice(0, 2).toString() === 'PK' && conteudo.length > 200
              : linhas.length === 8 &&
                txt.indexOf('/video/901') < txt.indexOf('7679415878013734151') &&
                txt.includes('Mini Nuvem') && txt.includes('manual: curtidas') &&
                txt.includes('objetivo_pesquisa') && txt.includes('01/01/2027')),
            tipo === 'csv' ? `linhas=${linhas.length}` : String(conteudo.length));
        }

        const fim = await page.evaluate(() => ({
          overflow: document.documentElement.scrollWidth - innerWidth,
        }));
        ok(`${rotulo}: overflow zero e zero erros de console`,
          fim.overflow <= 2 && erros.length === 0, erros.join(' | '));
        await ctx.close();
      }
    }

    /* exclusão preservada: salvo excluído não volta nem como recente */
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark', isMobile: true, hasTouch: true });
      const page = await ctx.newPage(); const erros = [];
      page.on('pageerror', e => erros.push(e.message));
      await page.addInitScript(() => {
        const link = 'https://www.tiktok.com/@cintiapeople/video/7679415878013734151';
        localStorage.setItem('mafe_v863_videos_salvos_excluidos',
          JSON.stringify([{ id: link, link, excluidoEm: '2027-01-01T12:00:00.000Z' }]));
        localStorage.setItem('mafe_v84_pesquisas_worker', JSON.stringify([{
          id: 'pesq-exemplo', criadoEm: '2027-01-01T13:00:00.000Z',
          categoria: 'Bolsas femininas grandes', objetivo: 'vendas', periodo: 30,
          resultados: [{ posicao: 1, titulo: 'EXEMPLO excluído não volta', link,
            criador: '@cintiapeople', fonte: 'Serper.dev /videos',
            metricas: { curtidas: 1 } }],
        }]));
      });
      await page.goto(pathToFileURL(indexPath).href, { waitUntil: 'load', timeout: 60000 });
      await page.waitForTimeout(1100);
      await page.evaluate(() => { const b = document.querySelector('#v52Nav [data-v74-area="videos"]'); if (b) b.click(); });
      await page.waitForTimeout(400);
      const dados = await page.evaluate(() => ({
        ranking: document.querySelectorAll('[data-v78-cartao]').length,
        recentes: document.querySelectorAll('[data-v866-recente]').length,
        texto: document.querySelector('[data-v866-ranking]')?.textContent || '',
      }));
      ok('exclusão preservada: salvo excluído fora do ranking e dos recentes',
        dados.ranking === 3 && dados.recentes === 0 &&
        !dados.texto.includes('EXEMPLO excluído não volta') && erros.length === 0,
        JSON.stringify({ ranking: dados.ranking, recentes: dados.recentes, erros }));
      await ctx.close();
    }
  } finally { await browser.close(); }
  console.log(falhas ? `\n${falhas}/${total} falha(s) na v8.7.5.` : `\nTodos os ${total} testes da v8.7.5 aprovados.`);
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
