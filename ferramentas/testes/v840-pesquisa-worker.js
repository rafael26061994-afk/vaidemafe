#!/usr/bin/env node
/* v8.4.0 Pesquisa avançada via Worker. Resposta EXEMPLO só interceptada no teste. */
'use strict';const fs=require('fs'),path=require('path');const{pathToFileURL}=require('url');const{chromium}=require('playwright-core');
const raiz=path.resolve(__dirname,'..','..'),indexPath=path.join(raiz,'index.html'),saida=path.join(__dirname,'saida','v840');fs.mkdirSync(saida,{recursive:true});
let falhas=0,total=0;function ok(n,c,d){total++;console.log(`${c?'✅':'❌'} ${n}${d?' — '+d:''}`);if(!c)falhas++}
(async()=>{const browser=await chromium.launch();try{
 for(const vp of[{width:390,height:844,isMobile:true,hasTouch:true},{width:1280,height:900}]){
  const ctx=await browser.newContext({viewport:vp,isMobile:!!vp.isMobile,hasTouch:!!vp.hasTouch});const page=await ctx.newPage();const erros=[];let payload=null;
  page.on('pageerror',e=>erros.push(e.message));page.on('console',m=>{if(m.type()==='error')erros.push(m.text())});
  await page.route('https://worker.exemplo.test/pesquisa',async route=>{payload=JSON.parse(route.request().postData()||'{}');await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({resultados:[{posicao:1,titulo:'EXEMPLO resultado do Worker',descricao:'EXEMPLO trecho retornado',data:'2026-12-31',url:'https://example.com/produto'}]})})});
  await page.goto(pathToFileURL(indexPath).href,{waitUntil:'load',timeout:60000});await page.waitForTimeout(900);
  const base=await page.evaluate(()=>({versao:window.RadarV5&&RadarV5.APP_VERSION,formato:window.RadarV5&&RadarV5.BACKUP_FORMAT,topo:!!document.getElementById('v840BtnTopo'),planejar:!!document.getElementById('v840BtnPlanejar'),overflow:document.documentElement.scrollWidth-innerWidth}));
  ok(`${vp.width}px: v8.4.0, botões topo/Planejar, backup 9, sem overflow`,base.versao==='8.4.0'&&base.formato===9&&base.topo&&base.planejar&&base.overflow<=2,JSON.stringify(base));
  await page.evaluate(()=>abrirPesquisaAvancadaWorker());await page.waitForTimeout(200);
  ok(`${vp.width}px: endpoint vazio por padrão e recolhível`,await page.evaluate(()=>document.getElementById('v840Endpoint').value===''&&!document.getElementById('v840EndpointBox').open));
  await page.click('[data-v840-categoria="Bolsas femininas grandes"]');await page.click('#v840Next');
  await page.click('[data-v840-plataforma="Outro site/plataforma"]');
  ok(`${vp.width}px: Outro exige URL`,await page.evaluate(()=>document.getElementById('v840Next').disabled&&!!document.getElementById('v840CustomUrl')));
  await page.fill('#v840CustomUrl','https://loja.exemplo.test/bolsas');await page.click('#v840Next');
  await page.click('[data-v840-periodo="30"]');await page.click('#v840Run');await page.waitForTimeout(250);
  ok(`${vp.width}px: sem endpoint avisa e não inventa`,/não configurado/.test(await page.textContent('#v840Status'))&&!(await page.textContent('#v840Results')).includes('EXEMPLO'));
  await page.evaluate(()=>{document.getElementById('v840EndpointBox').open=true});await page.fill('#v840Endpoint','https://worker.exemplo.test/pesquisa');await page.click('#v840Run');await page.waitForTimeout(500);
  const res=await page.textContent('#v840Results');
  ok(`${vp.width}px: POST correto e tabela real do Worker`,payload&&payload.categoria==='Bolsas femininas grandes'&&payload.plataforma==='Outro site/plataforma'&&payload.customUrl==='https://loja.exemplo.test/bolsas'&&payload.periodo===30&&res.includes('EXEMPLO resultado do Worker')&&res.includes('Abrir Link Original'),JSON.stringify(payload));
  const alturas=await page.evaluate(()=>[...document.querySelectorAll('.v840-modal button,.v840-modal input,.v840-modal summary,.v840-link')].filter(e=>e.offsetParent!==null).map(e=>e.getBoundingClientRect().height));
  ok(`${vp.width}px: alvos do modal >=56px`,alturas.length>0&&alturas.every(h=>h>=55),alturas.join(','));
  await page.screenshot({path:path.join(saida,`pesquisa-worker-${vp.width}.png`)});
  await page.click('#v840Save');await page.waitForTimeout(200);
  const salvo=await page.evaluate(()=>({hist:JSON.parse(localStorage.getItem('mafe_v84_pesquisas_worker')||'[]'),endpoint:localStorage.getItem('mafe_v84_worker_endpoint')}));
  ok(`${vp.width}px: salva memória e endpoint`,salvo.hist.length===1&&salvo.hist[0].resultados.length===1&&salvo.endpoint==='https://worker.exemplo.test/pesquisa');
  ok(`${vp.width}px: zero erros de console`,erros.length===0,erros.join(' | '));
  await ctx.close();
 }
}finally{await browser.close()}
console.log(falhas?`\n${falhas} falha(s) na v8.4.0.`:'\nTodos os testes da v8.4.0 aprovados.');process.exit(falhas?1:0)})().catch(e=>{console.error(e);process.exit(1)});
