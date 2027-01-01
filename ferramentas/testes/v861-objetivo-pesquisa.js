#!/usr/bin/env node
/* v8.7.5 objetivo da pesquisa. Mocks EXEMPLO só no teste. */
'use strict';
const fs=require('fs'),path=require('path');
const {pathToFileURL}=require('url');
const {chromium}=require('playwright-core');
const raiz=path.resolve(__dirname,'..','..');
const indexPath=process.argv[2]?path.resolve(process.argv[2]):path.join(raiz,'index.html');
const saida=process.argv[3]?path.resolve(process.argv[3]):path.join(__dirname,'saida','v861');
fs.mkdirSync(saida,{recursive:true});
const ENDPOINT='https://radar-mafe-search.rafael-26061994.workers.dev';
let falhas=0,total=0;
function ok(n,c,d){total++;console.log(`${c?'✅':'❌'} ${n}${d?' — '+d:''}`);if(!c)falhas++}
function respostaJson(corpo){return new Response(JSON.stringify(corpo),{status:200,headers:{'Content-Type':'application/json'}})}
(async()=>{
 const html=fs.readFileSync(indexPath,'utf8');
 ok('v8.7.5 seletor com 7 objetivos e aviso sinal',/v8\.7\.5/.test(html)&&html.includes('Vendas (conversão por sinais)')&&html.includes('Melhores vídeos no geral')&&html.includes('Sinal não é venda confirmada'));
 const worker=(await import(pathToFileURL(path.join(raiz,'cloudflare','worker.js')).href)).default;
 const fetchOriginal=global.fetch; const chamadas=[];
 global.fetch=async(url,opts)=>{
  const body=JSON.parse(opts.body); chamadas.push({url,body});
  if(url.endsWith('/videos'))return respostaJson({videos:[
   {title:'EXEMPLO vídeo comum',link:'https://www.tiktok.com/@exemplo/video/1',snippet:'bolsa grande'},
   {title:'EXEMPLO achadinhos TikTok Shop',link:'https://www.tiktok.com/@exemplo/video/2',snippet:'compre pelo carrinho, preço e promoção, review'},
  ]});
  return respostaJson({organic:[{title:'EXEMPLO anúncio',link:'https://www.tiktok.com/@exemplo/video/3',snippet:'bolsa'}]});
 };
 let resp=await worker.fetch(new Request(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://rafael26061994-afk.github.io'},body:JSON.stringify({categoria:'Bolsas femininas grandes',plataforma:'TikTok Shop',customUrl:'',periodo:7,objetivo:'vendas'})}),{SERPER_API_KEY:'EXEMPLO-NAO-REAL'});
 let dados=await resp.json();
 ok('Worker vendas: termos ajustados e sinais ordenam sem inventar venda',resp.status===200&&chamadas.length===3&&chamadas.every(c=>c.body.q.includes('comprar carrinho preço promoção oferta loja'))&&dados.objetivo==='vendas'&&dados.resultados[0].link.endsWith('/2')&&dados.resultados[0].sinaisObjetivo.length>=3&&dados.resultados[0].metricas.vendas===null&&dados.ordenacaoDescricao.includes('Sinal não é venda'),JSON.stringify(dados.resultados.map(r=>[r.posicao,r.posicaoBusca,r.sinaisObjetivo])));
 chamadas.length=0;
 global.fetch=async(url,opts)=>{chamadas.push({url,body:JSON.parse(opts.body)}); if(url.endsWith('/videos'))return respostaJson({videos:[
  {title:'EXEMPLO menos salvamentos',link:'https://www.tiktok.com/@exemplo/video/10',saves:5},
  {title:'EXEMPLO mais salvamentos',link:'https://www.tiktok.com/@exemplo/video/11',saves:50},
  {title:'EXEMPLO sem métrica',link:'https://www.tiktok.com/@exemplo/video/12'},
 ]}); return respostaJson({organic:[]});};
 resp=await worker.fetch(new Request(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://rafael26061994-afk.github.io'},body:JSON.stringify({categoria:'Bolsas femininas grandes',plataforma:'TikTok Shop',customUrl:'',periodo:7,objetivo:'salvamentos'})}),{SERPER_API_KEY:'EXEMPLO-NAO-REAL'});
 dados=await resp.json(); global.fetch=fetchOriginal;
 ok('Worker salvamentos: ordena métrica retornada, ausente depois não informado',chamadas.every(c=>c.body.q.includes('salvar dica organização'))&&dados.resultados[0].metricas.salvamentos===50&&dados.resultados[1].metricas.salvamentos===5&&dados.resultados[2].metricas.salvamentos===null&&dados.ordenacaoDescricao.includes('nunca zero'));
 resp=await worker.fetch(new Request(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://rafael26061994-afk.github.io'},body:JSON.stringify({categoria:'Bolsas femininas grandes',plataforma:'TikTok Shop',periodo:7,objetivo:'inventado'})}),{SERPER_API_KEY:'EXEMPLO'});
 ok('Worker objetivo inválido recusado',resp.status===400);

 const browser=await chromium.launch();
 try{
  for(const vp of [{width:390,height:844,isMobile:true,hasTouch:true},{width:1280,height:900}]){
   const ctx=await browser.newContext({viewport:vp,isMobile:!!vp.isMobile,hasTouch:!!vp.hasTouch});
   const page=await ctx.newPage(); const erros=[]; let payload=null,chamadasRadar=0;
   page.on('pageerror',e=>erros.push(e.message)); page.on('console',m=>{if(m.type()==='error')erros.push(m.text())});
   await page.route(ENDPOINT,route=>{chamadasRadar++;payload=JSON.parse(route.request().postData());return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({avisoTransparencia:'EXEMPLO aviso objetivo.',ordenacaoDescricao:'EXEMPLO ordenação declarada; sinal não é venda confirmada.',resultados:[{posicao:1,posicaoBusca:2,titulo:'EXEMPLO resultado objetivo',trecho:'carrinho e promoção',dataDetectada:'2026-12-31',link:'https://www.tiktok.com/@exemplo/video/123',criador:'@exemplo',duracao:'0:30',sinaisObjetivo:['chamada/loja no texto público'],fonte:'Serper.dev /videos',origemMetricas:'não informado pela Serper.dev',metricas:{visualizacoes:null,curtidas:null,salvamentos:null,compartilhamentos:null,comentarios:null,vendas:null}}]})})});
   await page.goto(pathToFileURL(indexPath).href,{waitUntil:'load',timeout:60000}); await page.waitForTimeout(900);
   const base=await page.evaluate(()=>({versao:RadarV5.APP_VERSION,formato:RadarV5.BACKUP_FORMAT,overflow:document.documentElement.scrollWidth-innerWidth}));
   ok(`${vp.width}px: v8.7.5 backup 9 sem overflow`,base.versao==='8.7.5'&&base.formato===9&&base.overflow<=2,JSON.stringify(base));
   await page.evaluate(()=>abrirPesquisaAvancadaWorker()); await page.waitForTimeout(150);
   await page.click('[data-v840-categoria="Bolsas femininas grandes"]'); await page.click('#v840Next');
   const objetivos=await page.evaluate(()=>[...document.querySelectorAll('[data-v840-objetivo]')].map(e=>({valor:e.dataset.v840Objetivo,texto:e.textContent,altura:e.getBoundingClientRect().height,checked:e.getAttribute('aria-checked')})));
   ok(`${vp.width}px: 7 objetivos >=56px, todos primeiro e vendas padrão`,objetivos.length===7&&objetivos.every(x=>x.altura>=55)&&objetivos[0].valor==='todos'&&objetivos[0].texto.includes('Todos os objetivos')&&objetivos[1].valor==='vendas'&&objetivos[1].checked==='true'&&objetivos[6].valor==='melhores',JSON.stringify(objetivos));
   await page.click('[data-v840-objetivo="salvamentos"]'); await page.click('#v840Next'); await page.click('[data-v840-periodo="7"]'); await page.click('#v840Run'); await page.waitForTimeout(450);
   let info=await page.evaluate(()=>({texto:document.getElementById('v840Results').textContent,cache:JSON.parse(localStorage.getItem('mafe_v86_cache_pesquisa_worker')||'{}')}));
   ok(`${vp.width}px: payload/cache/resultado com objetivo`,payload.objetivo==='salvamentos'&&Object.keys(info.cache).some(k=>k.includes('|salvamentos|'))&&info.texto.includes('Objetivo:')&&info.texto.includes('Salvamentos')&&info.texto.includes('Sinais de venda'),JSON.stringify({payload,cache:Object.keys(info.cache),texto:info.texto}));
   await page.screenshot({path:path.join(saida,`objetivo-${vp.width}.png`)});
   // mesmo objetivo usa cache; trocar objetivo chama de novo
   await page.evaluate(()=>abrirPesquisaAvancadaWorker());await page.waitForTimeout(100);
   await page.click('[data-v840-categoria="Bolsas femininas grandes"]');await page.click('#v840Next');await page.click('[data-v840-objetivo="salvamentos"]');await page.click('#v840Next');await page.click('[data-v840-periodo="7"]');await page.click('#v840Run');await page.waitForTimeout(300);
   ok(`${vp.width}px: cache separa objetivo e reaproveita mesmo`,chamadasRadar===1,`chamadas=${chamadasRadar}`);
   await page.click('#v840Back');await page.click('[data-v840-objetivo="curtidas"]');await page.click('#v840Next');await page.click('#v840Run');await page.waitForTimeout(450);
   ok(`${vp.width}px: trocar objetivo não usa cache antigo`,chamadasRadar===2&&payload.objetivo==='curtidas',`chamadas=${chamadasRadar}`);
   await page.click('#v840Save');await page.waitForTimeout(200);
   info=await page.evaluate(()=>({hist:JSON.parse(localStorage.getItem('mafe_v84_pesquisas_worker')||'[]'),overflow:document.documentElement.scrollWidth-innerWidth}));
   ok(`${vp.width}px: histórico salva objetivo sem overflow`,info.hist.at(-1).objetivo==='curtidas'&&info.hist.at(-1).objetivoRotulo.includes('Curtidas')&&info.overflow<=2);
   ok(`${vp.width}px: zero erros console`,erros.length===0,erros.join(' | '));
   await ctx.close();
  }
 }finally{await browser.close()}
 console.log(falhas?`\n${falhas} falha(s) na v8.7.5.`:'\nTodos os testes da v8.7.5 aprovados.');
 process.exit(falhas?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
