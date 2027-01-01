#!/usr/bin/env node
/* v8.7.5 Etapa 3 — Criar vídeo original. EXEMPLO fictício. */
'use strict';
const fs=require('fs'),path=require('path');
const {pathToFileURL}=require('url');
const {chromium}=require('playwright-core');
const raiz=path.resolve(__dirname,'..','..');
const indexPath=process.argv[2]?path.resolve(process.argv[2]):path.join(raiz,'index.html');
const saida=process.argv[3]?path.resolve(process.argv[3]):path.join(__dirname,'saida','v830');
fs.mkdirSync(saida,{recursive:true});
let falhas=0,total=0;
function ok(n,c,d){total++;console.log(`${c?'✅':'❌'} ${n}${d?' — '+d:''}`);if(!c)falhas++;}
const CAMPEOES=[1,2].map(i=>({id:'exemplo-campeao-'+i,
 link:'https://www.tiktok.com/@exemplo'+i+'/video/100000000000000000'+i,
 autor:'@exemplo'+i,categoria:'bolsa',tamanho:'M',
 produto:'EXEMPLO campeã fictícia '+i,exemplo:true,periodoDias:7,coletadoEm:'2026-12-31',
 gancho:'EXEMPLO gancho '+i,estrutura:'EXEMPLO ordem '+i,
 metricas:{visualizacoes:{valor:10000*i,origem:'exibido no TikTok'},
  curtidas:{valor:100*i,origem:'exibido no TikTok'}}}));
async function abrir(browser,opts){
 const ctx=await browser.newContext(opts);const page=await ctx.newPage();const erros=[];
 page.on('pageerror',e=>erros.push(e.message));
 page.on('console',m=>{if(m.type()==='error')erros.push(m.text())});
 await page.goto(pathToFileURL(indexPath).href,{waitUntil:'load',timeout:60000});
 await page.waitForTimeout(700);return{ctx,page,erros};}
async function videos(page){
 await page.evaluate(()=>{const b=document.querySelector('#v52Nav [data-v74-area="videos"]');if(b)b.click()});
 await page.waitForTimeout(300);await page.click('[data-v78-abrir]');await page.waitForTimeout(400);
 await page.evaluate(()=>document.querySelectorAll('[data-v803-step]').forEach(s=>s.hidden=false));}
(async()=>{
 const html=fs.readFileSync(indexPath,'utf8');
 ok('v8.7.5 Criar vídeo original em título/APP_VERSION/manual',
  /v8\.7\.5 — Pesquisa, vídeos e decisões/.test(html)&&/APP_VERSION='8\.7\.5'/.test(html)&&
  /Criar vídeo original \(v8\.7\.5, Etapa 3\)/.test(fs.readFileSync(path.join(raiz,'MANUAL.md'),'utf8')));
 const browser=await chromium.launch();
 try{
  const mob=await abrir(browser,{viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true});
  const page=mob.page;await videos(page);
  await page.fill('[data-v78-importar]',JSON.stringify(CAMPEOES));
  await page.click('[data-v78-conferir]');await page.waitForTimeout(250);
  await page.click('[data-v78-aplicar]');await page.waitForTimeout(350);
  await page.evaluate(()=>document.querySelectorAll('[data-v803-step]').forEach(s=>s.hidden=false));
  const botoes=await page.evaluate(()=>[...document.querySelectorAll('[data-v78-variacao]')].map(b=>b.getAttribute('data-v78-variacao')+':'+b.textContent.trim()));
  ok('botão Criar vídeo original em cada campeão',botoes.length===2&&botoes.every(t=>/Criar vídeo original/.test(t)&&!/Anti-Plágio/.test(t)),botoes.join(' | '));
  await page.evaluate(()=>document.querySelector('[data-v78-variacao]').scrollIntoView({block:'center'}));await page.waitForTimeout(250);
  await page.screenshot({path:path.join(saida,'01-ranking-variacao-390.png')});
  await page.evaluate(()=>document.querySelector('[data-v78-variacao]').click());await page.waitForTimeout(500);
  await page.evaluate(()=>document.querySelectorAll('[data-v803-step]').forEach(s=>s.hidden=false));
  const estado=await page.evaluate(()=>({
   criarVisivel:!document.getElementById('v80-criar').hidden,
   titulo:document.querySelector('[data-v80-titulo]').value,
   refSelecionada:document.querySelector('[data-v80-ref][aria-pressed="true"]')?'true':'false',
   pedido:document.querySelector('[data-v80-pedido]').value}));
  ok('clique abre Criar com referência e título do vídeo original',
   estado.criarVisivel&&estado.refSelecionada==='true'&&/Vídeo original/.test(estado.titulo),estado.titulo);
  ok('sem cenário/produto/concordância o pedido fica bloqueado',
   /Pedido bloqueado/.test(estado.pedido)&&/cenário novo/.test(estado.pedido)&&/concordância/.test(estado.pedido));
  await page.fill('[data-v80-cenario-novo]','EXEMPLO mesa clara nova da Mafê');
  await page.fill('[data-v80-produto]','EXEMPLO bolsa cadastrada fictícia');
  await page.fill('[data-v80-cor]','caramelo');
  await page.fill('[data-v80-material]','material fictício declarado');
  await page.fill('[data-v80-fotos-reais]','EXEMPLO foto-frente.jpg');
  await page.fill('[data-v80-arquivos]','EXEMPLO foto-frente.jpg');
  await page.click('[data-v80-pacote-ferramenta="CapCut"]');await page.waitForTimeout(300);
  await page.evaluate(()=>document.querySelectorAll('[data-v803-step]').forEach(s=>s.hidden=false));
  await page.click('[data-v80-baixar-pacote]');await page.waitForTimeout(250);
  let statusPacote=await page.evaluate(()=>document.querySelector('[data-v80-status-pacote]').textContent);
  ok('pacote CapCut bloqueado sem concordância/autorização',/Pacote bloqueado/.test(statusPacote),statusPacote);
  await page.click('[data-v80-confirmar-esposa]');await page.waitForTimeout(200);
  await page.click('[data-v80-autorizar-envio]');await page.waitForTimeout(200);
  const pedido=await page.evaluate(()=>document.querySelector('[data-v80-pedido]').value);
  ok('pedido: só gancho/ritmo/ordem, troca apresentadora/cenário/produto, textos novos substanciais',
   pedido.includes('CRIAR VÍDEO ORIGINAL (sem copiar a referência)')&&pedido.includes('preserve SOMENTE o gancho')&&
   pedido.includes('Troque a apresentadora/modelo')&&pedido.includes('EXEMPLO mesa clara nova')&&
   pedido.includes('roteiro, fala, texto na tela e legenda NOVOS e substancialmente diferentes')&&
   pedido.includes('não é reescrita leve'));
  ok('pedido: produto fiel, rótulo IA, live sem clone, arquivos autorizados',
   pedido.includes('PRODUTO FIEL')&&pedido.includes('RÓTULO DE IA')&&
   pedido.includes('nunca use voz clonada nem voz gravada em live')&&
   pedido.includes('EXEMPLO foto-frente.jpg'));
  const [download]=await Promise.all([
   page.waitForEvent('download',{timeout:5000}),
   page.click('[data-v80-baixar-pacote]')]);
  const nomeDownload=download.suggestedFilename();
  const caminhoDownload=path.join(saida,nomeDownload);
  await download.saveAs(caminhoDownload);
  const pacote=fs.readFileSync(caminhoDownload,'utf8');
  ok('pacote CapCut baixado com arquivos listados e regras',
   /capcut/.test(nomeDownload)&&pacote.includes('textos prontos para colar')&&
   pacote.includes('CAPCUT:')&&pacote.includes('ARQUIVOS LISTADOS')&&
   pacote.includes('EXEMPLO foto-frente.jpg')&&pacote.includes('Criar vídeo original'));
  await page.evaluate(()=>document.querySelector('[data-v80-baixar-pacote]').scrollIntoView());
  await page.screenshot({path:path.join(saida,'02-pacote-prompts-390.png')});
  await page.click('[data-v80-pacote-ferramenta="HeyGen"]');await page.waitForTimeout(300);
  await page.evaluate(()=>document.querySelectorAll('[data-v803-step]').forEach(s=>s.hidden=false));
  const pedidoHeygen=await page.evaluate(()=>document.querySelector('[data-v80-pedido]').value);
  ok('mudar destino apaga concordância/autorização',/Pedido bloqueado/.test(pedidoHeygen)&&/concordância/.test(pedidoHeygen));
  await page.click('[data-v80-confirmar-esposa]');await page.waitForTimeout(150);
  await page.click('[data-v80-autorizar-envio]');await page.waitForTimeout(150);
  await page.click('[data-v80-filtro="opcao"][data-v80-valor="c"]');await page.waitForTimeout(300);
  await page.evaluate(()=>document.querySelectorAll('[data-v803-step]').forEach(s=>s.hidden=false));
  let pedidoC=await page.evaluate(()=>document.querySelector('[data-v80-pedido]').value);
  ok('formato c apaga confirmações e bloqueia',/Pedido bloqueado/.test(pedidoC));
  await page.click('[data-v80-confirmar-esposa]');await page.waitForTimeout(150);
  await page.click('[data-v80-autorizar-envio]');await page.waitForTimeout(150);
  pedidoC=await page.evaluate(()=>document.querySelector('[data-v80-pedido]').value);
  ok('formato c pede só roteiro+prévia, final depois de aprovada e nova concordância',
   pedidoC.includes('SOMENTE o ROTEIRO')&&pedidoC.includes('PRÉVIA')&&
   pedidoC.includes('NÃO gere o vídeo final agora')&&pedidoC.includes('nova concordância'));
  const pacoteKling=await page.evaluate(()=>window.RadarV80.pacotePromptsTexto('Kling AI'));
  ok('pacote Kling gerável com instrução própria',pacoteKling.includes('KLING AI:')&&pacoteKling.includes('ARQUIVOS LISTADOS'));
  const alvos=await page.evaluate(()=>[...document.querySelectorAll('#v80-criar button,#v80-criar input,#v80-criar textarea,#v80-criar select,[data-v78-variacao]')]
   .filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.height<56}).length);
  const rol=await page.evaluate(()=>Math.max(document.documentElement.scrollWidth,document.body.scrollWidth));
  ok('alvos ≥56px e sem rolagem horizontal no celular',alvos===0&&rol<=392,`${alvos} pequenos · ${rol}/390`);
  ok('sem erros de console no celular',mob.erros.length===0,mob.erros.join('; '));
  const desk=await abrir(browser,{viewport:{width:1280,height:900}});
  await videos(desk.page);
  const d=await desk.page.evaluate(()=>({areas:document.querySelectorAll('#v52Nav [data-v74-area]').length,
   rol:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth),
   cabecalho:document.querySelector('.head h1')?document.querySelector('.head h1').getBoundingClientRect().height:0}));
  ok('computador: cinco áreas, sem rolagem horizontal',d.areas===5&&d.rol<=1282,JSON.stringify(d));
  await desk.page.screenshot({path:path.join(saida,'03-variacao-computador.png')});
  ok('sem erros de console no computador',desk.erros.length===0,desk.erros.join('; '));
 }finally{await browser.close();}
 console.log(`\n${total-falhas}/${total} testes da Etapa 3 aprovados.`);
 process.exit(falhas?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
