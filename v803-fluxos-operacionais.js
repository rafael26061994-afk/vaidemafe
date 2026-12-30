#!/usr/bin/env node
'use strict';
const path=require('path');
const {pathToFileURL}=require('url');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'..','..');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const context=await browser.newContext();
  const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.join(root,'index.html')).href,{waitUntil:'load',timeout:60000});
  const result=await page.evaluate(()=>{
   const V=window.RadarMafe77,UI=window.RadarMafeProPlusUI;
   if(!V||!UI)throw new Error('Os módulos centrais não carregaram.');
   const entity='v803-qa-product',today=V.today(),checks=Object.fromEntries(V.SUPPLIER_CHECKS.map(k=>[k,true]));
   function supplier(name,price){return {entityId:entity,supplierName:name,responsibleRole:'purchasing',verifiedAt:today,validUntil:'2099-12-31',unitPrice:String(price),freightCost:'50',minOrderQuantity:'10',leadDays:'7',quoteSource:'Cotação de teste',quoteDate:today,notes:'fixture',...checks};}
   const a=V.saveSupplier(supplier('Fornecedor A',20)),b=V.saveSupplier(supplier('Fornecedor B',22));
   const firstA=V.supplierRecord(entity,'Fornecedor A'),update=V.saveSupplier(supplier('Fornecedor A',18));
   const records=V.supplierRecords(entity),updatedA=V.supplierRecord(entity,'Fornecedor A');
   if(!a.ok||!b.ok||!update.ok||records.length!==2||!firstA.recordId||updatedA.recordId!==firstA.recordId||updatedA.revision!==2||updatedA.history.length!==1||!V.supplierApproved(entity,'Fornecedor A')||!V.supplierApproved(entity,'Fornecedor B'))throw new Error('Falha no CRUD de múltiplos fornecedores, histórico ou homologação vinculada.');
   const form=document.createElement('form');form.id='v81-content-form';
   const names=['recordId','date','entityId','objective','format','hook','promise','cta','status','views','likes','comments','shares','saves','completionRatePct','averageWatchTimeSec','clicks','orders','revenue','metricPlatform','trafficSource','metricPeriodDays','metricSource','metricCheckedAt'];
   names.forEach(name=>{const input=document.createElement('input');input.name=name;form.appendChild(input)});document.body.appendChild(form);
   function set(name,value){form.elements[name].value=value}
   set('recordId','');set('date',today);set('entityId',entity);set('objective','Venda');set('format','a');set('hook','Gancho de teste');set('promise','Demonstração');set('cta','Ver produto');set('status','planned');
   UI.submit({preventDefault(){}},form);
   let content=JSON.parse(localStorage.getItem(UI.keys.content)||'[]');if(content.length!==1)throw new Error('A pauta inicial não foi gravada.');
   const stableId=content[0].id;UI.loadContent(stableId,form);set('status','published');set('views','1000');set('completionRatePct','40');set('averageWatchTimeSec','5');set('metricPlatform','tiktok');set('trafficSource','organic');set('metricPeriodDays','7');set('metricSource','Analytics de teste');set('metricCheckedAt','2000-01-01');
   UI.submit({preventDefault(){}},form);content=JSON.parse(localStorage.getItem(UI.keys.content)||'[]');if(content[0].revision!==1)throw new Error('Uma coleta anterior à publicação foi aceita.');
   set('metricCheckedAt',today);UI.submit({preventDefault(){}},form);content=JSON.parse(localStorage.getItem(UI.keys.content)||'[]');
   if(content.length!==1||content[0].id!==stableId||content[0].revision!==2||content[0].status!=='published'||content[0].statusHistory.length<2)throw new Error('O conteúdo não avançou no mesmo ID com histórico.');
   const rendered=UI.render(),events=JSON.parse(localStorage.getItem(UI.keys.events)||'[]');
   if(!rendered.includes('Comparador A/B/C/D por coorte')||!rendered.includes('Conclusão ponderada por views')||events.length<5)throw new Error('A coorte ou a trilha operacional não foi atualizada.');
   return {suppliers:records.length,supplierRevision:updatedA.revision,contentId:stableId,contentRevision:content[0].revision,events:events.length};
  });
  if(errors.length)throw new Error('Erros de JavaScript: '+errors.join(' | '));
  console.log('Fluxos v8.0.4 aprovados: '+JSON.stringify(result));
  await context.close();
 }finally{await browser.close()}
})().catch(e=>{console.error(e.stack||e);process.exit(1)});
