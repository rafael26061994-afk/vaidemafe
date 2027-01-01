#!/usr/bin/env node
/* v8.6.7 link completo visível/copiável nos resultados do Worker. Mock EXEMPLO só no teste. */
'use strict';
const fs=require('fs'),path=require('path');const{pathToFileURL}=require('url');const{chromium}=require('playwright-core');
const raiz=path.resolve(__dirname,'..','..'),indexPath=path.join(raiz,'index.html'),saida=path.join(__dirname,'saida','v851');fs.mkdirSync(saida,{recursive:true});
const ENDPOINT='https://radar-mafe-search.rafael-26061994.workers.dev';
const LINK='https://www.tiktok.com/@exemplo/video/1234567890123456789?origem=exemplo';
let falhas=0,total=0;function ok(n,c,d){total++;console.log(`${c?'✅':'❌'} ${n}${d?' — '+d:''}`);if(!c)falhas++}
(async()=>{
 const browser=await chromium.launch();try{
 for(const vp of[{width:390,height:844,isMobile:true,hasTouch:true},{width:1280,height:900}]){
  const ctx=await browser.newContext({viewport:vp,isMobile:!!vp.isMobile,hasTouch:!!vp.hasTouch,permissions:['clipboard-read','clipboard-write']});const page=await ctx.newPage();const erros=[];
  page.on('pageerror',e=>erros.push(e.message));page.on('console',m=>{if(m.type()==='error')erros.push(m.text())});
  await page.route(ENDPOINT,route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({avisoTransparencia:'EXEMPLO aviso Serper.',resultados:[{posicao:1,titulo:'EXEMPLO Bolsa pública',trecho:'EXEMPLO trecho',dataDetectada:'2026-12-31',link:LINK,fonte:'Serper.dev (busca pública do Google)',origemMetricas:'não informado pela Serper.dev',metricas:{visualizacoes:null,curtidas:null,salvamentos:null,compartilhamentos:null,comentarios:null,vendas:null}}]})}));
  await page.goto(pathToFileURL(indexPath).href,{waitUntil:'load',timeout:60000});await page.waitForTimeout(900);
  const base=await page.evaluate(()=>({versao:RadarV5.APP_VERSION,formato:RadarV5.BACKUP_FORMAT,overflow:document.documentElement.scrollWidth-innerWidth}));
  ok(`${vp.width}px: v8.6.7 backup 9 sem overflow`,base.versao==='8.6.7'&&base.formato===9&&base.overflow<=2,JSON.stringify(base));
  await page.evaluate(()=>abrirPesquisaAvancadaWorker());
  await page.click('[data-v840-categoria="Bolsas femininas grandes"]');await page.click('#v840Next');await page.click('#v840Next');
  await page.click('[data-v840-periodo="7"]');await page.click('#v840Run');await page.waitForTimeout(500);
  const info=await page.evaluate(()=>{const card=document.querySelector('.v840-card'),h=card.querySelector('h3'),url=card.querySelector('.v840-url'),copy=card.querySelector('.v840-copy'),open=card.querySelector('.v840-link');return{textoUrl:url&&url.textContent,hrefUrl:url&&url.href,targetUrl:url&&url.target,abaixoTitulo:!!(h&&url&&h.compareDocumentPosition(url)&Node.DOCUMENT_POSITION_FOLLOWING),copyTexto:copy&&copy.textContent,openTexto:open&&open.textContent,openHref:open&&open.href,openTarget:open&&open.target,alturas:[url,copy,open].map(e=>e?e.getBoundingClientRect().height:0),overflow:document.documentElement.scrollWidth-innerWidth}});
  ok(`${vp.width}px: link completo visível abaixo do título e tocável`,info.textoUrl===LINK&&info.hrefUrl===LINK&&info.targetUrl==='_blank'&&info.abaixoTitulo,JSON.stringify(info));
  ok(`${vp.width}px: botão Abrir Anúncio Original mantido`,info.openTexto==='Abrir Anúncio Original'&&info.openHref===LINK&&info.openTarget==='_blank');
  ok(`${vp.width}px: link/copiar/abrir >=56px sem overflow`,info.alturas.every(h=>h>=55)&&info.overflow<=2,info.alturas.join(','));
  await page.click('.v840-copy');await page.waitForTimeout(300);
  const copiado=await page.evaluate(async()=>({clip:await navigator.clipboard.readText().catch(()=>''),botao:document.querySelector('.v840-copy').textContent}));
  ok(`${vp.width}px: copiar link funciona com confirmação`,copiado.clip===LINK&&copiado.botao.includes('Link copiado'),JSON.stringify(copiado));
  await page.screenshot({path:path.join(saida,`link-visivel-${vp.width}.png`)});
  ok(`${vp.width}px: zero erros console`,erros.length===0,erros.join(' | '));
  await ctx.close();
 }}finally{await browser.close()}
 console.log(falhas?`\n${falhas} falha(s) na v8.6.7.`:'\nTodos os testes da v8.6.7 aprovados.');process.exit(falhas?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
