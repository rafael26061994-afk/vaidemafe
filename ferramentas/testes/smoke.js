#!/usr/bin/env node
/*
 * Teste de fumaça do Radar Criativo Mafê em navegador real (Chromium/Playwright).
 *
 * - Abre o index.html como arquivo local (file://), do mesmo jeito que no uso diário.
 * - Perfis novos e dados fictícios: nenhum dado real é lido ou alterado.
 * - Confere carregamento sem erros de console, sem rolagem horizontal,
 *   e roda as três baterias internas do painel (integridade, Centro V4 e v5).
 * - Salva capturas em ferramentas/testes/saida/ (pasta ignorada pelo Git).
 *
 * Uso: node ferramentas/testes/smoke.js
 * Pré-requisito (uma vez): npm install && npx playwright-core install chromium
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const raiz = path.resolve(__dirname, '..', '..');
const indexUrl = pathToFileURL(path.join(raiz, 'index.html')).href;
const saida = path.join(__dirname, 'saida');

let chromium;
try {
  ({ chromium } = require('playwright-core'));
} catch (e) {
  console.error('playwright-core não instalado. Rode na raiz do projeto:');
  console.error('  npm install && npx playwright-core install chromium');
  process.exit(2);
}

const resultados = [];
function registrar(nome, ok, detalhe) {
  resultados.push({ nome, ok: !!ok, detalhe: detalhe || '' });
  console.log(`${ok ? '✅' : '❌'} ${nome}${detalhe ? ' — ' + detalhe : ''}`);
}

async function abrirPagina(browser, opcoes) {
  const { tourPrimeiraVez, ...opcoesContexto } = opcoes || {};
  const context = await browser.newContext(opcoesContexto);
  if (!tourPrimeiraVez) {
    // Fases anteriores não são sobre o tour: ele já foi visto neste perfil.
    await context.addInitScript(() => {
      try {
        localStorage.setItem('mafe_v58_tour',
          JSON.stringify({ vistoEm: '2026-12-16T00:00:00.000Z' }));
      } catch (e) {}
    });
  }
  const page = await context.newPage();
  const erros = [];
  const dialogosNativos = [];
  page.on('console', msg => {
    if (msg.type() === 'error') erros.push('console: ' + msg.text());
  });
  page.on('pageerror', erro => erros.push('pageerror: ' + erro.message));
  page.on('dialog', async dialogo => {
    dialogosNativos.push(dialogo.type() + ': ' + dialogo.message());
    await dialogo.accept().catch(() => {});
  });
  await page.goto(indexUrl, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(1200);
  return { context, page, erros, dialogosNativos };
}

async function conferirTela(browser, rotulo, opcoes, captura) {
  const { context, page, erros } = await abrirPagina(browser, opcoes);
  try {
    const info = await page.evaluate(() => ({
      titulo: document.title,
      h1: (document.querySelector('h1') || {}).textContent || '',
      secoes: document.querySelectorAll('section[id]').length,
      largura: window.innerWidth,
      rolagemHorizontal: Math.max(
        document.documentElement.scrollWidth,
        (document.querySelector('.main') || document.body).scrollWidth
      ),
      larguraMain: (document.querySelector('.main') || document.body).clientWidth,
      temRadarV5: !!window.RadarV5,
      versao: window.RadarV5 ? window.RadarV5.APP_VERSION : null,
    }));
    registrar(`${rotulo}: título e versão`, /v6\.1/.test(info.titulo), info.titulo);
    registrar(`${rotulo}: painel carregou`, info.secoes >= 50 && info.temRadarV5,
      `${info.secoes} seções · versão ${info.versao}`);
    registrar(`${rotulo}: sem rolagem horizontal`,
      info.rolagemHorizontal <= Math.max(info.largura, info.larguraMain) + 2,
      `conteúdo ${info.rolagemHorizontal}px × tela ${info.largura}px`);
    registrar(`${rotulo}: zero erros de console`, erros.length === 0, erros.slice(0, 3).join(' | '));
    if (captura) {
      fs.mkdirSync(saida, { recursive: true });
      await page.screenshot({ path: path.join(saida, captura), fullPage: false });
    }
    return { context, page, erros };
  } catch (e) {
    registrar(`${rotulo}: execução`, false, e.message);
    await context.close().catch(() => {});
    return null;
  }
}

async function bateriasInternas(page) {
  const integridade = await page.evaluate(() => {
    const r = window.runP0SelfTests();
    return { aprovados: r.passed, total: r.total, falhas: (r.failed || []).map(f => f.name) };
  });
  registrar('Bateria de integridade (P0–P2)',
    integridade.aprovados === integridade.total,
    `${integridade.aprovados}/${integridade.total}` +
      (integridade.falhas.length ? ' · falhas: ' + integridade.falhas.join('; ') : ''));

  await page.evaluate(() => document.getElementById('v4RunQA').click());
  await page.waitForTimeout(500);
  const centroV4 = await page.evaluate(() =>
    (document.getElementById('v4StatusQA') || {}).textContent || '');
  const mV4 = centroV4.match(/(\d+)\/(\d+)/);
  registrar('Bateria do Centro V4', !!mV4 && mV4[1] === mV4[2], centroV4.trim());

  await page.evaluate(() => document.getElementById('v5RodarTestes').click());
  await page.waitForFunction(() => !!window.__v5UltimosTestes, null, { timeout: 60000 });
  const v5 = await page.evaluate(() => ({
    aprovados: window.__v5UltimosTestes.aprovados,
    total: window.__v5UltimosTestes.total,
    falhas: window.__v5UltimosTestes.testes.filter(t => !t.ok).map(t => t.nome),
  }));
  registrar('Bateria da v5', v5.aprovados === v5.total,
    `${v5.aprovados}/${v5.total}` + (v5.falhas.length ? ' · falhas: ' + v5.falhas.join('; ') : ''));
}

async function modoSimples(page, rotulo) {
  const inicial = await page.evaluate(() => ({
    simples: document.body.classList.contains('v52-simples'),
    inicioVisivel: !!document.querySelector('#inicio-simples') &&
      getComputedStyle(document.querySelector('#inicio-simples')).display !== 'none',
    navVisivel: !!document.querySelector('#v52Nav') &&
      getComputedStyle(document.querySelector('#v52Nav')).display !== 'none',
    destinos: document.querySelectorAll('#v52Nav [data-v52-vista]').length,
    lateralOculta: getComputedStyle(document.querySelector('.side')).display === 'none',
  }));
  registrar(`${rotulo}: modo simples abre na tela inicial`,
    inicial.simples && inicial.inicioVisivel && inicial.navVisivel &&
    inicial.destinos === 5 && inicial.lateralOculta,
    `${inicial.destinos} destinos na navegação simples`);

  await page.evaluate(() => {
    const busca = document.getElementById('v52Busca');
    busca.value = 'backup';
    busca.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(300);
  const busca = await page.evaluate(() => ({
    resultados: document.querySelectorAll('#v52Resultados .v52-abrir').length,
    primeiro: (document.querySelector('#v52Resultados .v52-abrir') || {}).textContent || '',
  }));
  registrar(`${rotulo}: busca global encontra ferramentas`,
    busca.resultados > 0, busca.primeiro.replace(/\s+/g, ' ').trim().slice(0, 70));

  await page.evaluate(() => document.querySelector('#v52Nav [data-v52-vista="criar"]').click());
  await page.waitForTimeout(500);
  const criar = await page.evaluate(() => ({
    vista: document.body.dataset.v52View,
    roteiroVisivel: getComputedStyle(document.getElementById('roteiro-produto')).display !== 'none',
    titulo: document.querySelector('#roteiro-produto h2, #roteiro-produto h3').textContent.trim(),
  }));
  registrar(`${rotulo}: destino Criar vídeo mostra o roteiro em linguagem simples`,
    criar.vista === 'criar' && criar.roteiroVisivel, criar.titulo);

  await page.evaluate(() => document.querySelector('[data-v52-modo="avancado"]').click());
  await page.waitForTimeout(500);
  const avancado = await page.evaluate(() => ({
    simples: document.body.classList.contains('v52-simples'),
    lateralVisivel: getComputedStyle(document.querySelector('.side')).display !== 'none',
    secoesVisiveis: [...document.querySelectorAll('main section[id]')]
      .filter(s => getComputedStyle(s).display !== 'none').length,
  }));
  registrar(`${rotulo}: modo avançado devolve todas as ferramentas`,
    !avancado.simples && avancado.lateralVisivel && avancado.secoesVisiveis >= 50,
    `${avancado.secoesVisiveis} seções visíveis`);
  await page.evaluate(() => document.querySelector('[data-v52-modo="simples"]').click());
  await page.waitForTimeout(300);
}

async function fase2(page, rotulo) {
  await page.evaluate(() => window.RadarV52.irParaVista('criar'));
  await page.waitForTimeout(400);
  const inicio = await page.evaluate(() => ({
    assistenteVisivel: getComputedStyle(document.getElementById('assistente-criar')).display !== 'none',
    passo: (document.querySelector('#assistente-criar .v53-passo-rotulo') || {}).textContent || '',
  }));
  registrar(`${rotulo}: assistente de criar vídeo abre no passo 1`,
    inicio.assistenteVisivel && /Passo 1 de 7/.test(inicio.passo), inicio.passo.trim());

  await page.evaluate(() => {
    const campo = document.getElementById('v53ProdutoNome');
    campo.value = 'Bolsa de teste';
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('#assistente-criar [data-v53-acao="continuar"]').click();
  });
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    document.querySelector('#assistente-criar [data-v53-objetivo="Vendas"]').click();
    document.querySelector('#assistente-criar [data-v53-formato="avatar-ia"]').click();
  });
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('#assistente-criar [data-v53-acao="continuar"]').click());
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const g = document.querySelector('#assistente-criar [data-v53-gancho]');
    if (g) g.click();
  });
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('#assistente-criar [data-v53-acao="continuar"]').click());
  await page.waitForTimeout(300);
  const roteiro = await page.evaluate(() =>
    (document.getElementById('v53Roteiro') || {}).value || '');
  registrar(`${rotulo}: roteiro gerado com abertura, avatar e chamada exata`,
    /ABERTURA/.test(roteiro) && /avatar com IA/.test(roteiro) &&
    roteiro.includes('Gostou? Então clica aqui no carrinho e garante já a sua.'),
    roteiro.split('\n')[0].slice(0, 70));

  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => document.querySelector('#assistente-criar [data-v53-acao="continuar"]').click());
    await page.waitForTimeout(300);
  }
  await page.evaluate(() =>
    document.querySelector('#assistente-criar [data-v53-acao="salvar-publicado"]').click());
  await page.waitForTimeout(500);
  const salvo = await page.evaluate(() => {
    const fichas = JSON.parse(localStorage.getItem('mafe_v5_fichas') || '{}');
    const ids = Object.keys(fichas).filter(id => fichas[id].origem === 'assistente-criar-v53');
    return {
      total: ids.length,
      status: ids.length ? fichas[ids[0]].identificacao.status : '',
      objetivo: ids.length ? fichas[ids[0]].planejamento.objetivo : '',
      formato: ids.length ? fichas[ids[0]].producao.formatoProducao : '',
      aviso: (document.querySelector('#assistente-criar .v53-aviso') || {}).textContent || '',
    };
  });
  registrar(`${rotulo}: vídeo salvo na ficha com lembretes, objetivo e formato avatar`,
    salvo.total === 1 && salvo.status === 'Publicado' && /24 horas/.test(salvo.aviso) &&
    salvo.objetivo === 'Vendas' && salvo.formato === 'avatar-ia',
    salvo.aviso.replace(/\s+/g, ' ').trim().slice(0, 90));

  await page.evaluate(() => window.RadarV52.irParaVista('resultados'));
  await page.waitForTimeout(400);
  const relatorio = await page.evaluate(() => ({
    visivel: getComputedStyle(document.getElementById('relatorio-semanal')).display !== 'none',
    texto: (document.getElementById('v53RelatorioTexto') || {}).textContent || '',
  }));
  registrar(`${rotulo}: relatório semanal gerado`,
    relatorio.visivel && /RELATÓRIO SEMANAL/.test(relatorio.texto) &&
    /Vídeos publicados na semana: 1/.test(relatorio.texto),
    relatorio.texto.split('\n').slice(0, 4).join(' · '));
}


async function fase54(browser, page, rotulo) {
  // Dados fictícios: produto com atributo confirmado + vídeo publicado há 25 h
  // (lembrete de 24 h vencido).
  await page.evaluate(() => {
    const produto = {
      id: 'produto-teste-v54', nome: 'Bolsa transversal preta', modelo: 'Transversal',
      categoria: 'bolsa feminina de ombro', contextos: 'trabalho, dia a dia',
      preco: null, precoStatus: 'pendente', custo: null, custoStatus: 'pendente',
      publico: '', prioridade: 1, objecoes: {}, observacoes: '',
      atributos: { capacidade: { valor: 'celular, carteira e chave', status: 'confirmado' } },
      criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(), versao: 1,
    };
    localStorage.setItem('mafe_v5_produtos', JSON.stringify([produto]));
    const publicado = new Date(Date.now() - 25 * 3600000);
    publicado.setMinutes(publicado.getMinutes() - publicado.getTimezoneOffset());
    const fichas = {
      'TESTE-V54': {
        identificacao: { produto: 'Bolsa transversal preta', link: '', plataforma: 'TikTok Shop',
          publicadoEm: publicado.toISOString().slice(0, 16), status: 'Publicado' },
        planejamento: { objetivo: 'Vendas', gancho: 'Olha o que cabe nessa bolsa.' },
        producao: {}, videoId: 'TESTE-V54', uid: 'uid-teste-v54',
        criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(),
        versao: 1, origem: 'teste-v54',
      },
    };
    localStorage.setItem('mafe_v5_fichas', JSON.stringify(fichas));
    localStorage.removeItem('mafe_v53_rascunho');
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1200);

  const inicio = await page.evaluate(() => ({
    transferir: !!document.getElementById('v54Transferir') &&
      getComputedStyle(document.getElementById('v54Transferir')).display !== 'none',
    registrar: !!document.querySelector('#inicio-simples [data-v54-metricas="TESTE-V54"]'),
  }));
  registrar(`${rotulo}: cartão Passar para outro aparelho na tela inicial`,
    inicio.transferir && inicio.registrar,
    inicio.registrar ? 'lembrete vencido com botão Registrar' : 'sem botão Registrar');

  // Registrar métricas rápido: pedidos e receita vazios não viram zero.
  await page.evaluate(() =>
    document.querySelector('#inicio-simples [data-v54-metricas="TESTE-V54"]').click());
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    document.getElementById('v54mViews').value = '1000';
    document.getElementById('v54mClicks').value = '40';
    document.querySelector('[data-v54-acao="salvar-metricas"]').click();
  });
  await page.waitForTimeout(500);
  const metricas = await page.evaluate(() => {
    const obs = JSON.parse(localStorage.getItem('mafe_v5_observacoes') || '[]')
      .filter(o => o.video === 'TESTE-V54');
    return {
      total: obs.length,
      periodo: obs.length ? obs[0].periodo : '',
      views: obs.length ? obs[0].metricas.Views : null,
      temPedidos: obs.length ? ('Orders' in obs[0].metricas) : true,
      temReceita: obs.length ? ('Receita' in obs[0].metricas) : true,
      // O lembrete das tarefas some; a Decisão do dia e o calendário (48 h) podem manter um botão
      // próprio pedindo o registro dos pedidos (não registrados ≠ zero).
      lembreteSumiu: ![...document.querySelectorAll(
        '#inicio-simples [data-v54-metricas="TESTE-V54"]')]
        .some(b => !b.closest('#v55Decisao') && !b.closest('#v56Rotina')),
      aviso: (document.querySelector('[data-v54-metricas-aviso]') || {}).textContent || '',
    };
  });
  registrar(`${rotulo}: métricas rápidas cumprem o lembrete sem virar zero`,
    metricas.total === 1 && metricas.periodo === '24 h' && metricas.views === 1000 &&
    !metricas.temPedidos && !metricas.temReceita && metricas.lembreteSumiu,
    `período ${metricas.periodo} · ${metricas.aviso.trim()}`);

  // Atalhos de teclado: 1–5 e "/", inativos ao digitar.
  await page.keyboard.press('3');
  await page.waitForTimeout(300);
  const vista3 = await page.evaluate(() => document.body.dataset.v52View);
  await page.keyboard.press('1');
  await page.waitForTimeout(300);
  await page.keyboard.press('/');
  await page.waitForTimeout(300);
  const buscaFocada = await page.evaluate(() => document.activeElement.id);
  await page.keyboard.type('2');
  await page.waitForTimeout(300);
  const digitando = await page.evaluate(() => ({
    vista: document.body.dataset.v52View,
    busca: document.getElementById('v52Busca').value,
  }));
  await page.evaluate(() => document.getElementById('v52Busca').blur());
  await page.keyboard.press('2');
  await page.waitForTimeout(300);
  const vista2 = await page.evaluate(() => document.body.dataset.v52View);
  registrar(`${rotulo}: atalhos 1–5 e / funcionam e não atrapalham a digitação`,
    vista3 === 'videos' && buscaFocada === 'v52Busca' &&
    digitando.vista === 'inicio' && digitando.busca === '2' && vista2 === 'criar',
    `3→${vista3} · / foca a busca · digitando fica em ${digitando.vista} · 2→${vista2}`);

  // Legenda e hashtags no passo Publicar do assistente.
  await page.evaluate(() => {
    const opcao = document.querySelector('#assistente-criar [data-v53-produto="Bolsa transversal preta"]');
    if (opcao) opcao.click();
  });
  await page.waitForTimeout(300);
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => {
      const objetivo = document.querySelector('#assistente-criar [data-v53-objetivo="Vendas"]');
      if (objetivo && objetivo.getAttribute('aria-pressed') !== 'true') objetivo.click();
      const formato = document.querySelector('#assistente-criar [data-v53-formato="avatar-ia"]');
      if (formato && formato.getAttribute('aria-pressed') !== 'true') formato.click();
      const continuar = document.querySelector('#assistente-criar [data-v53-acao="continuar"]');
      if (continuar) continuar.click();
    });
    await page.waitForTimeout(300);
  }
  const legenda = await page.evaluate(() => {
    const campo = document.getElementById('v53Legenda');
    return campo ? campo.value : '';
  });
  const linhas = legenda.split('\n');
  const tags = legenda.match(/#[\p{L}\p{N}_]+/gu) || [];
  registrar(`${rotulo}: legenda gerada com palavra-chave, fato confirmado e 3 hashtags`,
    linhas[0].includes('Bolsa transversal preta') && linhas[0].length <= 150 &&
    legenda.includes('celular, carteira e chave') && /carrinho/.test(legenda) &&
    tags.length === 3 && !/#(viral|fyp|parati)/i.test(legenda),
    `${linhas[0]} · ${tags.join(' ')}`);

  await page.evaluate(() =>
    document.querySelector('#assistente-criar [data-v53-acao="copiar-legenda"]').click());
  await page.waitForTimeout(500);
  const copia = await page.evaluate(() => ({
    aviso: (document.getElementById('v53LegendaAviso') || {}).textContent || '',
    selecionado: (() => {
      const c = document.getElementById('v53Legenda');
      return !!c && c.selectionStart === 0 && c.selectionEnd === c.value.length;
    })(),
  }));
  registrar(`${rotulo}: copiar legenda dá retorno na página (cópia ou seleção)`,
    /copiada|selecionada/.test(copia.aviso), copia.aviso.trim().slice(0, 80));

  await page.evaluate(() =>
    document.querySelector('#assistente-criar [data-v53-acao="salvar-publicado"]').click());
  await page.waitForTimeout(500);
  const fichaLegenda = await page.evaluate(() => {
    const fichas = JSON.parse(localStorage.getItem('mafe_v5_fichas') || '{}');
    const nova = Object.values(fichas).find(f => f.origem === 'assistente-criar-v53');
    return nova ? {
      legenda: (nova.planejamento || {}).legenda || '',
      hashtags: (nova.planejamento || {}).hashtags || '',
    } : { legenda: '', hashtags: '' };
  });
  registrar(`${rotulo}: legenda e hashtags salvas na ficha do vídeo`,
    fichaLegenda.legenda === legenda && (fichaLegenda.hashtags.match(/#/g) || []).length === 3,
    fichaLegenda.hashtags);

  // Enviar daqui: gera o arquivo de backup formato 9.
  const downloadPromise = page.waitForEvent('download', { timeout: 15000 });
  await page.evaluate(() => window.RadarV52.irParaVista('inicio'));
  await page.waitForTimeout(400);
  await page.evaluate(() =>
    document.querySelector('#v54Transferir [data-v54-acao="enviar"]').click());
  const download = await downloadPromise;
  const caminhoArquivo = await download.path();
  const conteudo = fs.readFileSync(caminhoArquivo, 'utf8');
  const pacote = JSON.parse(conteudo);
  registrar(`${rotulo}: enviar daqui gera arquivo de backup formato 9`,
    pacote.backupFormat === 9 && /backup_v9/.test(download.suggestedFilename()),
    download.suggestedFilename());
  return conteudo;
}

async function transferenciaOutroPerfil(browser, conteudo) {
  const { context, page, erros } = await abrirPagina(browser,
    { viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
  try {
    const antes = await page.evaluate(() =>
      Object.keys(JSON.parse(localStorage.getItem('mafe_v5_fichas') || '{}')).length);

    // Arquivo inválido: recusa sem tocar nos dados.
    await page.setInputFiles('#v54Arquivo', {
      name: 'arquivo-errado.json', mimeType: 'application/json',
      buffer: Buffer.from('isto não é um backup do Radar'),
    });
    await page.waitForTimeout(600);
    const invalido = await page.evaluate(() => ({
      texto: (document.getElementById('v54TransferirStatus') || {}).textContent || '',
      fichas: Object.keys(JSON.parse(localStorage.getItem('mafe_v5_fichas') || '{}')).length,
    }));
    registrar('Transferência: arquivo inválido é recusado sem tocar nos dados',
      /Não deu para usar/.test(invalido.texto) && /Nada foi alterado/.test(invalido.texto) &&
      invalido.fichas === antes,
      invalido.texto.replace(/\s+/g, ' ').trim().slice(0, 90));

    // Arquivo alterado (integridade não bate): também recusa.
    const adulterado = JSON.parse(conteudo);
    const chave = Object.keys(adulterado.localData).find(k => k === 'mafe_v5_produtos');
    adulterado.localData[chave] = '[]';
    await page.setInputFiles('#v54Arquivo', {
      name: 'backup-alterado.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(adulterado)),
    });
    await page.waitForTimeout(800);
    const alterado = await page.evaluate(() => ({
      texto: (document.getElementById('v54TransferirStatus') || {}).textContent || '',
      fichas: Object.keys(JSON.parse(localStorage.getItem('mafe_v5_fichas') || '{}')).length,
    }));
    registrar('Transferência: arquivo alterado é recusado pela integridade',
      /alterado ou está corrompido/.test(alterado.texto) && alterado.fichas === antes,
      alterado.texto.replace(/\s+/g, ' ').trim().slice(0, 90));

    // Arquivo válido: resumo conferível antes, confirmação na página, mesclagem.
    await page.setInputFiles('#v54Arquivo', {
      name: 'radar_criativo_mafe_backup_v9.json', mimeType: 'application/json',
      buffer: Buffer.from(conteudo),
    });
    await page.waitForTimeout(800);
    const resumo = await page.evaluate(() => ({
      texto: (document.getElementById('v54TransferirStatus') || {}).textContent || '',
      fichas: Object.keys(JSON.parse(localStorage.getItem('mafe_v5_fichas') || '{}')).length,
    }));
    registrar('Transferência: resumo com contagens aparece antes de aplicar',
      /Confira antes de continuar/.test(resumo.texto) &&
      /fichas de vídeo/.test(resumo.texto) && /produtos/.test(resumo.texto) &&
      /Nada foi alterado ainda/.test(resumo.texto) && resumo.fichas === antes,
      resumo.texto.replace(/\s+/g, ' ').trim().slice(0, 120));

    await page.evaluate(() =>
      document.querySelector('[data-v54-acao="continuar-receber"]').click());
    await page.waitForTimeout(800);
    const dialogo = await page.evaluate(() => document.getElementById('v5RestauraDialog').open);
    await page.evaluate(() => document.getElementById('v5BtnMesclar').click());
    await page.waitForFunction(() => {
      const fichas = JSON.parse(localStorage.getItem('mafe_v5_fichas') || '{}');
      return !!fichas['TESTE-V54'];
    }, null, { timeout: 15000 });
    const depois = await page.evaluate(() => {
      const fichas = JSON.parse(localStorage.getItem('mafe_v5_fichas') || '{}');
      const produtos = JSON.parse(localStorage.getItem('mafe_v5_produtos') || '[]');
      const obs = JSON.parse(localStorage.getItem('mafe_v5_observacoes') || '[]');
      return {
        fichas: Object.keys(fichas).length,
        produtos: produtos.length,
        obs: obs.filter(o => o.video === 'TESTE-V54').length,
      };
    });
    registrar('Transferência: importar em outro perfil traz fichas, produtos e métricas',
      dialogo && depois.fichas >= 2 && depois.produtos === 1 && depois.obs === 1,
      `${depois.fichas} fichas · ${depois.produtos} produto · ${depois.obs} observação`);
    registrar('Transferência: zero erros de console no outro perfil',
      erros.length === 0, erros.slice(0, 3).join(' | '));
  } finally {
    await context.close().catch(() => {});
  }
}


async function fase55(browser) {
  // (a) Sem dados: Decisão do dia honesta, sem recomendação inventada.
  const vazio = await abrirPagina(browser, { viewport: { width: 390, height: 844 },
    isMobile: true, hasTouch: true });
  try {
    const texto = await vazio.page.evaluate(() =>
      (document.getElementById('v55Decisao') || {}).textContent || '');
    registrar('v5.5 sem dados: Decisão do dia respeita a trilha do zero, sem inventar recomendação',
      /começando do zero/i.test(texto) &&
      !/Repetir o que vende|Parar de insistir/.test(texto),
      texto.replace(/\s+/g, ' ').trim().slice(0, 100));
  } finally { await vazio.context.close().catch(() => {}); }

  // Cenários com dados fictícios.
  const { context, page, erros } = await abrirPagina(browser,
    { viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
  try {
    await page.evaluate(() => {
      const agora = new Date().toISOString();
      const produto = (id, nome, custo, preco) => ({
        id, nome, modelo: '', categoria: 'bolsa feminina', contextos: '',
        preco, precoStatus: preco === null ? 'pendente' : 'confirmado',
        custo, custoStatus: custo === null ? 'pendente' : 'confirmado',
        publico: '', prioridade: 1, objecoes: {}, observacoes: '', atributos: {},
        criadoEm: agora, atualizadoEm: agora, versao: 1,
      });
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        produto('p-a', 'Bolsa transversal preta', 40, 100),
        produto('p-b', 'Bolsa de ombro caramelo', null, 90),
      ]));
      const ficha = (id, prod, objetivo, gancho, status) => ({
        identificacao: { produto: prod, link: '', plataforma: 'TikTok Shop',
          publicadoEm: status === 'Publicado' ? '2026-12-10T12:00' : '', status },
        planejamento: { objetivo, gancho }, producao: {},
        videoId: id, uid: 'uid-' + id, criadoEm: agora, atualizadoEm: agora,
        versao: 1, origem: 'teste-v55',
      });
      localStorage.setItem('mafe_v5_fichas', JSON.stringify({
        'V55-VEND': ficha('V55-VEND', 'Bolsa transversal preta', 'Vendas',
          'Olha o que cabe nessa bolsa aqui.', 'Publicado'),
        'V55-FRACO': ficha('V55-FRACO', 'Bolsa de ombro caramelo', 'Cliques',
          'Você procura uma bolsa prática?', 'Publicado'),
        'V55-CEDO': ficha('V55-CEDO', 'Bolsa de ombro caramelo', 'Vendas',
          'Chegou a bolsa nova.', 'Publicado'),
        'V55-PROM': ficha('V55-PROM', 'Bolsa transversal preta', 'Cliques',
          'Vem ver o espaço dessa bolsa por dentro.', 'Publicado'),
        'V55-VENDB': ficha('V55-VENDB', 'Bolsa de ombro caramelo', 'Vendas',
          'Bolsa por R$ 89,90, olha isso.', 'Publicado'),
        'V55-PLAN': ficha('V55-PLAN', 'Bolsa transversal preta', 'Vendas',
          'Olha o que cabe.', 'Planejado'),
      }));
      const obs = (video, metricas) => ({
        id: 'obs-' + video, video, metricas, estados: {},
        coletadoEm: agora, periodo: '7 dias', origem: 'teste-v55',
        registradoEm: agora, tipo: 'teste',
      });
      localStorage.setItem('mafe_v5_observacoes', JSON.stringify([
        obs('V55-VEND', { Views: 2000, Clicks: 100, Orders: 5, Receita: 500 }),
        obs('V55-FRACO', { Views: 5000, Clicks: 80, Orders: 0 }),
        obs('V55-CEDO', { Views: 100, Clicks: 3, Orders: 0 }),
        obs('V55-PROM', { Views: 1500, Clicks: 40 }),
        obs('V55-VENDB', { Views: 900, Clicks: 50, Orders: 2, Receita: 180 }),
      ]));
      localStorage.setItem('mafe_v5_comentarios', JSON.stringify([
        { id: 'c1', produto: 'Bolsa transversal preta', objecao: 'O que cabe', status: 'aberta' },
        { id: 'c2', produto: 'Bolsa transversal preta', objecao: 'O que cabe', status: 'aberta' },
      ]));
      localStorage.removeItem('mafe_v53_rascunho');
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1200);

    const decisao = await page.evaluate(() =>
      (document.getElementById('v55Decisao') || {}).textContent || '');
    registrar('v5.5 Decisão do dia: produzir responde a dúvida mais pedida',
      /Produzir hoje/.test(decisao) && /O que cabe/.test(decisao) &&
      /2 comentários pedindo/.test(decisao),
      decisao.replace(/\s+/g, ' ').trim().slice(0, 140));
    registrar('v5.5 Decisão do dia: repetir aponta o vídeo que vende, com lucro',
      /Repetir o que vende/.test(decisao) && /Bolsa transversal preta/.test(decisao) &&
      /5 pedidos registrados/.test(decisao) && /Lucro estimado de R\$ 300,00/.test(decisao),
      decisao.replace(/\s+/g, ' ').match(/Repetir[^🛑]*/)?.[0].trim().slice(0, 140) || '');
    registrar('v5.5 Decisão do dia: parar aponta o vídeo fraco com motivo',
      /Parar de insistir/.test(decisao) && /Bolsa de ombro caramelo/.test(decisao) &&
      /80 cliques e nenhum pedido registrado/.test(decisao),
      decisao.replace(/\s+/g, ' ').match(/Parar[^]*/)?.[0].trim().slice(0, 140) || '');

    // Botão da decisão abre o assistente pré-preenchido.
    await page.evaluate(() =>
      document.querySelector('#v55Decisao [data-v55-assistente]').click());
    await page.waitForTimeout(500);
    const assistente = await page.evaluate(() => ({
      vista: document.body.dataset.v52View,
      rascunho: JSON.parse(localStorage.getItem('mafe_v53_rascunho') || '{}'),
    }));
    registrar('v5.5 Decisão do dia: botão abre assistente pré-preenchido',
      assistente.vista === 'criar' &&
      assistente.rascunho.produto === 'Bolsa transversal preta' &&
      assistente.rascunho.objetivo === 'Comentários / conversa',
      `${assistente.vista} · ${assistente.rascunho.produto} · ${assistente.rascunho.objetivo}`);

    await page.evaluate(() => window.RadarV52.irParaVista('videos'));
    await page.waitForTimeout(500);
    const vereditos = await page.evaluate(() => {
      const pegar = id => (document.querySelector(`[data-v55-veredito="${id}"]`) || {})
        .textContent || '';
      return {
        vend: pegar('V55-VEND'), fraco: pegar('V55-FRACO'), cedo: pegar('V55-CEDO'),
        prom: pegar('V55-PROM'), vendb: pegar('V55-VENDB'), plan: pegar('V55-PLAN'),
      };
    });
    registrar('v5.5 veredito Vendendo com lucro estimado (receita − pedidos × custo)',
      /Vendendo/.test(vereditos.vend) && /5 pedidos registrados/.test(vereditos.vend) &&
      /Lucro estimado: R\$ 300,00/.test(vereditos.vend) &&
      /antes de taxas da plataforma, frete e anúncio/.test(vereditos.vend),
      vereditos.vend.replace(/\s+/g, ' ').trim().slice(0, 140));
    registrar('v5.5 veredito Fraco: muitos cliques, pedidos registrados zero',
      /Fraco/.test(vereditos.fraco) && /confira o preço/.test(vereditos.fraco),
      vereditos.fraco.replace(/\s+/g, ' ').trim().slice(0, 120));
    registrar('v5.5 veredito Cedo para saber com poucos dados',
      /Cedo para saber/.test(vereditos.cedo),
      vereditos.cedo.replace(/\s+/g, ' ').trim().slice(0, 120));
    registrar('v5.5 pedidos não registrados nunca viram zero (Promissor)',
      /Promissor/.test(vereditos.prom) &&
      /pedidos ainda não foram registrados/.test(vereditos.prom) &&
      !/nenhum pedido/.test(vereditos.prom),
      vereditos.prom.replace(/\s+/g, ' ').trim().slice(0, 140));
    registrar('v5.5 sem custo cadastrado: convite, nenhum lucro inventado',
      /Cadastre o custo/.test(vereditos.vendb) && !/Lucro estimado:/.test(vereditos.vendb),
      vereditos.vendb.replace(/\s+/g, ' ').trim().slice(0, 140));
    registrar('v5.5 vídeo planejado não ganha veredito de desempenho',
      /Sem veredito ainda/.test(vereditos.plan),
      vereditos.plan.replace(/\s+/g, ' ').trim().slice(0, 80));

    await page.evaluate(() => window.RadarV52.irParaVista('resultados'));
    await page.waitForTimeout(500);
    const ranking = await page.evaluate(() => ({
      visivel: getComputedStyle(document.getElementById('o-que-funciona')).display !== 'none',
      texto: (document.getElementById('o-que-funciona') || {}).textContent || '',
    }));
    registrar('v5.5 ranking destaca abertura com amostra suficiente',
      ranking.visivel && /O que cabe \/ espaço/.test(ranking.texto) &&
      /melhor até aqui/.test(ranking.texto) && /3\.500 visualizações/.test(ranking.texto),
      ranking.texto.replace(/\s+/g, ' ').trim().slice(0, 160));
    registrar('v5.5 ranking sem amostra diz que falta dado, com tamanho da amostra',
      /Preço ou oferta/.test(ranking.texto) &&
      /ainda sem dados suficientes para comparar/.test(ranking.texto) &&
      /Objetivos do vídeo/.test(ranking.texto),
      ranking.texto.replace(/\s+/g, ' ').match(/Preço ou oferta[^]*/)?.[0].trim().slice(0, 140) || '');

    const rolagem = await page.evaluate(() => ({
      largura: window.innerWidth,
      conteudo: Math.max(document.documentElement.scrollWidth,
        (document.querySelector('.main') || document.body).scrollWidth),
    }));
    registrar('v5.5 computador 1280px: sem rolagem horizontal e zero erros',
      rolagem.conteudo <= rolagem.largura + 2 && erros.length === 0,
      `conteúdo ${rolagem.conteudo}px × tela ${rolagem.largura}px · ${erros.slice(0, 2).join(' | ')}`);
  } finally { await context.close().catch(() => {}); }
}

async function fase56(browser) {
  // Estado vazio: calendário honesto, meta sem inventar, ajuda abre e fecha.
  const vazio = await abrirPagina(browser, { viewport: { width: 390, height: 844 },
    isMobile: true, hasTouch: true });
  try {
    const texto = await vazio.page.evaluate(() =>
      (document.getElementById('v56Rotina') || {}).textContent || '');
    registrar('v5.6 sem dados: calendário honesto e meta suave na trilha do zero',
      /Rotina da semana/.test(texto) && /Nada marcado ainda/.test(texto) &&
      /próximo passo da trilha/.test(texto) && !/de \d+ vídeos publicados/.test(texto),
      texto.replace(/\s+/g, ' ').trim().slice(0, 130));
    await vazio.page.evaluate(() =>
      document.querySelector('#inicio-simples [data-v56-ajuda="abrir"]').click());
    await vazio.page.waitForTimeout(300);
    const ajuda = await vazio.page.evaluate(() => ({
      aberta: !document.getElementById('v56AjudaFundo').hidden,
      titulo: document.getElementById('v56AjudaTitulo').textContent,
      foco: document.activeElement.dataset.v56Ajuda || '',
    }));
    await vazio.page.keyboard.press('Escape');
    await vazio.page.waitForTimeout(200);
    const fechou = await vazio.page.evaluate(() =>
      document.getElementById('v56AjudaFundo').hidden);
    registrar('v5.6 ajuda do Início abre com foco no fechar e fecha com Esc',
      ajuda.aberta && /Ajuda — Início/.test(ajuda.titulo) && ajuda.foco === 'fechar' && fechou,
      ajuda.titulo);
  } finally { await vazio.context.close().catch(() => {}); }

  // Cenário fictício completo.
  const { context, page, erros } = await abrirPagina(browser,
    { viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
  let conteudoBackup = null;
  try {
    await page.evaluate(() => {
      const agora = new Date();
      const isoLocal = d => {
        const x = new Date(d);
        x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
        return x.toISOString().slice(0, 16);
      };
      const segunda = new Date(agora); segunda.setHours(12, 0, 0, 0);
      segunda.setDate(segunda.getDate() - ((segunda.getDay() + 6) % 7));
      const amanha = new Date(agora); amanha.setDate(amanha.getDate() + 1);
      const produto = (id, nome, custo, preco) => ({
        id, nome, modelo: 'Transversal', categoria: 'bolsa feminina de ombro',
        contextos: 'trabalho', preco, precoStatus: 'confirmado',
        custo, custoStatus: 'confirmado', publico: '', prioridade: 1,
        objecoes: {}, observacoes: '',
        atributos: { capacidade: { valor: 'celular e carteira', status: 'confirmado' } },
        criadoEm: agora.toISOString(), atualizadoEm: agora.toISOString(), versao: 1,
      });
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        produto('p-a', 'Bolsa transversal preta', 40, 100),
        produto('p-b', 'Bolsa de ombro caramelo', 35, 90),
      ]));
      const ficha = (id, prod, objetivo, gancho, status, publicadoEm, dataGravacao) => ({
        identificacao: { produto: prod, link: '', plataforma: 'TikTok Shop',
          publicadoEm: publicadoEm || '', status },
        planejamento: { objetivo, gancho },
        producao: dataGravacao ? { dataGravacao } : {},
        videoId: id, uid: 'uid-' + id, criadoEm: agora.toISOString(),
        atualizadoEm: agora.toISOString(), versao: 1, origem: 'teste-v56',
      });
      localStorage.setItem('mafe_v5_fichas', JSON.stringify({
        'V56-VEND': ficha('V56-VEND', 'Bolsa transversal preta', 'Vendas',
          'Olha o que cabe nessa bolsa aqui.', 'Publicado', isoLocal(segunda)),
        'V56-PROM': ficha('V56-PROM', 'Bolsa transversal preta', 'Cliques',
          'Vem ver o espaço dessa bolsa por dentro.', 'Publicado', isoLocal(segunda)),
        'V56-LEMB': ficha('V56-LEMB', 'Bolsa de ombro caramelo', 'Vendas',
          'Chegou a bolsa nova.', 'Publicado',
          isoLocal(new Date(agora.getTime() - 25 * 3600000))),
        'V56-PLAN': ficha('V56-PLAN', 'Bolsa de ombro caramelo', 'Vendas',
          'Olha o que cabe.', 'Planejado', '',
          amanha.toISOString().slice(0, 10)),
      }));
      const obs = (video, metricas) => ({
        id: 'obs-' + video, video, metricas, estados: {},
        coletadoEm: agora.toISOString(), periodo: '7 dias', origem: 'teste-v56',
        registradoEm: agora.toISOString(), tipo: 'teste',
      });
      localStorage.setItem('mafe_v5_observacoes', JSON.stringify([
        obs('V56-VEND', { Views: 2000, Clicks: 100, Orders: 3, Receita: 300 }),
        obs('V56-PROM', { Views: 1500, Clicks: 40 }),
      ]));
      localStorage.setItem('mafe_v5_comentarios', JSON.stringify([
        { id: 'c1', produto: 'Bolsa transversal preta', objecao: 'O que cabe', status: 'aberta' },
        { id: 'c2', produto: 'Bolsa transversal preta', objecao: 'O que cabe', status: 'aberta' },
      ]));
      localStorage.removeItem('mafe_v53_rascunho');
      localStorage.removeItem('mafe_v56_meta');
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1200);

    const calendario = await page.evaluate(() => {
      const dias = [...document.querySelectorAll('#v56Rotina .v56-dia')];
      const hoje = new Date();
      const esperado = [...Array(7)].map((_, i) => {
        const d = new Date(hoje); d.setDate(hoje.getDate() + i);
        return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
      });
      return {
        total: dias.length,
        hojeDestacado: !!document.querySelector('#v56Rotina .v56-dia-hoje'),
        datas: dias.map(d => (d.querySelector('.v56-data') || {}).textContent || ''),
        esperado,
        texto: (document.getElementById('v56Rotina') || {}).textContent || '',
      };
    });
    registrar('v5.6 calendário: 7 dias com datas certas e hoje destacado',
      calendario.total === 7 && calendario.hojeDestacado &&
      calendario.esperado.every((d, i) => calendario.datas[i].includes(d)),
      calendario.datas.join(' | '));
    registrar('v5.6 calendário: compromisso, lembrete vencido e sugestão rotulados',
      /Produzir\/postar vídeo planejado/.test(calendario.texto) &&
      /compromisso/.test(calendario.texto) &&
      /Registrar números de 24 horas/.test(calendario.texto) &&
      /vencido/.test(calendario.texto) &&
      /sugestão/.test(calendario.texto) &&
      /Produzir variação do que vende/.test(calendario.texto),
      calendario.texto.replace(/\s+/g, ' ').trim().slice(0, 160));

    // Meta de pedidos: 3 registrados na semana, alvo 5 → faltam 2; alvo 3 → atingida.
    await page.evaluate(() => {
      document.getElementById('v56MetaTipo').value = 'pedidos';
      document.getElementById('v56MetaAlvo').value = '5';
      document.getElementById('v56MetaForm').requestSubmit();
    });
    await page.waitForTimeout(400);
    const meta1 = await page.evaluate(() => ({
      texto: (document.querySelector('#v56Rotina .v56-meta') || {}).textContent || '',
      barra: (() => { const b = document.querySelector('#v56Rotina [role="progressbar"]');
        return b ? { agora: b.getAttribute('aria-valuenow'), max: b.getAttribute('aria-valuemax') } : null; })(),
      guardada: JSON.parse(localStorage.getItem('mafe_v56_meta') || 'null'),
    }));
    registrar('v5.6 meta de pedidos: progresso real da semana com barra acessível',
      /3 de 5 pedidos registrados/.test(meta1.texto) && /faltam 2 até domingo/.test(meta1.texto) &&
      meta1.barra && meta1.barra.agora === '3' && meta1.barra.max === '5' &&
      meta1.guardada && meta1.guardada.tipo === 'pedidos' && meta1.guardada.alvo === 5,
      meta1.texto.replace(/\s+/g, ' ').trim().slice(0, 120));
    await page.evaluate(() => {
      document.getElementById('v56MetaAlvo').value = '3';
      document.getElementById('v56MetaForm').requestSubmit();
    });
    await page.waitForTimeout(400);
    const meta2 = await page.evaluate(() =>
      (document.querySelector('#v56Rotina .v56-meta') || {}).textContent || '');
    registrar('v5.6 meta atingida sem exagero',
      /Meta atingida: 3 de 3 pedidos registrados/.test(meta2),
      meta2.replace(/\s+/g, ' ').trim().slice(0, 110));

    // Frase da taxa no ranking.
    await page.evaluate(() => window.RadarV52.irParaVista('resultados'));
    await page.waitForTimeout(500);
    const ranking = await page.evaluate(() =>
      (document.getElementById('o-que-funciona') || {}).textContent || '');
    registrar('v5.6 ranking: frase da taxa esclarece a base do cálculo',
      /3% dos cliques com pedidos registrados viraram pedido/.test(ranking),
      ranking.replace(/\s+/g, ' ').match(/O que cabe[^]*?pedido\)/)?.[0].slice(0, 150) || '');

    // Ajuda nas 5 áreas.
    const ajudas = [];
    for (const vista of ['inicio', 'criar', 'videos', 'resultados', 'produtos']) {
      await page.evaluate(v => window.RadarV52.irParaVista(v), vista);
      await page.waitForTimeout(400);
      const abriu = await page.evaluate(() => {
        const b = document.querySelector('[data-v56-ajuda="abrir"]');
        if (!b) return null;
        b.click();
        return {
          aberta: !document.getElementById('v56AjudaFundo').hidden,
          titulo: document.getElementById('v56AjudaTitulo').textContent,
          texto: document.getElementById('v56AjudaTexto').textContent,
        };
      });
      await page.evaluate(() =>
        document.querySelector('[data-v56-ajuda="fechar"]').click());
      await page.waitForTimeout(200);
      ajudas.push({ vista, ...abriu });
    }
    registrar('v5.6 ajuda abre e fecha nas 5 áreas com conteúdo próprio',
      ajudas.every(a => a.aberta && a.titulo && a.texto.length > 120) &&
      new Set(ajudas.map(a => a.titulo)).size === 5,
      ajudas.map(a => a.titulo).join(' · '));

    // Foto da bolsa: adicionar pelo cadastro, salvar, persistir e aparecer nas telas.
    await page.evaluate(() => window.RadarV52.irParaVista('produtos'));
    await page.waitForTimeout(500);
    await page.evaluate(() => {
      const botoes = [...document.querySelectorAll('#v5pLista [data-v5p-editar]')];
      const alvo = botoes.find(b => b.closest('article').textContent.includes('Bolsa transversal preta'));
      alvo.click();
    });
    await page.waitForTimeout(500);
    const png1x1 = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=',
      'base64');
    await page.setInputFiles('#v56FotoArquivo', {
      name: 'bolsa-teste.png', mimeType: 'image/png', buffer: png1x1,
    });
    await page.waitForFunction(() => {
      const p = document.getElementById('v56FotoPrevia');
      return p && !p.hidden && p.src.startsWith('data:image/jpeg');
    }, null, { timeout: 10000 });
    await page.evaluate(() => document.getElementById('v5pSalvar').click());
    await page.waitForTimeout(600);
    const fotoSalva = await page.evaluate(() => {
      const ps = JSON.parse(localStorage.getItem('mafe_v5_produtos') || '[]');
      const p = ps.find(x => x.nome === 'Bolsa transversal preta');
      return {
        temFoto: !!(p && typeof p.foto === 'string' && p.foto.startsWith('data:image/jpeg')),
        tamanho: p && p.foto ? p.foto.length : 0,
        naLista: !!document.querySelector('#v5pLista img.v56-foto'),
      };
    });
    registrar('v5.6 foto reduzida e salva no cadastro, visível em Produtos',
      fotoSalva.temFoto && fotoSalva.tamanho < 120000 && fotoSalva.naLista,
      `miniatura de ${fotoSalva.tamanho} caracteres`);
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1200);
    const fotoTelas = await page.evaluate(async () => {
      const decisao = !!document.querySelector('#v55Decisao img.v56-foto');
      window.RadarV52.irParaVista('videos');
      await new Promise(r => setTimeout(r, 500));
      const videos = !!document.querySelector('#meus-videos-resumo img.v56-foto-mini');
      window.RadarV52.irParaVista('criar');
      await new Promise(r => setTimeout(r, 500));
      const assistente = !!document.querySelector(
        '#assistente-criar [data-v53-produto="Bolsa transversal preta"] img.v56-foto-mini');
      return { decisao, videos, assistente };
    });
    registrar('v5.6 foto persiste e aparece na Decisão do dia, Meus vídeos e assistente',
      fotoTelas.decisao && fotoTelas.videos && fotoTelas.assistente,
      JSON.stringify(fotoTelas));

    // Backup 9 leva a foto; importar em outro perfil traz a foto junto.
    conteudoBackup = await page.evaluate(async () => {
      const { payload } = await window.RadarV5.montarBackup();
      return JSON.stringify(payload);
    });
    const pacote = JSON.parse(conteudoBackup);
    const produtosBackup = JSON.parse(pacote.localData.mafe_v5_produtos || '[]');
    registrar('v5.6 backup formato 9 leva a miniatura da foto no produto',
      pacote.backupFormat === 9 &&
      produtosBackup.some(p => typeof p.foto === 'string' && p.foto.startsWith('data:image/jpeg')),
      `formato ${pacote.backupFormat}`);

    const rolagem = await page.evaluate(() => ({
      largura: window.innerWidth,
      conteudo: Math.max(document.documentElement.scrollWidth,
        (document.querySelector('.main') || document.body).scrollWidth),
    }));
    registrar('v5.6 computador 1280px: sem rolagem horizontal e zero erros',
      rolagem.conteudo <= rolagem.largura + 2 && erros.length === 0,
      `conteúdo ${rolagem.conteudo}px × tela ${rolagem.largura}px · ${erros.slice(0, 2).join(' | ')}`);
  } finally { await context.close().catch(() => {}); }

  if (conteudoBackup) {
    const outro = await abrirPagina(browser,
      { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    try {
      await outro.page.setInputFiles('#v54Arquivo', {
        name: 'radar_criativo_mafe_backup_v9.json', mimeType: 'application/json',
        buffer: Buffer.from(conteudoBackup),
      });
      await outro.page.waitForTimeout(800);
      await outro.page.evaluate(() =>
        document.querySelector('[data-v54-acao="continuar-receber"]').click());
      await outro.page.waitForTimeout(800);
      await outro.page.evaluate(() => document.getElementById('v5BtnMesclar').click());
      await outro.page.waitForFunction(() => {
        const ps = JSON.parse(localStorage.getItem('mafe_v5_produtos') || '[]');
        return ps.some(p => p.nome === 'Bolsa transversal preta' &&
          typeof p.foto === 'string' && p.foto.startsWith('data:image/jpeg'));
      }, null, { timeout: 15000 });
      await outro.page.evaluate(() => window.RadarV52.irParaVista('produtos'));
      await outro.page.waitForTimeout(600);
      const fotoOutro = await outro.page.evaluate(() => ({
        naLista: !!document.querySelector('#v5pLista img.v56-foto'),
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: window.innerWidth,
      }));
      registrar('v5.6 foto chega no outro aparelho pela transferência (celular 390px)',
        fotoOutro.naLista && fotoOutro.rolagem <= fotoOutro.largura + 2 &&
        outro.erros.length === 0,
        `foto na lista: ${fotoOutro.naLista} · conteúdo ${fotoOutro.rolagem}px × tela ${fotoOutro.largura}px`);
    } finally { await outro.context.close().catch(() => {}); }
  }
}

async function fase56Correcoes(browser) {
  // Correções da auditoria da v5.6: foto importada validada antes de exibir
  // e meta/relatório sem somar coletas do mesmo vídeo.
  const { context, page, erros } = await abrirPagina(browser,
    { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    await page.evaluate(() => {
      const agora = new Date();
      const segunda = new Date(agora); segunda.setHours(12, 0, 0, 0);
      segunda.setDate(segunda.getDate() - ((segunda.getDay() + 6) % 7));
      const depois = new Date(segunda.getTime() + 3600000);
      const pngValida = 'data:image/png;base64,' +
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';
      const produto = (id, nome, foto) => ({
        id, nome, foto, modelo: 'Transversal', categoria: 'bolsa feminina de ombro',
        contextos: 'trabalho', preco: 100, precoStatus: 'confirmado',
        custo: 40, custoStatus: 'confirmado', publico: '', prioridade: 1,
        objecoes: {}, observacoes: '',
        atributos: { capacidade: { valor: 'celular e carteira', status: 'confirmado' } },
        criadoEm: agora.toISOString(), atualizadoEm: agora.toISOString(), versao: 1,
      });
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        produto('p-ok', 'Bolsa foto valida', pngValida),
        produto('p-js', 'Bolsa foto script', 'javascript:window.__xssFoto=1'),
        produto('p-url', 'Bolsa foto externa', 'https://exemplo.invalid/foto.jpg'),
        produto('p-html', 'Bolsa foto html',
          'data:text/html;base64,PHNjcmlwdD53aW5kb3cuX194c3NGb3RvPTElMjMjPC9zY3JpcHQ+'),
        produto('p-svg', 'Bolsa foto svg',
          'data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9IndpbmRvdy5fX3hzc0ZvdG89MSIvPg=='),
        produto('p-aspas', 'Bolsa foto aspas',
          'data:image/jpeg;base64,AAAA" onerror="window.__xssFoto=1'),
        produto('p-grande', 'Bolsa foto enorme',
          'data:image/jpeg;base64,' + 'A'.repeat(300000)),
      ]));
      const ficha = (id, prod) => ({
        identificacao: { produto: prod, link: '', plataforma: 'TikTok Shop',
          publicadoEm: segunda.toISOString(), status: 'Publicado' },
        planejamento: { objetivo: 'Vendas', gancho: 'Olha o que cabe nessa bolsa.' },
        producao: {}, videoId: id, uid: 'uid-' + id,
        criadoEm: agora.toISOString(), atualizadoEm: agora.toISOString(),
        versao: 1, origem: 'teste-v56-correcoes',
      });
      localStorage.setItem('mafe_v5_fichas', JSON.stringify({
        'V56C-OK': ficha('V56C-OK', 'Bolsa foto valida'),
        'V56C-JS': ficha('V56C-JS', 'Bolsa foto script'),
      }));
      // Mesmo vídeo, duas coletas na mesma semana: 24h (2 pedidos) e
      // 48h (5 pedidos acumulados). Meta e relatório devem contar 5, não 7.
      const obs = (id, quando, periodo, metricas) => ({
        id, video: 'V56C-OK', metricas, estados: {},
        coletadoEm: quando.toISOString(), periodo, origem: 'teste-v56-correcoes',
        registradoEm: quando.toISOString(), tipo: 'teste',
      });
      localStorage.setItem('mafe_v5_observacoes', JSON.stringify([
        obs('obs-24h', segunda, '24 horas',
          { Views: 1000, Clicks: 40, Orders: 2, Receita: 200 }),
        obs('obs-48h', depois, '48 horas',
          { Views: 1500, Clicks: 60, Orders: 5, Receita: 500 }),
      ]));
      localStorage.setItem('mafe_v5_comentarios', JSON.stringify([]));
      localStorage.setItem('mafe_v56_meta',
        JSON.stringify({ tipo: 'pedidos', alvo: 10, criadaEm: agora.toISOString() }));
      localStorage.removeItem('mafe_v53_rascunho');
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1200);

    const meta = await page.evaluate(() =>
      (document.querySelector('#v56Rotina .v56-meta') || {}).textContent || '');
    registrar('v5.6 correção: meta conta só a coleta mais recente do vídeo (5, não 7)',
      /5 de 10 pedidos registrados/.test(meta) && !/7 de 10/.test(meta),
      meta.replace(/\s+/g, ' ').trim().slice(0, 120));

    const relatorio = await page.evaluate(async () => {
      window.RadarV52.irParaVista('resultados');
      await new Promise(r => setTimeout(r, 500));
      return (document.getElementById('v53RelatorioTexto') || {}).textContent || '';
    });
    registrar('v5.6 correção: relatório semanal sem somar coletas do mesmo vídeo',
      /Pedidos registrados: 5/.test(relatorio) &&
      /Visualizações registradas: 1\.500/.test(relatorio) &&
      /Cliques no produto registrados: 60/.test(relatorio) &&
      /Receita registrada: R\$ 500/.test(relatorio),
      relatorio.split('\n').filter(l => /registrad/.test(l)).join(' · ').slice(0, 180));

    const fotos = await page.evaluate(async () => {
      window.RadarV52.irParaVista('produtos');
      await new Promise(r => setTimeout(r, 600));
      const imgsProdutos = [...document.querySelectorAll('#v5pLista img.v56-foto')];
      window.RadarV52.irParaVista('videos');
      await new Promise(r => setTimeout(r, 600));
      const imgsVideos = [...document.querySelectorAll('#meus-videos-resumo img.v56-foto-mini')];
      const todas = [...document.querySelectorAll('img')];
      return {
        xss: window.__xssFoto || 0,
        produtosComFoto: imgsProdutos.length,
        videosComFoto: imgsVideos.length,
        srcsSuspeitos: todas.filter(i =>
          /^(javascript:|https?:|data:text|data:image\/svg)/i.test(i.getAttribute('src') || '')).length,
        telaViva: /Rotina da semana|Meus vídeos/.test(document.body.textContent),
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: window.innerWidth,
      };
    });
    registrar('v5.6 correção: foto inválida/maliciosa ignorada, válida continua aparecendo',
      fotos.xss === 0 && fotos.produtosComFoto === 1 && fotos.videosComFoto === 1 &&
      fotos.srcsSuspeitos === 0 && fotos.telaViva &&
      fotos.rolagem <= fotos.largura + 2 && erros.length === 0,
      JSON.stringify(fotos));
  } finally { await context.close().catch(() => {}); }
}

async function fase57(browser) {
  // v5.7 pacote do dinheiro + correção do compromisso um dia antes.
  // Fuso America/Sao_Paulo de propósito: é onde a data só-dia em UTC
  // caía no dia anterior.
  const { context, page, erros } = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    await page.evaluate(() => {
      const agora = new Date();
      const soDia = d => {
        const x = new Date(d);
        return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') +
          '-' + String(x.getDate()).padStart(2, '0');
      };
      const emDoisDias = new Date(agora); emDoisDias.setDate(emDoisDias.getDate() + 2);
      const pngValida = 'data:image/png;base64,' +
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';
      const produto = (id, nome, custo, preco, foto) => ({
        id, nome, foto, modelo: 'Transversal', categoria: 'bolsa feminina de ombro',
        contextos: 'trabalho', preco, precoStatus: 'confirmado',
        custo, custoStatus: custo === null ? 'pendente' : 'confirmado',
        publico: '', prioridade: 1, objecoes: {}, observacoes: '',
        atributos: { capacidade: { valor: 'celular e carteira', status: 'confirmado' } },
        criadoEm: agora.toISOString(), atualizadoEm: agora.toISOString(), versao: 1,
      });
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        produto('p-dinheiro', 'Bolsa dinheiro teste', 40, 100, pngValida),
        produto('p-apertada', 'Bolsa apertada teste', 85, 100),
        produto('p-prejuizo', 'Bolsa prejuizo teste', 110, 100),
        produto('p-sem-custo', 'Bolsa sem custo teste', null, 90),
      ]));
      const ficha = (id, status, publicadoEm, dataGravacao) => ({
        identificacao: { produto: 'Bolsa dinheiro teste', link: '',
          plataforma: 'TikTok Shop', publicadoEm, status },
        planejamento: { objetivo: 'Vendas', gancho: 'Olha o que cabe nessa bolsa.' },
        producao: dataGravacao ? { dataGravacao } : {},
        videoId: id, uid: 'uid-' + id,
        criadoEm: agora.toISOString(), atualizadoEm: agora.toISOString(),
        versao: 1, origem: 'teste-v57',
      });
      localStorage.setItem('mafe_v5_fichas', JSON.stringify({
        'V57-PLANO': ficha('V57-PLANO', 'Planejado', '', soDia(emDoisDias)),
        'V57-PUB': ficha('V57-PUB', 'Publicado', soDia(agora), ''),
      }));
      localStorage.setItem('mafe_v5_observacoes', JSON.stringify([{
        id: 'obs-v57-1', video: 'V57-PUB',
        metricas: { Views: 1000, Clicks: 10, Orders: 1, Receita: 100 },
        estados: {}, coletadoEm: agora.toISOString(), periodo: '24 horas',
        origem: 'teste-v57', registradoEm: agora.toISOString(), tipo: 'teste',
      }]));
      localStorage.setItem('mafe_v5_comentarios', JSON.stringify([]));
      localStorage.setItem('mafe_v56_meta',
        JSON.stringify({ tipo: 'videos', alvo: 1, criadaEm: agora.toISOString() }));
      localStorage.removeItem('mafe_v57_simulador');
      localStorage.removeItem('mafe_v53_rascunho');
      window.__v57Alvo = soDia(emDoisDias);
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1200);

    // Defeito v5.6: compromisso com data só-dia caía um dia antes.
    const compromisso = await page.evaluate(() => {
      const alvo = window.__v57Alvo ||
        (() => { const d = new Date(); d.setDate(d.getDate() + 2);
          return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
            '-' + String(d.getDate()).padStart(2, '0'); })();
      const cal = window.RadarV56.itensDoCalendario();
      let achado = null;
      cal.dias.forEach(dia => dia.itens.forEach(item => {
        if (item.tipo === 'compromisso') {
          achado = { dia: dia.data.getDate(), mes: dia.data.getMonth() + 1,
            ano: dia.data.getFullYear() };
        }
      }));
      const coluna = [...document.querySelectorAll('#v56Rotina .v56-dia')]
        .find(c => /compromisso/.test(c.textContent));
      const fixa = window.RadarV56.dataLocal('2026-12-18');
      return {
        alvo, achado,
        coluna: coluna ? coluna.textContent.replace(/\s+/g, ' ').trim().slice(0, 80) : '',
        fixa: { dia: fixa.getDate(), mes: fixa.getMonth() + 1, hora: fixa.getHours() },
      };
    });
    const [anoAlvo, mesAlvo, diaAlvo] = compromisso.alvo.split('-').map(Number);
    registrar('v5.7 correção: compromisso no dia exato marcado (data só-dia local)',
      compromisso.achado && compromisso.achado.dia === diaAlvo &&
      compromisso.achado.mes === mesAlvo && compromisso.achado.ano === anoAlvo &&
      compromisso.fixa.dia === 18 && compromisso.fixa.mes === 12 &&
      compromisso.fixa.hora === 0,
      `alvo ${compromisso.alvo} · achado ${JSON.stringify(compromisso.achado)} · ${compromisso.coluna}`);

    // Publicado só-dia hoje conta na meta da semana e no relatório.
    const metaRelatorio = await page.evaluate(async () => {
      const meta = (document.querySelector('#v56Rotina .v56-meta') || {}).textContent || '';
      window.RadarV52.irParaVista('resultados');
      await new Promise(r => setTimeout(r, 500));
      const rel = (document.getElementById('v53RelatorioTexto') || {}).textContent || '';
      return { meta, rel };
    });
    registrar('v5.7 correção: publicação só-dia conta na meta e no relatório',
      /1 de 1 vídeos publicados/.test(metaRelatorio.meta) &&
      /Vídeos publicados na semana: 1/.test(metaRelatorio.rel),
      metaRelatorio.meta.replace(/\s+/g, ' ').trim().slice(0, 100));

    // Selos na lista de Produtos: boa, apertada, prejuízo e sem custo.
    await page.evaluate(() => window.RadarV52.irParaVista('produtos'));
    await page.waitForTimeout(600);
    const selos = await page.evaluate(() =>
      [...document.querySelectorAll('#v5pLista article.v5-card')].map(c =>
        c.textContent.replace(/\s+/g, ' ')));
    registrar('v5.7 selo de margem nos três estados + convite sem custo',
      selos.some(t => /Bolsa dinheiro teste/.test(t) && /Margem boa · 60%/.test(t) &&
        /antes de taxas, frete e anúncio/.test(t)) &&
      selos.some(t => /Bolsa apertada teste/.test(t) && /Margem apertada · 15%/.test(t)) &&
      selos.some(t => /Bolsa prejuizo teste/.test(t) && /Prejuízo · -10%/.test(t)) &&
      selos.some(t => /Bolsa sem custo teste/.test(t) &&
        /Cadastre custo e preço/.test(t) && !/Margem boa|Margem apertada|Prejuízo/.test(t)),
      selos.map(t => (t.match(/Margem boa · \d+%|Margem apertada · \d+%|Prejuízo · -?\d+%|Cadastre custo e preço/) || [''])[0]).join(' · '));

    // Simulador: custo/preço do cadastro, premissas vazias, sem inventar.
    const inicial = await page.evaluate(() => ({
      produto: document.getElementById('v57Produto').value,
      custo: document.getElementById('v57Custo').value,
      preco: document.getElementById('v57Preco').value,
      taxa: document.getElementById('v57Taxa').value,
      frete: document.getElementById('v57Frete').value,
      desconto: document.getElementById('v57Desconto').value,
      foto: !!document.querySelector('#v57Topo img.v57-foto'),
      resultado: document.getElementById('v57Resultado').textContent,
      visivel: getComputedStyle(document.getElementById('preco-e-lucro')).display !== 'none',
    }));
    registrar('v5.7 simulador parte do cadastro, premissas vazias, nenhum número inventado',
      inicial.produto === 'p-dinheiro' && inicial.custo === '40,00' &&
      inicial.preco === '100,00' && inicial.taxa === '' && inicial.frete === '' &&
      inicial.desconto === '' && inicial.foto && inicial.visivel &&
      /Falta premissa/.test(inicial.resultado) && !/Sobram/.test(inicial.resultado),
      `custo ${inicial.custo} · preço ${inicial.preco} · taxa "${inicial.taxa}"`);

    // Conta conferida à mão: custo 40, preço 100, taxa 10%, frete 5,
    // desconto 0 → sobra 45, margem 45%, equilíbrio 50, preço p/ 30% = 75.
    await page.fill('#v57Taxa', '10');
    await page.fill('#v57Frete', '5');
    await page.fill('#v57Desconto', '0');
    await page.waitForTimeout(400);
    const conta = await page.evaluate(() =>
      document.getElementById('v57Resultado').textContent.replace(/\s+/g, ' '));
    registrar('v5.7 simulador: sobra, margem, equilíbrio e preço p/ 30% conferidos à mão',
      /Sobram R\$ 45,00 por pedido/.test(conta) && /Margem de 45%/.test(conta) &&
      /Preço mínimo para não perder: R\$ 50,00/.test(conta) &&
      /Para margem de 30%, o preço seria R\$ 75,00/.test(conta) &&
      /desconto e taxa são % do preço de venda/.test(conta) &&
      /margem = sobra ÷ preço que a cliente paga/.test(conta),
      conta.slice(0, 180));

    // Fórmula com desconto + limites do selo, direto na função.
    const formulas = await page.evaluate(() => {
      const r = window.RadarV57.calcularSimulacao({ custo: 40, preco: 100,
        taxaPct: 10, frete: 5, descontoPct: 10, margemAlvoPct: 30 });
      const s = window.RadarV57.seloPreco;
      return {
        sobra: r.sobra, margem: r.margem, equilibrio: r.equilibrio,
        precoAlvo: r.precoAlvo, efetivo: r.precoEfetivo, taxa: r.taxa,
        selo20: s(78, 100).chave, selo30: s(70, 100).chave, seloAcima30: s(69, 100).chave,
        seloZero: s(100, 100).chave, seloSemCusto: s(null, 100),
        faltam: window.RadarV57.calcularSimulacao({ custo: null, preco: 100,
          taxaPct: null, frete: 5, descontoPct: 0 }).faltam,
      };
    });
    registrar('v5.7 fórmula com desconto e limites do selo v6.0 (22% e 30% apertada, acima de 30% boa, 0 prejuízo)',
      Math.abs(formulas.sobra - 35) < 1e-9 &&
      Math.abs(formulas.margem - 35 / 90) < 1e-9 &&
      Math.abs(formulas.equilibrio - 56.25) < 1e-9 &&
      Math.abs(formulas.precoAlvo - 45 / 0.53) < 1e-9 &&
      formulas.efetivo === 90 && formulas.taxa === 10 &&
      formulas.selo20 === 'apertada' && formulas.selo30 === 'apertada' && formulas.seloAcima30 === 'boa' &&
      formulas.seloZero === 'prejuizo' && formulas.seloSemCusto === null &&
      formulas.faltam.join(',') === 'custo,taxaPct',
      JSON.stringify(formulas));

    // Sem custo cadastrado: convite e nenhum resultado.
    await page.selectOption('#v57Produto', 'p-sem-custo');
    await page.waitForTimeout(400);
    const semCusto = await page.evaluate(() => ({
      custo: document.getElementById('v57Custo').value,
      topo: document.getElementById('v57Topo').textContent,
      resultado: document.getElementById('v57Resultado').textContent,
    }));
    registrar('v5.7 sem custo cadastrado: convite, custo vazio, sem número inventado',
      semCusto.custo === '' && /custo não cadastrado/.test(semCusto.topo) &&
      /Falta premissa/.test(semCusto.resultado) && !/Sobram/.test(semCusto.resultado),
      semCusto.topo.replace(/\s+/g, ' ').trim().slice(0, 120));

    // Botão na lista volta para a bolsa, mantendo taxa/frete/desconto.
    await page.evaluate(() =>
      document.querySelector('[data-v57-simular="p-dinheiro"]').click());
    await page.waitForTimeout(600);
    const voltou = await page.evaluate(() => ({
      produto: document.getElementById('v57Produto').value,
      custo: document.getElementById('v57Custo').value,
      taxa: document.getElementById('v57Taxa').value,
      resultado: document.getElementById('v57Resultado').textContent,
    }));
    registrar('v5.7 botão Simular na lista escolhe a bolsa e mantém as premissas',
      voltou.produto === 'p-dinheiro' && voltou.custo === '40,00' &&
      voltou.taxa === '10' && /Sobram R\$ 45,00/.test(voltou.resultado),
      `produto ${voltou.produto} · taxa ${voltou.taxa}`);

    // Anúncio sem amostra: teto por pedido sim, por clique não.
    await page.evaluate(() => window.RadarV52.irParaVista('resultados'));
    await page.waitForTimeout(500);
    const semAmostra = await page.evaluate(() => ({
      texto: document.getElementById('quanto-investir').textContent.replace(/\s+/g, ' '),
      visivel: getComputedStyle(document.getElementById('quanto-investir')).display !== 'none',
    }));
    registrar('v5.7 anúncio sem amostra: teto por pedido R$ 45, clique pede mais dado',
      semAmostra.visivel &&
      /custo máximo por pedido vindo de anúncio é R\$ 45,00/.test(semAmostra.texto) &&
      /falta dado/.test(semAmostra.texto) && /10 cliques/.test(semAmostra.texto) &&
      /pelo menos 30/.test(semAmostra.texto) &&
      !/por clique =/.test(semAmostra.texto) &&
      /não promessa de venda/.test(semAmostra.texto),
      semAmostra.texto.slice(0, 200));

    // Premissas persistem após reabrir + são preferência do backup 9.
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1200);
    await page.evaluate(() => window.RadarV52.irParaVista('produtos'));
    await page.waitForTimeout(500);
    const persistiu = await page.evaluate(() => ({
      custo: document.getElementById('v57Custo').value,
      preco: document.getElementById('v57Preco').value,
      taxa: document.getElementById('v57Taxa').value,
      frete: document.getElementById('v57Frete').value,
      desconto: document.getElementById('v57Desconto').value,
      resultado: document.getElementById('v57Resultado').textContent,
      preferencia: window.RadarV5.PREFERENCIAS.has('mafe_v57_simulador'),
      guardado: !!localStorage.getItem('mafe_v57_simulador'),
    }));
    registrar('v5.7 premissas persistem após reabrir (preferência do backup 9)',
      persistiu.custo === '40,00' && persistiu.preco === '100,00' &&
      persistiu.taxa === '10' && persistiu.frete === '5,00' &&
      persistiu.desconto === '0' && /Sobram R\$ 45,00/.test(persistiu.resultado) &&
      persistiu.preferencia && persistiu.guardado,
      JSON.stringify(persistiu).slice(0, 160));

    // Com amostra: 5 pedidos em 100 cliques = 5%; teto/clique 45×5%=2,25.
    // Lucro real: (500 − 5×40) ÷ 5 = R$ 60 por pedido.
    await page.evaluate(() => {
      const obs = JSON.parse(localStorage.getItem('mafe_v5_observacoes') || '[]');
      const depois = new Date(Date.now() + 3600000);
      obs.push({ id: 'obs-v57-2', video: 'V57-PUB',
        metricas: { Views: 5000, Clicks: 100, Orders: 5, Receita: 500 },
        estados: {}, coletadoEm: depois.toISOString(), periodo: '48 horas',
        origem: 'teste-v57', registradoEm: depois.toISOString(), tipo: 'teste' });
      localStorage.setItem('mafe_v5_observacoes', JSON.stringify(obs));
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1200);
    await page.evaluate(() => window.RadarV52.irParaVista('resultados'));
    await page.waitForTimeout(500);
    const comAmostra = await page.evaluate(() =>
      document.getElementById('quanto-investir').textContent.replace(/\s+/g, ' '));
    registrar('v5.7 anúncio com amostra: taxa 5%, teto por clique R$ 2,25, lucro real R$ 60',
      /5% dos cliques viraram pedido/.test(comAmostra) &&
      /5 pedidos em 100 cliques com pedidos registrados/.test(comAmostra) &&
      /Custo máximo por clique = R\$ 45,00/.test(comAmostra) &&
      /R\$ 2,25 por clique/.test(comAmostra) &&
      /Lucro estimado médio de R\$ 60,00 por pedido/.test(comAmostra),
      comAmostra.slice(0, 240));

    // Selo ao digitar no formulário do produto.
    await page.evaluate(() => window.RadarV52.irParaVista('produtos'));
    await page.waitForTimeout(500);
    await page.evaluate(() => document.getElementById('v5pNovo').click());
    await page.waitForTimeout(400);
    await page.fill('#v5pPreco', '100');
    await page.fill('#v5pCusto', '85');
    await page.waitForTimeout(300);
    const seloForm1 = await page.evaluate(() =>
      (document.getElementById('v57SeloForm') || {}).textContent || '');
    await page.fill('#v5pCusto', '110');
    await page.waitForTimeout(300);
    const seloForm2 = await page.evaluate(() =>
      (document.getElementById('v57SeloForm') || {}).textContent || '');
    registrar('v5.7 selo no formulário muda ao digitar (apertada → prejuízo)',
      /Margem apertada · 15%/.test(seloForm1) && /Prejuízo · -10%/.test(seloForm2),
      `${seloForm1.trim()} → ${seloForm2.trim()}`);

    const tela = await page.evaluate(() => ({
      rolagem: Math.max(document.documentElement.scrollWidth,
        (document.querySelector('.main') || document.body).scrollWidth),
      largura: window.innerWidth,
    }));
    registrar('v5.7 celular 390px: sem rolagem horizontal e zero erros',
      tela.rolagem <= tela.largura + 2 && erros.length === 0,
      `conteúdo ${tela.rolagem}px × tela ${tela.largura}px · ${erros.slice(0, 2).join(' | ')}`);
  } finally { await context.close().catch(() => {}); }

  // Computador 1280px + modo avançado intacto.
  const desk = await abrirPagina(browser, {
    viewport: { width: 1280, height: 800 }, colorScheme: 'light',
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    await desk.page.evaluate(() => {
      const agora = new Date().toISOString();
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([{
        id: 'p-desk', nome: 'Bolsa computador teste', modelo: 'Tote',
        categoria: 'bolsa feminina', contextos: 'trabalho', preco: 100,
        precoStatus: 'confirmado', custo: 40, custoStatus: 'confirmado',
        publico: '', prioridade: 1, objecoes: {}, observacoes: '',
        atributos: {}, criadoEm: agora, atualizadoEm: agora, versao: 1,
      }]));
      localStorage.setItem('mafe_v57_simulador', JSON.stringify({
        produtoId: 'p-desk', produtoNome: 'Bolsa computador teste', custo: 40,
        preco: 100, taxaPct: 10, frete: 5, descontoPct: 0, margemAlvoPct: 30,
      }));
    });
    await desk.page.reload({ waitUntil: 'load' });
    await desk.page.waitForTimeout(1200);
    await desk.page.evaluate(() => window.RadarV52.irParaVista('produtos'));
    await desk.page.waitForTimeout(500);
    const simples = await desk.page.evaluate(() => ({
      resultado: document.getElementById('v57Resultado').textContent,
      rolagem: Math.max(document.documentElement.scrollWidth,
        (document.querySelector('.main') || document.body).scrollWidth),
      largura: window.innerWidth,
    }));
    await desk.page.evaluate(() =>
      document.querySelector('[data-v52-modo="avancado"]').click());
    await desk.page.waitForTimeout(500);
    const avancado = await desk.page.evaluate(() => ({
      simples: document.body.classList.contains('v52-simples'),
      secoesVisiveis: [...document.querySelectorAll('main section[id]')]
        .filter(s => getComputedStyle(s).display !== 'none').length,
      simuladorVisivel:
        getComputedStyle(document.getElementById('preco-e-lucro')).display !== 'none',
      anuncioVisivel:
        getComputedStyle(document.getElementById('quanto-investir')).display !== 'none',
    }));
    registrar('v5.7 computador 1280px: conta certa, sem rolagem, avançado intacto',
      /Sobram R\$ 45,00/.test(simples.resultado) &&
      simples.rolagem <= simples.largura + 2 && !avancado.simples &&
      avancado.secoesVisiveis >= 50 && avancado.simuladorVisivel &&
      avancado.anuncioVisivel && desk.erros.length === 0,
      `conteúdo ${simples.rolagem}px × tela ${simples.largura}px · ` +
      `${avancado.secoesVisiveis} seções no avançado · ${desk.erros.slice(0, 2).join(' | ')}`);
  } finally { await desk.context.close().catch(() => {}); }
}

async function fase58(browser) {
  // Tour de boas-vindas: primeira abertura no celular, pular/avançar/rever.
  const tour = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    tourPrimeiraVez: true,
  });
  try {
    await tour.page.waitForTimeout(1000);
    const passo1 = await tour.page.evaluate(() => ({
      aberto: !document.getElementById('v58TourFundo').hidden,
      titulo: document.getElementById('v58TourTitulo').textContent,
      passo: document.getElementById('v58TourPasso').textContent,
      foco: document.activeElement.dataset.v58Tour || '',
      voltarOculto: document.querySelector('[data-v58-tour="voltar"]').hidden,
    }));
    await tour.page.evaluate(() =>
      document.querySelector('[data-v58-tour="avancar"]').click());
    await tour.page.waitForTimeout(250);
    const passo2 = await tour.page.evaluate(() => ({
      titulo: document.getElementById('v58TourTitulo').textContent,
      voltarVisivel: !document.querySelector('[data-v58-tour="voltar"]').hidden,
    }));
    await tour.page.evaluate(() =>
      document.querySelector('[data-v58-tour="voltar"]').click());
    await tour.page.waitForTimeout(250);
    const voltou = await tour.page.evaluate(() =>
      document.getElementById('v58TourTitulo').textContent);
    await tour.page.evaluate(() =>
      document.querySelector('[data-v58-tour="pular"]').click());
    await tour.page.waitForTimeout(250);
    const pulou = await tour.page.evaluate(() => ({
      fechado: document.getElementById('v58TourFundo').hidden,
      visto: JSON.parse(localStorage.getItem('mafe_v58_tour') || 'null'),
    }));
    registrar('v5.8 tour: primeira abertura, avançar/voltar/pular com foco',
      passo1.aberto && /Decisão do dia/.test(passo1.titulo) &&
      /1 de 4/.test(passo1.passo) && passo1.foco === 'avancar' &&
      passo1.voltarOculto && /Criar vídeo/.test(passo2.titulo) &&
      passo2.voltarVisivel && /Decisão do dia/.test(voltou) &&
      pulou.fechado && !!(pulou.visto && pulou.visto.vistoEm),
      `${passo1.titulo} → ${passo2.titulo} → pulou`);
    await tour.page.reload({ waitUntil: 'load' });
    await tour.page.waitForTimeout(1200);
    const naoRepete = await tour.page.evaluate(() =>
      document.getElementById('v58TourFundo').hidden);
    // Rever pela ajuda do Início.
    await tour.page.evaluate(() =>
      document.querySelector('#inicio-simples [data-v56-ajuda="abrir"]').click());
    await tour.page.waitForTimeout(300);
    const rever = await tour.page.evaluate(() => {
      const b = document.querySelector('#v56AjudaTexto [data-v58-tour="rever"]');
      if (!b) return { temBotao: false };
      b.click();
      return {
        temBotao: true,
        ajudaFechada: document.getElementById('v56AjudaFundo').hidden,
        tourAberto: !document.getElementById('v58TourFundo').hidden,
        titulo: document.getElementById('v58TourTitulo').textContent,
      };
    });
    await tour.page.keyboard.press('Escape');
    await tour.page.waitForTimeout(250);
    const escFechou = await tour.page.evaluate(() =>
      document.getElementById('v58TourFundo').hidden);
    registrar('v5.8 tour: não repete após visto, rever pela ajuda, Esc fecha',
      naoRepete && rever.temBotao && rever.ajudaFechada && rever.tourAberto &&
      /Decisão do dia/.test(rever.titulo) && escFechou &&
      tour.dialogosNativos.length === 0 && tour.erros.length === 0,
      `diálogos nativos: ${tour.dialogosNativos.length} · erros: ${tour.erros.length}`);
  } finally { await tour.context.close().catch(() => {}); }

  // Cenário de estoque + relatório + fonte + copiar endereço (celular).
  const { context, page, erros, dialogosNativos } = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
  });
  try {
    await page.evaluate(() => {
      const agora = new Date();
      const isoLocal = d => {
        const x = new Date(d);
        x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
        return x.toISOString().slice(0, 16);
      };
      const ontem = new Date(agora.getTime() - 25 * 3600000);
      const amanha = new Date(agora); amanha.setDate(amanha.getDate() + 1);
      const produto = (id, nome, estoque) => {
        const p = {
          id, nome, modelo: 'Transversal', categoria: 'bolsa feminina',
          contextos: 'trabalho', preco: 100, precoStatus: 'confirmado',
          custo: 40, custoStatus: 'confirmado', publico: '', prioridade: 1,
          objecoes: {}, observacoes: '',
          atributos: { capacidade: { valor: 'celular e carteira', status: 'confirmado' } },
          criadoEm: agora.toISOString(), atualizadoEm: agora.toISOString(), versao: 1,
        };
        if (estoque !== undefined) p.estoque = estoque;
        return p;
      };
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        produto('p-sem', 'Bolsa sem estoque', 0),
        produto('p-acab', 'Bolsa acabando', 2),
        produto('p-ok', 'Bolsa com estoque', 12),
        produto('p-ni', 'Bolsa sem informar'),
      ]));
      const ficha = (id, prod, status, publicadoEm, dataGravacao) => ({
        identificacao: { produto: prod, link: '', plataforma: 'TikTok Shop',
          publicadoEm: publicadoEm || '', status },
        planejamento: { objetivo: 'Vendas', gancho: 'Olha o que cabe nessa bolsa.' },
        producao: dataGravacao ? { dataGravacao } : {},
        videoId: id, uid: 'uid-' + id, criadoEm: agora.toISOString(),
        atualizadoEm: agora.toISOString(), versao: 1, origem: 'teste-v58',
      });
      localStorage.setItem('mafe_v5_fichas', JSON.stringify({
        'V58-TOP': ficha('V58-TOP', 'Bolsa sem estoque', 'Publicado', isoLocal(ontem)),
        'V58-VEND': ficha('V58-VEND', 'Bolsa acabando', 'Publicado', isoLocal(ontem)),
        'V58-PLAN': ficha('V58-PLAN', 'Bolsa sem estoque', 'Planejado', '',
          amanha.toISOString().slice(0, 10)),
      }));
      const obs = (video, metricas) => ({
        id: 'obs-' + video, video, metricas, estados: {},
        coletadoEm: agora.toISOString(), periodo: '24 h', origem: 'teste-v58',
        registradoEm: agora.toISOString(), tipo: 'teste',
      });
      localStorage.setItem('mafe_v5_observacoes', JSON.stringify([
        obs('V58-TOP', { Views: 3000, Clicks: 120, Orders: 9, Receita: 900 }),
        obs('V58-VEND', { Views: 2000, Clicks: 80, Orders: 4, Receita: 400 }),
      ]));
      localStorage.setItem('mafe_v5_comentarios', JSON.stringify([
        { id: 'c1', produto: 'Bolsa sem estoque', objecao: 'O que cabe', status: 'aberta' },
        { id: 'c2', produto: 'Bolsa sem estoque', objecao: 'O que cabe', status: 'aberta' },
        { id: 'c3', produto: 'Bolsa sem estoque', objecao: 'O que cabe', status: 'aberta' },
        { id: 'c4', produto: 'Bolsa com estoque', objecao: 'Interior e divisórias', status: 'aberta' },
      ]));
      localStorage.removeItem('mafe_v53_rascunho');
      localStorage.removeItem('mafe_v58_fonte');
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1300);

    const decisao = await page.evaluate(() =>
      (document.getElementById('v55Decisao') || {}).textContent || '');
    registrar('v5.8 estoque: Decisão do dia não sugere bolsa sem estoque',
      /Produzir hoje/.test(decisao) &&
      /Interior e divisórias/.test(decisao) &&
      /dúvida mais pedida é de Bolsa sem estoque, mas ela está sem estoque/.test(decisao) &&
      /Repetir o que vende/.test(decisao) &&
      /variação de Bolsa acabando/.test(decisao) &&
      /mais pedidos é de Bolsa sem estoque, mas ela está sem estoque/.test(decisao) &&
      /Estoque de Bolsa acabando acabando \(2 unidades\)/.test(decisao),
      decisao.replace(/\s+/g, ' ').trim().slice(0, 200));
    const calendario = await page.evaluate(() =>
      (document.getElementById('v56Rotina') || {}).textContent || '');
    registrar('v5.8 estoque: calendário avisa compromisso sem estoque',
      /Produzir\/postar vídeo planejado/.test(calendario) &&
      /Bolsa sem estoque está sem estoque/.test(calendario),
      calendario.replace(/\s+/g, ' ').match(/Produzir\/postar[^]*?estoque[^.]*/)?.[0].slice(0, 140) || '');

    // Selos em Produtos + campo no formulário salvando estoque.
    await page.evaluate(() => window.RadarV52.irParaVista('produtos'));
    await page.waitForTimeout(600);
    const selos = await page.evaluate(() =>
      (document.getElementById('v5pLista') || {}).textContent || '');
    const paginaProdutos = await page.evaluate(() =>
      (document.querySelector('main') || {}).textContent || '');
    registrar('v5.8 estoque: selos sem/acabando/ok/não informado em Produtos',
      /Sem estoque/.test(selos) && /Estoque acabando · 2/.test(selos) &&
      /Estoque · 12/.test(selos) && /Estoque não informado/.test(selos) &&
      !/Próxima melhor gravação:\s*Bolsa sem estoque/.test(paginaProdutos),
      selos.replace(/\s+/g, ' ').match(/Sem estoque[^]*?não informado/)?.[0].slice(0, 140) || '');
    await page.evaluate(() => {
      const cartoes = [...document.querySelectorAll('#v5pLista article.v5-card')];
      const alvo = cartoes.find(c => /Bolsa sem informar/.test(c.textContent));
      alvo.querySelector('[data-v5p-editar]').click();
    });
    await page.waitForTimeout(500);
    const formEstoque = await page.evaluate(() => {
      const campo = document.getElementById('v58Estoque');
      if (!campo) return { tem: false };
      campo.value = '0';
      campo.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('v5pSalvar').click();
      return { tem: true };
    });
    await page.waitForTimeout(600);
    const salvo = await page.evaluate(() => {
      const ps = JSON.parse(localStorage.getItem('mafe_v5_produtos') || '[]');
      const p = ps.find(x => x.nome === 'Bolsa sem informar');
      return {
        estoque: p ? p.estoque : undefined,
        seloNaTela: /Sem estoque/.test(
          (document.getElementById('v5pLista') || {}).textContent || ''),
      };
    });
    registrar('v5.8 estoque: campo no formulário salva 0 informado (não vira vazio)',
      formEstoque.tem && salvo.estoque === 0 && salvo.seloNaTela,
      `estoque salvo: ${salvo.estoque}`);

    // Assistente avisa sem bloquear ao escolher bolsa sem estoque.
    await page.evaluate(() => {
      window.RadarV53.definirRascunho({ passo: 0, produto: '', objetivo: '',
        gancho: '', checklist: {}, conferir: {} });
      window.RadarV52.irParaVista('criar');
    });
    await page.waitForTimeout(600);
    await page.evaluate(() =>
      document.querySelector('[data-v53-produto="Bolsa sem estoque"]').click());
    await page.waitForTimeout(500);
    const assistente = await page.evaluate(() => ({
      aviso: (document.querySelector('[data-v58-estoque-aviso]') || {}).textContent || '',
      seloOpcao: /Sem estoque/.test(
        (document.querySelector('[data-v53-produto="Bolsa sem estoque"]') || {}).textContent || ''),
      continuarExiste: !!document.querySelector('[data-v53-acao="continuar"]'),
    }));
    registrar('v5.8 estoque: assistente avisa sem estoque sem bloquear',
      /está sem estoque/.test(assistente.aviso) && assistente.seloOpcao &&
      assistente.continuarExiste,
      assistente.aviso.slice(0, 130));

    // Relatório para o WhatsApp: copia com conteúdo conferido + fallback.
    await page.evaluate(() => window.RadarV52.irParaVista('resultados'));
    await page.waitForTimeout(600);
    await page.evaluate(() => {
      window.__copiado58 = null;
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: t => { window.__copiado58 = t; return Promise.resolve(); } },
      });
      document.querySelector('[data-v58-acao="whatsapp"]').click();
    });
    await page.waitForTimeout(400);
    const whats = await page.evaluate(() => ({
      texto: window.__copiado58 || '',
      aviso: (document.getElementById('v53RelatorioAviso') || {}).textContent || '',
    }));
    registrar('v5.8 relatório WhatsApp: copia formatado, sem inventar número',
      /Radar Criativo Mafê — relatório da semana/.test(whats.texto) &&
      /\*Pedidos registrados:\* 13/.test(whats.texto) &&
      /não registrado|nunca como zero/.test(whats.texto) &&
      /Relatório copiado/.test(whats.aviso),
      whats.texto.replace(/\n/g, ' | ').slice(0, 180));
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: () => Promise.reject(new Error('bloqueado')) },
      });
      document.querySelector('[data-v58-acao="whatsapp"]').click();
    });
    await page.waitForTimeout(500);
    const fallback = await page.evaluate(() => ({
      dialogoAberto: document.getElementById('uiDialog').open,
      texto: document.getElementById('uiDialogText').value,
      selecionado: document.getElementById('uiDialogText').selectionStart === 0 &&
        document.getElementById('uiDialogText').selectionEnd > 20,
    }));
    await page.evaluate(() =>
      [...document.querySelectorAll('#uiDialogBtns button')]
        .find(b => b.textContent === 'Fechar').click());
    await page.waitForTimeout(300);
    registrar('v5.8 relatório WhatsApp: fallback mostra texto selecionado na página',
      fallback.dialogoAberto && /relatório da semana/.test(fallback.texto) &&
      fallback.selecionado,
      fallback.texto.replace(/\n/g, ' | ').slice(0, 120));

    // Copiar endereço: fallback honesto na página quando clipboard falha.
    await page.evaluate(() => window.RadarV52.irParaVista('inicio'));
    await page.waitForTimeout(600);
    await page.evaluate(() =>
      document.querySelector('[data-v58-acao="copiar-endereco"]').click());
    await page.waitForTimeout(500);
    const endereco = await page.evaluate(() => ({
      dialogoAberto: document.getElementById('uiDialog').open,
      texto: document.getElementById('uiDialogText').value,
      href: window.location.href,
    }));
    await page.evaluate(() =>
      [...document.querySelectorAll('#uiDialogBtns button')]
        .find(b => b.textContent === 'Fechar').click());
    await page.waitForTimeout(300);
    registrar('v5.8 copiar endereço: fallback mostra o endereço para copiar à mão',
      endereco.dialogoAberto && endereco.texto === endereco.href,
      endereco.texto.slice(0, 110));

    // Letra maior: liga, aumenta, persiste, sem rolagem horizontal.
    const fonteAntes = await page.evaluate(() =>
      parseFloat(getComputedStyle(
        document.querySelector('#inicio-simples .v52-card p')).fontSize));
    await page.evaluate(() =>
      document.querySelector('#inicio-simples [data-v58-acao="fonte"]').click());
    await page.waitForTimeout(400);
    const fonte = await page.evaluate(() => ({
      classe: document.body.classList.contains('v58-fonte-grande'),
      tamanho: parseFloat(getComputedStyle(
        document.querySelector('#inicio-simples .v52-card p')).fontSize),
      pref: JSON.parse(localStorage.getItem('mafe_v58_fonte') || 'null'),
      pressionado: document.querySelector('#inicio-simples [data-v58-acao="fonte"]')
        .getAttribute('aria-pressed'),
      rolagem: Math.max(document.documentElement.scrollWidth,
        (document.querySelector('.main') || document.body).scrollWidth),
      largura: window.innerWidth,
    }));
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1200);
    const fontePersistiu = await page.evaluate(() =>
      document.body.classList.contains('v58-fonte-grande'));
    registrar('v5.8 letra maior: liga, aumenta, persiste, sem rolagem horizontal',
      fonte.classe && fonte.tamanho > fonteAntes && fontePersistiu &&
      fonte.pref && fonte.pref.tamanho === 'grande' &&
      fonte.pressionado === 'true' && fonte.rolagem <= fonte.largura + 2,
      `${fonteAntes}px → ${fonte.tamanho}px · conteúdo ${fonte.rolagem}px × tela ${fonte.largura}px`);
    registrar('v5.8 celular 390px: zero diálogos nativos e zero erros',
      dialogosNativos.length === 0 && erros.length === 0,
      `diálogos nativos: ${dialogosNativos.join(' | ') || 'nenhum'} · erros: ${erros.slice(0, 2).join(' | ')}`);
  } finally { await context.close().catch(() => {}); }

  // Computador: tour não aparece para quem já viu; avançado intacto.
  const desk = await abrirPagina(browser,
    { viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
  try {
    await desk.page.waitForTimeout(600);
    const info = await desk.page.evaluate(() => {
      const avancado = document.querySelector('[data-v52-modo="avancado"]');
      avancado.click();
      return new Promise(resolve => setTimeout(() => {
        const secoesVisiveis = [...document.querySelectorAll('main section[id]')]
          .filter(s => getComputedStyle(s).display !== 'none').length;
        document.querySelector('[data-v52-modo="simples"]').click();
        setTimeout(() => resolve({
          secoesVisiveis,
          tourOculto: document.getElementById('v58TourFundo').hidden,
          rolagem: Math.max(document.documentElement.scrollWidth,
            (document.querySelector('.main') || document.body).scrollWidth),
          largura: window.innerWidth,
        }), 400);
      }, 500));
    });
    registrar('v5.8 computador 1280px: avançado intacto, sem rolagem, zero erros',
      info.secoesVisiveis >= 100 && info.tourOculto &&
      info.rolagem <= info.largura + 2 &&
      desk.erros.length === 0 && desk.dialogosNativos.length === 0,
      `${info.secoesVisiveis} seções no avançado · conteúdo ${info.rolagem}px × tela ${info.largura}px`);
  } finally { await desk.context.close().catch(() => {}); }
}

async function fase59(browser) {
  // Celular: identidade, estado vazio honesto, comentário rápido,
  // aprendizados, WhatsApp com aprendizados e alerta de backup.
  const { context, page, erros, dialogosNativos } = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 },
    isMobile: true, hasTouch: true, deviceScaleFactor: 2,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) ' +
      'AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });
  try {
    await page.waitForTimeout(600);
    const vazio = await page.evaluate(() => {
      const cab = document.querySelector('.head');
      const zoom = document.querySelector('.ui-zoom-controls');
      const alternador = document.querySelector('.v52-toggle');
      const titulo = document.querySelector('.head-left');
      return {
        h1: (document.querySelector('.head h1') || {}).textContent || '',
        marca: !!document.querySelector('.head .v59-marca svg'),
        alertaBackup: !!document.getElementById('v59BackupAlerta'),
        botaoComentario: !!document.querySelector('[data-v59-acao="abrir-comentario"]'),
        alturaCabecalho: Math.round(cab.getBoundingClientRect().height),
        umaLinha: Math.abs(titulo.getBoundingClientRect().top -
          zoom.getBoundingClientRect().top) <= 12 &&
          Math.abs(zoom.getBoundingClientRect().top -
            alternador.getBoundingClientRect().top) <= 6,
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: window.innerWidth,
      };
    });
    registrar('v5.9 identidade Mafê no cabeçalho simples, uma linha no celular',
      /Mafê Bolsas/.test(vazio.h1) && vazio.marca && vazio.umaLinha &&
      vazio.alturaCabecalho <= 84 && vazio.rolagem <= vazio.largura + 2,
      `h1 "${vazio.h1.trim()}" · altura ${vazio.alturaCabecalho}px`);
    registrar('v5.9 sem dados: sem alerta de backup, botão de comentário presente',
      !vazio.alertaBackup && vazio.botaoComentario);

    await page.evaluate(() => window.RadarV52.irParaVista('resultados'));
    await page.waitForTimeout(600);
    const aprendVazio = await page.evaluate(() =>
      (document.getElementById('v59Aprendizados') || {}).textContent || '');
    registrar('v5.9 aprendizados sem dados: frases honestas, sem conclusão inventada',
      /O que aprendemos na semana/.test(aprendVazio) &&
      /Ainda não dá para dizer qual abertura vende mais/.test(aprendVazio) &&
      /Nenhuma dúvida de cliente foi registrada/.test(aprendVazio) &&
      /Nenhuma meta foi escolhida/.test(aprendVazio),
      aprendVazio.replace(/\s+/g, ' ').slice(0, 160));

    // Cenário fictício completo + backup vencido há 10 dias.
    await page.evaluate(() => {
      const agora = new Date();
      const ontem = new Date(agora.getTime() - 25 * 3600000);
      const isoLocal = d => {
        const x = new Date(d);
        x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
        return x.toISOString().slice(0, 16);
      };
      const pngValida = 'data:image/png;base64,' +
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';
      const produto = (id, nome, foto) => ({
        id, nome, foto: foto || '', modelo: 'Transversal',
        categoria: 'bolsa feminina', contextos: 'trabalho',
        preco: 100, precoStatus: 'confirmado',
        custo: 40, custoStatus: 'confirmado', estoque: 12,
        publico: '', prioridade: 1, objecoes: {}, observacoes: '',
        atributos: { capacidade: { valor: 'celular e carteira', status: 'confirmado' } },
        criadoEm: agora.toISOString(), atualizadoEm: agora.toISOString(), versao: 1,
      });
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        produto('p-cabe', 'Bolsa transversal preta', pngValida),
        produto('p-preco', 'Bolsa de ombro caramelo'),
      ]));
      const ficha = (id, prod, gancho) => ({
        identificacao: { produto: prod, link: '', plataforma: 'TikTok Shop',
          publicadoEm: isoLocal(ontem), status: 'Publicado' },
        planejamento: { objetivo: 'Vendas', gancho },
        producao: {}, videoId: id, uid: 'uid-' + id,
        criadoEm: agora.toISOString(), atualizadoEm: agora.toISOString(),
        versao: 1, origem: 'teste-v59',
      });
      localStorage.setItem('mafe_v5_fichas', JSON.stringify({
        'V59-CABE1': ficha('V59-CABE1', 'Bolsa transversal preta', 'Olha o que cabe nessa bolsa.'),
        'V59-CABE2': ficha('V59-CABE2', 'Bolsa transversal preta', 'Veja o espaço por dentro dela.'),
        'V59-PRECO': ficha('V59-PRECO', 'Bolsa de ombro caramelo', 'Essa bolsa custa bem menos do que parece.'),
      }));
      const obs = (video, metricas) => ({
        id: 'obs-' + video, video, metricas, estados: {},
        coletadoEm: agora.toISOString(), periodo: '24 h', origem: 'teste-v59',
        registradoEm: agora.toISOString(), tipo: 'teste',
      });
      localStorage.setItem('mafe_v5_observacoes', JSON.stringify([
        obs('V59-CABE1', { Views: 2000, Clicks: 60, Orders: 5, Receita: 500 }),
        obs('V59-CABE2', { Views: 1500, Clicks: 40, Orders: 2, Receita: 200 }),
        obs('V59-PRECO', { Views: 4000, Clicks: 80, Orders: 0 }),
      ]));
      localStorage.setItem('mafe_v5_comentarios', JSON.stringify([
        { id: 'c59-1', video: '', produto: 'Bolsa transversal preta',
          texto: 'Cabe uma garrafa de água?', data: agora.toISOString().slice(0, 10),
          tipo: 'Dúvida', objecao: 'O que cabe', resposta: '',
          videoResposta: true, status: 'Aberto',
          registradoEm: agora.toISOString() },
      ]));
      localStorage.setItem('mafe_v56_meta',
        JSON.stringify({ tipo: 'pedidos', alvo: 5 }));
      localStorage.setItem('mafe_v5_ultimo_backup', JSON.stringify({
        em: new Date(agora.getTime() - 10 * 86400000).toISOString(),
      }));
      localStorage.removeItem('mafe_v53_rascunho');
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1300);

    const alerta = await page.evaluate(() => {
      const el = document.getElementById('v59BackupAlerta');
      return {
        visivel: !!el && el.offsetParent !== null,
        texto: el ? el.textContent : '',
        botao: !!document.querySelector('[data-v59-acao="backup-agora"]'),
      };
    });
    registrar('v5.9 alerta de backup vencido bem visível com botão',
      alerta.visivel && alerta.botao && /há 10 dias/.test(alerta.texto),
      alerta.texto.replace(/\s+/g, ' ').slice(0, 140));

    // Registrar comentário rápido (com HTML no texto) alimenta a Decisão.
    await page.evaluate(() =>
      document.querySelector('[data-v59-acao="abrir-comentario"]').click());
    await page.waitForTimeout(400);
    const form = await page.evaluate(() => {
      const sel = document.getElementById('v59Bolsa');
      sel.value = 'Bolsa transversal preta';
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      document.getElementById('v59Texto').value =
        '<img src=x onerror="window.__xss59=1"> Cabe um caderno grande?';
      document.getElementById('v59Duvida').value = 'O que cabe';
      return {
        formAberto: !document.getElementById('v59ComentarioForm').hidden,
        foto: !!(document.querySelector('#v59BolsaFoto img') || {}).src,
      };
    });
    await page.evaluate(() =>
      document.querySelector('#v59ComentarioForm [type="submit"]').click());
    await page.waitForTimeout(800);
    const salvo = await page.evaluate(() => {
      const cs = JSON.parse(localStorage.getItem('mafe_v5_comentarios') || '[]');
      const ultimo = cs[cs.length - 1] || {};
      return {
        total: cs.length,
        texto: ultimo.texto || '',
        objecao: ultimo.objecao || '',
        produto: ultimo.produto || '',
        status: ultimo.status || '',
        aviso: (document.getElementById('v59ComentarioAviso') || {}).textContent || '',
        decisao: (document.getElementById('v55Decisao') || {}).textContent || '',
        xss: window.__xss59 || 0,
        imgInjetada: !!document.querySelector('#inicio-simples img[src="x"]'),
      };
    });
    registrar('v5.9 comentário rápido: salva na base, foto da bolsa, alimenta Produzir hoje',
      form.formAberto && form.foto && salvo.total === 2 &&
      salvo.objecao === 'O que cabe' && salvo.produto === 'Bolsa transversal preta' &&
      salvo.status === 'Aberto' && /entrou na fila de vídeos/.test(salvo.aviso) &&
      /Produzir hoje/.test(salvo.decisao) && /2 comentários pedindo/.test(salvo.decisao),
      salvo.aviso.slice(0, 120));
    registrar('v5.9 comentário com HTML é escapado, nada executa',
      salvo.xss === 0 && !salvo.imgInjetada &&
      salvo.texto.indexOf('<img') === 0);

    // Aprendizados com dados + WhatsApp contendo o resumo.
    await page.evaluate(() => window.RadarV52.irParaVista('resultados'));
    await page.waitForTimeout(700);
    const aprend = await page.evaluate(() => ({
      bloco: (document.getElementById('v59Aprendizados') || {}).textContent || '',
      relatorio: window.RadarV53.textoRelatorio(),
    }));
    registrar('v5.9 aprendizados com dados: abertura, dúvida, lucro, parar e meta',
      /abertura “O que cabe \/ espaço” foi a que mais vendeu/.test(aprend.bloco) &&
      /dúvida mais comentada foi “O que cabe”/.test(aprend.bloco) &&
      /maior lucro estimado foi Bolsa transversal preta, com R\$ 420,00/.test(aprend.bloco) &&
      /Pare de repetir igual o vídeo de Bolsa de ombro caramelo/.test(aprend.bloco) &&
      /Meta da semana atingida, com 7 de 5 pedidos registrados/.test(aprend.bloco) &&
      /O QUE APRENDEMOS NA SEMANA/.test(aprend.relatorio),
      aprend.bloco.replace(/\s+/g, ' ').slice(0, 220));
    await page.evaluate(() => {
      window.__copiado59 = null;
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: t => { window.__copiado59 = t; return Promise.resolve(); } },
      });
      document.querySelector('[data-v58-acao="whatsapp"]').click();
    });
    await page.waitForTimeout(500);
    const whats = await page.evaluate(() => window.__copiado59 || '');
    registrar('v5.9 WhatsApp inclui o que aprendemos na semana',
      /relatório da semana/.test(whats) &&
      /O QUE APRENDEMOS NA SEMANA/.test(whats) &&
      /O que cabe \/ espaço/.test(whats),
      whats.replace(/\n/g, ' | ').slice(0, 200));

    // Fazer backup pelo alerta: gera arquivo e o aviso some.
    await page.evaluate(() => window.RadarV52.irParaVista('inicio'));
    await page.waitForTimeout(600);
    const downloadPromise = page.waitForEvent('download', { timeout: 15000 })
      .catch(() => null);
    await page.evaluate(() =>
      document.querySelector('[data-v59-acao="backup-agora"]').click());
    const download = await downloadPromise;
    await page.waitForTimeout(1200);
    const depoisBackup = await page.evaluate(() => ({
      alerta: !!document.getElementById('v59BackupAlerta'),
      ultimo: JSON.parse(localStorage.getItem('mafe_v5_ultimo_backup') || 'null'),
    }));
    registrar('v5.9 fazer backup pelo alerta gera arquivo e o aviso some',
      !!download && /backup_v9/.test(download.suggestedFilename()) &&
      !depoisBackup.alerta && !!depoisBackup.ultimo,
      download ? download.suggestedFilename() : 'sem download');
    registrar('v5.9 celular 390px: zero diálogos nativos e zero erros',
      dialogosNativos.length === 0 && erros.length === 0,
      `diálogos nativos: ${dialogosNativos.join(' | ') || 'nenhum'} · erros: ${erros.slice(0, 2).join(' | ')}`);
  } finally { await context.close().catch(() => {}); }

  // Computador: identidade, aprendizados e avançado intacto.
  const desk = await abrirPagina(browser,
    { viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
  try {
    await desk.page.waitForTimeout(600);
    const info = await desk.page.evaluate(() => {
      const h1Simples = (document.querySelector('.head h1') || {}).textContent || '';
      const subSimples = (document.querySelector('.head-left p') || {}).textContent || '';
      document.querySelector('[data-v52-modo="avancado"]').click();
      return new Promise(resolve => setTimeout(() => {
        const secoesVisiveis = [...document.querySelectorAll('main section[id]')]
          .filter(s => getComputedStyle(s).display !== 'none').length;
        const h1Avancado = (document.querySelector('.head h1') || {}).textContent || '';
        document.querySelector('[data-v52-modo="simples"]').click();
        setTimeout(() => resolve({
          h1Simples, subSimples, h1Avancado, secoesVisiveis,
          aprendizados: !!document.getElementById('v59Aprendizados'),
          rolagem: Math.max(document.documentElement.scrollWidth,
            (document.querySelector('.main') || document.body).scrollWidth),
          largura: window.innerWidth,
        }), 500);
      }, 500));
    });
    registrar('v5.9 computador 1280px: identidade só no simples, avançado intacto',
      /Mafê Bolsas/.test(info.h1Simples) && /Radar Criativo/.test(info.subSimples) &&
      /Radar Criativo Mafê/.test(info.h1Avancado) &&
      info.secoesVisiveis >= 100 && info.aprendizados &&
      info.rolagem <= info.largura + 2 &&
      desk.erros.length === 0 && desk.dialogosNativos.length === 0,
      `${info.secoesVisiveis} seções no avançado · conteúdo ${info.rolagem}px × tela ${info.largura}px`);
  } finally { await desk.context.close().catch(() => {}); }
}

async function fase60(browser) {
  // ===== v6.0 uso real do zero (celular 390px): sem produto → trilha →
  // candidato → amostra → produto → vídeo → lembretes. Digitação real
  // nos campos numéricos (orçamento, preço cotado, taxa). =====
  const zero = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  let backupZero = null;
  try {
    const page = zero.page;
    const inicio = await page.evaluate(() => ({
      trilha: (document.getElementById('v60TrilhaInicio') || {}).textContent || '',
      decisao: (document.getElementById('v55Decisao') || {}).textContent || '',
      rotina: (document.getElementById('v56Rotina') || {}).textContent || '',
      comecandoAntigo: (() => { const c = document.querySelector('[data-v52-comecando]');
        return c ? getComputedStyle(c).display : 'ausente'; })(),
      alertaBackup: !!document.getElementById('v59BackupAlerta'),
      rolagem: Math.max(document.documentElement.scrollWidth,
        (document.querySelector('.main') || document.body).scrollWidth),
      largura: window.innerWidth,
    }));
    registrar('v6.0 do zero: trilha no Início passo 1 de 8, sem cobrança de métrica/venda',
      /Começando do zero/.test(inicio.trilha) && /Passo 1 de 8/.test(inicio.trilha) &&
      /orçamento das amostras/i.test(inicio.trilha) &&
      /começando do zero/i.test(inicio.decisao) &&
      !/Repetir o que vende|Parar de insistir/.test(inicio.decisao) &&
      /próximo passo da trilha/.test(inicio.rotina) &&
      inicio.comecandoAntigo === 'none' && !inicio.alertaBackup &&
      inicio.rolagem <= inicio.largura + 2,
      inicio.trilha.replace(/\s+/g, ' ').trim().slice(0, 140));
    fs.mkdirSync(saida, { recursive: true });
    await page.screenshot({ path: path.join(saida, 'v60-celular-trilha.png') });

    // Passo 1: orçamento digitado de verdade, com vírgula.
    await page.click('#v60TrilhaInicio [data-v60-orcamento]');
    await page.keyboard.type('300,00');
    await page.click('#v60TrilhaInicio [data-v60-feito="1"]');
    await page.waitForTimeout(400);
    const passo2 = await page.evaluate(() => ({
      orcamento: JSON.parse(localStorage.getItem('mafe_v60_trilha')).orcamento,
      texto: document.getElementById('v60TrilhaInicio').textContent,
    }));
    registrar('v6.0 passo 1: orçamento digitado 300,00 salvo como 300 e passo 2 em destaque',
      passo2.orcamento === 300 && /Passo 2 de 8/.test(passo2.texto) &&
      /modelos candidatos/.test(passo2.texto) && /Rafa à tarde/.test(passo2.texto),
      `orçamento ${passo2.orcamento}`);

    // Passo 2: candidato com preço cotado digitado (42,90).
    await page.fill('#v60TrilhaInicio [data-v60-cand="nome"]', 'Bolsa transversal teste');
    await page.fill('#v60TrilhaInicio [data-v60-cand="fornecedor"]', 'Fornecedor Teste');
    await page.fill('#v60TrilhaInicio [data-v60-cand="link"]', 'https://exemplo.invalid/bolsa');
    await page.click('#v60TrilhaInicio [data-v60-cand="preco"]');
    await page.keyboard.type('42,90');
    await page.fill('#v60TrilhaInicio [data-v60-nota="2"]', 'Comparar com a de ombro');
    await page.click('#v60TrilhaInicio [data-v60-cand-add]');
    await page.waitForTimeout(400);
    const candidato = await page.evaluate(() => ({
      candidatos: JSON.parse(localStorage.getItem('mafe_v60_candidatos') || '[]'),
      produtos: JSON.parse(localStorage.getItem('mafe_v5_produtos') || '[]'),
      nota: JSON.parse(localStorage.getItem('mafe_v60_trilha')).passos[2].nota,
      texto: document.getElementById('v60TrilhaInicio').textContent,
    }));
    registrar('v6.0 candidato guardado sem virar produto/estoque, preço cotado 42,90 exato',
      candidato.candidatos.length === 1 &&
      candidato.candidatos[0].precoCotado === 42.9 &&
      candidato.candidatos[0].status === 'candidato' &&
      candidato.produtos.length === 0 &&
      candidato.nota === 'Comparar com a de ombro' &&
      /não é estoque nem custo confirmado/.test(candidato.texto),
      JSON.stringify(candidato.candidatos[0]).slice(0, 140));
    await page.click('#v60TrilhaInicio [data-v60-feito="2"]');
    await page.waitForTimeout(300);

    // Passo 3: amostra pedida; desfazer e refazer o passo.
    await page.click('#v60TrilhaInicio [data-v60-cand-status]');
    await page.waitForTimeout(300);
    await page.click('#v60TrilhaInicio [data-v60-feito="3"]');
    await page.waitForTimeout(300);
    const passo4 = await page.evaluate(() =>
      document.getElementById('v60TrilhaInicio').textContent);
    registrar('v6.0 passo 3: amostra pedida marcada e passo 4 (medir/pesar/fotografar) em destaque',
      /Passo 4 de 8/.test(passo4) && /tripé/.test(passo4) &&
      /amostra pedida/.test(passo4),
      passo4.replace(/\s+/g, ' ').trim().slice(0, 140));

    // Passo 4: checklist + amostra chegou + virar produto.
    await page.evaluate(() => {
      document.querySelector('#v60TrilhaInicio [data-v60-check="p4-medidas"]').click();
      document.querySelector('#v60TrilhaInicio [data-v60-check="p4-fotos"]').click();
      document.querySelector('#v60TrilhaInicio [data-v60-cand-status]').click();
    });
    await page.waitForTimeout(400);
    await page.evaluate(() =>
      document.querySelector('#v60TrilhaInicio [data-v60-cand-produto]').click());
    await page.waitForTimeout(500);
    const virou = await page.evaluate(() => ({
      produtos: JSON.parse(localStorage.getItem('mafe_v5_produtos') || '[]'),
      candidato: JSON.parse(localStorage.getItem('mafe_v60_candidatos'))[0],
      checklist: JSON.parse(localStorage.getItem('mafe_v60_trilha')).checklist,
    }));
    registrar('v6.0 amostra vira produto sem estoque inventado, custo cotado pendente',
      virou.produtos.length === 1 &&
      virou.produtos[0].nome === 'Bolsa transversal teste' &&
      !('estoque' in virou.produtos[0]) &&
      virou.produtos[0].custo === 42.9 &&
      virou.produtos[0].custoStatus === 'pendente' &&
      virou.candidato.status === 'virou-produto' &&
      virou.checklist['p4-medidas'] === true && virou.checklist['p4-fotos'] === true,
      JSON.stringify(virou.produtos[0]).slice(0, 160));
    await page.click('#v60TrilhaInicio [data-v60-feito="4"]');
    await page.waitForTimeout(300);

    // Passo 5: simulador com taxa digitada 12,5 (vírgula) = salvo 12.5.
    await page.evaluate(() =>
      document.querySelector('#v60TrilhaInicio [data-v52-abrir="preco-e-lucro"]').click());
    await page.waitForTimeout(600);
    await page.fill('#v57Preco', '99,90');
    await page.click('#v57Taxa');
    await page.keyboard.type('12,5');
    await page.fill('#v57Frete', '5');
    await page.fill('#v57Desconto', '0');
    await page.waitForTimeout(400);
    const sim = await page.evaluate(() => ({
      premissas: JSON.parse(localStorage.getItem('mafe_v57_simulador')),
      resultado: document.getElementById('v57Resultado').textContent,
    }));
    // 99,90 − 12,4875 (12,5%) − 42,90 − 5 = 39,5125 → R$ 39,51
    registrar('v6.0 passo 5: taxa digitada 12,5 salva como 12.5 e sobra conferida à mão',
      sim.premissas.taxaPct === 12.5 && sim.premissas.preco === 99.9 &&
      /Sobram R\$ 39,51 por pedido/.test(sim.resultado),
      `taxa ${sim.premissas.taxaPct} · ${sim.resultado.replace(/\s+/g, ' ').trim().slice(0, 90)}`);
    await page.evaluate(() => window.RadarV52.irParaVista('inicio'));
    await page.waitForTimeout(500);
    await page.click('#v60TrilhaInicio [data-v60-feito="5"]');
    await page.waitForTimeout(300);

    // Passo 6: checklist genérico, sem promessa de aprovação.
    const passo6 = await page.evaluate(() => {
      document.querySelector('#v60TrilhaInicio [data-v60-check="p6-conta"]').click();
      return document.getElementById('v60TrilhaInicio').textContent;
    });
    registrar('v6.0 passo 6: TikTok Shop genérico, sem prometer aprovação nem regra afirmada',
      /Passo 6 de 8/.test(passo6) && /não promete aprovação/.test(passo6) &&
      /documentos/i.test(passo6) && /recebimento/i.test(passo6) &&
      /postagem/i.test(passo6),
      passo6.replace(/\s+/g, ' ').trim().slice(0, 140));
    await page.click('#v60TrilhaInicio [data-v60-feito="6"]');
    await page.waitForTimeout(300);

    // Passo 7: avatar com IA (checklist ok/fotos) e feito.
    const passo7 = await page.evaluate(() => {
      document.querySelector('#v60TrilhaInicio [data-v60-check="p7-ok"]').click();
      document.querySelector('#v60TrilhaInicio [data-v60-check="p7-fotos"]').click();
      return document.getElementById('v60TrilhaInicio').textContent;
    });
    registrar('v6.0 passo 7: avatar com IA com ok, fotos reais, voz e aprovação dela',
      /Passo 7 de 8/.test(passo7) && /Preparar o avatar com IA/.test(passo7) &&
      /ok dela/i.test(passo7) && /luz natural/.test(passo7) &&
      /voz real dela/.test(passo7) && /aprovação dela/.test(passo7) &&
      !/tímid/i.test(passo7),
      passo7.replace(/\s+/g, ' ').trim().slice(0, 160));
    await page.click('#v60TrilhaInicio [data-v60-feito="7"]');
    await page.waitForTimeout(300);
    const passo8 = await page.evaluate(() =>
      document.getElementById('v60TrilhaInicio').textContent);
    registrar('v6.0 passo 8: 4 tipos de vídeo, sem aparecer, IA identificada e bolsa fiel',
      /Passo 8 de 8/.test(passo8) && /apresentação/i.test(passo8) &&
      /retenção/i.test(passo8) && /curtida, salvamento e compartilhamento/i.test(passo8) &&
      /até 10 segundos/.test(passo8) &&
      passo8.includes('Gostou? Então clica aqui no carrinho e garante já a sua.') &&
      /sem aparecer/i.test(passo8) && /tripé/.test(passo8) &&
      /identificar o uso de IA/.test(passo8) && /bolsa fiel à real/.test(passo8),
      passo8.replace(/\s+/g, ' ').trim().slice(0, 160));

    // Passo 8: assistente enxerga a bolsa recém-cadastrada (correção 1)
    // e salva o primeiro vídeo publicado.
    await page.evaluate(() =>
      document.querySelector('#v60TrilhaInicio [data-v52-vista-ir="criar"]').click());
    await page.waitForTimeout(600);
    const assistente = await page.evaluate(() => ({
      opcao: !!document.querySelector(
        '#assistente-criar [data-v53-produto="Bolsa transversal teste"]'),
      texto: document.getElementById('assistente-criar').textContent,
    }));
    registrar('v6.0 correção 1: Criar vídeo enxerga bolsa recém-cadastrada sem recarregar',
      assistente.opcao && /Bolsa transversal teste/.test(assistente.texto),
      assistente.texto.replace(/\s+/g, ' ').trim().slice(0, 110));
    await page.evaluate(() =>
      document.querySelector('#assistente-criar [data-v53-produto="Bolsa transversal teste"]').click());
    await page.waitForTimeout(300);
    for (let i = 0; i < 6; i++) {
      await page.evaluate(() => {
        const objetivo = document.querySelector('#assistente-criar [data-v53-objetivo="Vendas"]');
        if (objetivo && objetivo.getAttribute('aria-pressed') !== 'true') objetivo.click();
        const formato = document.querySelector('#assistente-criar [data-v53-formato="avatar-ia"]');
        if (formato && formato.getAttribute('aria-pressed') !== 'true') formato.click();
        const continuar = document.querySelector('#assistente-criar [data-v53-acao="continuar"]');
        if (continuar) continuar.click();
      });
      await page.waitForTimeout(300);
    }
    await page.evaluate(() =>
      document.querySelector('#assistente-criar [data-v53-acao="salvar-publicado"]').click());
    await page.waitForTimeout(600);
    const publicado = await page.evaluate(() => {
      const fichas = JSON.parse(localStorage.getItem('mafe_v5_fichas') || '{}');
      const ids = Object.keys(fichas);
      return { ids, status: ids.length ? fichas[ids[0]].identificacao.status : '' };
    });
    registrar('v6.0 passo 8: primeiro vídeo salvo como publicado pelo assistente',
      publicado.ids.length === 1 && publicado.status === 'Publicado',
      publicado.ids.join(','));
    const videoId = publicado.ids[0];

    // Abrir ficha do vídeo próprio (correção 3) a partir de Meus vídeos.
    await page.evaluate(() => window.RadarV52.irParaVista('videos'));
    await page.waitForTimeout(600);
    const vereditos = await page.evaluate(() =>
      document.getElementById('meus-videos-resumo').textContent);
    registrar('v6.0 correção 6: vereditos explicados em uma frase cada em Meus vídeos',
      /Vendendo/.test(vereditos) && /pelo menos 1 pedido registrado/.test(vereditos) &&
      /Promissor/.test(vereditos) && /10 ou mais cliques/.test(vereditos) &&
      /Fraco/.test(vereditos) && /30\+ cliques ou 3\.000\+/.test(vereditos) &&
      /Cedo para saber/.test(vereditos),
      vereditos.replace(/\s+/g, ' ').trim().slice(0, 160));
    await page.evaluate(id =>
      document.querySelector(`#meus-videos-resumo [data-v60-ficha="${id}"]`).click(), videoId);
    await page.waitForTimeout(800);
    const ficha = await page.evaluate(() => ({
      vista: document.body.dataset.v52View,
      seletor: document.getElementById('v5FichaVideo').value,
      opcao: [...document.getElementById('v5FichaVideo').options]
        .map(o => o.textContent).join(' | '),
      corpo: document.getElementById('v5FichaCorpo').textContent,
      fichaVisivel: getComputedStyle(document.getElementById('ficha-video')).display !== 'none',
    }));
    registrar('v6.0 correção 3: Abrir ficha abre a ficha do vídeo próprio, sem beco',
      ficha.vista === 'videos' && ficha.seletor === videoId && ficha.fichaVisivel &&
      /meu vídeo/.test(ficha.opcao) && /Bolsa transversal teste/.test(ficha.corpo),
      `seletor ${ficha.seletor} · ${ficha.opcao.slice(0, 120)}`);

    // Passo 8 feito; lembrete de 7 dias visível e distinguível.
    await page.evaluate(() => window.RadarV52.irParaVista('inicio'));
    await page.waitForTimeout(500);
    await page.click('#v60TrilhaInicio [data-v60-feito="8"]');
    await page.waitForTimeout(600);
    const fim = await page.evaluate(() => ({
      trilha: (document.getElementById('v60TrilhaInicio') || {}).textContent || '',
      secao: document.getElementById('comecando-do-zero').textContent,
      rotina: document.getElementById('v56Rotina').textContent,
      decisao: document.getElementById('v55Decisao').textContent,
      faseZero: window.RadarV60.emFaseZero(),
    }));
    registrar('v6.0 trilha concluída (v6.1: cartão some do Início) e lembrete de 7 dias na Rotina',
      fim.trilha === '' && /Trilha concluída/.test(fim.secao) && !fim.faseZero &&
      /Lembretes depois desta semana/.test(fim.rotina) &&
      /Registrar números de 7 dias — Bolsa transversal teste/.test(fim.rotina) &&
      fim.rotina.includes('Vídeo ' + videoId) &&
      /Registrar números de 24 horas — Bolsa transversal teste/.test(fim.rotina),
      fim.rotina.replace(/\s+/g, ' ').match(/Lembretes depois[^]*/)?.[0].slice(0, 170) || '');

    // Persiste ao recarregar + backup 9 leva trilha e candidatos.
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1200);
    const persistiu = await page.evaluate(async () => {
      const { payload } = await window.RadarV5.montarBackup();
      return {
        trilha: (document.getElementById('v60TrilhaInicio') || {}).textContent || '',
        secao: document.getElementById('comecando-do-zero').textContent,
        formato: payload.backupFormat,
        temTrilha: !!payload.localData.mafe_v60_trilha,
        temCandidatos: !!payload.localData.mafe_v60_candidatos,
        preferencia: window.RadarV5.PREFERENCIAS.has('mafe_v60_trilha'),
        colecao: !!window.RadarV5.COLECOES.mafe_v60_candidatos,
        backup: JSON.stringify(payload),
      };
    });
    backupZero = persistiu.backup;
    registrar('v6.0 trilha persiste ao recarregar (cartão fora do Início) e viaja no backup 9',
      persistiu.trilha === '' && /Trilha concluída/.test(persistiu.secao) &&
      persistiu.formato === 9 &&
      persistiu.temTrilha && persistiu.temCandidatos &&
      persistiu.preferencia && persistiu.colecao,
      `formato ${persistiu.formato} · trilha ${persistiu.temTrilha} · candidatos ${persistiu.temCandidatos}`);
    registrar('v6.0 celular 390px do zero: zero erros e zero diálogos nativos',
      zero.erros.length === 0 && zero.dialogosNativos.length === 0,
      zero.erros.slice(0, 3).join(' | '));
  } finally { await zero.context.close().catch(() => {}); }

  // Transferência para outro aparelho (computador 1280px).
  if (backupZero) {
    const outro = await abrirPagina(browser,
      { viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
    try {
      await outro.page.setInputFiles('#v54Arquivo', {
        name: 'radar_criativo_mafe_backup_v9.json', mimeType: 'application/json',
        buffer: Buffer.from(backupZero),
      });
      await outro.page.waitForTimeout(800);
      await outro.page.evaluate(() =>
        document.querySelector('[data-v54-acao="continuar-receber"]').click());
      await outro.page.waitForTimeout(800);
      await outro.page.evaluate(() => document.getElementById('v5BtnMesclar').click());
      await outro.page.waitForFunction(() => {
        const c = JSON.parse(localStorage.getItem('mafe_v60_candidatos') || '[]');
        return c.length === 1 && c[0].status === 'virou-produto';
      }, null, { timeout: 15000 });
      await outro.page.evaluate(() => window.RadarV52.irParaVista('produtos'));
      await outro.page.waitForTimeout(700);
      const chegou = await outro.page.evaluate(() => ({
        secao: document.getElementById('comecando-do-zero').textContent,
        secaoVisivel: getComputedStyle(
          document.getElementById('comecando-do-zero')).display !== 'none',
        produtos: JSON.parse(localStorage.getItem('mafe_v5_produtos') || '[]').length,
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: window.innerWidth,
      }));
      registrar('v6.0 transferência: trilha, candidato e produto chegam no computador 1280px',
        chegou.secaoVisivel && /Trilha concluída/.test(chegou.secao) &&
        /Bolsa transversal teste/.test(chegou.secao) && chegou.produtos === 1 &&
        chegou.rolagem <= chegou.largura + 2 && outro.erros.length === 0,
        `produtos ${chegou.produtos} · conteúdo ${chegou.rolagem}px × tela ${chegou.largura}px`);
      await outro.page.screenshot({ path: path.join(saida, 'v60-computador-trilha.png') });
    } finally { await outro.context.close().catch(() => {}); }
  }

  // ===== Correções 2, 4, 5, 8, 9 + lembretes distinguíveis (390px) =====
  const { context, page, erros, dialogosNativos } = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    await page.evaluate(() => {
      const agora = new Date();
      const isoLocal = d => {
        const x = new Date(d);
        x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
        return x.toISOString().slice(0, 16);
      };
      const produto = (id, nome, custo, preco, estoque) => ({
        id, nome, modelo: 'Transversal', categoria: 'bolsa feminina de ombro',
        contextos: 'trabalho', preco, precoStatus: 'confirmado',
        custo, custoStatus: 'confirmado', estoque, publico: '', prioridade: 1,
        objecoes: { cabe: { status: 'aberta', evidencia: '' } },
        observacoes: '',
        atributos: { capacidade: { valor: 'celular e carteira', status: 'confirmado' } },
        criadoEm: agora.toISOString(), atualizadoEm: agora.toISOString(), versao: 1,
      });
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        produto('p-22', 'Bolsa margem vinte e dois', 78, 100, 5),
        produto('p-excluir', 'Bolsa para excluir teste', 40, 100, 3),
      ]));
      const ficha = (id, prod, publicadoEm) => ({
        identificacao: { produto: prod, link: '', plataforma: 'TikTok Shop',
          publicadoEm, status: 'Publicado' },
        planejamento: { objetivo: 'Vendas', gancho: 'Olha o que cabe.' },
        producao: {}, videoId: id, uid: 'uid-' + id,
        criadoEm: agora.toISOString(), atualizadoEm: agora.toISOString(),
        versao: 1, origem: 'teste-v60',
      });
      localStorage.setItem('mafe_v5_fichas', JSON.stringify({
        'V60-A': ficha('V60-A', 'Bolsa para excluir teste',
          isoLocal(new Date(agora.getTime() - 25 * 3600000))),
        'V60-B': ficha('V60-B', 'Bolsa para excluir teste', isoLocal(agora)),
      }));
      localStorage.setItem('mafe_v5_comentarios', JSON.stringify([
        { id: 'c-v60', produto: 'Bolsa para excluir teste', video: 'V60-A',
          texto: 'Cabe carteira?', objecao: 'O que cabe', status: 'Aberto' },
      ]));
      localStorage.setItem('mafe_v5_ultimo_backup', JSON.stringify({
        em: new Date(agora.getTime() - 10 * 86400000).toISOString(),
      }));
      localStorage.removeItem('mafe_v53_rascunho');
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1200);

    const backupUnico = await page.evaluate(() => {
      const alerta = document.getElementById('v59BackupAlerta');
      const cartao = document.querySelector('[data-v52-backup-card]');
      const visiveis = [alerta, cartao].filter(el =>
        el && getComputedStyle(el).display !== 'none').length;
      return { alerta: !!alerta, visiveis,
        rotina: document.getElementById('v56Rotina').textContent };
    });
    registrar('v6.0 correção 4: um aviso de backup só na tela inicial',
      backupUnico.alerta && backupUnico.visiveis === 1,
      `${backupUnico.visiveis} aviso(s) de backup visível(is)`);
    registrar('v6.0 correção 7: lembretes distinguíveis por vídeo e janela na Rotina',
      /Registrar números de 24 horas — Bolsa para excluir teste/.test(backupUnico.rotina) &&
      backupUnico.rotina.includes('Vídeo V60-A') &&
      backupUnico.rotina.includes('Vídeo V60-B') &&
      /Registrar números de 7 dias — Bolsa para excluir teste/.test(backupUnico.rotina),
      backupUnico.rotina.replace(/\s+/g, ' ').trim().slice(0, 180));

    // Selo de margem: 22% e 30% apertada, acima de 30% boa.
    await page.evaluate(() => window.RadarV52.irParaVista('produtos'));
    await page.waitForTimeout(600);
    const selo = await page.evaluate(() => {
      const s = window.RadarV57.seloPreco;
      const cartao = [...document.querySelectorAll('#v5pLista article.v5-card')]
        .find(c => /margem vinte e dois/.test(c.textContent));
      return {
        m22: s(78, 100).chave, m30: s(70, 100).chave, m31: s(69, 100).chave,
        texto: cartao ? cartao.textContent.replace(/\s+/g, ' ') : '',
        objecoesAbertas: [...document.querySelectorAll('#v5pLista details')]
          .filter(d => /Objeções em aberto/.test(d.textContent) && d.open).length,
        excluirVisivel: !!document.querySelector('[data-v60-excluir-produto="p-excluir"]'),
      };
    });
    registrar('v6.0 correção 5: margem 22% e 30% apertada, boa só acima de 30%, antes de taxas/frete/anúncio',
      selo.m22 === 'apertada' && selo.m30 === 'apertada' && selo.m31 === 'boa' &&
      /Margem apertada · 22%/.test(selo.texto) &&
      /antes de taxas, frete e anúncio/.test(selo.texto),
      selo.texto.slice(0, 160));
    registrar('v6.0 correção 8: objeções recolhidas por padrão e botão excluir visível',
      selo.objecoesAbertas === 0 && selo.excluirVisivel,
      `objeções abertas ${selo.objecoesAbertas} · excluir visível ${selo.excluirVisivel}`);

    // Cadastro novo com digitação real: preço 1.234,56 e estoque 12.
    await page.evaluate(() => document.getElementById('v5pNovo').click());
    await page.waitForTimeout(500);
    await page.fill('#v5pNome', 'Bolsa digitada teste');
    await page.click('#v5pPreco');
    await page.keyboard.type('1.234,56');
    await page.click('#v5pCusto');
    await page.keyboard.type('800,00');
    await page.click('#v58Estoque');
    await page.keyboard.type('12');
    await page.evaluate(() => document.getElementById('v5pSalvar').click());
    await page.waitForTimeout(600);
    const digitado = await page.evaluate(() => {
      const ps = JSON.parse(localStorage.getItem('mafe_v5_produtos') || '[]');
      return ps.find(p => p.nome === 'Bolsa digitada teste') || null;
    });
    registrar('v6.0 correção 9: digitado = salvo (preço 1.234,56, custo 800,00, estoque 12)',
      !!digitado && digitado.preco === 1234.56 && digitado.custo === 800 &&
      digitado.estoque === 12,
      JSON.stringify(digitado).slice(0, 160));
    await page.evaluate(() => window.RadarV52.irParaVista('criar'));
    await page.waitForTimeout(600);
    const criarViu = await page.evaluate(() =>
      !!document.querySelector('#assistente-criar [data-v53-produto="Bolsa digitada teste"]'));
    registrar('v6.0 correção 1 (formulário): bolsa recém-cadastrada aparece em Criar vídeo',
      criarViu, `opção no assistente: ${criarViu}`);

    // Excluir produto: cancelar mantém, confirmar exclui e preserva histórico.
    await page.evaluate(() => window.RadarV52.irParaVista('produtos'));
    await page.waitForTimeout(600);
    await page.evaluate(() =>
      document.querySelector('[data-v60-excluir-produto="p-excluir"]').click());
    await page.waitForTimeout(500);
    const dialogo = await page.evaluate(() => ({
      aberto: document.getElementById('uiDialog').open,
      texto: document.getElementById('uiDialogMsg').textContent,
    }));
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('#uiDialogBtns button')]
        .find(x => x.textContent === 'Cancelar');
      b.click();
    });
    await page.waitForTimeout(400);
    const manteve = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('mafe_v5_produtos') || '[]')
        .some(p => p.id === 'p-excluir'));
    await page.evaluate(() =>
      document.querySelector('[data-v60-excluir-produto="p-excluir"]').click());
    await page.waitForTimeout(500);
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('#uiDialogBtns button')]
        .find(x => x.textContent === 'Excluir produto');
      b.click();
    });
    await page.waitForTimeout(700);
    const excluiu = await page.evaluate(() => {
      const ps = JSON.parse(localStorage.getItem('mafe_v5_produtos') || '[]');
      const fichas = JSON.parse(localStorage.getItem('mafe_v5_fichas') || '{}');
      const comentarios = JSON.parse(localStorage.getItem('mafe_v5_comentarios') || '[]');
      return {
        produtoGone: !ps.some(p => p.id === 'p-excluir'),
        fichaMantemNome: fichas['V60-A'].identificacao.produto,
        comentarioMantemNome: comentarios[0].produto,
        naLista: document.getElementById('v5pLista').textContent
          .includes('Bolsa para excluir teste'),
      };
    });
    await page.evaluate(() => window.RadarV52.irParaVista('criar'));
    await page.waitForTimeout(600);
    const assistenteSem = await page.evaluate(() =>
      !!document.querySelector(
        '#assistente-criar [data-v53-produto="Bolsa para excluir teste"]'));
    registrar('v6.0 correção 2: excluir com confirmação na página, histórico mantém o nome',
      dialogo.aberto && /some de Minhas bolsas/.test(dialogo.texto) &&
      /continuam guardados com o nome/.test(dialogo.texto) && manteve &&
      excluiu.produtoGone && !excluiu.naLista && !assistenteSem &&
      excluiu.fichaMantemNome === 'Bolsa para excluir teste' &&
      excluiu.comentarioMantemNome === 'Bolsa para excluir teste',
      dialogo.texto.replace(/\s+/g, ' ').slice(0, 170));

    // Enxugar: tabelas de referência recolhidas no simples, alvos ≥44px.
    const enxuto = await page.evaluate(async () => {
      window.RadarV52.irParaVista('criar');
      await new Promise(r => setTimeout(r, 600));
      const refs = [...document.querySelectorAll('details.v60-ref')];
      const botoes = [...document.querySelectorAll(
        '#assistente-criar .v52-btn, #v52Nav button, .v52-chips button')]
        .filter(b => b.offsetParent !== null)
        .map(b => Math.round(b.getBoundingClientRect().height));
      const rolagem = Math.max(document.documentElement.scrollWidth,
        (document.querySelector('.main') || document.body).scrollWidth);
      return {
        refs: refs.length,
        refsAbertas: refs.filter(d => d.open && d.offsetParent !== null).length,
        menorAlvo: botoes.length ? Math.min(...botoes) : 0,
        rolagem, largura: window.innerWidth,
      };
    });
    registrar('v6.0 correção 8: tabelas de referência recolhidas, alvos principais ≥44px, sem rolagem horizontal',
      enxuto.refs >= 2 && enxuto.refsAbertas === 0 && enxuto.menorAlvo >= 44 &&
      enxuto.rolagem <= enxuto.largura + 2,
      `${enxuto.refs} tabelas recolhidas · menor alvo ${enxuto.menorAlvo}px · conteúdo ${enxuto.rolagem}px × tela ${enxuto.largura}px`);
    registrar('v6.0 correções 390px: zero erros e zero diálogos nativos',
      erros.length === 0 && dialogosNativos.length === 0,
      erros.slice(0, 3).join(' | '));
  } finally { await context.close().catch(() => {}); }
}

async function fase60Avatar(browser) {
  // ===== v6.0 ajuste avatar com IA: trilha nova, migração do progresso,
  // objetivos simples + formato, ranking sem quebrar os antigos. =====
  const { context, page, erros, dialogosNativos } = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    // Trilha completa do zero: 8 passos, avatar no 7, primeiros vídeos no 8.
    await page.evaluate(() => window.RadarV52.irParaVista('produtos'));
    await page.waitForTimeout(600);
    const trilha = await page.evaluate(() => ({
      texto: document.getElementById('comecando-do-zero').textContent,
      passos: document.querySelectorAll('#comecando-do-zero [data-v60-passo]').length,
      rolagem: Math.max(document.documentElement.scrollWidth,
        (document.querySelector('.main') || document.body).scrollWidth),
      largura: window.innerWidth,
    }));
    registrar('v6.0 avatar: trilha do zero com 8 passos, avatar no 7 e primeiros vídeos no 8',
      trilha.passos === 8 && /Preparar o avatar com IA/.test(trilha.texto) &&
      /ok dela/i.test(trilha.texto) && /luz natural/.test(trilha.texto) &&
      /ângulos e expressões/.test(trilha.texto) && /voz parecida/i.test(trilha.texto) &&
      /voz real dela/.test(trilha.texto) && /aprovação dela/.test(trilha.texto) &&
      /apresentação/i.test(trilha.texto) && /retenção/i.test(trilha.texto) &&
      /curtida, salvamento e compartilhamento/i.test(trilha.texto) &&
      trilha.texto.includes('Gostou? Então clica aqui no carrinho e garante já a sua.') &&
      /sem aparecer/i.test(trilha.texto) && /identificar o uso de IA/.test(trilha.texto) &&
      /bolsa fiel à real/.test(trilha.texto) && !/tímid/i.test(trilha.texto) &&
      trilha.rolagem <= trilha.largura + 2,
      `${trilha.passos} passos · conteúdo ${trilha.rolagem}px × tela ${trilha.largura}px`);
    registrar('v6.0 avatar: divisão Rafa produz à tarde, esposa aprova/preço/tráfego/números pós-19h',
      /Rafa à tarde/.test(trilha.texto) && /produção dos vídeos/.test(trilha.texto) &&
      /Esposa depois das 19h/.test(trilha.texto) &&
      /aprovar o avatar e os vídeos, preço e tráfego, olhar os números/.test(trilha.texto) &&
      /sem cobrar gravação dela/.test(trilha.texto),
      trilha.texto.replace(/\s+/g, ' ').match(/Como dividir[^]*/)?.[0].slice(0, 180) || '');

    // Captura atualizada: passo 7 (avatar) em destaque no Início.
    await page.evaluate(() => {
      const passos = {};
      for (let n = 1; n <= 6; n++) passos[n] = { feito: true };
      localStorage.setItem('mafe_v60_trilha',
        JSON.stringify({ passos, checklist: {}, orcamento: null }));
      localStorage.setItem('mafe_v5_ultimo_backup',
        JSON.stringify({ em: new Date().toISOString() }));
      window.RadarV52.irParaVista('inicio');
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1200);
    const destaque7 = await page.evaluate(() =>
      (document.getElementById('v60TrilhaInicio') || {}).textContent || '');
    registrar('v6.0 avatar: passo 7 em destaque no Início após os 6 primeiros',
      /Passo 7 de 8/.test(destaque7) && /Preparar o avatar com IA/.test(destaque7),
      destaque7.replace(/\s+/g, ' ').trim().slice(0, 140));
    fs.mkdirSync(saida, { recursive: true });
    await page.screenshot({ path: path.join(saida, 'v60-celular-trilha.png') });

    // Migração: progresso antigo (ids numéricos) preservado sem conversão.
    await page.evaluate(() => {
      localStorage.setItem('mafe_v60_trilha', JSON.stringify({
        passos: {
          1: { feito: true, nota: 'orçamento combinado' },
          2: { feito: true },
          7: { feito: true, nota: 'anotação antiga do passo 7' },
        },
        checklist: { 'p4-medidas': true }, orcamento: 300,
      }));
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1200);
    const migracao = await page.evaluate(() => {
      const resumo = window.RadarV60.resumoTrilha();
      const secao = document.getElementById('comecando-do-zero');
      const passo7 = secao.querySelector('[data-v60-passo="7"]');
      return {
        feitos: resumo.feitos, proximo: resumo.passo, titulo: resumo.titulo,
        passo7Texto: passo7 ? passo7.textContent : '',
        nota7: passo7 ? passo7.querySelector('[data-v60-nota="7"]').value : '',
        orcamento: JSON.parse(localStorage.getItem('mafe_v60_trilha')).orcamento,
        checklist: JSON.parse(localStorage.getItem('mafe_v60_trilha')).checklist,
      };
    });
    registrar('v6.0 avatar: progresso antigo preservado (ids estáveis, nota e orçamento intactos)',
      migracao.feitos === 3 && migracao.proximo === 3 &&
      /Preparar o avatar com IA/.test(migracao.passo7Texto) &&
      /✅ feito/.test(migracao.passo7Texto) &&
      migracao.nota7 === 'anotação antiga do passo 7' &&
      migracao.orcamento === 300 && migracao.checklist['p4-medidas'] === true,
      `feitos ${migracao.feitos}/8 · próximo passo ${migracao.proximo} · nota "${migracao.nota7}"`);

    // Assistente: objetivo novo + formato obrigatório + salvar publicado.
    await page.evaluate(() => {
      const agora = new Date().toISOString();
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([{
        id: 'p-avatar', nome: 'Bolsa avatar teste', modelo: 'Transversal',
        categoria: 'bolsa feminina', contextos: 'dia a dia', preco: 99.9,
        precoStatus: 'confirmado', custo: 42.9, custoStatus: 'confirmado',
        estoque: 5, publico: '', prioridade: 1, objecoes: {}, observacoes: '',
        atributos: { capacidade: { valor: 'celular e carteira', status: 'confirmado' } },
        criadoEm: agora, atualizadoEm: agora, versao: 1,
      }]));
      const fichaAntiga = (id, objetivo) => ({
        identificacao: { produto: 'Bolsa avatar teste', link: '',
          plataforma: 'TikTok Shop',
          publicadoEm: new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 16),
          status: 'Publicado' },
        planejamento: { objetivo, gancho: 'Olha o que cabe nessa bolsa.' },
        producao: {}, videoId: id, uid: 'uid-' + id,
        criadoEm: agora, atualizadoEm: agora, versao: 1, origem: 'teste-antigo',
      });
      localStorage.setItem('mafe_v5_fichas', JSON.stringify({
        'OLD-CLIQUES': fichaAntiga('OLD-CLIQUES', 'Cliques'),
        'OLD-SALV': fichaAntiga('OLD-SALV', 'Salvamentos / utilidade'),
        'NOVO-CURTIDA': Object.assign(fichaAntiga('NOVO-CURTIDA', 'Curtidas / identificação'),
          { producao: { formatoProducao: 'sem-aparecer' } }),
      }));
      const obs = (video, views, clicks, orders) => ({
        video, periodo: '7 dias', coletadoEm: agora,
        metricas: { Views: views, Clicks: clicks, Orders: orders },
      });
      localStorage.setItem('mafe_v5_observacoes', JSON.stringify([
        obs('OLD-CLIQUES', 2000, 50, 2),
        obs('OLD-SALV', 1500, 40, 1),
        obs('NOVO-CURTIDA', 3000, 60, 0),
      ]));
      localStorage.removeItem('mafe_v53_rascunho');
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1200);
    await page.evaluate(() => window.RadarV52.irParaVista('criar'));
    await page.waitForTimeout(600);
    await page.evaluate(() =>
      document.querySelector('#assistente-criar [data-v53-produto="Bolsa avatar teste"]').click());
    await page.waitForTimeout(300);
    await page.evaluate(() =>
      document.querySelector('#assistente-criar [data-v53-acao="continuar"]').click());
    await page.waitForTimeout(300);
    const passoObjetivo = await page.evaluate(() =>
      document.getElementById('assistente-criar').textContent);
    registrar('v6.0 avatar: objetivos em linguagem simples e 3 formatos no assistente',
      /Apresentar a bolsa/.test(passoObjetivo) &&
      /Prender atenção e responder dúvida/.test(passoObjetivo) &&
      /Curtida, salvamento e compartilhamento/.test(passoObjetivo) &&
      /🛍️ Vender/.test(passoObjetivo) &&
      /Avatar com IA/.test(passoObjetivo) && /Sem aparecer/.test(passoObjetivo) &&
      /Ela aparecendo/.test(passoObjetivo),
      passoObjetivo.replace(/\s+/g, ' ').trim().slice(0, 160));
    // Sem formato, não avança (nenhum formato presumido).
    await page.evaluate(() => {
      document.querySelector(
        '#assistente-criar [data-v53-objetivo="Visualizações / alcance"]').click();
    });
    await page.waitForTimeout(300);
    await page.evaluate(() =>
      document.querySelector('#assistente-criar [data-v53-acao="continuar"]').click());
    await page.waitForTimeout(300);
    const semFormato = await page.evaluate(() => ({
      rotulo: (document.querySelector('#assistente-criar .v53-passo-rotulo') || {}).textContent || '',
      aviso: (document.getElementById('v53Aviso') || {}).textContent || '',
    }));
    registrar('v6.0 avatar: sem formato escolhido o assistente não avança nem presume',
      /Passo 2 de 7/.test(semFormato.rotulo) && /avatar com IA, sem aparecer ou ela aparecendo/.test(semFormato.aviso),
      semFormato.aviso);
    await page.evaluate(() =>
      document.querySelector('#assistente-criar [data-v53-formato="avatar-ia"]').click());
    await page.waitForTimeout(300);
    for (let i = 0; i < 5; i++) {
      await page.evaluate(() => {
        const continuar = document.querySelector('#assistente-criar [data-v53-acao="continuar"]');
        if (continuar) continuar.click();
      });
      await page.waitForTimeout(300);
    }
    const legendaApresentar = await page.evaluate(() =>
      (document.getElementById('v53Legenda') || {}).value || '');
    registrar('v6.0 avatar: legenda de apresentação sem chamada de venda forçada',
      /Segue a Mafê Bolsas/.test(legendaApresentar) &&
      !legendaApresentar.includes('clica aqui no carrinho'),
      legendaApresentar.split('\n').slice(0, 3).join(' · '));
    await page.evaluate(() =>
      document.querySelector('#assistente-criar [data-v53-acao="salvar-publicado"]').click());
    await page.waitForTimeout(600);
    const salvo = await page.evaluate(() => {
      const fichas = JSON.parse(localStorage.getItem('mafe_v5_fichas') || '{}');
      const nova = Object.values(fichas).find(f => f.origem === 'assistente-criar-v53');
      return nova ? {
        objetivo: nova.planejamento.objetivo,
        formato: nova.producao.formatoProducao,
        roteiro: nova.planejamento.roteiro,
      } : {};
    });
    registrar('v6.0 avatar: objetivo novo e formato salvos na ficha (backup 9 aditivo)',
      salvo.objetivo === 'Visualizações / alcance' && salvo.formato === 'avatar-ia' &&
      /avatar com IA/.test(salvo.roteiro || '') && /aprova o vídeo/.test(salvo.roteiro || ''),
      `${salvo.objetivo} · ${salvo.formato}`);

    // Números do vídeo novo + Meus vídeos + Resultados sem quebrar antigos.
    await page.evaluate(() => {
      const fichas = JSON.parse(localStorage.getItem('mafe_v5_fichas') || '{}');
      const id = Object.keys(fichas).find(k => fichas[k].origem === 'assistente-criar-v53');
      const obs = JSON.parse(localStorage.getItem('mafe_v5_observacoes') || '[]');
      obs.push({ video: id, periodo: '24 horas', coletadoEm: new Date().toISOString(),
        metricas: { Views: 2500, Clicks: 45, Orders: 3 } });
      localStorage.setItem('mafe_v5_observacoes', JSON.stringify(obs));
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1200);
    await page.evaluate(() => window.RadarV52.irParaVista('videos'));
    await page.waitForTimeout(600);
    const meusVideos = await page.evaluate(() =>
      document.getElementById('meus-videos-resumo').textContent);
    registrar('v6.0 avatar: Meus vídeos mostra objetivo simples e formato de cada vídeo',
      /objetivo: 👜 Apresentar a bolsa/.test(meusVideos) &&
      /formato: 🤖 Avatar com IA/.test(meusVideos) &&
      /objetivo: ❤️ Curtida, salvamento e compartilhamento/.test(meusVideos) &&
      /formato: 🙌 Sem aparecer/.test(meusVideos) &&
      /Gerar cliques \(objetivo antigo\)/.test(meusVideos) &&
      /Vendendo/.test(meusVideos),
      meusVideos.replace(/\s+/g, ' ').trim().slice(0, 200));
    await page.evaluate(() => window.RadarV52.irParaVista('resultados'));
    await page.waitForTimeout(600);
    const resultados = await page.evaluate(() =>
      document.getElementById('o-que-funciona').textContent);
    registrar('v6.0 avatar: ranking de objetivos com rótulos novos e antigos, sem quebrar',
      /Objetivos do vídeo/.test(resultados) &&
      /Apresentar a bolsa/.test(resultados) &&
      /Curtida, salvamento e compartilhamento/.test(resultados) &&
      /Gerar cliques \(objetivo antigo\)/.test(resultados) &&
      /Ser salvo \(objetivo antigo\)/.test(resultados) &&
      /ainda sem dados suficientes para comparar/.test(resultados),
      resultados.replace(/\s+/g, ' ').match(/Objetivos do vídeo[^]*/)?.[0].slice(0, 220) || '');

    // Decisão/rotina/ajuda/tour falando "produzir", com formato.
    await page.evaluate(() => {
      localStorage.setItem('mafe_v5_comentarios', JSON.stringify([
        { id: 'c-avatar', produto: 'Bolsa avatar teste', objecao: 'O que cabe', status: 'aberta' },
        { id: 'c-avatar-2', produto: 'Bolsa avatar teste', objecao: 'O que cabe', status: 'aberta' },
      ]));
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1200);
    const textos = await page.evaluate(async () => {
      const decisao = (document.getElementById('v55Decisao') || {}).textContent || '';
      const rotina = (document.getElementById('v56Rotina') || {}).textContent || '';
      window.RadarV52.irParaVista('criar');
      await new Promise(r => setTimeout(r, 500));
      window.RadarV56.abrirAjuda();
      const ajuda = document.getElementById('v56AjudaTexto').textContent;
      document.querySelector('[data-v56-ajuda="fechar"]').click();
      window.RadarV58.abrirTour();
      const tour1 = document.getElementById('v58TourTexto').textContent;
      document.querySelector('[data-v58-tour="avancar"]').click();
      const tour2 = document.getElementById('v58TourTexto').textContent;
      document.querySelector('[data-v58-tour="pular"]').click();
      return { decisao, rotina, ajuda, tour: tour1 + ' ' + tour2 };
    });
    registrar('v6.0 avatar: Decisão, rotina, ajuda e tour dizem produzir, com formato',
      /Produzir hoje/.test(textos.decisao) && !/Gravar hoje/.test(textos.decisao) &&
      /Produzir/.test(textos.rotina) &&
      /avatar com IA/.test(textos.ajuda) && /sem aparecer/.test(textos.ajuda) &&
      /produzir hoje/.test(textos.tour) && /avatar com IA/.test(textos.tour) &&
      !/tímid/i.test(textos.decisao + textos.rotina + textos.ajuda + textos.tour),
      textos.decisao.replace(/\s+/g, ' ').trim().slice(0, 150));
    registrar('v6.0 avatar celular 390px: zero erros e zero diálogos nativos',
      erros.length === 0 && dialogosNativos.length === 0,
      erros.slice(0, 3).join(' | '));
  } finally { await context.close().catch(() => {}); }

  // Computador 1280px: trilha completa com avatar + captura atualizada.
  const desk = await abrirPagina(browser,
    { viewport: { width: 1280, height: 800 }, colorScheme: 'light' });
  try {
    await desk.page.evaluate(() => {
      const passos = {};
      for (let n = 1; n <= 6; n++) passos[n] = { feito: true };
      localStorage.setItem('mafe_v60_trilha',
        JSON.stringify({ passos, checklist: { 'p7-ok': true }, orcamento: null }));
    });
    await desk.page.reload({ waitUntil: 'load' });
    await desk.page.waitForTimeout(1200);
    await desk.page.evaluate(() => window.RadarV52.irParaVista('produtos'));
    await desk.page.waitForTimeout(600);
    const info = await desk.page.evaluate(() => {
      const secao = document.getElementById('comecando-do-zero');
      const passo7 = secao.querySelector('[data-v60-passo="7"]');
      if (passo7) passo7.scrollIntoView(); else secao.scrollIntoView();
      return {
        texto: secao.textContent,
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: window.innerWidth,
      };
    });
    registrar('v6.0 avatar computador 1280px: trilha com avatar, sem rolagem horizontal',
      /Preparar o avatar com IA/.test(info.texto) &&
      /Produzir os primeiros vídeos/.test(info.texto) &&
      info.rolagem <= info.largura + 2 && desk.erros.length === 0 &&
      desk.dialogosNativos.length === 0,
      `conteúdo ${info.rolagem}px × tela ${info.largura}px`);
    await desk.page.waitForTimeout(400);
    await desk.page.screenshot({ path: path.join(saida, 'v60-computador-trilha.png') });
  } finally { await desk.context.close().catch(() => {}); }
}

async function fase61(browser) {
  // ===== v6.1 correções menores + avatar explícito (390px e 1280px) =====
  const { context, page, erros, dialogosNativos } = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    await page.evaluate(() => {
      const agora = new Date();
      const produto = (id, nome, preco, precoStatus) => ({
        id, nome, modelo: 'Transversal', categoria: 'bolsa feminina',
        preco, precoStatus, custo: 80, custoStatus: 'confirmado', estoque: 5,
        publico: '', contextos: 'trabalho', prioridade: 1,
        atributos: {}, objecoes: {}, observacoes: '',
        criadoEm: agora.toISOString(), atualizadoEm: agora.toISOString(), versao: 1,
      });
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        produto('p61', 'Bolsa Teste', 199.9, 'confirmado'),
        produto('p61b', 'Bolsa Sem Preco', 150, 'pendente'),
      ]));
      localStorage.setItem('mafe_v5_fichas', JSON.stringify({
        'M-61': {
          identificacao: { produto: 'Bolsa Teste', link: '', plataforma: 'TikTok Shop',
            publicadoEm: agora.toISOString(), status: 'Publicado' },
          planejamento: { objetivo: 'Vendas', gancho: 'Olha o que cabe.' },
          producao: { formatoProducao: 'avatar-ia' },
          videoId: 'M-61', uid: 'uid-m61', criadoEm: agora.toISOString(),
          atualizadoEm: agora.toISOString(), versao: 1, origem: 'teste-v61',
        },
      }));
      localStorage.setItem('mafe_v5_observacoes', JSON.stringify([{
        id: 'obs-61', video: 'M-61', periodo: '24 h',
        coletadoEm: agora.toISOString(), registradoEm: agora.toISOString(),
        metricas: { Views: 1000, Clicks: 50, Orders: 2, Receita: 949.4 },
      }]));
      localStorage.setItem('mafe_v60_trilha', JSON.stringify({
        passos: { 1: { feito: true }, 2: { feito: true } },
        checklist: {}, orcamento: 300,
      }));
      localStorage.setItem('mafe_v57_simulador', JSON.stringify({
        produtoId: 'p61', produtoNome: 'Bolsa Teste', custo: 80, preco: 199.9,
        taxaPct: 12.5, frete: 5, descontoPct: 0, margemAlvoPct: 30,
      }));
      localStorage.removeItem('mafe_v53_rascunho');
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1300);

    // 1) Cartão da trilha no Início mesmo com estoque, dados e venda.
    const cartao = await page.evaluate(() => ({
      texto: (document.getElementById('v60TrilhaInicio') || {}).textContent || '',
      temAcao: !!document.querySelector('#v60TrilhaInicio [data-v60-feito="3"]'),
      faseZero: window.RadarV60.emFaseZero(),
      placeholder: document.getElementById('v52Busca').placeholder,
      rolagem: Math.max(document.documentElement.scrollWidth,
        (document.querySelector('.main') || document.body).scrollWidth),
      largura: window.innerWidth,
    }));
    registrar('v6.1 cartão da trilha no Início com dados e venda (passo 3 de 8 + ação)',
      /Começando do zero/.test(cartao.texto) && /Passo 3 de 8/.test(cartao.texto) &&
      cartao.temAcao && cartao.faseZero === false &&
      cartao.rolagem <= cartao.largura + 2,
      cartao.texto.replace(/\s+/g, ' ').trim().slice(0, 140));
    registrar('v6.1 placeholder da busca curto para tela estreita',
      cartao.placeholder === 'Buscar ferramenta…' &&
      cartao.placeholder.length <= 20, cartao.placeholder);
    fs.mkdirSync(saida, { recursive: true });
    await page.screenshot({ path: path.join(saida, 'v61-celular-inicio.png') });

    // 2) Busca: forte primeiro, fracos cortados.
    const buscas = {};
    for (const q of ['começando', 'amostra', 'fornecedor', 'backup', 'roteiro']) {
      buscas[q] = await page.evaluate((termo) => {
        const b = document.getElementById('v52Busca');
        b.value = termo;
        b.dispatchEvent(new Event('input', { bubbles: true }));
        return [...document.querySelectorAll('#v52Resultados .v52-abrir')]
          .map(x => x.textContent.replace(/\s+/g, ' ').trim());
      }, q);
    }
    registrar('v6.1 busca forte sem lista de fracos (começando/amostra/fornecedor → trilha)',
      ['começando', 'amostra', 'fornecedor'].every(q =>
        buscas[q].length === 1 && /Começando do zero/.test(buscas[q][0])) &&
      buscas.backup.length === 1 && /Backup e memória/.test(buscas.backup[0]) &&
      buscas.roteiro.length >= 2 &&
      buscas.roteiro.every(r => /roteiro/i.test(r)),
      JSON.stringify(buscas).slice(0, 220));

    // 3) Moeda sempre 2 casas: relatório, WhatsApp e lista de produtos.
    const moeda = await page.evaluate(() => ({
      relatorio: window.RadarV53.textoRelatorio(),
      whatsapp: window.RadarV58.textoWhatsApp(),
      lista: document.getElementById('v5pLista').textContent,
    }));
    registrar('v6.1 moeda com 2 casas em relatório, WhatsApp e produtos (R$ 949,40)',
      /Receita registrada: R\$ 949,40/.test(moeda.relatorio) &&
      /R\$ 949,40/.test(moeda.whatsapp) &&
      !/R\$ 949,4(?!\d)/.test(moeda.relatorio + moeda.whatsapp) &&
      /R\$ 199,90/.test(moeda.lista),
      (moeda.relatorio.match(/Receita registrada:.*/) || [''])[0]);

    // 3b) Campos de edição com vírgula: produto, simulador, orçamento.
    await page.evaluate(() => window.RadarV52.irParaVista('produtos'));
    await page.waitForTimeout(600);
    await page.evaluate(() =>
      document.querySelector('[data-v5p-editar="p61"]').click());
    await page.waitForTimeout(500);
    const campos = await page.evaluate(() => ({
      preco: document.getElementById('v5pPreco').value,
      custo: document.getElementById('v5pCusto').value,
      teclado: document.getElementById('v5pPreco').inputMode,
      simPreco: document.getElementById('v57Preco').value,
      simTaxa: document.getElementById('v57Taxa').value,
      orcamento: (document.querySelector('#comecando-do-zero [data-v60-orcamento]') || {}).value,
    }));
    registrar('v6.1 campos de edição mostram vírgula (199,90 · 80,00 · taxa 12,5 · orçamento 300,00)',
      campos.preco === '199,90' && campos.custo === '80,00' &&
      campos.teclado === 'decimal' && campos.simPreco === '199,90' &&
      campos.simTaxa === '12,5' && campos.orcamento === '300,00',
      JSON.stringify(campos));
    // Parser: salvar sem mexer mantém; digitar 1.234,56 salva exato.
    await page.evaluate(() => document.getElementById('v5pSalvar').click());
    await page.waitForTimeout(500);
    const manteve = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('mafe_v5_produtos'))
        .find(p => p.id === 'p61').preco);
    await page.evaluate(() =>
      document.querySelector('[data-v5p-editar="p61"]').click());
    await page.waitForTimeout(500);
    await page.click('#v5pPreco');
    await page.keyboard.press('Control+A');
    await page.keyboard.type('1.234,56');
    await page.evaluate(() => document.getElementById('v5pSalvar').click());
    await page.waitForTimeout(500);
    const digitado = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('mafe_v5_produtos'))
        .find(p => p.id === 'p61').preco);
    registrar('v6.1 parser aceita de volta: 199,90 mantém 199.9 e 1.234,56 salva 1234.56',
      manteve === 199.9 && digitado === 1234.56,
      `manteve ${manteve} · digitado ${digitado}`);
    // Volta o preço para o restante do teste.
    await page.evaluate(() => {
      const ps = JSON.parse(localStorage.getItem('mafe_v5_produtos'));
      ps.find(p => p.id === 'p61').preco = 199.9;
      localStorage.setItem('mafe_v5_produtos', JSON.stringify(ps));
    });

    // Métricas rápido: receita digitada 1.234,56 com teclado numérico.
    await page.evaluate(() => window.RadarV54.abrirMetricas('M-61', '24 horas'));
    await page.waitForTimeout(400);
    await page.fill('#v54mViews', '1200');
    await page.click('#v54mReceita');
    await page.keyboard.type('1.234,56');
    const receitaCampo = await page.evaluate(() => ({
      tipo: document.getElementById('v54mReceita').type,
      teclado: document.getElementById('v54mReceita').inputMode,
    }));
    await page.evaluate(() =>
      document.querySelector('[data-v54-acao="salvar-metricas"]').click());
    await page.waitForTimeout(600);
    const receitaSalva = await page.evaluate(() => {
      const obs = JSON.parse(localStorage.getItem('mafe_v5_observacoes'));
      return obs[obs.length - 1].metricas.Receita;
    });
    registrar('v6.1 receita nas métricas: campo texto decimal, 1.234,56 salva 1234.56',
      receitaCampo.tipo === 'text' && receitaCampo.teclado === 'decimal' &&
      receitaSalva === 1234.56,
      `campo ${receitaCampo.tipo}/${receitaCampo.teclado} · salvo ${receitaSalva}`);

    // 4) Abertura: "custa R$" só com preço confirmado.
    await page.evaluate(() => window.RadarV52.irParaVista('criar'));
    await page.waitForTimeout(500);
    const abertura = await page.evaluate(() => {
      window.RadarV53.definirRascunho({ passo: 2, produto: 'Bolsa Teste',
        objetivo: 'Vendas', formato: 'avatar-ia', checklist: {}, conferir: {} });
      const comPreco = [...document.querySelectorAll('#assistente-criar [data-v53-gancho]')]
        .map(b => b.dataset.v53Gancho);
      window.RadarV53.definirRascunho({ passo: 2, produto: 'Bolsa Sem Preco',
        objetivo: 'Vendas', formato: 'avatar-ia', checklist: {}, conferir: {} });
      const semPreco = [...document.querySelectorAll('#assistente-criar [data-v53-gancho]')]
        .map(b => b.dataset.v53Gancho);
      return { comPreco, semPreco };
    });
    registrar('v6.1 abertura "custa R$ 199,90" com preço confirmado; sem preço, sem afirmação',
      abertura.comPreco.some(g => g === 'Essa Bolsa Teste custa R$ 199,90. Vem ver.') &&
      !abertura.comPreco.some(g => /tem R\$/.test(g)) &&
      !abertura.semPreco.some(g => /R\$|custa/.test(g)),
      abertura.comPreco.join(' | ').slice(0, 180));

    // Avatar explícito: Produzir com formato avatar + ajuda Criar vídeo.
    const explicito = await page.evaluate(() => {
      window.RadarV53.definirRascunho({ passo: 4, produto: 'Bolsa Teste',
        objetivo: 'Vendas', formato: 'avatar-ia', checklist: {}, conferir: {} });
      const produzir = document.querySelector(
        '#assistente-criar [data-v61-avatar-explicacao]');
      const textoProduzir = produzir ? produzir.textContent : '';
      window.RadarV53.definirRascunho({ passo: 4, produto: 'Bolsa Teste',
        objetivo: 'Vendas', formato: 'sem-aparecer', checklist: {}, conferir: {} });
      const semAvatar = !!document.querySelector(
        '#assistente-criar [data-v61-avatar-explicacao]');
      return { textoProduzir, semAvatar };
    });
    await page.evaluate(() => {
      const b = document.querySelector('#v52ViewHeader [data-v56-ajuda="abrir"]');
      if (b) b.click();
    });
    await page.waitForTimeout(500);
    const ajuda = await page.evaluate(() => {
      const caixa = document.querySelector('#v56AjudaTexto [data-v61-avatar-explicacao]');
      return {
        titulo: document.getElementById('v56AjudaTitulo').textContent,
        texto: caixa ? caixa.textContent : '',
        textoCompleto: document.getElementById('v56AjudaTexto').textContent,
      };
    });
    await page.evaluate(() => {
      const b = document.querySelector('[data-v56-ajuda="fechar"]');
      if (b) b.click();
    });
    const trilhaExplicita = await page.evaluate(() => {
      const passos = [...document.querySelectorAll(
        '#comecando-do-zero [data-v61-avatar-explicacao]')]
        .map(el => el.textContent);
      return passos;
    });
    const tudoExplicito = explicito.textoProduzir + ajuda.texto +
      trilhaExplicita.join(' ');
    const objetivosOk = (t) =>
      /Apresentar a bolsa/.test(t) &&
      /Prender atenção e responder dúvida/.test(t) &&
      /Curtida, salvamento e compartilhamento/.test(t) &&
      /curtir, salvar para não perder, mandar para uma amiga e comentar/.test(t) &&
      /Vender/.test(t) &&
      t.includes('Gostou? Então clica aqui no carrinho e garante já a sua.');
    registrar('v6.1 avatar explícito nos 3 lugares, sem promessa de geração interna',
      /gerado fora do Radar/.test(explicito.textoProduzir) &&
      /não gera o vídeo aqui dentro/.test(explicito.textoProduzir) &&
      /foto real da bolsa/.test(explicito.textoProduzir) &&
      explicito.semAvatar === false &&
      /Criar vídeo/.test(ajuda.titulo) &&
      /gerado fora do Radar/.test(ajuda.texto) &&
      trilhaExplicita.length === 2 &&
      trilhaExplicita.every(t => /fora do Radar/.test(t) && objetivosOk(t)) &&
      objetivosOk(ajuda.textoCompleto) &&
      /avaliação honesta da compra\/produto/.test(trilhaExplicita[1]) &&
      /curtida, salvamento e compartilhamento/.test(explicito.textoProduzir) &&
      !/As opções de objetivo/.test(explicito.textoProduzir) &&
      /roteiro, do registro e dos números/.test(tudoExplicito) &&
      !/gera sozinho|geração automática|em breve.*gerar|tímid|vergonha/i
        .test(tudoExplicito),
      `trilha ${trilhaExplicita.length} blocos · ajuda "${ajuda.titulo}"`);

    // Salvamentos no objetivo de engajamento, sem objetivo novo.
    const salvamento = await page.evaluate(() => {
      const obj = window.RadarV53.objetivos
        .find(o => /salvamento/i.test(o.titulo));
      window.RadarV53.definirRascunho({ passo: 3, produto: 'Bolsa Teste',
        objetivo: 'Curtidas / identificação', formato: 'avatar-ia',
        checklist: {}, conferir: {} });
      const roteiro = (document.getElementById('v53Roteiro') || {}).value || '';
      window.RadarV53.definirRascunho({ passo: 6, produto: 'Bolsa Teste',
        objetivo: 'Curtidas / identificação', formato: 'avatar-ia',
        checklist: {}, conferir: {} });
      const legenda = (document.getElementById('v53Legenda') || {}).value || '';
      return {
        titulo: obj ? obj.titulo : '', id: obj ? obj.id : '',
        texto: obj ? obj.texto : '',
        totalObjetivos: window.RadarV53.objetivos.length,
        rotulo: window.RadarV53.rotuloObjetivo('Curtidas / identificação'),
        roteiro, legenda,
      };
    });
    registrar('v6.1 salvamento no objetivo: rótulo novo, valor interno igual, fecho pede salvar',
      salvamento.titulo === '❤️ Curtida, salvamento e compartilhamento' &&
      salvamento.id === 'Curtidas / identificação' &&
      salvamento.totalObjetivos === 4 &&
      /curtir, salvar para não perder, mandar para uma amiga e comentar/.test(salvamento.texto) &&
      salvamento.rotulo === salvamento.titulo &&
      /salvar para não perder/.test(salvamento.roteiro) &&
      /comenta aqui o que você achou/.test(salvamento.roteiro) &&
      /Salva para não perder/.test(salvamento.legenda) &&
      /comenta aqui o que você achou/.test(salvamento.legenda) &&
      !salvamento.legenda.includes('clica aqui no carrinho'),
      `${salvamento.titulo} · id ${salvamento.id} · ${salvamento.totalObjetivos} objetivos`);

    // Pedido de comentário: dúvida convida a comentar; Vender intacto.
    const comentarios = await page.evaluate(() => {
      const pegar = (objetivo) => {
        window.RadarV53.definirRascunho({ passo: 3, produto: 'Bolsa Teste',
          objetivo, formato: 'avatar-ia', checklist: {}, conferir: {} });
        const roteiro = (document.getElementById('v53Roteiro') || {}).value || '';
        window.RadarV53.definirRascunho({ passo: 6, produto: 'Bolsa Teste',
          objetivo, formato: 'avatar-ia', checklist: {}, conferir: {} });
        const legenda = (document.getElementById('v53Legenda') || {}).value || '';
        return { roteiro, legenda };
      };
      return {
        duvida: pegar('Comentários / conversa'),
        vender: pegar('Vendas'),
        apresentar: pegar('Visualizações / alcance'),
      };
    });
    registrar('v6.1 pedido de comentário nos fechos; Vender e Apresentar sem poluir',
      /comenta aqui a sua próxima dúvida/.test(comentarios.duvida.roteiro) &&
      /Comenta aqui a sua próxima dúvida/.test(comentarios.duvida.legenda) &&
      comentarios.vender.legenda
        .includes('Gostou? Então clica aqui no carrinho e garante já a sua.') &&
      !/comenta aqui|Salva para/.test(comentarios.vender.legenda) &&
      !/comenta aqui|Salva para/.test(comentarios.apresentar.legenda),
      comentarios.duvida.legenda.split('\n')[2] || '');

    // Avaliação da compra: texto presente em Resultados e copiável.
    await page.evaluate(() => window.RadarV52.irParaVista('resultados'));
    await page.waitForTimeout(600);
    const avaliacao = await page.evaluate(() => {
      const caixa = document.getElementById('v61Avaliacao');
      return {
        presente: !!caixa,
        texto: caixa
          ? caixa.querySelector('[data-v61-avaliacao-texto]').textContent : '',
        previa2: caixa
          ? caixa.querySelector('[data-v61-avaliacao2-texto]').textContent : '',
        beneficio: caixa ? caixa.querySelector('#v61Beneficio').value : 'sem campo',
        lembrete: caixa ? caixa.textContent : '',
        funcao: window.RadarV58.textoAvaliacao(),
        funcao2Vazia: window.RadarV58.textoAvaliacaoBeneficio(''),
      };
    });
    await page.evaluate(() =>
      document.querySelector('[data-v58-acao="avaliacao"]').click());
    await page.waitForTimeout(600);
    const copiouAvaliacao = await page.evaluate(() => {
      const aviso = (document.getElementById('v61AvaliacaoAviso') || {}).textContent || '';
      const dialogo = document.getElementById('uiDialog');
      const textoDialogo = dialogo && dialogo.open
        ? document.getElementById('uiDialogText').value : '';
      const fechar = [...document.querySelectorAll('#uiDialogBtns button')]
        .find(b => b.textContent === 'Fechar');
      if (fechar && dialogo.open) fechar.click();
      return { aviso, textoDialogo };
    });
    registrar('v6.1 avaliação opção 1: copiável, honesta, sem promessa de brinde/desconto',
      avaliacao.presente &&
      /avaliação honesta do produto lá na plataforma/.test(avaliacao.texto) &&
      avaliacao.texto === avaliacao.funcao &&
      !/brinde|desconto|cupom|ganhe|5 estrelas|avaliação positiva/i
        .test(avaliacao.funcao) &&
      (/copiado/i.test(copiouAvaliacao.aviso) ||
        copiouAvaliacao.textoDialogo === avaliacao.funcao),
      avaliacao.texto.replace(/\n/g, ' ').slice(0, 150));

    // Opção 2: benefício vazio por padrão não promete nem copia;
    // preenchido, pede avaliação honesta e avisa das regras.
    await page.evaluate(() =>
      document.querySelector('[data-v58-acao="avaliacao-beneficio"]').click());
    await page.waitForTimeout(400);
    const vazioBloqueia = await page.evaluate(() =>
      (document.getElementById('v61AvaliacaoAviso') || {}).textContent || '');
    await page.fill('#v61Beneficio', 'cupom de 10% na próxima compra');
    await page.waitForTimeout(400);
    const opcao2 = await page.evaluate(() => ({
      previa: document.querySelector('[data-v61-avaliacao2-texto]').textContent,
      funcao: window.RadarV58
        .textoAvaliacaoBeneficio('cupom de 10% na próxima compra'),
    }));
    await page.evaluate(() =>
      document.querySelector('[data-v58-acao="avaliacao-beneficio"]').click());
    await page.waitForTimeout(600);
    const copiou2 = await page.evaluate(() => {
      const aviso = (document.getElementById('v61AvaliacaoAviso') || {}).textContent || '';
      const dialogo = document.getElementById('uiDialog');
      const textoDialogo = dialogo && dialogo.open
        ? document.getElementById('uiDialogText').value : '';
      const fechar = [...document.querySelectorAll('#uiDialogBtns button')]
        .find(b => b.textContent === 'Fechar');
      if (fechar && dialogo.open) fechar.click();
      return { aviso, textoDialogo };
    });
    registrar('v6.1 avaliação opção 2: benefício vazio não promete; preenchido pede honesta, com aviso de regras',
      avaliacao.beneficio === '' && avaliacao.funcao2Vazia === '' &&
      /nenhuma promessa é feita/.test(avaliacao.previa2) &&
      /Preencha o que você quer oferecer/.test(vazioBloqueia) &&
      /avaliação honesta/.test(opcao2.previa) &&
      opcao2.previa.includes('cupom de 10% na próxima compra') &&
      opcao2.previa === opcao2.funcao &&
      !/5 estrelas|avaliação positiva|nota máxima/i.test(opcao2.funcao) &&
      /confira as regras da plataforma no dia/.test(avaliacao.lembrete) &&
      /pode ser proibido e prejudicar a loja/.test(avaliacao.lembrete) &&
      /Se a plataforma proibir, use a opção 1/.test(avaliacao.lembrete) &&
      (/copiado/i.test(copiou2.aviso) || copiou2.textoDialogo === opcao2.funcao),
      opcao2.previa.replace(/\n/g, ' ').slice(0, 170));

    // 5) Contador de backup estável: backup → navegar/buscar/copiar/recarregar.
    await page.evaluate(() => window.RadarV52.irParaVista('inicio'));
    await page.waitForTimeout(500);
    const pendentes0 = await page.evaluate(async () => {
      await window.RadarV5.exportarBackup();
      return window.RadarV5.alteracoesPendentes().total;
    });
    await page.waitForTimeout(600);
    await page.evaluate(() => {
      ['criar', 'videos', 'resultados', 'produtos', 'inicio'].forEach(v =>
        window.RadarV52.irParaVista(v));
      const b = document.getElementById('v52Busca');
      b.value = 'amostra';
      b.dispatchEvent(new Event('input', { bubbles: true }));
      const fav = document.querySelector('#v52Resultados [data-v52-fav]');
      if (fav) fav.click();
      const copiar = document.querySelector('[data-v58-acao="copiar-endereco"]');
      if (copiar) copiar.click();
    });
    await page.waitForTimeout(700);
    await page.evaluate(() => {
      const fechar = [...document.querySelectorAll('#uiDialogBtns button')]
        .find(b => b.textContent === 'Fechar');
      if (fechar && document.getElementById('uiDialog').open) fechar.click();
    });
    const pendentes1 = await page.evaluate(() =>
      window.RadarV5.alteracoesPendentes().total);
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1300);
    const pendentes2 = await page.evaluate(() =>
      window.RadarV5.alteracoesPendentes().total);
    const pendentes3 = await page.evaluate(() => {
      const ps = JSON.parse(localStorage.getItem('mafe_v5_produtos'));
      ps.find(p => p.id === 'p61').preco = 189.9;
      localStorage.setItem('mafe_v5_produtos', JSON.stringify(ps));
      return window.RadarV5.alteracoesPendentes().total;
    });
    registrar('v6.1 contador de backup estável após navegar/copiar/recarregar; sobe só com edição real',
      pendentes0 === 0 && pendentes1 === 0 && pendentes2 === 0 && pendentes3 > 0,
      `backup ${pendentes0} · navegar/copiar ${pendentes1} · recarregar ${pendentes2} · edição real ${pendentes3}`);

    // 1b) Trilha concluída: cartão some do Início, seção continua em Produtos.
    await page.evaluate(() => {
      const passos = {};
      for (let n = 1; n <= 8; n++) passos[n] = { feito: true };
      localStorage.setItem('mafe_v60_trilha',
        JSON.stringify({ passos, checklist: {}, orcamento: 300 }));
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1300);
    const concluida = await page.evaluate(() => ({
      cartao: !!document.getElementById('v60TrilhaInicio'),
      secao: document.getElementById('comecando-do-zero').textContent,
      rolagem: Math.max(document.documentElement.scrollWidth,
        (document.querySelector('.main') || document.body).scrollWidth),
      largura: window.innerWidth,
    }));
    registrar('v6.1 trilha concluída: cartão some do Início, seção completa continua',
      concluida.cartao === false && /Trilha concluída/.test(concluida.secao) &&
      concluida.rolagem <= concluida.largura + 2,
      `cartão ${concluida.cartao} · conteúdo ${concluida.rolagem}px × tela ${concluida.largura}px`);
    registrar('v6.1 celular 390px: zero erros e zero diálogos nativos',
      erros.length === 0 && dialogosNativos.length === 0,
      erros.slice(0, 3).join(' | '));
  } finally { await context.close().catch(() => {}); }

  // Computador 1280px: faixas do Avançado sem cortar + captura.
  const desk = await abrirPagina(browser, {
    viewport: { width: 1280, height: 800 }, colorScheme: 'light',
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    await desk.page.evaluate(() => {
      localStorage.setItem('mafe_v60_trilha', JSON.stringify({
        passos: { 1: { feito: true } }, checklist: {}, orcamento: 300,
      }));
    });
    await desk.page.reload({ waitUntil: 'load' });
    await desk.page.waitForTimeout(1300);
    fs.mkdirSync(saida, { recursive: true });
    await desk.page.screenshot({ path: path.join(saida, 'v61-computador-inicio.png') });
    const faixas = await desk.page.evaluate(() => {
      document.querySelector('[data-v52-modo="avancado"]').click();
      return new Promise(resolve => setTimeout(() => {
        const abas = document.querySelector('.area-tabs');
        const botoes = [...abas.querySelectorAll('.area-tab')];
        const acoes = document.querySelector('.content-toolbar .actions');
        const info = {
          abasVisiveis: botoes.filter(b => b.offsetParent !== null).length,
          abasTotal: botoes.length,
          abasQuebra: getComputedStyle(abas).flexWrap,
          abasRolagemInterna: abas.scrollWidth - abas.clientWidth,
          acoesQuebra: acoes ? getComputedStyle(acoes).flexWrap : '',
          rolagem: Math.max(document.documentElement.scrollWidth,
            (document.querySelector('.main') || document.body).scrollWidth),
          largura: window.innerWidth,
        };
        document.querySelector('[data-v52-modo="simples"]').click();
        setTimeout(() => resolve(info), 400);
      }, 600));
    });
    registrar('v6.1 faixas do Avançado quebram de linha sem cortar itens (1280px)',
      faixas.abasVisiveis === faixas.abasTotal && faixas.abasTotal >= 6 &&
      faixas.abasQuebra === 'wrap' && faixas.abasRolagemInterna <= 2 &&
      faixas.acoesQuebra === 'wrap' &&
      desk.erros.length === 0 && desk.dialogosNativos.length === 0,
      `${faixas.abasVisiveis}/${faixas.abasTotal} abas · quebra ${faixas.abasQuebra} · rolagem interna ${faixas.abasRolagemInterna}px`);
    // Faixas também no celular avançado (390px), sem rolagem escondida.
    await desk.page.setViewportSize({ width: 390, height: 844 });
    await desk.page.waitForTimeout(500);
    const faixasCel = await desk.page.evaluate(() => {
      document.querySelector('[data-v52-modo="avancado"]').click();
      return new Promise(resolve => setTimeout(() => {
        const abas = document.querySelector('.area-tabs');
        const acoes = document.querySelector('.content-toolbar .actions');
        resolve({
          abasQuebra: getComputedStyle(abas).flexWrap,
          abasRolagemInterna: abas.scrollWidth - abas.clientWidth,
          acoesQuebra: acoes ? getComputedStyle(acoes).flexWrap : '',
          acoesRolagemInterna: acoes ? acoes.scrollWidth - acoes.clientWidth : 0,
        });
      }, 600));
    });
    registrar('v6.1 faixas do Avançado quebram de linha sem cortar itens (390px)',
      faixasCel.abasQuebra === 'wrap' && faixasCel.abasRolagemInterna <= 2 &&
      faixasCel.acoesQuebra === 'wrap' && faixasCel.acoesRolagemInterna <= 2,
      JSON.stringify(faixasCel));
  } finally { await desk.context.close().catch(() => {}); }
}

async function cabecalhoCelular(browser) {
  const { context, page, erros } = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 },
    isMobile: true, hasTouch: true, deviceScaleFactor: 2,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) ' +
      'AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });
  try {
    const info = await page.evaluate(() => {
      const cab = document.querySelector('.head');
      const zoom = document.querySelector('.ui-zoom-controls');
      const alternador = document.querySelector('.v52-toggle');
      const titulo = document.querySelector('.head-left');
      const botoes = [...document.querySelectorAll(
        '.ui-zoom-controls button, .v52-toggle button')]
        .filter(b => getComputedStyle(b).display !== 'none')
        .map(b => Math.round(b.getBoundingClientRect().height));
      return {
        alturaCabecalho: Math.round(cab.getBoundingClientRect().height),
        topoTitulo: Math.round(titulo.getBoundingClientRect().top),
        topoZoom: Math.round(zoom.getBoundingClientRect().top),
        topoAlternador: Math.round(alternador.getBoundingClientRect().top),
        menorAlvo: Math.min(...botoes),
        rolagemHorizontal: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: window.innerWidth,
      };
    });
    const umaLinha = Math.abs(info.topoZoom - info.topoAlternador) <= 6 &&
      Math.abs(info.topoTitulo - info.topoZoom) <= 12;
    registrar('Celular 390px: cabeçalho simples em uma linha, alvos ≥ 40px',
      umaLinha && info.menorAlvo >= 40 && info.alturaCabecalho <= 84 &&
      info.rolagemHorizontal <= info.largura + 2,
      `altura ${info.alturaCabecalho}px · menor alvo ${info.menorAlvo}px · ` +
      `topos título/zoom/alternador ${info.topoTitulo}/${info.topoZoom}/${info.topoAlternador}`);
    registrar('Celular 390px: zero erros de console', erros.length === 0,
      erros.slice(0, 3).join(' | '));
  } finally {
    await context.close().catch(() => {});
  }
}

(async () => {
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
  } catch (e) {
    console.error('Não consegui abrir o Chromium do Playwright:', e.message.split('\n')[0]);
    console.error('Instale com: npx playwright-core install chromium');
    process.exit(2);
  }
  try {
    const desktop = await conferirTela(browser, 'Desktop 1280px claro',
      { viewport: { width: 1280, height: 800 }, colorScheme: 'light' }, 'desktop-claro.png');
    if (desktop) {
      await bateriasInternas(desktop.page);
      registrar('Desktop: erros após as baterias', desktop.erros.length === 0,
        desktop.erros.slice(0, 3).join(' | '));
      await modoSimples(desktop.page, 'Desktop');
      const conteudoBackup = await fase54(browser, desktop.page, 'Desktop');
      await desktop.context.close();
      await transferenciaOutroPerfil(browser, conteudoBackup);
      await cabecalhoCelular(browser);
      await fase55(browser);
      await fase56(browser);
      await fase56Correcoes(browser);
      await fase57(browser);
      await fase58(browser);
      await fase59(browser);
      await fase60(browser);
      await fase60Avatar(browser);
      await fase61(browser);
    }
    const escuro = await conferirTela(browser, 'Desktop 1280px escuro',
      { viewport: { width: 1280, height: 800 }, colorScheme: 'dark' }, 'desktop-escuro.png');
    if (escuro) await escuro.context.close();

    const celular = await conferirTela(browser, 'Celular 360px',
      {
        viewport: { width: 360, height: 740 },
        isMobile: true, hasTouch: true, deviceScaleFactor: 2,
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) ' +
          'AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      }, 'celular-360.png');
    if (celular) {
      const toque = await celular.page.evaluate(() => {
        const campos = [...document.querySelectorAll('input,select,textarea')]
          .filter(el => el.offsetParent !== null && el.type !== 'checkbox' && el.type !== 'radio' && el.type !== 'file');
        const fontePequena = campos.filter(el => parseFloat(getComputedStyle(el).fontSize) < 16).length;
        return { camposVisiveis: campos.length, fontePequena };
      });
      registrar('Celular: campos sem zoom automático do iOS (fonte ≥ 16px)',
        toque.fontePequena === 0,
        `${toque.camposVisiveis} campos visíveis, ${toque.fontePequena} com fonte menor que 16px`);
      await modoSimples(celular.page, 'Celular');
      await fase2(celular.page, 'Celular');
      fs.mkdirSync(saida, { recursive: true });
      await celular.page.evaluate(() => window.RadarV52.irParaVista('inicio'));
      await celular.page.waitForTimeout(400);
      await celular.page.screenshot({ path: path.join(saida, 'celular-inicio-simples.png') });
      registrar('Celular: erros após o modo simples', celular.erros.length === 0,
        celular.erros.slice(0, 3).join(' | '));
      await celular.context.close();
    }
  } finally {
    await browser.close().catch(() => {});
  }
  const falhas = resultados.filter(r => !r.ok);
  console.log(`\nSmoke: ${resultados.length - falhas.length}/${resultados.length} aprovados.`);
  if (falhas.length) process.exit(1);
})().catch(e => {
  console.error('Erro inesperado no smoke:', e);
  process.exit(1);
});
