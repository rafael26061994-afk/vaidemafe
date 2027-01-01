#!/usr/bin/env node
/* v8.6.7 Pesquisa avançada endpoint fixo. Respostas EXEMPLO só interceptadas no teste (mock), nunca no sistema. */
'use strict';const fs=require('fs'),path=require('path');const{pathToFileURL}=require('url');const{chromium}=require('playwright-core');
const raiz=path.resolve(__dirname,'..','..'),indexPath=path.join(raiz,'index.html'),saida=path.join(__dirname,'saida','v841');fs.mkdirSync(saida,{recursive:true});
const ENDPOINT='https://radar-mafe-search.rafael-26061994.workers.dev';
let falhas=0,total=0;function ok(n,c,d){total++;console.log(`${c?'✅':'❌'} ${n}${d?' — '+d:''}`);if(!c)falhas++}
(async()=>{const browser=await chromium.launch();try{
 for(const vp of[{width:390,height:844,isMobile:true,hasTouch:true},{width:1280,height:900}]){
  const ctx=await browser.newContext({viewport:vp,isMobile:!!vp.isMobile,hasTouch:!!vp.hasTouch});const page=await ctx.newPage();const erros=[];let payload=null,headers=null,modo='ok',liberar=null;
  page.on('pageerror',e=>erros.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('status of 502'))erros.push(m.text())});
  await page.route(ENDPOINT,async route=>{payload=JSON.parse(route.request().postData()||'{}');headers=route.request().headers();
    if(modo==='loading')await new Promise(r=>liberar=r);
    if(modo==='erro')return route.fulfill({status:502,contentType:'application/json',body:JSON.stringify({erro:'EXEMPLO falha do servidor'})});
    if(modo==='vazio')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({avisoTransparencia:'EXEMPLO aviso de transparência',resultados:[]})});
    return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({avisoTransparencia:'EXEMPLO aviso de transparência',resultados:[{posicao:1,titulo:'EXEMPLO Bolsa retornada',trecho:'EXEMPLO gatilho retornado',dataDetectada:'2026-12-31',link:'https://example.com/anuncio'}]})});});
  await page.goto(pathToFileURL(indexPath).href,{waitUntil:'load',timeout:60000});await page.waitForTimeout(900);
  const base=await page.evaluate(()=>({versao:window.RadarV5&&RadarV5.APP_VERSION,formato:window.RadarV5&&RadarV5.BACKUP_FORMAT,topo:!!document.getElementById('v840BtnTopo'),planejar:!!document.getElementById('v840BtnPlanejar'),campoEndpoint:!!document.getElementById('v840Endpoint'),overflow:document.documentElement.scrollWidth-innerWidth}));
  ok(`${vp.width}px: v8.6.7, botões topo/Planejar, sem campo endpoint, backup 9, sem overflow`,base.versao==='8.6.7'&&base.formato===9&&base.topo&&base.planejar&&!base.campoEndpoint&&base.overflow<=2,JSON.stringify(base));
  await page.evaluate(()=>abrirPesquisaAvancadaWorker());await page.waitForTimeout(200);
  const modal=await page.evaluate(()=>{const m=document.querySelector('.v840-modal');return{texto:m.textContent,opcoes:m.querySelectorAll('[data-v840-plataforma]').length,url:!!m.querySelector('#v840CustomUrl')}});
  ok(`${vp.width}px: modal só TikTok Shop, sem Shopee/Mercado Livre/Amazon/Outro`,modal.opcoes===0&&!modal.url&&!/Shopee|Mercado Livre|Amazon/.test(modal.texto)&&modal.texto.includes('Plataforma fixa: TikTok Shop'));
  await page.click('[data-v840-categoria="Bolsas femininas grandes"]');await page.click('#v840Next');await page.click('#v840Next');
  await page.click('[data-v840-periodo="30"]');
  modo='loading';const clique=page.click('#v840Run');await page.waitForTimeout(400);
  ok(`${vp.width}px: loading exato`,(await page.textContent('#v840Status')).includes('Buscando modelos mais vendidos em tempo real...'));
  liberar();await clique;await page.waitForTimeout(400);modo='ok';
  const res=await page.textContent('#v840Results');
  const link=await page.evaluate(()=>{const a=document.querySelector('#v840Results a.v840-link');return a?{href:a.href,target:a.target,texto:a.textContent}:null});
  ok(`${vp.width}px: POST endpoint fixo JSON exato`,payload&&Object.keys(payload).join(',')==='categoria,plataforma,customUrl,periodo,objetivo'&&payload.categoria==='Bolsas femininas grandes'&&payload.plataforma==='TikTok Shop'&&payload.customUrl===''&&payload.periodo===30&&payload.objetivo==='vendas'&&headers['content-type'].includes('application/json'),JSON.stringify(payload));
  ok(`${vp.width}px: aviso no topo, #1, título, trecho, data e Abrir Anúncio Original _blank`,res.indexOf('EXEMPLO aviso')<res.indexOf('EXEMPLO Bolsa')&&res.includes('#1')&&res.includes('EXEMPLO gatilho')&&res.includes('2026-12-31')&&link&&link.texto==='Abrir Anúncio Original'&&link.target==='_blank'&&link.href==='https://example.com/anuncio',JSON.stringify(link));
  const alturas=await page.evaluate(()=>[...document.querySelectorAll('.v840-modal button,.v840-modal input,.v840-link')].filter(e=>e.offsetParent!==null).map(e=>e.getBoundingClientRect().height));
  ok(`${vp.width}px: alvos do modal >=56px`,alturas.length>0&&alturas.every(h=>h>=55),alturas.join(','));
  await page.screenshot({path:path.join(saida,`pesquisa-worker-fixo-${vp.width}.png`)});
  ok(`${vp.width}px: botão salvar com 💾`,(await page.textContent('#v840Save')).includes('💾 Salvar na Memória do Radar'));
  await page.click('#v840Save');await page.waitForTimeout(200);
  const salvo=await page.evaluate(()=>JSON.parse(localStorage.getItem('mafe_v84_pesquisas_worker')||'[]'));
  ok(`${vp.width}px: salva memória localStorage com aviso`,salvo.length===1&&salvo[0].resultados[0].link==='https://example.com/anuncio'&&salvo[0].avisoTransparencia.includes('EXEMPLO aviso'));
  modo='vazio';await page.click('#v840Force');await page.waitForTimeout(400);
  ok(`${vp.width}px: vazio sem inventar`,(await page.textContent('#v840Results')).includes('Nenhum anúncio público foi encontrado para esta combinação exata'));
  modo='erro';await page.click('#v840Force');await page.waitForTimeout(400);
  ok(`${vp.width}px: erro real exibido`,(await page.textContent('#v840Status')).includes('EXEMPLO falha do servidor'));
  ok(`${vp.width}px: zero erros de console`,erros.length===0,erros.join(' | '));
  await ctx.close();
 }
}finally{await browser.close()}
console.log(falhas?`\n${falhas} falha(s) na v8.6.7.`:'\nTodos os testes da v8.6.7 aprovados.');process.exit(falhas?1:0)})().catch(e=>{console.error(e);process.exit(1)});
