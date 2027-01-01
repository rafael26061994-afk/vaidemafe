#!/usr/bin/env node
/* v8.7.5 Etapa 2 — Auditoria Cruzada. Dados fictícios EXEMPLO. */
'use strict';
const fs=require('fs'),path=require('path');
const {pathToFileURL}=require('url');
const {chromium}=require('playwright-core');
const raiz=path.resolve(__dirname,'..','..');
const indexPath=process.argv[2]?path.resolve(process.argv[2]):path.join(raiz,'index.html');
const saida=process.argv[3]?path.resolve(process.argv[3]):path.join(__dirname,'saida','v820');
fs.mkdirSync(saida,{recursive:true});
let falhas=0,total=0;
function ok(n,c,d){total++;console.log(`${c?'✅':'❌'} ${n}${d?' — '+d:''}`);if(!c)falhas++;}
const CAMPEOES=[1,2,3].map(i=>({id:'exemplo-campeao-'+i,
 link:'https://www.tiktok.com/@exemplo'+i+'/video/100000000000000000'+i,
 autor:'@exemplo'+i,categoria:'bolsa',tamanho:'M',
 produto:'EXEMPLO campeã fictícia '+i,exemplo:true,periodoDias:7,coletadoEm:'2026-12-31',
 metricas:{visualizacoes:{valor:10000*i,origem:'exibido no TikTok'},
  curtidas:{valor:100*i,origem:'exibido no TikTok'},
  salvamentos:{valor:50*i,origem:'exibido no TikTok'},
  compartilhamentos:{valor:10*i,origem:'exibido no TikTok'},
  vendasEstimadas:{valor:5*i,origem:'estimado por ferramenta',ferramenta:'Kalodata'}}}));
const ANALISE={id:'exemplo-auditoria-1',titulo:'EXEMPLO meu vídeo fictício',
 objetivo:'vendas',tipoProduto:'bolsa',tamanho:'M',produto:'EXEMPLO bolsa fictícia',
 metricasReais:{visualizacoes:2000,curtidas:90,salvamentos:null,compartilhamentos:4,comentarios:null,vendas:1},
 notas:{gancho:{nota:6,comentario:'EXEMPLO gancho'},ritmoEdicao:{nota:5,comentario:'EXEMPLO ritmo'},
  demonstracao:{nota:8,comentario:'EXEMPLO demonstração'},cta:{nota:4,comentario:'EXEMPLO cta'},
  falaLegenda:{nota:7,comentario:'EXEMPLO legenda'}},
 pontosPositivos:['EXEMPLO mostra espaço interno'],pontosNegativos:['EXEMPLO CTA tardia'],
 melhoriasPriorizadas:[{prioridade:1,melhoria:'EXEMPLO abrir com o produto',motivo:'EXEMPLO gancho'}],
 referenciasUsadas:[{produto:'EXEMPLO campeã fictícia 3',autor:'@exemplo3',link:CAMPEOES[2].link}],
 analisadoEm:'2026-12-31',exemplo:true};
async function abrir(browser,opts){
 const ctx=await browser.newContext(opts);const page=await ctx.newPage();const erros=[];
 page.on('pageerror',e=>erros.push(e.message));
 page.on('console',m=>{if(m.type()==='error')erros.push(m.text())});
 await page.goto(pathToFileURL(indexPath).href,{waitUntil:'load',timeout:60000});
 await page.waitForTimeout(700);return{ctx,page,erros};}
async function analisar(page){
 await page.evaluate(()=>{const b=document.querySelector('#v52Nav [data-v74-area="videos"]');if(b)b.click()});
 await page.waitForTimeout(300);
 await page.click('[data-v78-abrir]');await page.waitForTimeout(300);
 await page.evaluate(()=>{const t=document.querySelector('[data-v78-tool="analisar"]');if(t)t.click()});
 await page.waitForTimeout(500);
 await page.evaluate(()=>document.querySelectorAll('[data-v803-step]').forEach(s=>s.hidden=false));
 await page.waitForTimeout(300);}
(async()=>{
 const html=fs.readFileSync(indexPath,'utf8');
 ok('v8.7.5 em título/APP_VERSION e Comparar com os campeões no manual',
  /v8\.7\.5 — Pesquisa/.test(html)&&/APP_VERSION='8\.7\.5'/.test(html)&&/Comparar com os campeões \(v8\.2\.0/.test(fs.readFileSync(path.join(raiz,'MANUAL.md'),'utf8')));
 const browser=await chromium.launch();
 try{
  const mob=await abrir(browser,{viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const page=mob.page;
  await page.evaluate(()=>{const b=document.querySelector('#v52Nav [data-v74-area="videos"]');if(b)b.click()});
  await page.waitForTimeout(300);await page.click('[data-v78-abrir]');await page.waitForTimeout(400);
  await page.evaluate(()=>document.querySelectorAll('[data-v803-step]').forEach(s=>s.hidden=false));
  await page.fill('[data-v78-importar]',JSON.stringify(CAMPEOES));
  await page.click('[data-v78-conferir]');await page.waitForTimeout(250);await page.click('[data-v78-aplicar]');await page.waitForTimeout(350);
  await page.evaluate(()=>{const t=document.querySelector('[data-v78-tool="analisar"]');if(t)t.click()});
  await page.waitForTimeout(500);
  await page.evaluate(()=>document.querySelectorAll('[data-v803-step]').forEach(s=>s.hidden=false));
  await page.waitForTimeout(300);
  const objetivos=await page.evaluate(()=>[...document.querySelectorAll('[data-v79-filtro="objetivo"]')].map(b=>b.textContent.trim()));
  ok('objetivos antes da análise: curtidas/salvamentos/compartilhamentos/vendas',
   objetivos.length===4&&/Vendas/.test(objetivos.join()),objetivos.join(' | '));
  await page.click('[data-v79-filtro="objetivo"][data-v79-valor="vendas"]');
  await page.waitForTimeout(300);
  await page.evaluate(()=>document.querySelectorAll('[data-v803-step]').forEach(s=>s.hidden=false));
  const pedido=await page.evaluate(()=>document.querySelector('[data-v79-pedido]').value);
  const contagem=await page.evaluate(()=>document.querySelector('[data-v79-ref-contagem]').textContent);
  ok('cruzamento automático declara quantos/quais, ordem por vendas estimadas rotuladas',
   pedido.includes('CRUZAMENTO AUTOMÁTICO')&&pedido.includes('Referências declaradas para comparação: 5')&&
   pedido.indexOf('EXEMPLO campeã fictícia 3')<pedido.indexOf('EXEMPLO campeã fictícia 1')&&
   pedido.includes('Vendas estimadas (estimativa da ferramenta): 15')&&/Referências declaradas: 5/.test(contagem),contagem);
  ok('pedido: autorização específica, critérios e sem promessa/previsão',
   pedido.includes('AUTORIZAÇÃO ESPECÍFICA DESTA ANÁLISE')&&pedido.includes('gancho dos primeiros 3 segundos')&&
   pedido.includes('Sem promessa e sem previsão inventada')&&pedido.includes('Popularidade nunca é venda'));
  await page.evaluate(()=>document.getElementById('v79-analise').scrollIntoView());
  await page.screenshot({path:path.join(saida,'01-auditoria-cruzada-390.png')});
  await page.fill('[data-v79-importar]',JSON.stringify(ANALISE));
  await page.click('[data-v79-conferir]');await page.waitForTimeout(250);
  const previa=await page.evaluate(()=>document.querySelector('[data-v79-previa]').textContent);
  ok('importação com prévia revisável',/1 válida/.test(previa),previa.slice(0,120));
  await page.click('[data-v79-aplicar]');await page.waitForTimeout(350);
  await page.evaluate(()=>document.querySelectorAll('[data-v803-step]').forEach(s=>s.hidden=false));
  const cartao=await page.evaluate(()=>document.querySelector('[data-v79-cartoes]').textContent);
  ok('cartão: notas gancho/ritmo/demonstração/CTA/legenda, positivos/negativos/plano, métricas reais',
   /Gancho \(primeiros 3 segundos\)/.test(cartao)&&/Ritmo/.test(cartao)&&/Demonstração do produto/.test(cartao)&&
   /Chamada para ação \(CTA\)/.test(cartao)&&/Legenda e fala/.test(cartao)&&/EXEMPLO mostra espaço interno/.test(cartao)&&
   /EXEMPLO CTA tardia/.test(cartao)&&/EXEMPLO abrir com o produto/.test(cartao)&&/não informado/.test(cartao));
  await page.click('[data-v79-gerar-melhorada]');await page.waitForTimeout(300);
  const melhorada=await page.evaluate(()=>{const b=document.querySelector('[data-v79-melhorada-box]');
   return{visivel:b&&!b.hidden,texto:b?b.querySelector('textarea').value:''}});
  ok('Gerar Nova Versão Melhorada só prepara pedido, aprovação antes de processar, regras Função 2',
   melhorada.visivel&&melhorada.texto.includes('NÃO PROCESSAR AINDA')&&
   melhorada.texto.includes('aprovação explícita antes de processar')&&
   melhorada.texto.includes('concordância datada')&&melhorada.texto.includes('Originalidade')&&
   melhorada.texto.includes('nunca voz clonada/gravada em live'));
  const alvos=await page.evaluate(()=>[...document.querySelectorAll('#v79-analise button,#v79-analise input,#v79-analise textarea,#v79-analise select')]
   .filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.height<56}).length);
  const rol=await page.evaluate(()=>Math.max(document.documentElement.scrollWidth,document.body.scrollWidth));
  ok('alvos ≥56px e sem rolagem horizontal no celular',alvos===0&&rol<=392,`${alvos} pequenos · ${rol}/390`);
  await page.evaluate(()=>document.querySelector('[data-v79-gerar-melhorada]').scrollIntoView());
  await page.screenshot({path:path.join(saida,'02-versao-melhorada-390.png')});
  ok('sem erros de console no celular',mob.erros.length===0,mob.erros.join('; '));
  const desk=await abrir(browser,{viewport:{width:1280,height:900}});
  await analisar(desk.page);
  const d=await desk.page.evaluate(()=>({areas:document.querySelectorAll('#v52Nav [data-v74-area]').length,
   rol:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)}));
  ok('computador: cinco áreas, sem rolagem horizontal',d.areas===5&&d.rol<=1282,JSON.stringify(d));
  await desk.page.screenshot({path:path.join(saida,'03-auditoria-computador.png')});
  ok('sem erros de console no computador',desk.erros.length===0,desk.erros.join('; '));
 }finally{await browser.close();}
 console.log(`\n${total-falhas}/${total} testes da Etapa 2 aprovados.`);
 process.exit(falhas?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
