#!/usr/bin/env node
/*
 * v8.0.4 — Função 2 Criar vídeo inspirado (dentro de Vídeos →
 * Vídeos campeões) + regressão das Funções 1/3 e do cabeçalho.
 * Dados 100% fictícios e identificados como EXEMPLO; nenhum acesso
 * ao TikTok nem a rede externa (só file:// local). Nenhum vídeo é
 * gerado e nenhum clone é usado: o Radar monta o pedido com
 * concordância datada e autorização de envio, e importa
 * roteiro/prévia/resultado revisáveis.
 * Uso: node ferramentas/testes/v80-criar-video-inspirado.js [index.html] [pasta-capturas]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');

const raiz = path.resolve(__dirname, '..', '..');
const indexPath = process.argv[2] ? path.resolve(process.argv[2])
  : path.join(raiz, 'index.html');
const saida = process.argv[3] ? path.resolve(process.argv[3])
  : path.join(__dirname, 'saida', 'v80');
fs.mkdirSync(saida, { recursive: true });

let falhas = 0;
function ok(nome, cond, detalhe) {
  console.log(`${cond ? '✅' : '❌'} ${nome}${detalhe ? ' — ' + detalhe : ''}`);
  if (!cond) falhas++;
}

const CAMPEOES_EXEMPLO = [
  { link: 'https://www.tiktok.com/@loja.exemplo/video/1111111111111111111',
    autor: '@loja.exemplo', categoria: 'bolsa', tamanho: 'G',
    produto: 'EXEMPLO bolsa fictícia A',
    metricas: { visualizacoes: { valor: 120000, origem: 'exibido no TikTok' } },
    gancho: 'EXEMPLO gancho fictício: abre mostrando o notebook',
    estrutura: 'EXEMPLO estrutura fictícia: gancho, dentro, chamada',
    periodoDias: 7, coletadoEm: '2026-12-30', exemplo: true },
  { link: 'https://www.tiktok.com/@outra.exemplo/video/2222222222222222222',
    autor: '@outra.exemplo', categoria: 'bolsa', tamanho: 'M',
    produto: 'EXEMPLO bolsa fictícia B',
    metricas: { visualizacoes: { valor: 50000, origem: 'exibido no TikTok' } },
    periodoDias: 7, coletadoEm: '2026-12-30', exemplo: true }
];
const CENAS_EXEMPLO = [
  { numero: 1, tempo: '0-3s', enquadramento: 'EXEMPLO close no produto',
    gesto: 'EXEMPLO segura a bolsa com uma mão',
    fala: 'EXEMPLO fala nova de abertura', legenda: 'EXEMPLO legenda 1' },
  { numero: 2, tempo: '3-9s', enquadramento: 'EXEMPLO plano médio',
    gesto: 'EXEMPLO abre e mostra o espaço interno',
    fala: 'EXEMPLO fala nova sobre o espaço',
    legenda: 'EXEMPLO legenda 2' }
];

async function abrir(browser, opcoes, arquivo) {
  const context = await browser.newContext(opcoes);
  try {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  } catch (e) {}
  await context.addInitScript(() => {
    try { localStorage.setItem('mafe_v58_tour',
      JSON.stringify({ vistoEm: '2026-12-16T00:00:00.000Z' })); } catch (e) {}
  });
  const page = await context.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push('pageerror: ' + e.message));
  page.on('console', m => {
    if (m.type() === 'error') erros.push('console: ' + m.text());
  });
  await page.goto(pathToFileURL(arquivo || indexPath).href,
    { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(900);
  return { context, page, erros };
}
async function irArea(page, area) {
  await page.evaluate(a => {
    const b = document.querySelector(`#v52Nav [data-v74-area="${a}"]`);
    if (b) b.click();
  }, area);
  await page.waitForTimeout(350);
}
async function abrirCampeoes(page) {
  await irArea(page, 'videos');
  await page.waitForSelector('[data-v78-abrir]',
    { state: 'attached', timeout: 10000 });
  await page.click('[data-v78-abrir]');
  await page.waitForSelector('#v79-analise',
    { state: 'attached', timeout: 10000 });
  await page.waitForSelector('#v80-criar',
    { state: 'attached', timeout: 10000 });
  await page.waitForTimeout(300);
  instrumentarNavegacao(page);
}
async function revelarPasso(page, selector) {
  let destino;
  try {
    destino = await page.locator(selector).first().evaluate(el => {
      const view = el.closest('[data-v78-view-content]');
      const step = el.closest('[data-v803-step]');
      return view && step ? {
        tool: view.getAttribute('data-v78-view-content'),
        index: [...view.querySelectorAll('[data-v803-step]')].indexOf(step)
      } : null;
    });
  } catch (e) { return; }
  if (!destino || destino.index < 0) return;
  const tab = page.locator('[data-v78-tool="' + destino.tool + '"]');
  if (await tab.getAttribute('aria-selected') !== 'true') await tab.click();
  const view = page.locator('[data-v78-view-content="' + destino.tool + '"]');
  for (let guard = 0; guard < 12; guard++) {
    const atual = Number(await view.getAttribute('data-v803-step') || 0);
    if (atual >= destino.index) break;
    await view.locator('[data-v803-step-next]').click();
  }
}
function instrumentarNavegacao(page) {
  for (const metodo of ['click', 'fill', 'selectOption']) {
    const original = page[metodo].bind(page);
    page[metodo] = async (selector, ...args) => {
      if (typeof selector === 'string') await revelarPasso(page, selector);
      return original(selector, ...args);
    };
  }
}

async function listaV80(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem(
    'mafe_v80_videos_inspirados_v1') || '[]'));
}

(async () => {
  const html = fs.readFileSync(indexPath, 'utf8');
  const manual = fs.readFileSync(path.join(raiz, 'MANUAL.md'), 'utf8');
  const pacote = JSON.parse(fs.readFileSync(
    path.join(raiz, 'package.json'), 'utf8'));
  const sw = fs.readFileSync(path.join(raiz, 'sw.js'), 'utf8');
  ok('v8.0.4 em título/meta/h1/APP_VERSION/manual interno/Gestão/' +
     'package.json/cache/MANUAL.md, com seção da Função 2',
    /<title>Radar Criativo Mafê v8\.0\.1/.test(html) &&
    /v8\.0\.1 \(etapa Função 2/.test(html) &&
    /v60-versao">v8\.0\.1/.test(html) &&
    /APP_VERSION='8\.0\.1'/.test(html) &&
    /Manual do Radar Criativo Mafê — v8\.0\.1/.test(html) &&
    /Criar vídeo inspirado \(v8\.0\.1, Função 2\)/.test(html) &&
    /V8\.0\.1/.test(html) && pacote.version === '8.0.4' &&
    sw.includes('radar-mafe-v8.0.4-1') &&
    /Versão 8\.0\.1/.test(manual) &&
    /Criar vídeo inspirado \(v8\.0\.1, Função 2\)/.test(manual));

  const browser = await chromium.launch();
  try {
    /* ---------- celular 390x844, sem dados ---------- */
    const mob = await abrir(browser,
      { viewport: { width: 390, height: 844 }, isMobile: true,
        hasTouch: true });
    const page = mob.page;
    const base = await page.evaluate(() => ({
      titulo: document.title,
      versao: window.RadarV5 && window.RadarV5.APP_VERSION,
      formato: window.RadarV5 && window.RadarV5.BACKUP_FORMAT,
      areas: [...document.querySelectorAll('#v52Nav [data-v74-area]')]
        .map(b => b.textContent.trim()),
      modos: [...new Set([...document.querySelectorAll('button[data-v74-modo]')]
        .map(b => b.textContent.trim()))],
      areaAtual: document.body.dataset.v74Area,
      rolagem: Math.max(document.documentElement.scrollWidth,
        document.body.scrollWidth),
      largura: window.innerWidth,
      linhasMarca: (() => { const n = document.querySelector('.v59-marca-nome');
        if (!n) return -1; const r = document.createRange();
        r.selectNodeContents(n); return r.getClientRects().length; })(),
      botoesCabecalho: [...document.querySelectorAll('.head button')]
        .filter(b => { const r = b.getBoundingClientRect();
          return r.width > 0 && r.height > 0; })
        .map(b => { const r = b.getBoundingClientRect();
          return { largura: Math.round(r.width),
            altura: Math.round(r.height), direita: Math.round(r.right) }; })
    }));
    ok('versão 8.0.0, backup formato 9, cinco áreas e dois modos',
      /v8\.0\.1/.test(base.titulo) && base.versao === '8.0.4' &&
      base.formato === 9 && base.areas.length === 5 &&
      base.modos.length === 2,
      `${base.titulo} · ${base.areas.join(' | ')} · ${base.modos.join('/')}`);
    ok('abre na Hoje, sem rolagem horizontal, "Mafê Bolsas" em 1 linha',
      base.areaAtual === 'hoje' && base.rolagem <= base.largura + 2 &&
      base.linhasMarca === 1,
      `rolagem ${base.rolagem}/${base.largura} · linhas ${base.linhasMarca}`);
    ok('cabeçalho mobile: botões visíveis ≥56x56px e dentro da tela',
      base.botoesCabecalho.length >= 5 &&
      base.botoesCabecalho.every(b => b.largura >= 56 && b.altura >= 56 &&
        b.direita <= base.largura),
      JSON.stringify(base.botoesCabecalho));
    await page.screenshot({ path: path.join(saida, '01-hoje-390.png') });

    await abrirCampeoes(page);
    const estrutura = await page.evaluate(() => {
      const secao = document.getElementById('v80-criar');
      const painel = document.querySelector('[data-v78-painel]');
      const atalho = document.querySelector('[data-v80-atalho]');
      const analisar = document.getElementById('v79-analise');
      return { dentroDoPainel: !!(secao && painel &&
          painel.contains(secao)),
        depoisDaFuncao3: !!(secao && analisar &&
          (analisar.compareDocumentPosition(secao) &
            Node.DOCUMENT_POSITION_FOLLOWING)),
        atalhoAltura: atalho ? atalho.getBoundingClientRect().height : 0,
        opcoes: [...document.querySelectorAll(
          '[data-v80-filtro="opcao"]')].map(b => b.textContent.trim()),
        pedido: document.querySelector('[data-v80-pedido]').value,
        texto: secao ? secao.textContent : '' };
    });
    ok('Função 2 dentro de Vídeos campeões (seção 6, depois da 5), ' +
       'sem sexta área, atalho ≥56px e opções a/b/c/d',
      estrutura.dentroDoPainel && estrutura.depoisDaFuncao3 &&
      estrutura.atalhoAltura >= 56 && estrutura.opcoes.length === 4 &&
      /a\) Vídeo real com a voz dela/.test(estrutura.opcoes[0]) &&
      /b\) Vídeo real sem áudio \+ clone da voz/.test(estrutura.opcoes[1]) &&
      /c\) Clone de imagem \+ voz/.test(estrutura.opcoes[2]) &&
      /d\) Foto animada/.test(estrutura.opcoes[3]) &&
      /Nenhuma criação inspirada salva ainda/.test(estrutura.texto) &&
      /Pedido bloqueado/.test(estrutura.pedido),
      estrutura.opcoes.map(o => o.slice(0, 28)).join(' | '));
    await page.evaluate(() =>
      document.getElementById('v80-criar').scrollIntoView());
    await page.waitForTimeout(250);
    await page.screenshot({
      path: path.join(saida, '02-criar-vazio-390.png') });

    /* referência importada (Função 1) + produto + opção c */
    await page.fill('[data-v78-importar]',
      JSON.stringify(CAMPEOES_EXEMPLO));
    await page.click('[data-v78-conferir]');
    await page.waitForTimeout(200);
    await page.click('[data-v78-aplicar]');
    await page.waitForTimeout(250);
    await page.click('[data-v80-atualizar-refs]');
    await page.waitForTimeout(200);
    const refs = await page.evaluate(() =>
      [...document.querySelectorAll('[data-v80-ref]')]
        .map(b => b.textContent.trim()));
    ok('referências listam os vídeos campeões importados (EXEMPLO)',
      refs.length === 2 && refs.every(t => /EXEMPLO/.test(t)),
      refs.join(' | '));
    await page.evaluate(() =>
      document.querySelector('[data-v80-ref]').click());
    await page.fill('[data-v80-titulo]', 'EXEMPLO criação fictícia c');
    await page.click('[data-v80-filtro="objetivo"][data-v80-valor="salvamentos"]');
    await page.click('[data-v80-filtro="tamanho"][data-v80-valor="G"]');
    await page.fill('[data-v80-produto]', 'EXEMPLO bolsa tote fictícia');
    await page.fill('[data-v80-cor]', 'caramelo');
    await page.fill('[data-v80-material]', 'sintético');
    await page.fill('[data-v80-capacidade]', 'cabe notebook de 14 polegadas');
    await page.fill('[data-v80-fotos-reais]',
      'EXEMPLO foto-frente.jpg, EXEMPLO foto-dentro.jpg');
    await page.click('[data-v80-filtro="opcao"][data-v80-valor="c"]');
    await page.click('[data-v80-filtro="destinoTipo"][data-v80-valor="outra"]');
    await page.fill('[data-v80-destino-nome]', 'EXEMPLO IA');
    await page.fill('[data-v80-arquivos]',
      'EXEMPLO foto dela.jpg\nEXEMPLO amostra de voz.wav\n' +
      'EXEMPLO foto real da bolsa.jpg');
    await page.waitForTimeout(250);

    /* bloqueado sem concordância e sem autorização de envio */
    await page.click('[data-v80-copiar]');
    await page.waitForTimeout(200);
    let estado = await page.evaluate(() => ({
      status: document.querySelector('[data-v80-status-copiar]').textContent,
      pedido: document.querySelector('[data-v80-pedido]').value,
      cartoes: document.querySelectorAll('[data-v80-cartao]').length }));
    ok('opção c bloqueada sem concordância dela e sem autorização ' +
       'de envio (nada copiado/salvo)',
      /Pedido bloqueado/.test(estado.status) &&
      /concordância explícita dela com o clone/.test(estado.status) &&
      /autorize especificamente o envio/.test(estado.status) &&
      /EXEMPLO IA/.test(estado.pedido) && estado.cartoes === 0,
      estado.status.slice(0, 260));

    await page.click('[data-v80-autorizar-envio]');
    await page.waitForTimeout(200);
    await page.click('[data-v80-copiar]');
    await page.waitForTimeout(200);
    estado = await page.evaluate(() => ({
      status: document.querySelector('[data-v80-status-copiar]').textContent,
      cartoes: document.querySelectorAll('[data-v80-cartao]').length }));
    ok('só autorização de envio não basta: continua bloqueado sem ' +
       'a concordância dela',
      /Pedido bloqueado/.test(estado.status) &&
      /concordância explícita dela/.test(estado.status) &&
      estado.cartoes === 0, estado.status.slice(0, 200));

    await page.click('[data-v80-confirmar-esposa]');
    await page.waitForTimeout(250);
    const pedidoC = await page.evaluate(() =>
      document.querySelector('[data-v80-pedido]').value);
    const regrasC = ['Prompt para EXEMPLO IA (outra IA)',
      'SOMENTE o ROTEIRO cena a cena + a PRÉVIA',
      'NÃO gere o vídeo final agora',
      'prévia for aprovada no Radar',
      'nova concordância dela registrada para gerar o final',
      'EXEMPLO bolsa fictícia A', 'EXEMPLO gancho fictício',
      'inspire-se SOMENTE no gancho, no ritmo e na ordem',
      'proibido copiar imagem, rosto, voz, música, frases',
      'escapar de detecção de cópia ou de conteúdo de IA',
      'tamanho G, cor caramelo, material sintético',
      'cabe notebook de 14 polegadas',
      'Não altere cor, tamanho, material, capacidade',
      'IA pode deformar o produto',
      'Nunca afirme uso, teste, compra, resultado',
      'rótulo de conteúdo gerado por IA',
      'LIVE: nunca use voz clonada nem voz gravada em live',
      'CONCORDÂNCIA DELA: registrada em',
      'Não vale para outro vídeo, outro clone',
      'ENVIO DE ARQUIVOS AUTORIZADO',
      'EXEMPLO amostra de voz.wav',
      'Não envie para nenhum outro destino',
      '"tipoRegistro": "previa"', '"opcao": "c"',
      '"confirmacaoEsposaEm"', '"autorizacaoEnvioEm"'];
    ok('pedido c completo: prévia antes do final, originalidade, ' +
       'produto fiel, verdade do clone, rótulo, live, destino/arquivos',
      regrasC.every(r => pedidoC.includes(r)),
      regrasC.filter(r => !pedidoC.includes(r)).join(', ') ||
        'todas presentes');
    await page.evaluate(() =>
      document.querySelector('[data-v80-pedido]').scrollIntoView());
    await page.waitForTimeout(250);
    await page.screenshot({
      path: path.join(saida, '03-pedido-clone-390.png') });

    /* mudar a criação apaga as confirmações */
    await page.fill('[data-v80-cor]', 'preto');
    await page.waitForTimeout(200);
    estado = await page.evaluate(() => ({
      aviso: document.querySelector('[data-v80-aviso-invalidacao]').textContent,
      pedido: document.querySelector('[data-v80-pedido]').value }));
    ok('mudar a cor apaga concordância e autorização (não presumir)',
      /foram apagadas/.test(estado.aviso) &&
      /Pedido bloqueado/.test(estado.pedido), estado.aviso);
    await page.fill('[data-v80-cor]', 'caramelo');
    await page.click('[data-v80-autorizar-envio]');
    await page.click('[data-v80-confirmar-esposa]');
    await page.waitForTimeout(200);
    await page.click('[data-v80-copiar]');
    await page.waitForTimeout(350);
    let salvas = await listaV80(page);
    const statusCopia = await page.evaluate(() =>
      document.querySelector('[data-v80-status-copiar]').textContent);
    ok('copiar salva a criação como pedido, com concordância e ' +
       'autorização datadas e destino nomeado',
      salvas.length === 1 && salvas[0].etapa === 'pedido' &&
      salvas[0].opcao === 'c' &&
      !!salvas[0].confirmacaoEsposaEm &&
      !!salvas[0].autorizacaoEnvioEm &&
      salvas[0].destino.nome === 'EXEMPLO IA' &&
      salvas[0].arquivos.length === 3 &&
      /Pedido copiado|selecionado/.test(statusCopia),
      `${statusCopia} · ${JSON.stringify(salvas[0] &&
        salvas[0].confirmacaoEsposaEm)}`);
    const criacao = salvas[0];

    /* importação: 1 prévia válida, 1 repetida, 3 com erro */
    const baseImp = {
      id: criacao.id, titulo: criacao.titulo, opcao: 'c',
      objetivo: 'salvamentos',
      referenciaTitulo: 'EXEMPLO bolsa fictícia A',
      referenciaLink: CAMPEOES_EXEMPLO[0].link,
      produto: 'EXEMPLO bolsa tote fictícia', tipoProduto: 'bolsa',
      tamanho: 'G', cor: 'caramelo', material: 'sintético',
      capacidade: 'cabe notebook de 14 polegadas',
      destinoNome: 'EXEMPLO IA', arquivosEnviados: criacao.arquivos,
      confirmacaoEsposaEm: criacao.confirmacaoEsposaEm,
      autorizacaoEnvioEm: criacao.autorizacaoEnvioEm,
      criadoEm: '2026-12-30', exemplo: true };
    const previaExemplo = Object.assign({}, baseImp, {
      tipoRegistro: 'previa', cenas: CENAS_EXEMPLO,
      previaDescricao: 'EXEMPLO storyboard fictício em 2 quadros',
      previaArquivoOuLink: 'EXEMPLO-previa.mp4',
      observacoes: 'EXEMPLO prévia fictícia' });
    const lote = [previaExemplo, previaExemplo,
      Object.assign({}, baseImp, { id: 'exemplo-resultado-cedo',
        tipoRegistro: 'resultado',
        resultadoArquivoOuLink: 'EXEMPLO-final-cedo.mp4',
        rotuloIA: true, fidelidadeConferida: true }),
      { id: 'exemplo-sem-concordancia', titulo: 'EXEMPLO sem concordância',
        tipoRegistro: 'roteiro', opcao: 'b',
        referenciaTitulo: 'EXEMPLO referência', produto: 'EXEMPLO bolsa',
        tamanho: 'M', cor: 'preto', material: 'sintético',
        destinoNome: 'Muse', arquivosEnviados: ['EXEMPLO voz.wav'],
        cenas: CENAS_EXEMPLO, exemplo: true },
      Object.assign({}, baseImp, { id: 'exemplo-previa-sem-cenas',
        tipoRegistro: 'previa', cenas: [],
        previaDescricao: 'EXEMPLO sem cenas' })];
    await page.fill('[data-v80-importar]', JSON.stringify(lote));
    await page.click('[data-v80-conferir]');
    await page.waitForTimeout(250);
    const previaTxt = await page.evaluate(() =>
      document.querySelector('[data-v80-previa]').textContent);
    ok('prévia da importação: 1 válida, 1 repetida, 3 com erro ' +
       '(final sem prévia, sem concordância/autorização, sem cenas)',
      /1 válido\(s\), 1 repetido\(s\), 3 com erro/.test(previaTxt) &&
      /sem prévia aprovada registrada/.test(previaTxt) &&
      /concordância dela com esta criação não registrada/.test(previaTxt) &&
      /autorização de envio/.test(previaTxt) &&
      /roteiro sem cenas/.test(previaTxt) &&
      /não será duplicada/.test(previaTxt),
      previaTxt.replace(/\s+/g, ' ').slice(0, 360));
    await page.evaluate(() =>
      document.querySelector('[data-v80-previa]').scrollIntoView());
    await page.waitForTimeout(250);
    await page.screenshot({
      path: path.join(saida, '04-previa-importacao-390.png') });
    await page.click('[data-v80-aplicar]');
    await page.waitForTimeout(300);
    let cartao = await page.evaluate(() => {
      const c = document.querySelector('[data-v80-cartao]');
      return c ? c.textContent : '';
    });
    const esperadoCartao = ['EXEMPLO FICTÍCIO',
      'Prévia recebida, aguardando aprovação',
      'c) Clone de imagem + voz', 'Cena 1', '0-3s',
      'Enquadramento:', 'Gesto:', 'EXEMPLO fala nova de abertura',
      'EXEMPLO storyboard fictício', 'Vídeo final bloqueado',
      'rótulo de conteúdo gerado por IA',
      'Em live, nunca voz clonada nem gravada',
      'Concordância dela com esta criação:'];
    ok('prévia aplicada atualiza a criação (sem duplicar), final ' +
       'bloqueado até aprovar',
      esperadoCartao.every(t => cartao.includes(t)) &&
      (await page.evaluate(() =>
        document.querySelectorAll('[data-v80-cartao]').length)) === 1 &&
      !!(await page.evaluate(() =>
        document.querySelector('[data-v80-aprovar-previa]'))),
      esperadoCartao.filter(t => !cartao.includes(t)).join(', ') ||
        'tudo presente');
    await page.evaluate(() =>
      document.querySelector('[data-v80-cartao]').scrollIntoView());
    await page.waitForTimeout(250);
    await page.screenshot({
      path: path.join(saida, '05-previa-exemplo-390.png') });

    /* aprovar prévia → concordância final → pedido final */
    await page.evaluate(() =>
      document.querySelector('[data-v80-aprovar-previa]').click());
    await page.waitForTimeout(300);
    estado = await page.evaluate(() => ({
      confirmarFinal: !!document.querySelector('[data-v80-confirmar-final]'),
      pedidoFinal: !!document.querySelector('[data-v80-pedido-final]'),
      texto: document.querySelector('[data-v80-cartao]').textContent }));
    ok('prévia aprovada com data; final ainda pede concordância nova',
      estado.confirmarFinal && !estado.pedidoFinal &&
      /Prévia aprovada em/.test(estado.texto) &&
      /Antes do final/.test(estado.texto));
    await page.evaluate(() =>
      document.querySelector('[data-v80-confirmar-final]').click());
    await page.waitForTimeout(300);
    const pedidoFinal = await page.evaluate(() => {
      const t = document.querySelector('[data-v80-pedido-final]');
      return t ? t.value : '';
    });
    const regrasFinal = ['GERAR O VÍDEO FINAL',
      'prévia foi aprovada no Radar em',
      'concordância dela para gerar o final desta criação foi registrada em',
      'Produto fiel:', 'Se a IA alterar cor, tamanho, material',
      'proibido copiar imagem, rosto, voz, música ou frases',
      'nunca afirme uso, teste ou resultado',
      'Rótulo de IA obrigatório',
      'Live nunca com voz clonada ou gravada',
      'Arquivos autorizados somente para EXEMPLO IA',
      '"tipoRegistro": "resultado"', '"rotuloIA": true',
      '"fidelidadeConferida": true', '"previaAprovadaEm"',
      '"confirmacaoFinalEm"'];
    ok('pedido final liberado com aprovações datadas e regras',
      regrasFinal.every(r => pedidoFinal.includes(r)),
      regrasFinal.filter(r => !pedidoFinal.includes(r)).join(', ') ||
        'todas presentes');
    salvas = await listaV80(page);
    const aprovada = salvas[0];

    /* resultado válido, desfazer e reaplicar */
    const resultadoExemplo = Object.assign({}, baseImp, {
      tipoRegistro: 'resultado',
      previaAprovadaEm: aprovada.previa.aprovadaEm,
      confirmacaoFinalEm: aprovada.confirmacaoFinalEm,
      resultadoArquivoOuLink: 'EXEMPLO-video-final.mp4',
      duracaoSeg: 18, rotuloIA: true, fidelidadeConferida: true,
      observacoes: 'EXEMPLO resultado fictício' });
    await page.fill('[data-v80-importar]',
      JSON.stringify(resultadoExemplo));
    await page.click('[data-v80-conferir]');
    await page.waitForTimeout(200);
    await page.click('[data-v80-aplicar]');
    await page.waitForTimeout(300);
    cartao = await page.evaluate(() =>
      document.querySelector('[data-v80-cartao]').textContent);
    ok('resultado aplicado: arquivo, rótulo aplicado e fidelidade ' +
       'conferida no cartão',
      /Resultado registrado/.test(cartao) &&
      /EXEMPLO-video-final\.mp4/.test(cartao) &&
      /Rótulo de IA: aplicado/.test(cartao) &&
      /Fidelidade do produto conferida[^:]*: sim/.test(cartao));
    await page.evaluate(() =>
      document.querySelector('[data-v80-cartao]').scrollIntoView());
    await page.waitForTimeout(250);
    await page.screenshot({
      path: path.join(saida, '06-resultado-exemplo-390.png') });
    await page.evaluate(() =>
      document.querySelector('[data-v80-desfazer]').scrollIntoView());
    await page.click('[data-v80-desfazer]');
    await page.waitForTimeout(300);
    cartao = await page.evaluate(() =>
      document.querySelector('[data-v80-cartao]').textContent);
    ok('desfazer volta para prévia aprovada (sem resultado)',
      /Prévia aprovada/.test(cartao) &&
      !/EXEMPLO-video-final/.test(cartao));
    await page.click('[data-v80-conferir]');
    await page.waitForTimeout(200);
    await page.click('[data-v80-aplicar]');
    await page.waitForTimeout(300);
    salvas = await listaV80(page);
    ok('reaplicar o resultado funciona',
      salvas.length === 1 && salvas[0].etapa === 'resultado');

    /* tabela: roteiro opção a válido + 1 erro */
    const cab = ['id', 'titulo', 'tipoRegistro', 'opcao', 'objetivo',
      'referenciaTitulo', 'referenciaLink', 'produto', 'tipoProduto',
      'tamanho', 'cor', 'material', 'capacidade', 'destinoNome',
      'arquivosEnviados', 'confirmacaoEsposaEm', 'autorizacaoEnvioEm',
      'cenas', 'previaDescricao', 'previaArquivoOuLink', 'fatosReais',
      'observacoes', 'criadoEm', 'exemplo'].join('\t');
    const linhaOk = ['exemplo-tabela-a', 'EXEMPLO roteiro de tabela',
      'roteiro', 'a', 'vendas', 'EXEMPLO referência manual fictícia', '',
      'EXEMPLO bolsa de tabela', 'bolsa', 'M', 'preto', 'sintético', '',
      'Muse', 'nenhum', '2026-12-30T10:00:00.000Z', '',
      '0-3s|close no produto|segura com uma mão|EXEMPLO fala nova|' +
      'EXEMPLO legenda;;3-8s|plano médio|abre a bolsa|' +
      'EXEMPLO mostra dentro|EXEMPLO cabe tudo',
      '', '', '', 'EXEMPLO tabela', '2026-12-30', 'sim'].join('\t');
    const linhaErro = ['exemplo-tabela-erro', 'EXEMPLO tabela erro',
      'roteiro', 'x', 'vendas', 'EXEMPLO referência', '',
      'EXEMPLO bolsa erro', 'bolsa', 'M', 'preto', 'sintético', '',
      'Muse', 'nenhum', '2026-12-30T10:00:00.000Z', '',
      '0-3s|close|gesto|fala|legenda', '', '', '', '',
      '2026-12-30', 'sim'].join('\t');
    await page.fill('[data-v80-importar]',
      [cab, linhaOk, linhaErro].join('\n'));
    await page.click('[data-v80-conferir]');
    await page.waitForTimeout(250);
    const previaTsv = await page.evaluate(() =>
      document.querySelector('[data-v80-previa]').textContent);
    ok('tabela colada: 1 válido (opção a), 1 erro de opção',
      /1 válido\(s\), 0 repetido\(s\), 1 com erro/.test(previaTsv) &&
      /não é a, b, c nem d/.test(previaTsv),
      previaTsv.replace(/\s+/g, ' ').slice(0, 220));
    await page.click('[data-v80-aplicar]');
    await page.waitForTimeout(300);
    salvas = await listaV80(page);
    const daTabela = salvas.find(r => r.id === 'exemplo-tabela-a');
    ok('tabela aplicada: cenas tempo/enquadramento/gesto/fala, ' +
       'capacidade não informada, sem arquivos',
      salvas.length === 2 && daTabela && daTabela.cenas.length === 2 &&
      daTabela.cenas[0].tempo === '0-3s' &&
      /segura com uma mão/.test(daTabela.cenas[0].gesto) &&
      daTabela.produto.capacidade === '' &&
      daTabela.arquivos.length === 0 && daTabela.exemplo === true,
      JSON.stringify(daTabela && daTabela.cenas));

    /* arquivo: prévia opção d */
    const previaD = { id: 'exemplo-previa-d',
      titulo: 'EXEMPLO foto animada fictícia', tipoRegistro: 'previa',
      opcao: 'd', objetivo: 'curtidas',
      referenciaTitulo: 'EXEMPLO referência fictícia',
      produto: 'EXEMPLO mochila fictícia', tipoProduto: 'mochila',
      tamanho: 'M', cor: 'azul', material: 'nylon', capacidade: null,
      destinoNome: 'Muse',
      arquivosEnviados: ['EXEMPLO foto dela.jpg'],
      confirmacaoEsposaEm: '2026-12-30T11:00:00.000Z',
      autorizacaoEnvioEm: '2026-12-30T11:01:00.000Z',
      cenas: CENAS_EXEMPLO,
      previaDescricao: 'EXEMPLO prévia de foto animada fictícia',
      previaArquivoOuLink: 'EXEMPLO-previa-d.mp4',
      criadoEm: '2026-12-30', exemplo: true };
    await page.setInputFiles('[data-v80-arquivo]', {
      name: 'previa-exemplo.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(previaD)) });
    await page.waitForTimeout(350);
    const previaArquivo = await page.evaluate(() =>
      document.querySelector('[data-v80-previa]').textContent);
    ok('arquivo lido com prévia revisável (opção d)',
      /1 válido\(s\)/.test(previaArquivo) &&
      /foto animada fictícia/.test(previaArquivo),
      previaArquivo.replace(/\s+/g, ' ').slice(0, 180));
    await page.click('[data-v80-aplicar]');
    await page.waitForTimeout(300);
    salvas = await listaV80(page);
    ok('arquivo aplicado (3 criações salvas)', salvas.length === 3);

    /* nova criação: manual + opção b, depois a (invalida ao trocar) */
    await page.evaluate(() =>
      document.querySelector('[data-v80-nova]').scrollIntoView());
    await page.click('[data-v80-nova]');
    await page.waitForTimeout(300);
    estado = await page.evaluate(() => ({
      titulo: document.querySelector('[data-v80-titulo]').value,
      pedido: document.querySelector('[data-v80-pedido]').value,
      status: document.querySelector('[data-v80-status]').textContent }));
    ok('nova criação limpa formulário e não presume concordância',
      estado.titulo === '' && /Pedido bloqueado/.test(estado.pedido) &&
      /nenhuma concordância presumida/.test(estado.status));
    await page.fill('[data-v80-titulo]', 'EXEMPLO criação manual b');
    await page.click('[data-v80-filtro="referenciaTipo"][data-v80-valor="manual"]');
    await page.fill('[data-v80-manual-titulo]',
      'EXEMPLO referência manual fictícia');
    await page.fill('[data-v80-manual-gancho]',
      'EXEMPLO gancho manual fictício');
    await page.fill('[data-v80-manual-estrutura]',
      'EXEMPLO ordem manual fictícia');
    await page.click('[data-v80-filtro="tamanho"][data-v80-valor="M"]');
    await page.fill('[data-v80-produto]', 'EXEMPLO bolsa manual');
    await page.fill('[data-v80-cor]', 'preto');
    await page.fill('[data-v80-material]', 'sintético');
    await page.fill('[data-v80-fotos-reais]', 'produto real em cena');
    await page.click('[data-v80-filtro="opcao"][data-v80-valor="b"]');
    await page.waitForTimeout(200);
    await page.click('[data-v80-copiar]');
    await page.waitForTimeout(200);
    estado = await page.evaluate(() => ({
      status: document.querySelector('[data-v80-status-copiar]').textContent }));
    ok('opção b bloqueada sem a concordância dela com o clone',
      /Pedido bloqueado/.test(estado.status) &&
      /concordância explícita dela com o clone/.test(estado.status),
      estado.status.slice(0, 200));
    await page.click('[data-v80-confirmar-esposa]');
    await page.waitForTimeout(250);
    const pedidoB = await page.evaluate(() =>
      document.querySelector('[data-v80-pedido]').value);
    ok('pedido b (manual, Muse, sem arquivos): roteiro sem áudio ' +
       '+ clone da voz, nenhum arquivo autorizado, rótulo e live',
      pedidoB.includes('Muse, crie um VÍDEO INSPIRADO') &&
      pedidoB.includes('ROTEIRO de gravação cena a cena SEM ÁUDIO') &&
      pedidoB.includes('texto exato da narração em clone da voz dela') &&
      pedidoB.includes('referência manual declarada') &&
      pedidoB.includes('NENHUM ARQUIVO AUTORIZADO') &&
      pedidoB.includes('rótulo de conteúdo gerado por IA') &&
      pedidoB.includes('nunca use voz clonada nem voz gravada em live') &&
      pedidoB.includes('"tipoRegistro": "roteiro"'));
    await page.click('[data-v80-filtro="opcao"][data-v80-valor="a"]');
    await page.waitForTimeout(200);
    estado = await page.evaluate(() => ({
      pedido: document.querySelector('[data-v80-pedido]').value,
      aviso: document.querySelector('[data-v80-aviso-invalidacao]').textContent }));
    ok('trocar b→a apaga a concordância: confirmar de novo',
      /Pedido bloqueado/.test(estado.pedido) &&
      /foram apagadas/.test(estado.aviso));
    await page.click('[data-v80-confirmar-esposa]');
    await page.waitForTimeout(250);
    const pedidoA = await page.evaluate(() =>
      document.querySelector('[data-v80-pedido]').value);
    ok('pedido a: roteiro para ela gravar com a voz dela, sem clone',
      pedidoA.includes('ROTEIRO de gravação cena a cena para ela ' +
        'gravar de verdade com a voz dela (sem clone') &&
      pedidoA.includes('vídeo real com a voz dela não é conteúdo de IA') &&
      pedidoA.includes('enquadramento, gesto, fala exata nova'));

    /* alvos ≥56px e sem rolagem horizontal */
    const alvos = await page.evaluate(() => {
      const els = [...document.querySelectorAll(
        '#v80-criar button, #v80-criar input[type="text"], ' +
        '#v80-criar textarea, #v80-criar .v78-arquivo')]
        .filter(e => e.offsetParent !== null);
      return { menores: els.map(e => Math.round(
          e.getBoundingClientRect().height)).filter(h => h < 56),
        total: els.length,
        rolagem: Math.max(document.documentElement.scrollWidth,
          document.body.scrollWidth), largura: window.innerWidth };
    });
    ok('todos os alvos da Função 2 com pelo menos 56px no celular',
      alvos.menores.length === 0 && alvos.total >= 25,
      `${alvos.total} alvos · menores ${JSON.stringify(alvos.menores)}`);
    ok('sem rolagem horizontal com as criações abertas',
      alvos.rolagem <= alvos.largura + 2,
      `${alvos.rolagem}/${alvos.largura}`);

    /* backup formato 9 com as três coleções aditivas */
    const backup80 = await page.evaluate(async () => {
      const { payload } = await window.RadarV5.montarBackup();
      return JSON.stringify(payload);
    });
    const payload80 = JSON.parse(backup80);
    const colecao80 = JSON.parse(
      payload80.localData['mafe_v80_videos_inspirados_v1'] || '[]');
    const colecao78 = JSON.parse(
      payload80.localData['mafe_v78_videos_campeoes_v1'] || '[]');
    ok('backup v8.0.4 formato 9 com criações (3) e campeões (2)',
      payload80.backupFormat === 9 && payload80.appVersion === '8.0.4' &&
      colecao80.length === 3 && colecao78.length === 2,
      `formato ${payload80.backupFormat} · criações ${colecao80.length}` +
      ` · campeões ${colecao78.length}`);

    await irArea(page, 'mais');
    const mais = await page.evaluate(() => ({
      gestao: !!document.querySelector('#v77-hub'),
      texto: document.getElementById('v74-area-mais').textContent }));
    ok('Gestão profissional continua em Mais', mais.gestao &&
      /Gestão profissional/.test(mais.texto));
    ok('sem erros de página/console no celular', mob.erros.length === 0,
      mob.erros.slice(0, 3).join(' | '));
    await mob.context.close();

    /* ---------- computador, com EXEMPLO semeado ---------- */
    const desk = await abrir(browser,
      { viewport: { width: 1280, height: 900 } });
    await abrirCampeoes(desk.page);
    await desk.page.fill('[data-v80-importar]', JSON.stringify(previaD));
    await desk.page.click('[data-v80-conferir]');
    await desk.page.waitForTimeout(200);
    await desk.page.click('[data-v80-aplicar]');
    await desk.page.waitForTimeout(300);
    const deskInfo = await desk.page.evaluate(() => ({
      cartoes: document.querySelectorAll('[data-v80-cartao]').length,
      areas: document.querySelectorAll('#v52Nav [data-v74-area]').length,
      rolagem: Math.max(document.documentElement.scrollWidth,
        document.body.scrollWidth),
      largura: window.innerWidth,
      texto: document.querySelector('[data-v80-cartao]').textContent }));
    ok('computador: prévia EXEMPLO (d), cinco áreas, sem rolagem horizontal',
      deskInfo.cartoes === 1 && deskInfo.areas === 5 &&
      deskInfo.rolagem <= deskInfo.largura + 2 &&
      /EXEMPLO FICTÍCIO/.test(deskInfo.texto), JSON.stringify({
        cartoes: deskInfo.cartoes, areas: deskInfo.areas,
        rolagem: deskInfo.rolagem, largura: deskInfo.largura }));
    await desk.page.evaluate(() =>
      document.querySelector('[data-v80-cartao]').scrollIntoView());
    await desk.page.waitForTimeout(250);
    await desk.page.screenshot({
      path: path.join(saida, '07-criacao-exemplo-computador.png') });
    ok('sem erros de página/console no computador',
      desk.erros.length === 0, desk.erros.slice(0, 3).join(' | '));
    await desk.context.close();

    /* ---------- backup cruzado com v7.9.0 ---------- */
    const antigaPath = path.join(raiz, '..', '..', 'your_files',
      'radar-mafe-v7.9.0.html');
    if (!fs.existsSync(antigaPath)) {
      ok('backup cruzado v7.9.0', false,
        'arquivo não encontrado: ' + antigaPath);
    } else {
      const antiga = await abrir(browser,
        { viewport: { width: 1000, height: 800 } }, antigaPath);
      const leitura = await antiga.page.evaluate(async texto => {
        const info = await window.RadarV5.lerBackup(texto,
          'backup-v80.json');
        return { formato: info.formato, versao: info.appVersion,
          integridade: info.integridade.estado,
          criacoes: JSON.parse(info.localData[
            'mafe_v80_videos_inspirados_v1'] || '[]').length,
          campeoes: JSON.parse(info.localData[
            'mafe_v78_videos_campeoes_v1'] || '[]').length };
      }, backup80);
      ok('backup da v8.0.4 lido pela v7.9.0 sem perda das coleções',
        leitura.formato === 'v9' && leitura.integridade === 'integro' &&
        leitura.criacoes === 3 && leitura.campeoes === 2,
        JSON.stringify(leitura));
      const backupAntigo = await antiga.page.evaluate(async () => {
        const { payload } = await window.RadarV5.montarBackup();
        return JSON.stringify(payload);
      });
      await antiga.context.close();
      const nova = await abrir(browser,
        { viewport: { width: 1000, height: 800 } });
      const leituraNova = await nova.page.evaluate(async texto => {
        const info = await window.RadarV5.lerBackup(texto,
          'backup-v79.json');
        return { formato: info.formato, versao: info.appVersion,
          integridade: info.integridade.estado,
          chaves: Object.keys(info.localData).length };
      }, backupAntigo);
      ok('backup da v7.9.0 lido pela v8.0.4 (formato 9, íntegro)',
        leituraNova.formato === 'v9' &&
        leituraNova.integridade === 'integro' &&
        leituraNova.versao === '7.9.0', JSON.stringify(leituraNova));
      await nova.context.close();
    }
  } finally {
    await browser.close();
  }
  console.log(falhas ? `\n${falhas} teste(s) da Função 2 com falha.`
    : '\nTodos os testes da Função 2 aprovados.');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
