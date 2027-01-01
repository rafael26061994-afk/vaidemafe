#!/usr/bin/env node
/* v8.7.5 — Criar vídeo original: campeão, recente, id numérico,
   aba Criar direta e falha visível. EXEMPLO fictício, sem rede. */
'use strict';
const fs=require('fs'),path=require('path');
const {pathToFileURL}=require('url');
const {chromium}=require('playwright-core');
const raiz=path.resolve(__dirname,'..','..');
const indexPath=process.argv[2]?path.resolve(process.argv[2]):path.join(raiz,'index.html');
const saida=process.argv[3]?path.resolve(process.argv[3]):path.join(__dirname,'saida','v872');
fs.mkdirSync(saida,{recursive:true});
let falhas=0,total=0;
function ok(n,c,d){total++;console.log(`${c?'✅':'❌'} ${n}${d?' — '+d:''}`);if(!c)falhas++;}
async function abrir(browser,opts,seed){
 const ctx=await browser.newContext(opts);const page=await ctx.newPage();const erros=[];
 page.on('pageerror',e=>erros.push(e.message));
 page.on('console',m=>{if(m.type()==='error')erros.push(m.text())});
 page.on('request',r=>{if(/^https?:/.test(r.url()))erros.push('rede: '+r.url())});
 if(seed)await page.addInitScript(seed);
 await page.goto(pathToFileURL(indexPath).href,{waitUntil:'load',timeout:60000});
 await page.waitForTimeout(1200);return{ctx,page,erros};}
async function videos(page){
 await page.locator('#v52Nav [data-v74-area="videos"]').first().click();
 await page.waitForTimeout(500);
 await page.locator('[data-v78-abrir]').first().click();
 await page.waitForTimeout(600);}
const SEED=()=>{
 localStorage.setItem('mafe_v84_pesquisas_worker',JSON.stringify([{criadoEm:'2027-01-01T10:00:00',categoria:'bolsas-grandes',objetivoRotulo:'Vendas',periodo:30,resultados:[{posicao:1,titulo:'EXEMPLO recente fictício',link:'https://www.tiktok.com/@exemplo/video/111',criador:'@exemplo',metricas:{curtidas:123}}]}]));
 localStorage.setItem('mafe_v78_videos_campeoes_v1',JSON.stringify([{id:12345,link:'https://www.tiktok.com/@exemplo/video/222',autor:'@exemplo',categoria:'bolsa',tamanho:'G',produto:'EXEMPLO campeão id numérico',gancho:'gancho exemplo',estrutura:'ordem exemplo',metricas:{curtidas:{valor:10,origem:{tipo:'tiktok'}}}}]));
};
(async()=>{
 const html=fs.readFileSync(indexPath,'utf8');
 ok('v8.7.5 em título/APP_VERSION/manual',
  /v8\.7\.5 — Pesquisa, vídeos e decisões/.test(html)&&/APP_VERSION='8\.7\.5'/.test(html));
 const browser=await chromium.launch();
 try{
  for(const vp of [{width:390,height:844,isMobile:true,hasTouch:true},{width:1280,height:900}]){
   const rot=vp.width+'px';
   const {ctx,page,erros}=await abrir(browser,{viewport:{width:vp.width,height:vp.height},isMobile:!!vp.isMobile,hasTouch:!!vp.hasTouch,acceptDownloads:true},SEED);
   await videos(page);
   const botoes=await page.evaluate(()=>({
     recentes:document.querySelectorAll('[data-v866-recente]').length,
     nosRecentes:document.querySelectorAll('[data-v866-recente] [data-v78-variacao-recente]').length,
     ranking:document.querySelectorAll('[data-v78-variacao]').length,
     areas:document.querySelectorAll('#v52Nav [data-v74-area]').length,
     rol:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)}));
   ok(rot+': botão Criar vídeo original no ranking e nos recentes, 5 áreas, sem rolagem horizontal',
     botoes.recentes===1&&botoes.nosRecentes===1&&botoes.ranking===3&&botoes.areas===5&&botoes.rol<=vp.width+2,JSON.stringify(botoes));
   await page.screenshot({path:path.join(saida,'01-ranking-recentes-'+vp.width+'.png')});
   // 1) campeão com id numérico (dado restaurado/importado)
   const num=page.locator('[data-v78-variacao="12345"]').first();
   await num.scrollIntoViewIfNeeded();await num.click();await page.waitForTimeout(700);
   let estado=await page.evaluate(()=>{const b=document.querySelector('[data-v80-original-banner]');
     const r=b.getBoundingClientRect();
     return{tab:document.querySelector('[data-v78-tool="criar"]').getAttribute('aria-selected'),
      titulo:document.querySelector('[data-v80-titulo]').value,
      banner:b.textContent,bannerVisivel:r.width>0&&r.height>0&&!b.closest('[hidden]'),
      ref:document.querySelectorAll('[data-v80-ref][aria-pressed="true"]').length,
      passo:[...document.querySelectorAll('#v80-criar [data-v803-step]')].findIndex(s=>!s.hidden)};});
   ok(rot+': campeão id numérico abre Criar no passo 1 com confirmação visível',
     estado.tab==='true'&&/Vídeo original/.test(estado.titulo)&&estado.bannerVisivel&&/preparado/.test(estado.banner)&&estado.ref===1&&estado.passo===0,JSON.stringify(estado));
   await page.screenshot({path:path.join(saida,'02-criar-original-'+vp.width+'.png')});
   // 2) recente vira referência sem inventar número
   await page.locator('[data-v78-tool="buscar"]').click();await page.waitForTimeout(500);
   const rec=page.locator('[data-v78-variacao-recente]').first();
   await rec.scrollIntoViewIfNeeded();await rec.click();await page.waitForTimeout(700);
   estado=await page.evaluate(()=>{const lista=JSON.parse(localStorage.getItem('mafe_v78_videos_campeoes_v1')||'[]');
     const r=lista.find(x=>x.link==='https://www.tiktok.com/@exemplo/video/111');
     return{tab:document.querySelector('[data-v78-tool="criar"]').getAttribute('aria-selected'),
      titulo:document.querySelector('[data-v80-titulo]').value,
      banner:document.querySelector('[data-v80-original-banner]').textContent,
      curtidas:r&&r.metricas.curtidas,visualizacoes:r&&r.metricas.visualizacoes,
      fonte:r&&r.fonteDeclarada,total:lista.length};});
   ok(rot+': recente abre Criar original e guarda referência com origem, sem inventar',
     estado.tab==='true'&&/EXEMPLO recente/.test(estado.titulo)&&/preparado/.test(estado.banner)&&
     estado.curtidas.valor===123&&estado.curtidas.origem.ferramenta.includes('busca pública')&&
     estado.visualizacoes.valor===null&&/Pesquisa avançada/.test(estado.fonte),JSON.stringify(estado));
   // 3) fluxo completo com toques reais: bloqueado sem concordância, liberado com
   async function avancar(){const n=page.locator('#v80-criar [data-v803-step-next]');await n.scrollIntoViewIfNeeded();await n.click();await page.waitForTimeout(400);}
   await avancar(); // 6.2
   await page.fill('[data-v80-produto]','EXEMPLO bolsa fictícia');
   await page.fill('[data-v80-cor]','caramelo');
   await page.fill('[data-v80-material]','material fictício');
   await page.fill('[data-v80-fotos-reais]','EXEMPLO foto-frente.jpg');
   await page.fill('[data-v80-cenario-novo]','EXEMPLO mesa clara nova');
   const tam=page.locator('[data-v80-filtro="tamanho"][data-v80-valor="G"]');
   if(await tam.count()&&await tam.first().isVisible())await tam.first().click();
   await page.waitForTimeout(300);
   await avancar();await avancar(); // 6.4
   await page.fill('[data-v80-arquivos]','EXEMPLO foto-frente.jpg');
   await avancar(); // 6.5
   await avancar(); // 6.6 sem concordância
   let pedido=await page.locator('[data-v80-pedido]').inputValue();
   ok(rot+': sem concordância/autorização o pedido fica bloqueado',
     /Pedido bloqueado/.test(pedido)&&/concordância/.test(pedido)&&/autorize especificamente/.test(pedido));
   const voltar=page.locator('#v80-criar [data-v803-step-back]');
   await voltar.scrollIntoViewIfNeeded();await voltar.click();await page.waitForTimeout(400);
   await page.locator('[data-v80-confirmar-esposa]').click();await page.waitForTimeout(300);
   await page.locator('[data-v80-autorizar-envio]').click();await page.waitForTimeout(300);
   await avancar();
   pedido=await page.locator('[data-v80-pedido]').inputValue();
   ok(rot+': pedido nomeia VÍDEO ORIGINAL e mantém regras',
     pedido.includes('VÍDEO ORIGINAL')&&pedido.includes('CRIAR VÍDEO ORIGINAL (sem copiar a referência)')&&
     pedido.includes('EXEMPLO mesa clara nova')&&pedido.includes('RÓTULO DE IA')&&
     pedido.includes('nunca use voz clonada nem voz gravada em live'));
   // 4) aba Criar direta: ativar original
   await page.evaluate(()=>{window.RadarV80.definirForm({variacaoOriginal:false,cenarioNovo:'',confirmacaoEsposaEm:null,autorizacaoEnvioEm:null});});
   await page.waitForTimeout(300);
   const voltar2=page.locator('#v80-criar [data-v803-step-back]');
   for(let i=0;i<8;i++){if(await voltar2.isDisabled())break;await voltar2.scrollIntoViewIfNeeded();await voltar2.click();await page.waitForTimeout(200);}
   const ativar=page.locator('[data-v80-ativar-original]');
   ok(rot+': aba Criar tem botão Criar vídeo original ≥56px',
     await ativar.count()===1&&(await ativar.evaluate(e=>e.getBoundingClientRect().height))>=56);
   await ativar.scrollIntoViewIfNeeded();await ativar.click();await page.waitForTimeout(500);
   estado=await page.evaluate(()=>({banner:document.querySelector('[data-v80-original-banner]').textContent,
     faltas:window.RadarV80.faltas()}));
   ok(rot+': ativar na aba Criar exige cenário novo e apaga confirmações',
     /ativo/.test(estado.banner)&&estado.faltas.some(f=>/cenário novo/.test(f))&&estado.faltas.some(f=>/concordância/.test(f)),JSON.stringify(estado.faltas));
   // 5) falha visível, nunca silenciosa
   const falha=await page.evaluate(()=>window.RadarV80.criarVariacao('nao-existe-exemplo'));
   await page.waitForTimeout(300);
   estado=await page.evaluate(()=>({status:(document.querySelector('[data-v78-status]')||{}).textContent||'',
     banner:document.querySelector('[data-v80-original-banner]').textContent}));
   ok(rot+': referência inexistente avisa na tela em vez de silêncio',
     falha===false&&/Não achei este vídeo/.test(estado.status+estado.banner),JSON.stringify(estado));
   // alvos do fluxo
   const pequenos=await page.evaluate(()=>[...document.querySelectorAll('[data-v78-variacao],[data-v78-variacao-recente],[data-v80-ativar-original]')]
     .filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.height<56}).length);
   ok(rot+': botões do fluxo ≥56px',pequenos===0,pequenos+' pequenos');
   ok(rot+': sem erros de console e sem rede',erros.length===0,erros.join('; '));
   await ctx.close();
  }
 }finally{await browser.close();}
 console.log(`\n${total-falhas}/${total} testes da v8.7.5 aprovados.`);
 process.exit(falhas?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
