#!/usr/bin/env node
/* v8.7.5 Worker Serper.dev + cards. Mocks EXEMPLO só no teste. */
'use strict';
const fs=require('fs'),path=require('path');const{pathToFileURL}=require('url');const{chromium}=require('playwright-core');
const raiz=path.resolve(__dirname,'..','..'),indexPath=path.join(raiz,'index.html'),saida=path.join(__dirname,'saida','v850');fs.mkdirSync(saida,{recursive:true});
const ENDPOINT='https://radar-mafe-search.rafael-26061994.workers.dev';
let falhas=0,total=0;function ok(n,c,d){total++;console.log(`${c?'✅':'❌'} ${n}${d?' — '+d:''}`);if(!c)falhas++}
(async()=>{
 // Worker unitário com fetch Serper mockado
 const worker=(await import(pathToFileURL(path.join(raiz,'cloudflare','worker.js')).href)).default;
 let chamada=null,chamadas=[];
 const fetchOriginal=global.fetch;
 global.fetch=async(url,opts)=>{chamada={url,opts,body:JSON.parse(opts.body)};chamadas.push(chamada);return new Response(JSON.stringify({videos:[{title:'EXEMPLO vídeo público',link:'https://www.tiktok.com/@exemplo/video/1',snippet:'EXEMPLO trecho',channel:'@exemplo',date:'2026-12-31',duration:'0:15'}]}),{status:200,headers:{'Content-Type':'application/json'}})};
 let resp=await worker.fetch(new Request(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://rafael26061994-afk.github.io'},body:JSON.stringify({categoria:'Bolsas femininas grandes',plataforma:'TikTok Shop',customUrl:'',periodo:30})}),{SERPER_API_KEY:'EXEMPLO-NAO-REAL'});
 let dados=await resp.json();
 ok('Worker: TikTok Shop faz 3 consultas Serper com X-API-KEY do segredo e gl/hl Brasil',chamadas.length===3&&chamadas[0].url==='https://google.serper.dev/videos'&&chamadas.every(c=>c.opts.headers['X-API-KEY']==='EXEMPLO-NAO-REAL'&&c.body.gl==='br'&&c.body.hl==='pt-br'&&c.body.num===10&&c.body.q.includes('site:tiktok.com')&&c.body.tbs.startsWith('cdr:1')),JSON.stringify(chamadas.map(c=>c.body)));
 ok('Worker: normaliza sem inventar métricas/vendas',resp.status===200&&dados.resultados.length===1&&dados.resultados[0].metricas.visualizacoes===null&&dados.resultados[0].metricas.vendas===null&&dados.avisoTransparencia.includes('não é ranking oficial de vendas')&&resp.headers.get('Access-Control-Allow-Origin')==='https://rafael26061994-afk.github.io');
 resp=await worker.fetch(new Request(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://rafael26061994-afk.github.io'},body:JSON.stringify({categoria:'Bolsas femininas grandes',plataforma:'TikTok Shop',customUrl:'',periodo:30})}),{});
 dados=await resp.json();ok('Worker: sem segredo erro claro sem resultados',resp.status===500&&dados.erro.includes('SERPER_API_KEY')&&dados.resultados.length===0);
 global.fetch=fetchOriginal;

 const browser=await chromium.launch();try{
 for(const vp of[{width:390,height:844,isMobile:true,hasTouch:true},{width:1280,height:900}]){
  const ctx=await browser.newContext({viewport:vp,isMobile:!!vp.isMobile,hasTouch:!!vp.hasTouch});const page=await ctx.newPage();const erros=[];
  page.on('pageerror',e=>erros.push(e.message));page.on('console',m=>{if(m.type()==='error')erros.push(m.text())});
  await page.route(ENDPOINT,route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({avisoTransparencia:'EXEMPLO aviso Serper: ordem da busca, não ranking de vendas.',resultados:[{posicao:1,titulo:'EXEMPLO Bolsa pública',trecho:'EXEMPLO trecho',dataDetectada:'2026-12-31',link:'https://example.com/video',criador:'@exemplo',duracao:'0:15',fonte:'Serper.dev (busca pública do Google)',origemMetricas:'não informado pela Serper.dev',metricas:{visualizacoes:null,curtidas:123,salvamentos:null,compartilhamentos:null,comentarios:null,vendas:null}}]})}));
  await page.goto(pathToFileURL(indexPath).href,{waitUntil:'load',timeout:60000});await page.waitForTimeout(900);
  const base=await page.evaluate(()=>({versao:RadarV5.APP_VERSION,formato:RadarV5.BACKUP_FORMAT,overflow:document.documentElement.scrollWidth-innerWidth}));
  ok(`${vp.width}px: v8.7.5 backup 9 sem overflow`,base.versao==='8.7.5'&&base.formato===9&&base.overflow<=2,JSON.stringify(base));
  await page.evaluate(()=>abrirPesquisaAvancadaWorker());
  await page.click('[data-v840-categoria="Bolsas femininas grandes"]');await page.click('#v840Next');await page.click('#v840Next');
  await page.click('[data-v840-periodo="30"]');await page.click('#v840Run');await page.waitForTimeout(500);
  const res=await page.textContent('#v840Results');
  ok(`${vp.width}px: card com origem, métrica retornada e ausentes não informados`,res.includes('#1 para')&&res.includes('Origem: Serper.dev')&&res.includes('Curtidas: 123')&&res.includes('Visualizações: não informado')&&res.includes('Vendas estimadas: não informado')&&res.includes('Adicionar métricas')&&res.includes('Preço: não informado')&&res.includes('não ranking de vendas'));
  const alturas=await page.evaluate(()=>[...document.querySelectorAll('.v840-modal button,.v840-modal input,.v840-link')].filter(e=>e.offsetParent!==null).map(e=>e.getBoundingClientRect().height));
  ok(`${vp.width}px: alvos >=56px`,alturas.length>0&&alturas.every(h=>h>=55),alturas.join(','));
  await page.screenshot({path:path.join(saida,`worker-serper-${vp.width}.png`)});
  await page.click('#v840Save');await page.waitForTimeout(200);
  const salvo=await page.evaluate(()=>JSON.parse(localStorage.getItem('mafe_v84_pesquisas_worker')||'[]'));
  ok(`${vp.width}px: salva card/métricas/origem na memória`,salvo.length===1&&salvo[0].resultados[0].metricas.curtidas===123&&salvo[0].resultados[0].metricas.vendas===null&&salvo[0].origem.includes('Serper.dev'));
  ok(`${vp.width}px: zero erros console`,erros.length===0,erros.join(' | '));
  await ctx.close();
 }}finally{await browser.close()}
 console.log(falhas?`\n${falhas} falha(s) na v8.7.5.`:'\nTodos os testes da v8.7.5 aprovados.');process.exit(falhas?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
