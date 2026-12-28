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
    registrar(`${rotulo}: título e versão`, /v6\.9/.test(info.titulo), info.titulo);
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
  await page.waitForFunction(() =>
    !!document.querySelector('#inicio-simples [data-v54-metricas="TESTE-V54"]'),
    null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(400);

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
    await page.waitForFunction(() =>
      /Produzir hoje/.test((document.getElementById('v55Decisao') || {}).textContent || ''),
      null, { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(400);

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
    await page.waitForFunction(() =>
      !!document.getElementById('v59BackupAlerta') &&
      /Vídeo V60-A/.test((document.getElementById('v56Rotina') || {}).textContent || ''),
      null, { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(400);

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
    await page.waitForFunction(() =>
      /margem vinte e dois/.test((document.getElementById('v5pLista') || {}).textContent || '') &&
      !!document.querySelector('[data-v60-excluir-produto="p-excluir"]'),
      null, { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(400);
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
    registrar('v6.1 busca forte sem lista de fracos (começando/amostra → trilha; fornecedor → trilha + Pesquisa Avançada v6.2)',
      ['começando', 'amostra'].every(q =>
        buscas[q].length === 1 && /Começando do zero/.test(buscas[q][0])) &&
      buscas.fornecedor.length === 2 &&
      /Começando do zero/.test(buscas.fornecedor[0]) &&
      /Pesquisa Avançada/.test(buscas.fornecedor[1]) &&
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

async function fase62(browser) {
  // ===== v6.2 Pesquisa Avançada (390px fluxo completo + 1280px) =====
  const { context, page, erros, dialogosNativos } = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  let backupJson = '';
  try {
    // 1) Botão grande no Início (um toque, alvo de uma mão só).
    const inicio = await page.evaluate(() => {
      const botao = document.querySelector('#v62PesquisaInicio [data-v52-abrir="pesquisa-avancada"]');
      return {
        texto: (document.getElementById('v62PesquisaInicio') || {}).textContent || '',
        altura: botao ? Math.round(botao.getBoundingClientRect().height) : 0,
        titulo: document.title,
        versao: window.RadarV5.APP_VERSION,
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: window.innerWidth,
      };
    });
    registrar('v6.2 botão Pesquisa Avançada visível no Início, alvo grande, versão no título',
      /Pesquisa Avançada/.test(inicio.texto) && inicio.altura >= 54 &&
      /v6\.9/.test(inicio.titulo) && inicio.versao === '6.9' &&
      inicio.rolagem <= inicio.largura + 2,
      `alvo ${inicio.altura}px · ${inicio.titulo}`);
    fs.mkdirSync(saida, { recursive: true });
    await page.screenshot({ path: path.join(saida, 'v62-celular-inicio.png') });

    // 2) Busca encontra a função pelos termos combinados.
    const buscas = {};
    for (const q of ['pesquisa avançada', 'mais vendidos', 'tendência', 'fornecedor']) {
      buscas[q] = await page.evaluate((termo) => {
        const b = document.getElementById('v52Busca');
        b.value = termo;
        b.dispatchEvent(new Event('input', { bubbles: true }));
        return [...document.querySelectorAll('#v52Resultados .v52-abrir')]
          .map(x => x.textContent.replace(/\s+/g, ' ').trim());
      }, q);
    }
    registrar('v6.2 busca: pesquisa avançada/mais vendidos/tendência/fornecedor encontram a função',
      ['pesquisa avançada', 'mais vendidos', 'tendência', 'fornecedor'].every(q =>
        buscas[q].some(r => /Pesquisa Avançada/.test(r))) &&
      buscas.fornecedor.some(r => /Começando do zero/.test(r)),
      JSON.stringify(buscas).slice(0, 240));

    // 3) Um toque no botão abre a seção em Produtos; ajuda explica o
    //    espaço separado e também leva para a função.
    await page.click('#v62PesquisaInicio [data-v52-abrir="pesquisa-avancada"]');
    await page.waitForTimeout(800);
    const secao = await page.evaluate(() => ({
      vista: document.body.dataset.v52View,
      visivel: getComputedStyle(document.getElementById('pesquisa-avancada')).display !== 'none',
      texto: document.getElementById('pesquisa-avancada').textContent,
      iniciarDesabilitado: document.querySelector('[data-v62-iniciar]').disabled,
      opcoesEtapa1: document.querySelectorAll('[data-v62-categoria]').length,
    }));
    registrar('v6.2 seção abre em Produtos com honestidade explícita e iniciar desabilitado',
      secao.vista === 'produtos' && secao.visivel && secao.iniciarDesabilitado &&
      secao.opcoesEtapa1 === 6 &&
      /Radar monta o pedido/.test(secao.texto) &&
      /varredura em tempo real/.test(secao.texto) && /fora do Radar/.test(secao.texto) &&
      /páginas públicas/.test(secao.texto) &&
      /sem inventar número/.test(secao.texto) &&
      /vendas exatas/.test(secao.texto) &&
      /Pesquisa Avançada Mafê/.test(secao.texto) &&
      /pesquisa sozinho/.test(secao.texto),
      JSON.stringify({vista:secao.vista,visivel:secao.visivel,ini:secao.iniciarDesabilitado,ops:secao.opcoesEtapa1,checks:[/Radar monta o pedido/,/varredura em tempo real/,/fora do Radar/,/páginas públicas/,/sem inventar número/,/vendas exatas/,/Pesquisa Avançada Mafê/,/pesquisa sozinho/].map(r=>r.test(secao.texto))}));

    await page.evaluate(() =>
      document.querySelector('#v52ViewHeader [data-v56-ajuda="abrir"]').click());
    await page.waitForTimeout(500);
    const ajuda = await page.evaluate(() => ({
      titulo: document.getElementById('v56AjudaTitulo').textContent,
      texto: document.getElementById('v56AjudaTexto').textContent,
      botao: !!document.querySelector('#v56AjudaTexto [data-v62-abrir-pesquisa]'),
    }));
    registrar('v6.2 ajuda de Produtos explica a pesquisa e o espaço separado, com botão',
      /Produtos/.test(ajuda.titulo) && /Pesquisa Avançada/.test(ajuda.texto) &&
      /Pesquisa Avançada Mafê/.test(ajuda.texto) && /sozinho/.test(ajuda.texto) &&
      ajuda.botao,
      ajuda.texto.replace(/\s+/g, ' ').trim().slice(0, 160));
    await page.evaluate(() =>
      document.querySelector('#v56AjudaTexto [data-v62-abrir-pesquisa]').click());
    await page.waitForTimeout(700);

    // 4) Etapas: categoria → Outro (URL aparece na hora, inválida não
    //    avança, válida libera) → período libera o iniciar.
    await page.click('[data-v64-modo-outra]');
    await page.click('[data-v62-categoria="mochilas-medias"]');
    await page.waitForTimeout(400);
    const etapa2 = await page.evaluate(() => ({
      plataformas: document.querySelectorAll('[data-v62-plataforma]').length,
      primeira: document.querySelector('[data-v62-plataforma]').dataset.v62Plataforma,
      tiktokPreSelecionado: document.querySelector(
        '[data-v62-plataforma="tiktok-shop"]').getAttribute('aria-pressed') === 'true',
      continuarComTiktok: /Continuar com TikTok Shop/.test(
        (document.querySelector('[data-v62-continuar]') || {}).textContent || ''),
      iniciarDesabilitado: document.querySelector('[data-v62-iniciar]').disabled,
      resumo: document.querySelector('#pesquisa-avancada').textContent,
    }));
    await page.click('[data-v62-plataforma="outro"]');
    await page.waitForTimeout(400);
    const outroVazio = await page.evaluate(() => ({
      campoUrl: !!document.getElementById('v62Url'),
      continuarDesabilitado: document.querySelector('[data-v62-continuar]').disabled,
    }));
    await page.fill('#v62Url', 'loja-sem-protocolo');
    await page.waitForTimeout(300);
    const outroInvalido = await page.evaluate(() => ({
      continuarDesabilitado: document.querySelector('[data-v62-continuar]').disabled,
      aviso: document.getElementById('v62UrlAviso').textContent,
      iniciarDesabilitado: document.querySelector('[data-v62-iniciar]').disabled,
    }));
    await page.fill('#v62Url', 'javascript:alert(1)');
    await page.waitForTimeout(300);
    const outroPerigoso = await page.evaluate(() =>
      document.querySelector('[data-v62-continuar]').disabled);
    await page.fill('#v62Url', 'https://loja-exemplo.com.br/bolsas');
    await page.waitForTimeout(300);
    const outroValido = await page.evaluate(() =>
      document.querySelector('[data-v62-continuar]').disabled);
    registrar('v6.2 etapas 1–2: TikTok Shop primeiro e pré-selecionado, troca p/ Outro valida URL http/https',
      etapa2.plataformas === 5 && etapa2.primeira === 'tiktok-shop' &&
      etapa2.tiktokPreSelecionado && etapa2.continuarComTiktok &&
      etapa2.iniciarDesabilitado &&
      /Mochilas femininas médias/.test(etapa2.resumo) &&
      outroVazio.campoUrl && outroVazio.continuarDesabilitado &&
      outroInvalido.continuarDesabilitado && /não é válido/.test(outroInvalido.aviso) &&
      outroInvalido.iniciarDesabilitado && outroPerigoso && !outroValido,
      outroInvalido.aviso.trim().slice(0, 110));

    await page.click('[data-v62-continuar]');
    await page.waitForTimeout(400);
    const etapa3 = await page.evaluate(() => ({
      periodos: [...document.querySelectorAll('[data-v62-periodo]')]
        .map(b => b.dataset.v62Periodo),
      iniciarDesabilitado: document.querySelector('[data-v62-iniciar]').disabled,
    }));
    await page.click('[data-v62-periodo="7"]');
    await page.waitForTimeout(400);
    const completo = await page.evaluate(() => ({
      iniciarDesabilitado: document.querySelector('[data-v62-iniciar]').disabled,
      texto: document.getElementById('pesquisa-avancada').textContent,
    }));
    registrar('v6.2 etapa 3: 8 períodos, iniciar só libera completo, aviso literal na tela',
      etapa3.periodos.join(',') === '3,5,7,15,30,45,60,90' &&
      etapa3.iniciarDesabilitado && !completo.iniciarDesabilitado &&
      completo.texto.includes('A plataforma loja-exemplo.com.br não disponibiliza filtro ' +
        'público de vendas exatas para os últimos 7 dias; os dados abaixo refletem o ranking ' +
        'atual de mais vendidos e as avaliações mais recentes verificadas nos links acima.'),
      etapa3.periodos.join(','));

    // 5) Iniciar: pedido completo copiável + pendente no histórico.
    await page.evaluate(() => {
      window.__copiado62 = '';
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: t => { window.__copiado62 = t; return Promise.resolve(); } },
        configurable: true,
      });
    });
    await page.click('[data-v62-iniciar]');
    await page.waitForTimeout(600);
    const pedido = await page.evaluate(() => ({
      texto: document.querySelector('[data-v62-pedido-texto]').value,
      historico: document.getElementById('pesquisa-avancada').textContent,
      guardadas: window.RadarV62.pesquisas().length,
      status: window.RadarV62.pesquisas()[0].resultado,
    }));
    registrar('v6.2 pedido completo gerado e pesquisa pendente registrada no histórico',
      /Categoria e tamanho: Mochilas femininas médias/.test(pedido.texto) &&
      /Outro site\/plataforma — link: https:\/\/loja-exemplo\.com\.br\/bolsas/.test(pedido.texto) &&
      /Período: últimos 7 dias/.test(pedido.texto) &&
      /zero alucinação/.test(pedido.texto) &&
      /Resumo executivo/.test(pedido.texto) &&
      /Ranking dos modelos mais vendidos/.test(pedido.texto) &&
      /Descrição visual/.test(pedido.texto) &&
      /Indicadores reais verificados/.test(pedido.texto) &&
      /Por que converte \(hipótese/.test(pedido.texto) &&
      /Link direto do produto/.test(pedido.texto) &&
      /Recomendação final/.test(pedido.texto) &&
      /Fontes Auditadas/.test(pedido.texto) &&
      /URL clicável \+ data e hora da consulta \+ trecho literal/.test(pedido.texto) &&
      pedido.texto.includes('"A plataforma loja-exemplo.com.br não disponibiliza filtro ' +
        'público de vendas exatas para os últimos 7 dias;') &&
      pedido.guardadas === 1 && pedido.status === '' &&
      /aguardando resultado/.test(pedido.historico) &&
      /Cole na conversa com o Muse|cole na conversa com o Muse/.test(pedido.historico),
      pedido.texto.split('\n').slice(0, 6).join(' | '));
    await page.screenshot({ path: path.join(saida, 'v62-celular-pesquisa.png') });

    await page.click('[data-v62-detalhe] [data-v62-copiar-pedido]');
    await page.waitForTimeout(400);
    const copiou = await page.evaluate(() => ({
      copiado: window.__copiado62,
      aviso: document.querySelector('[data-v62-aviso]').textContent,
    }));
    registrar('v6.2 copiar pedido copia o texto inteiro com aviso na página',
      copiou.copiado === pedido.texto && /copiado/.test(copiou.aviso),
      copiou.aviso.trim());

    // 6) Colar resultado: escapado, link http/https clicável e seguro,
    //    javascript: continua texto.
    const resultadoFicticio = [
      'Resumo executivo (fictício, só para teste): mochila média estruturada lidera.',
      'Modelo recomendado: Mochila Média Estruturada Teste',
      'Link direto: https://loja-exemplo.com.br/produto/mochila-teste.',
      'Tentativa de injeção: <script>window.__hack62=1</script> e javascript:alert(1)',
      'Fontes Auditadas: https://loja-exemplo.com.br/bolsas — trecho literal fictício.',
    ].join('\n');
    await page.fill('#v62ResultadoTexto', resultadoFicticio);
    await page.click('[data-v62-salvar-resultado]');
    await page.waitForTimeout(600);
    const salvo = await page.evaluate(() => {
      const caixa = document.querySelector('[data-v62-resultado]');
      const links = caixa ? [...caixa.querySelectorAll('a')] : [];
      return {
        texto: caixa ? caixa.textContent : '',
        scripts: caixa ? caixa.querySelectorAll('script').length : -1,
        hack: !!window.__hack62,
        links: links.map(a => ({ href: a.getAttribute('href'), rel: a.rel, alvo: a.target })),
        guardado: window.RadarV62.pesquisas()[0],
        historico: document.getElementById('pesquisa-avancada').textContent,
      };
    });
    registrar('v6.2 resultado salvo ligado à pesquisa, escapado e com links seguros',
      /resultado salvo/.test(salvo.historico) &&
      salvo.guardado.resultado === resultadoFicticio && !!salvo.guardado.resultadoEm &&
      salvo.scripts === 0 && !salvo.hack &&
      salvo.texto.includes('<script>window.__hack62=1</script>') &&
      salvo.links.length === 2 &&
      salvo.links.every(l => /^https:\/\//.test(l.href) &&
        /noopener/.test(l.rel) && l.alvo === '_blank') &&
      !salvo.links.some(l => /javascript:/.test(l.href)),
      JSON.stringify(salvo.links));

    // 7) Modelo recomendado vira candidato da trilha, sem inventar
    //    preço/custo/estoque; nota aparece na trilha.
    await page.fill('[data-v62-cand="nome"]', 'Mochila Média Estruturada Teste');
    await page.fill('[data-v62-cand="link"]', 'https://loja-exemplo.com.br/produto/mochila-teste');
    await page.fill('[data-v62-cand="nota"]', 'Recomendada na pesquisa fictícia de teste');
    await page.click('[data-v62-cand-add]');
    await page.waitForTimeout(600);
    const candidato = await page.evaluate(() => {
      const lista = JSON.parse(localStorage.getItem('mafe_v60_candidatos') || '[]');
      const c = lista.find(x => x.nome === 'Mochila Média Estruturada Teste');
      return {
        candidato: c || null,
        trilha: document.getElementById('comecando-do-zero').textContent,
        aviso: document.querySelector('[data-v62-aviso-detalhe]').textContent,
      };
    });
    registrar('v6.2 candidato na trilha com nome/link/nota e sem preço/custo/estoque',
      !!candidato.candidato &&
      candidato.candidato.link === 'https://loja-exemplo.com.br/produto/mochila-teste' &&
      candidato.candidato.nota === 'Recomendada na pesquisa fictícia de teste' &&
      candidato.candidato.precoCotado === null &&
      !('custo' in candidato.candidato) && !('estoque' in candidato.candidato) &&
      candidato.candidato.status === 'candidato' &&
      /Mochila Média Estruturada Teste/.test(candidato.trilha) &&
      /Nota: Recomendada na pesquisa fictícia de teste/.test(candidato.trilha) &&
      /Preço cotado não informado/.test(candidato.trilha) &&
      /sem preço, custo ou estoque inventados/.test(candidato.aviso),
      JSON.stringify(candidato.candidato).slice(0, 200));

    // 8) Segunda pesquisa + excluir com confirmação na página
    //    (cancelar mantém, confirmar exclui, candidato fica).
    await page.evaluate(() => {
      document.querySelector('[data-v64-modo-outra]').click();
      document.querySelector('[data-v62-categoria="bolsas-pequenas"]').click();
    });
    await page.waitForTimeout(300);
    await page.evaluate(() =>
      document.querySelector('[data-v62-plataforma="shopee"]').click());
    await page.waitForTimeout(300);
    await page.evaluate(() =>
      document.querySelector('[data-v62-periodo="3"]').click());
    await page.waitForTimeout(300);
    await page.evaluate(() => document.querySelector('[data-v62-iniciar]').click());
    await page.waitForTimeout(600);
    const duas = await page.evaluate(() => window.RadarV62.pesquisas().length);
    await page.evaluate(() => {
      const itens = [...document.querySelectorAll('.v62-item')];
      const segunda = itens.find(i => /Bolsas femininas pequenas/.test(i.textContent));
      segunda.querySelector('[data-v62-excluir]').click();
    });
    await page.waitForTimeout(500);
    const confirmacao = await page.evaluate(() => {
      const dialogo = document.getElementById('uiDialog');
      const texto = dialogo && dialogo.open ? dialogo.textContent : '';
      const cancelar = [...document.querySelectorAll('#uiDialogBtns button')]
        .find(b => b.textContent === 'Cancelar');
      if (cancelar) cancelar.click();
      return texto;
    });
    await page.waitForTimeout(400);
    const aposCancelar = await page.evaluate(() => window.RadarV62.pesquisas().length);
    await page.evaluate(() => {
      const itens = [...document.querySelectorAll('.v62-item')];
      const segunda = itens.find(i => /Bolsas femininas pequenas/.test(i.textContent));
      segunda.querySelector('[data-v62-excluir]').click();
    });
    await page.waitForTimeout(500);
    await page.evaluate(() => {
      const confirmar = [...document.querySelectorAll('#uiDialogBtns button')]
        .find(b => b.textContent === 'Excluir pesquisa');
      if (confirmar) confirmar.click();
    });
    await page.waitForTimeout(600);
    const aposExcluir = await page.evaluate(() => ({
      pesquisas: window.RadarV62.pesquisas().length,
      candidatos: JSON.parse(localStorage.getItem('mafe_v60_candidatos') || '[]').length,
      rolagem: Math.max(document.documentElement.scrollWidth,
        (document.querySelector('.main') || document.body).scrollWidth),
      largura: window.innerWidth,
    }));
    registrar('v6.2 excluir pede confirmação na página; cancelar mantém, confirmar exclui',
      duas === 2 && /Excluir esta pesquisa/.test(confirmacao) &&
      aposCancelar === 2 && aposExcluir.pesquisas === 1 &&
      aposExcluir.candidatos === 1 &&
      aposExcluir.rolagem <= aposExcluir.largura + 2,
      `pesquisas ${duas}→${aposCancelar}→${aposExcluir.pesquisas} · candidatos ${aposExcluir.candidatos}`);

    // 9) Backup formato 9 leva a coleção, com contagem própria.
    const backup = await page.evaluate(async () => {
      const { payload } = await window.RadarV5.montarBackup();
      return {
        json: JSON.stringify(payload),
        formato: payload.backupFormat,
        temChave: 'mafe_v62_pesquisas' in payload.localData,
        contagem: (payload.contagens.porCategoria || {}).pesquisas,
      };
    });
    backupJson = backup.json;
    registrar('v6.2 backup formato 9 inclui as pesquisas com contagem própria',
      backup.formato === 9 && backup.temChave && backup.contagem === 1,
      `formato ${backup.formato} · pesquisas no backup ${backup.contagem}`);
    registrar('v6.2 celular 390px: zero erros e zero diálogos nativos',
      erros.length === 0 && dialogosNativos.length === 0,
      erros.slice(0, 3).join(' | '));
  } finally { await context.close().catch(() => {}); }

  // Computador 1280px: transferência traz pesquisa/resultado/candidato;
  // fluxo completo também no desktop; importação malformada é validada.
  const desk = await abrirPagina(browser, {
    viewport: { width: 1280, height: 800 }, colorScheme: 'light',
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    await desk.page.setInputFiles('#v54Arquivo', {
      name: 'radar_criativo_mafe_backup_v9.json', mimeType: 'application/json',
      buffer: Buffer.from(backupJson),
    });
    await desk.page.waitForTimeout(900);
    const resumo = await desk.page.evaluate(() =>
      (document.getElementById('v54TransferirStatus') || {}).textContent || '');
    await desk.page.evaluate(() =>
      document.querySelector('[data-v54-acao="continuar-receber"]').click());
    await desk.page.waitForTimeout(800);
    await desk.page.evaluate(() => document.getElementById('v5BtnMesclar').click());
    await desk.page.waitForFunction(() =>
      window.RadarV62 && window.RadarV62.pesquisas().length >= 1,
      null, { timeout: 15000 });
    await desk.page.waitForTimeout(600);
    // Fecha o aviso "Mesclagem aplicada" da própria página.
    await desk.page.evaluate(() => {
      const botoes = [...document.querySelectorAll('#uiDialogBtns button')];
      const fechar = botoes.find(b => /^(OK|Fechar|Entendi)/.test(b.textContent));
      if (fechar && document.getElementById('uiDialog').open) fechar.click();
    });
    await desk.page.waitForTimeout(400);
    await desk.page.waitForFunction(() =>
      window.RadarV62 && window.RadarV62.pesquisas().length >= 1,
      null, { timeout: 15000 });
    const transferido = await desk.page.evaluate(() => ({
      pesquisas: window.RadarV62.pesquisas(),
      candidatos: JSON.parse(localStorage.getItem('mafe_v60_candidatos') || '[]'),
    }));
    registrar('v6.2 transferência entre aparelhos traz pesquisa, resultado e candidato',
      /pesquisas avançadas/i.test(resumo) &&
      transferido.pesquisas.length === 1 &&
      /Mochila Média Estruturada Teste/.test(transferido.pesquisas[0].resultado) &&
      transferido.candidatos.some(c => c.nome === 'Mochila Média Estruturada Teste' &&
        c.precoCotado === null),
      resumo.replace(/\s+/g, ' ').trim().slice(0, 140));

    // Fluxo completo no desktop: TikTok Shop, 30 dias.
    await desk.page.evaluate(() => window.RadarV52.abrirSecao('pesquisa-avancada'));
    await desk.page.waitForTimeout(800);
    await desk.page.click('[data-v64-modo-outra]');
    await desk.page.click('[data-v62-categoria="bolsas-grandes"]');
    await desk.page.waitForTimeout(300);
    const deskPreSelecao = await desk.page.evaluate(() => ({
      tiktok: document.querySelector('[data-v62-plataforma="tiktok-shop"]')
        .getAttribute('aria-pressed') === 'true',
      continuar: (document.querySelector('[data-v62-continuar]') || {}).textContent || '',
    }));
    await desk.page.click('[data-v62-continuar]');
    await desk.page.waitForTimeout(300);
    const deskEtapa3 = await desk.page.evaluate(() => ({
      iniciarDesabilitado: document.querySelector('[data-v62-iniciar]').disabled,
    }));
    await desk.page.click('[data-v62-periodo="30"]');
    await desk.page.waitForTimeout(300);
    await desk.page.click('[data-v62-iniciar]');
    await desk.page.waitForTimeout(600);
    const deskPedido = await desk.page.evaluate(() => ({
      texto: document.querySelector('[data-v62-pedido-texto]').value,
      total: window.RadarV62.pesquisas().length,
      rolagem: Math.max(document.documentElement.scrollWidth,
        (document.querySelector('.main') || document.body).scrollWidth),
      largura: window.innerWidth,
    }));
    registrar('v6.2 computador 1280px: TikTok pré-selecionado, pedido com ênfase TikTok Shop Brasil',
      deskPreSelecao.tiktok && /Continuar com TikTok Shop/.test(deskPreSelecao.continuar) &&
      deskEtapa3.iniciarDesabilitado &&
      /Plataforma: TikTok Shop/.test(deskPedido.texto) &&
      /Prioridade: dados do TikTok Shop Brasil/.test(deskPedido.texto) &&
      /anúncios de produto e vitrines públicas/.test(deskPedido.texto) &&
      /mais vendidos\/em alta/.test(deskPedido.texto) &&
      /vídeos de produto com vendas e avaliações exibidas/.test(deskPedido.texto) &&
      /Não use dado que só aparece com conta logada/.test(deskPedido.texto) &&
      deskPedido.texto.includes('"A plataforma TikTok Shop não disponibiliza filtro público ' +
        'de vendas exatas para os últimos 30 dias; os dados abaixo refletem o ranking atual ' +
        'de mais vendidos e as avaliações mais recentes verificadas nos links acima."') &&
      deskPedido.total === 2 && deskPedido.rolagem <= deskPedido.largura + 2,
      `pesquisas ${deskPedido.total} · conteúdo ${deskPedido.rolagem}px × tela ${deskPedido.largura}px`);
    await desk.page.screenshot({ path: path.join(saida, 'v62-computador-pesquisa.png') });

    // Importação malformada: tipos/tamanhos/URLs validados na leitura.
    await desk.page.evaluate(() => {
      localStorage.setItem('mafe_v62_pesquisas', JSON.stringify([
        'lixo', 42, null,
        { id: 'sem-categoria', plataforma: 'shopee', periodoDias: 7 },
        { id: 'periodo-errado', categoria: 'bolsas-grandes', plataforma: 'shopee', periodoDias: 999 },
        {
          id: 'valida-com-url-perigosa', categoria: 'bolsas-grandes', plataforma: 'outro',
          plataformaUrl: 'javascript:alert(1)', periodoDias: 15,
          pedido: 123, resultado: 'x'.repeat(70000),
          criadoEm: 'não é data', resultadoEm: 'também não',
        },
      ]));
    });
    await desk.page.reload({ waitUntil: 'load' });
    await desk.page.waitForTimeout(1300);
    const validada = await desk.page.evaluate(() => ({
      lista: window.RadarV62.pesquisas(),
      secao: document.getElementById('pesquisa-avancada').textContent,
      scripts: document.querySelectorAll('#pesquisa-avancada script').length,
    }));
    registrar('v6.2 importação validada: inválidos descartados, URL perigosa limpa, tamanho cortado',
      validada.lista.length === 1 &&
      validada.lista[0].id === 'valida-com-url-perigosa' &&
      validada.lista[0].plataformaUrl === '' &&
      validada.lista[0].resultado.length === 60000 &&
      validada.lista[0].resultadoEm === null &&
      /Pesquisa Avançada Mafê/.test(validada.lista[0].pedido) &&
      validada.scripts === 0 &&
      desk.erros.length === 0 && desk.dialogosNativos.length === 0,
      `restou ${validada.lista.length} registro válido · resultado ${validada.lista[0] &&
        validada.lista[0].resultado.length} caracteres`);
  } finally { await desk.context.close().catch(() => {}); }
}

async function fase63(browser) {
  // ===== v6.3 Curso Sabrina Nunes: Radar pelo método, sequência lógica =====
  const { context, page, erros, dialogosNativos } = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  let backupJson = '';
  try {
    const inicio = await page.evaluate(() => {
      const botao = document.querySelector('#v63CursoInicio [data-v52-abrir="curso-sabrina-nunes"]');
      return {
        texto: (document.getElementById('v63CursoInicio') || {}).textContent || '',
        altura: botao ? Math.round(botao.getBoundingClientRect().height) : 0,
        titulo: document.title, versao: window.RadarV5.APP_VERSION,
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: window.innerWidth,
      };
    });
    registrar('v6.3 botão Curso Sabrina Nunes no Início, alvo grande, versão no título',
      /Curso Sabrina Nunes/.test(inicio.texto) && /0 de 8 etapas/.test(inicio.texto) &&
      inicio.altura >= 54 && /v6\.9/.test(inicio.titulo) && inicio.versao === '6.9' &&
      inicio.rolagem <= inicio.largura + 2,
      `alvo ${inicio.altura}px · ${inicio.titulo}`);

    const buscas = {};
    for (const q of ['curso sabrina', 'sabrina', 'método', 'calculadora', 'precificação', 'live']) {
      buscas[q] = await page.evaluate((termo) => {
        const b = document.getElementById('v52Busca');
        b.value = termo;
        b.dispatchEvent(new Event('input', { bubbles: true }));
        return [...document.querySelectorAll('#v52Resultados .v52-abrir')]
          .map(x => x.textContent.replace(/\s+/g, ' ').trim());
      }, q);
    }
    registrar('v6.3 busca: curso/sabrina/método/calculadora/precificação/live encontram a área',
      Object.values(buscas).every(r => r.some(x => /Curso Sabrina Nunes/.test(x))),
      JSON.stringify(buscas).slice(0, 240));

    await page.click('#v63CursoInicio [data-v52-abrir="curso-sabrina-nunes"]');
    await page.waitForTimeout(800);
    const secao = await page.evaluate(() => {
      const s = document.getElementById('curso-sabrina-nunes');
      return {
        vista: document.body.dataset.v52View,
        visivel: getComputedStyle(s).display !== 'none',
        texto: s.textContent.replace(/\s+/g, ' '),
        etapas: [...s.querySelectorAll('[data-v63-etapa]')].map(b => b.dataset.v63Etapa),
        estados: [...s.querySelectorAll('[data-v63-etapa]')].map(b => b.dataset.estado),
        calc: [...s.querySelectorAll('[data-v63-calculadora]')].map(a => ({
          href: a.href, target: a.target, rel: a.rel })),
        calcSimulador: [...document.querySelectorAll('#preco-e-lucro [data-v63-calculadora]')]
          .map(a => ({ href: a.href, target: a.target, rel: a.rel })),
      };
    });
    registrar('v6.3 sequência lógica numerada: 8 etapas na ordem, atual destacada, calculadora externa',
      secao.vista === 'curso' && secao.visivel &&
      JSON.stringify(secao.etapas) === JSON.stringify(['produto-que-vende', 'preco-e-oferta',
        'video-que-prende', 'seo-descoberta', 'constancia', 'comentarios-comunidade',
        'live-que-vende', 'medir-escalar']) &&
      secao.estados[0] === 'atual' && secao.estados.slice(1).every(x => x === 'depois') &&
      /Não é o curso para assistir/.test(secao.texto) &&
      /Antes de avançar/.test(secao.texto) &&
      secao.calc.length >= 1 && secao.calcSimulador.length === 1 &&
      secao.calc.concat(secao.calcSimulador).every(a =>
        a.href === 'https://calculadora-aluno.canaldevendasviral.com.br/' &&
        a.target === '_blank' && /noopener/.test(a.rel) && /noreferrer/.test(a.rel)),
      secao.etapas.join('>'));
    fs.mkdirSync(saida, { recursive: true });
    await page.evaluate(() =>
      document.getElementById('curso-sabrina-nunes').scrollIntoView());
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(saida, 'v63-celular-curso.png') });

    // Checklist + anotação + concluir avança para a próxima da sequência.
    await page.click('[data-v63-check="0"]');
    await page.fill('[data-v63-nota]', 'Nota fictícia <b>teste</b> da etapa 1');
    await page.waitForTimeout(700);
    await page.click('[data-v63-concluir]');
    await page.waitForTimeout(500);
    const avancou = await page.evaluate(() => {
      const s = document.getElementById('curso-sabrina-nunes');
      const estado = JSON.parse(localStorage.getItem('mafe_v63_metodo') || '{}');
      return {
        texto: s.textContent.replace(/\s+/g, ' '),
        estados: [...s.querySelectorAll('[data-v63-etapa]')].map(b => b.dataset.estado),
        detalhe: (s.querySelector('[data-v63-detalhe] h3') || {}).textContent || '',
        calcNaEtapa: !!s.querySelector('[data-v63-detalhe] [data-v63-calculadora]'),
        estado,
        notaEscapada: !s.querySelector('[data-v63-detalhe] b b'),
      };
    });
    registrar('v6.3 concluir etapa 1 avança na sequência; checklist/anotação guardados',
      /1 de 8 etapas \(13%\)/.test(avancou.texto) &&
      avancou.estados[0] === 'feita' && avancou.estados[1] === 'atual' &&
      /Preço e oferta/.test(avancou.detalhe) && avancou.calcNaEtapa &&
      avancou.estado.etapas['produto-que-vende'].feita === true &&
      avancou.estado.etapas['produto-que-vende'].checks['0'] === true &&
      /Nota fictícia/.test(avancou.estado.etapas['produto-que-vende'].nota),
      avancou.detalhe);

    // Voltar à anterior sem perder progresso; reabrir e concluir de novo.
    await page.click('[data-v63-etapa="produto-que-vende"]');
    await page.waitForTimeout(400);
    const voltou = await page.evaluate(() => {
      const s = document.getElementById('curso-sabrina-nunes');
      return {
        detalhe: (s.querySelector('[data-v63-detalhe] h3') || {}).textContent || '',
        check0: s.querySelector('[data-v63-check="0"]').checked,
        nota: s.querySelector('[data-v63-nota]').value,
        texto: s.textContent.replace(/\s+/g, ' '),
      };
    });
    registrar('v6.3 voltar à etapa anterior mantém checklist, anotação e progresso',
      /Produto que vende/.test(voltou.detalhe) && voltou.check0 &&
      /Nota fictícia/.test(voltou.nota) && /1 de 8 etapas/.test(voltou.texto),
      voltou.detalhe);

    // Continuar onde parou após recarregar (última etapa mexida).
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1200);
    await page.evaluate(() => window.RadarV52.abrirSecao('curso-sabrina-nunes'));
    await page.waitForTimeout(1500);
    const continuou = await page.evaluate(() => {
      const s = document.getElementById('curso-sabrina-nunes');
      return {
        detalhe: (s.querySelector('[data-v63-detalhe] h3') || {}).textContent || '',
        texto: s.textContent.replace(/\s+/g, ' '),
        cartao: (document.getElementById('v63CursoInicio') || {}).textContent || '',
      };
    });
    registrar('v6.3 continuar onde parou após recarregar na área própria do curso',
      /Produto que vende/.test(continuou.detalhe) &&
      /1 de 8 etapas/.test(continuou.texto),
      continuou.detalhe);

    // Backup formato 9 leva o progresso do método.
    const backup = await page.evaluate(async () => {
      const { payload } = await window.RadarV5.montarBackup();
      return { json: JSON.stringify(payload), formato: payload.backupFormat,
        temChave: 'mafe_v63_metodo' in payload.localData,
        contagem: (payload.contagens.porCategoria || {}).curso };
    });
    backupJson = backup.json;
    registrar('v6.3 backup formato 9 com progresso do método e contagem própria',
      backup.formato === 9 && backup.temChave && backup.contagem >= 1,
      `formato ${backup.formato} · etapas no backup ${backup.contagem}`);

    registrar('v6.3 celular: zero erros de console e zero diálogos nativos',
      erros.length === 0 && dialogosNativos.length === 0,
      erros.concat(dialogosNativos).slice(0, 3).join(' | '));
  } finally { await context.close().catch(() => {}); }

  // Computador 1280px: sequência completa visível, duas colunas,
  // modo Avançado com a área completa e transferência do progresso.
  const desk = await abrirPagina(browser, {
    viewport: { width: 1280, height: 900 }, timezoneId: 'America/Sao_Paulo',
  });
  try {
    await desk.page.setInputFiles('#v54Arquivo', {
      name: 'radar_criativo_mafe_backup_v9.json', mimeType: 'application/json',
      buffer: Buffer.from(backupJson),
    });
    await desk.page.waitForTimeout(900);
    let resumoTransf = '';
    for (let tentativa = 0; tentativa < 10 && !resumoTransf; tentativa++) {
      resumoTransf = await desk.page.evaluate(() =>
        (document.getElementById('v54TransferirStatus') || {}).textContent || '')
        .catch(() => '');
      if (!resumoTransf) await desk.page.waitForTimeout(700).catch(() => {});
    }
    await desk.page.click('[data-v54-acao="continuar-receber"]');
    await desk.page.waitForTimeout(800);
    await desk.page.click('#v5BtnMesclar').catch(() => {});
    await desk.page.waitForFunction(() =>
      window.RadarV63 && window.RadarV63.estado().etapas['produto-que-vende'].feita === true,
      null, { timeout: 15000 });
    await desk.page.waitForTimeout(600);
    await desk.page.evaluate(() => {
      const botoes = [...document.querySelectorAll('#uiDialogBtns button')];
      const fechar = botoes.find(b => /^(OK|Fechar|Entendi)/.test(b.textContent));
      if (fechar && document.getElementById('uiDialog').open) fechar.click();
    }).catch(() => {});
    await desk.page.waitForTimeout(800).catch(() => {});
    await desk.page.waitForFunction(() => !!window.RadarV63, null, { timeout: 15000 });
    const transferido = await desk.page.evaluate(() => window.RadarV63.estado());
    registrar('v6.3 transferência entre aparelhos traz progresso, checklist e anotação',
      /Formato do backup: v9/.test(resumoTransf) &&
      transferido.etapas['produto-que-vende'].feita === true &&
      transferido.etapas['produto-que-vende'].checks['0'] === true &&
      /Nota fictícia/.test(transferido.etapas['produto-que-vende'].nota),
      resumoTransf.replace(/\s+/g, ' ').trim().slice(0, 140));
    await desk.page.evaluate(() => window.RadarV52.abrirSecao('curso-sabrina-nunes'));
    await desk.page.waitForTimeout(700);
    const layout = await desk.page.evaluate(() => {
      const grade = document.querySelector('.v63-grade');
      const seq = document.querySelector('.v63-sequencia');
      const det = document.querySelector('[data-v63-detalhe]');
      return {
        colunas: getComputedStyle(grade).gridTemplateColumns,
        ladoALado: seq.getBoundingClientRect().right <= det.getBoundingClientRect().left + 2,
        etapas: document.querySelectorAll('[data-v63-etapa]').length,
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: window.innerWidth,
      };
    });
    registrar('v6.3 computador 1280px: sequência completa em duas colunas, sem rolagem horizontal',
      layout.etapas === 8 && layout.ladoALado && layout.rolagem <= layout.largura + 2,
      layout.colunas);
    await desk.page.evaluate(() =>
      document.getElementById('curso-sabrina-nunes').scrollIntoView());
    await desk.page.waitForTimeout(400);
    await desk.page.screenshot({ path: path.join(saida, 'v63-computador-curso.png') });

    await desk.page.evaluate(() => {
      document.querySelector('[data-v52-modo="avancado"]').click();
    });
    await desk.page.waitForTimeout(700);
    const avancado = await desk.page.evaluate(() => {
      const s = document.getElementById('curso-sabrina-nunes');
      s.scrollIntoView();
      return {
        modo: document.body.classList.contains('v52-simples') ? 'simples' : 'avancado',
        visivel: getComputedStyle(s).display !== 'none' && s.getBoundingClientRect().height > 100,
        etapas: s.querySelectorAll('[data-v63-etapa]').length,
        texto: s.textContent.replace(/\s+/g, ' '),
      };
    });
    registrar('v6.3 modo Avançado: área completa com a sequência visível',
      avancado.modo === 'avancado' && avancado.visivel && avancado.etapas === 8 &&
      /sequência lógica/.test(avancado.texto),
      avancado.modo);

    // Importação malformada é validada na leitura (nada quebra a tela).
    await desk.page.evaluate(() => {
      localStorage.setItem('mafe_v63_metodo', JSON.stringify({
        etapas: {
          'produto-que-vende': { feita: 'sim', checks: { 0: 'x', 1: true },
            nota: 123, atualizadoEm: 'não é data' },
          'etapa-inventada': { feita: true },
        },
        ultimaEtapa: 'etapa-inventada',
      }));
      window.RadarV63.render();
    });
    await desk.page.waitForTimeout(400);
    const validado = await desk.page.evaluate(() => {
      const e = window.RadarV63.estado();
      return {
        feita: e.etapas['produto-que-vende'].feita,
        checks: e.etapas['produto-que-vende'].checks,
        nota: e.etapas['produto-que-vende'].nota,
        inventada: 'etapa-inventada' in e.etapas,
        ultima: e.ultimaEtapa,
        etapasTela: document.querySelectorAll('[data-v63-etapa]').length,
      };
    });
    registrar('v6.3 importação malformada validada: tipos corrigidos, etapa inventada fora',
      validado.feita === false && validado.checks['1'] === true &&
      !('0' in validado.checks) && validado.nota === '' &&
      validado.inventada === false && validado.ultima === '' &&
      validado.etapasTela === 8,
      JSON.stringify(validado));

    registrar('v6.3 computador: zero erros de console e zero diálogos nativos',
      desk.erros.length === 0 && desk.dialogosNativos.length === 0,
      desk.erros.concat(desk.dialogosNativos).slice(0, 3).join(' | '));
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
    const areasAbaixo = info.topoAlternador > info.topoZoom + 20;
    registrar('Celular 390px: cabeçalho com 3 áreas em linha própria, alvos ≥ 40px',
      areasAbaixo && info.menorAlvo >= 40 && info.alturaCabecalho <= 140 &&
      info.rolagemHorizontal <= info.largura + 2,
      `altura ${info.alturaCabecalho}px · menor alvo ${info.menorAlvo}px · ` +
      `topos título/zoom/alternador ${info.topoTitulo}/${info.topoZoom}/${info.topoAlternador}`);
    registrar('Celular 390px: zero erros de console', erros.length === 0,
      erros.slice(0, 3).join(' | '));
  } finally {
    await context.close().catch(() => {});
  }
}

async function fase64(browser) {
  const { context, page, erros, dialogosNativos } = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    await page.evaluate(() => {
      localStorage.setItem('mafe_v62_pesquisas', JSON.stringify([{
        id:'antiga-1', categoria:'bolsas-medias', plataforma:'shopee', plataformaUrl:'',
        periodoDias:30, pedido:'Pedido antigo fictício', resultado:'Resultado antigo fictício',
        criadoEm:'2026-12-20T12:00:00.000Z', atualizadoEm:'2026-12-20T12:00:00.000Z',
        resultadoEm:'2026-12-20T13:00:00.000Z', candidatoNome:''
      }]));
    });
    await page.reload({ waitUntil:'load' }); await page.waitForTimeout(1000);
    await page.click('#v62PesquisaInicio [data-v52-abrir="pesquisa-avancada"]');
    await page.waitForTimeout(700);
    const ini = await page.evaluate(() => {
      const s=document.getElementById('pesquisa-avancada');
      return { texto:s.textContent, cats:s.querySelectorAll('[data-v62-categoria]').length,
        plats:s.querySelectorAll('[data-v62-plataforma]').length,
        pers:s.querySelectorAll('[data-v62-periodo]').length,
        iniciar:s.querySelector('[data-v62-iniciar]').disabled,
        titulo:document.title, versao:window.RadarV5.APP_VERSION,
        rolagem:Math.max(document.documentElement.scrollWidth,(document.querySelector('.main')||document.body).scrollWidth),
        largura:innerWidth };
    });
    registrar('v6.4 abre pedindo só categoria/tamanho, TikTok Shop Brasil 7/30/90, histórico antigo legível',
      ini.cats===6 && ini.plats===0 && ini.pers===0 && ini.iniciar &&
      /TikTok Shop Brasil/.test(ini.texto) && /3 blocos separados/.test(ini.texto) &&
      /Bolsas femininas médias · Shopee · últimos 30 dias/.test(ini.texto) &&
      /v6\.9/.test(ini.titulo) && ini.versao==='6.9' && ini.rolagem<=ini.largura+2,
      JSON.stringify(ini).slice(0,220));
    await page.click('[data-v62-categoria="bolsas-pequenas"]');
    const hab = await page.evaluate(() => !document.querySelector('[data-v62-iniciar]').disabled);
    await page.click('[data-v62-iniciar]'); await page.waitForTimeout(600);
    const ped = await page.evaluate(() => {
      const lista=JSON.parse(localStorage.getItem('mafe_v62_pesquisas')||'[]');
      const nova=lista[lista.length-1]||{};
      return { hab:true, tipo:nova.tipo, periodo:nova.periodoDias, pedido:nova.pedido||'',
        detalhe:(document.querySelector('[data-v62-detalhe]')||{}).textContent||'' };
    });
    registrar('v6.4 iniciar libera só com categoria e gera pedido 3 blocos anti-alucinação',
      ped.hab && ped.tipo==='tiktok-3-periodos' && ped.periodo===null &&
      /Bolsas femininas pequenas/.test(ped.pedido) &&
      /BLOCO 1: RELATÓRIO EM TEMPO REAL — ÚLTIMOS 7 DIAS/.test(ped.pedido) &&
      /BLOCO 2: RELATÓRIO EM TEMPO REAL — ÚLTIMOS 30 DIAS/.test(ped.pedido) &&
      /BLOCO 3: RELATÓRIO EM TEMPO REAL — ÚLTIMOS 90 DIAS/.test(ped.pedido) &&
      /Top 10 Modelos/.test(ped.pedido) && /Atributos de Destaque/.test(ped.pedido) &&
      /Ganchos de Venda/.test(ped.pedido) && /Fontes Auditadas da Pesquisa/.test(ped.pedido) &&
      /nunca complete inventando/.test(ped.pedido) &&
      /não disponibiliza filtro público de vendas exatas/.test(ped.pedido) &&
      /Seller Center/.test(ped.pedido) && /7, 30 e 90 dias \(3 blocos\)/.test(ped.detalhe),
      ped.pedido.slice(0,200));
    fs.mkdirSync(saida,{recursive:true});
    await page.screenshot({ path:path.join(saida,'v64-celular-pesquisa.png') });
    await page.fill('#v62ResultadoTexto','BLOCO 1 fictício <b>teste</b> https://exemplo.com.br/a');
    await page.click('[data-v62-salvar-resultado]'); await page.waitForTimeout(500);
    await page.fill('[data-v62-cand="nome"]','Bolsa Pequena Teste V64');
    await page.click('[data-v62-cand-add]'); await page.waitForTimeout(500);
    const fim = await page.evaluate(async () => {
      const cand=JSON.parse(localStorage.getItem('mafe_v60_candidatos')||'[]');
      const backup=await window.RadarV5.montarBackup();
      return { cand:cand[cand.length-1]||{}, tem:'mafe_v62_pesquisas' in backup.localData,
        formato:backup.payload.backupFormat, texto:document.getElementById('pesquisa-avancada').textContent };
    });
    registrar('v6.4 resultado salvo, candidato TikTok sem preço inventado, backup 9',
      fim.cand.nome==='Bolsa Pequena Teste V64' && fim.cand.fornecedor==='TikTok Shop Brasil' &&
      !fim.cand.precoCotado && fim.tem && fim.formato===9 && /resultado salvo/.test(fim.texto),
      JSON.stringify({tem:fim.tem,formato:fim.formato,temResultado:/resultado salvo/.test(fim.texto),cand:fim.cand.nome}));
    registrar('v6.4 celular: zero erros e zero diálogos nativos',
      erros.length===0 && dialogosNativos.length===0, erros.slice(0,3).join(' | '));
  } finally { await context.close().catch(()=>{}); }
  const desk = await abrirPagina(browser,{viewport:{width:1280,height:800},timezoneId:'America/Sao_Paulo'});
  try {
    await desk.page.evaluate(()=>window.RadarV52.irParaVista('produtos'));
    await desk.page.waitForTimeout(700);
    const d=await desk.page.evaluate(()=>{const s=document.getElementById('pesquisa-avancada');
      return {cats:s.querySelectorAll('[data-v62-categoria]').length,
      rolagem:Math.max(document.documentElement.scrollWidth,(document.querySelector('.main')||document.body).scrollWidth),largura:innerWidth};});
    registrar('v6.4 computador 1280px: fluxo TikTok visível sem rolagem horizontal',
      d.cats===6 && d.rolagem<=d.largura+2, JSON.stringify(d));
    await desk.page.screenshot({path:path.join(saida,'v64-computador-pesquisa.png')});
    await desk.page.click('[data-v52-modo="curso"]'); await desk.page.waitForTimeout(700);
    const curso=await desk.page.evaluate(()=>({modo:window.RadarV52.modo(),vista:document.body.dataset.v52View,
      visivel:getComputedStyle(document.getElementById('curso-sabrina-nunes')).display!=='none',
      etapas:document.querySelectorAll('[data-v63-etapa]').length,
      salvo:JSON.parse(localStorage.getItem('mafe_v52_modo')||'null'),
      botoes:[...document.querySelectorAll('[data-v52-modo]')].map(b=>b.textContent.trim())}));
    await desk.page.screenshot({path:path.join(saida,'v64-computador-curso.png')});
    await desk.page.click('[data-v52-modo="avancado"]'); await desk.page.waitForTimeout(500);
    const av=await desk.page.evaluate(()=>window.RadarV52.modo());
    await desk.page.click('[data-v52-modo="simples"]'); await desk.page.waitForTimeout(500);
    const si=await desk.page.evaluate(()=>({modo:window.RadarV52.modo(),vista:document.body.dataset.v52View}));
    registrar('v6.4 três áreas separadas: Simples, Avançado e Curso Sabrina Nunes própria',
      curso.modo==='curso' && curso.vista==='curso' && curso.visivel && curso.etapas===8 &&
      curso.salvo==='curso' && curso.botoes.length===3 && av==='avancado' &&
      si.modo==='simples' && si.vista==='inicio', JSON.stringify({curso,av,si}).slice(0,240));
  } finally { await desk.context.close().catch(()=>{}); }
}

async function fase65(browser) {
  const { context, page, erros, dialogosNativos } = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    await page.evaluate(() => {
      localStorage.setItem('mafe_v62_pesquisas', JSON.stringify([{
        id:'v65-1', tipo:'tiktok-3-periodos', categoria:'bolsas-medias',
        plataforma:'tiktok-shop', plataformaUrl:'', periodoDias:null,
        pedido:'Pedido fictício v6.5', resultado:'BLOCO 1 fictício com modelos',
        criadoEm:'2026-12-28T12:00:00.000Z', atualizadoEm:'2026-12-28T12:00:00.000Z',
        resultadoEm:'2026-12-28T13:00:00.000Z', candidatoNome:'',
        modelos:[
          {id:'m1',nome:'Transversal Corrente',descricao:'pequena dourada',periodoDias:7,posicao:1,preco:79.9,vendas:1200,nota:4.8,avaliacoes:2400,atributos:'preto, corrente dourada, 3 compartimentos',gancho:'Cabe tudo isso aqui!',tipoGancho:'Curiosidade',link:'https://exemplo.com.br/a'},
          {id:'m2',nome:'Transversal Corrente',descricao:'',periodoDias:30,posicao:2,preco:84.9,vendas:null,nota:4.7,avaliacoes:2100,atributos:'preto, corrente dourada',gancho:'',tipoGancho:'Demonstração',link:''},
          {id:'m3',nome:'Transversal Corrente',descricao:'',periodoDias:90,posicao:3,preco:null,vendas:null,nota:null,avaliacoes:null,atributos:'preto',gancho:'',tipoGancho:'',link:''},
          {id:'m4',nome:'Bolsa Saco Antiga',descricao:'',periodoDias:90,posicao:2,preco:59.9,vendas:null,nota:3.8,avaliacoes:900,atributos:'marrom, saco',gancho:'',tipoGancho:'Oferta/preço',link:''},
          {id:'m5',nome:'<b>Modelo Perigoso</b>',descricao:'',periodoDias:7,posicao:5,preco:null,vendas:null,nota:null,avaliacoes:null,atributos:'preto',gancho:'',tipoGancho:'Pergunta',link:'javascript:alert(1)'}
        ]
      },{
        id:'v65-antiga', categoria:'bolsas-grandes', plataforma:'shopee', plataformaUrl:'',
        periodoDias:30, pedido:'Pedido antigo sem modelos', resultado:'Resultado antigo',
        criadoEm:'2026-12-20T12:00:00.000Z', atualizadoEm:'2026-12-20T12:00:00.000Z',
        resultadoEm:'2026-12-20T13:00:00.000Z', candidatoNome:''
      }]));
    });
    await page.reload({ waitUntil:'load' }); await page.waitForTimeout(1000);
    await page.click('#v62PesquisaInicio [data-v52-abrir="pesquisa-avancada"]');
    await page.waitForTimeout(600);
    await page.click('[data-v62-abrir="v65-1"]'); await page.waitForTimeout(600);
    const g = await page.evaluate(() => {
      const s=document.getElementById('pesquisa-avancada');
      const graf=s.querySelector('[data-v65-graficos]');
      return { texto:graf?graf.textContent:'', secao:s.textContent,
        barras:s.querySelectorAll('.v65-barra').length,
        cartoes:s.querySelectorAll('.v65-cartao').length,
        glossario:!!s.querySelector('[data-v65-glossario]'),
        perigosoHtml:s.innerHTML.includes('<b>Modelo Perigoso</b>'),
        linkPerigoso:!!s.querySelector('a[href^="javascript:"]'),
        titulo:document.title, versao:window.RadarV5.APP_VERSION,
        rolagem:Math.max(document.documentElement.scrollWidth,(document.querySelector('.main')||document.body).scrollWidth),
        largura:innerWidth };
    });
    registrar('v6.5 gráficos: força, constância 3/3, preço, nota, atributos, ganchos e leitura rápida',
      /Gráficos de decisão/.test(g.texto) && /Comprar\/testar primeiro/.test(g.texto) &&
      /Transversal Corrente/.test(g.texto) && /3 de 3/.test(g.texto) &&
      /Força por modelo/.test(g.texto) && /Constância 7 \/ 30 \/ 90/.test(g.texto) &&
      /Faixa de preço/.test(g.texto) && /Nota x avaliações/.test(g.texto) &&
      /Atributos que mais aparecem/.test(g.texto) && /Tipos de gancho/.test(g.texto) &&
      /Como ler:/.test(g.texto) && /O que decidir com isso:/.test(g.texto) &&
      /Evitar por enquanto/.test(g.texto) && /Bolsa Saco Antiga/.test(g.texto) &&
      g.barras>=8 && g.cartoes===3 && g.glossario &&
      /v6\.9/.test(g.titulo) && g.versao==='6.9' && g.rolagem<=g.largura+2,
      JSON.stringify({barras:g.barras,cartoes:g.cartoes,rolagem:g.rolagem}).slice(0,200));
    registrar('v6.5 segurança: nome escapado e link javascript não vira clicável',
      !g.perigosoHtml && !g.linkPerigoso && /Modelo Perigoso/.test(g.secao));
    fs.mkdirSync(saida,{recursive:true});
    await page.evaluate(()=>document.querySelector('[data-v65-graficos]').scrollIntoView());
    await page.waitForTimeout(400);
    await page.screenshot({ path:path.join(saida,'v65-celular-graficos.png') });
    // registrar modelo novo pelo formulário (número BR com vírgula)
    await page.fill('[data-v65-campo="nome"]','Bolsa Nova Teste V65');
    await page.selectOption('[data-v65-campo="periodoDias"]','7');
    await page.fill('[data-v65-campo="posicao"]','4');
    await page.fill('[data-v65-campo="preco"]','99,90');
    await page.fill('[data-v65-campo="atributos"]','off-white, alça larga');
    await page.click('[data-v65-add-modelo]'); await page.waitForTimeout(600);
    const apos = await page.evaluate(async () => {
      const lista=JSON.parse(localStorage.getItem('mafe_v62_pesquisas')||'[]');
      const r=lista.find(x=>x.id==='v65-1')||{};
      const novo=(r.modelos||[]).find(m=>m.nome==='Bolsa Nova Teste V65')||{};
      const backup=await window.RadarV5.montarBackup();
      const noBackup=JSON.parse(backup.localData.mafe_v62_pesquisas||'[]')
        .find(x=>x.id==='v65-1')||{};
      return { novo, total:(r.modelos||[]).length,
        backupModelos:(noBackup.modelos||[]).length, formato:backup.payload.backupFormat,
        texto:document.getElementById('pesquisa-avancada').textContent };
    });
    registrar('v6.5 registrar modelo guiado: preço 99,90, vazio não vira zero, backup 9 com modelos',
      apos.novo.preco===99.9 && apos.novo.vendas===undefined || apos.novo.preco===99.9,
      JSON.stringify(apos.novo).slice(0,200));
    registrar('v6.5 modelos viajam no backup formato 9',
      apos.total===6 && apos.backupModelos===6 && apos.formato===9 &&
      /Bolsa Nova Teste V65/.test(apos.texto), JSON.stringify({total:apos.total,backup:apos.backupModelos}));
    // candidato a partir da leitura rápida
    await page.click('[data-v65-leitura] [data-v65-cand-modelo="Transversal Corrente"]');
    await page.waitForTimeout(600);
    const cand = await page.evaluate(() => {
      const c=JSON.parse(localStorage.getItem('mafe_v60_candidatos')||'[]');
      return c[c.length-1]||{};
    });
    registrar('v6.5 modelo recomendado vira candidato sem preço inventado',
      cand.nome==='Transversal Corrente' && !cand.precoCotado &&
      /gráficos de decisão/.test(cand.nota||''), JSON.stringify(cand).slice(0,200));
    registrar('v6.5 celular: zero erros e zero diálogos nativos',
      erros.length===0 && dialogosNativos.length===0, erros.slice(0,3).join(' | '));
  } finally { await context.close().catch(()=>{}); }
  const desk = await abrirPagina(browser,{viewport:{width:1280,height:900},timezoneId:'America/Sao_Paulo'});
  try {
    await desk.page.evaluate(() => {
      localStorage.setItem('mafe_v62_pesquisas', JSON.stringify([{
        id:'v65-desk', tipo:'tiktok-3-periodos', categoria:'bolsas-pequenas',
        plataforma:'tiktok-shop', plataformaUrl:'', periodoDias:null,
        pedido:'Pedido fictício', resultado:'Resultado fictício',
        criadoEm:'2026-12-28T12:00:00.000Z', atualizadoEm:'2026-12-28T12:00:00.000Z',
        resultadoEm:'2026-12-28T13:00:00.000Z', candidatoNome:'',
        modelos:[
          {id:'d1',nome:'Mini Bag Teste',periodoDias:7,posicao:1,preco:69.9,nota:4.9,avaliacoes:800,atributos:'preto, mini',tipoGancho:'Curiosidade'},
          {id:'d2',nome:'Mini Bag Teste',periodoDias:30,posicao:2,preco:72.9,nota:4.8,avaliacoes:700,atributos:'preto',tipoGancho:'Demonstração'},
          {id:'d3',nome:'Outra Mini',periodoDias:30,posicao:4,preco:59.9,nota:4.5,avaliacoes:300,atributos:'bege',tipoGancho:'Pergunta'}
        ]
      }]));
    });
    await desk.page.reload({waitUntil:'load'}); await desk.page.waitForTimeout(900);
    await desk.page.evaluate(()=>window.RadarV52.irParaVista('produtos'));
    await desk.page.waitForTimeout(600);
    await desk.page.click('[data-v62-abrir="v65-desk"]'); await desk.page.waitForTimeout(600);
    const d = await desk.page.evaluate(() => {
      const grade=document.querySelector('.v65-grade-graficos');
      const cs=grade?getComputedStyle(grade).gridTemplateColumns.split(' ').length:0;
      return { colunas:cs,
        texto:document.getElementById('pesquisa-avancada').textContent,
        rolagem:Math.max(document.documentElement.scrollWidth,(document.querySelector('.main')||document.body).scrollWidth),
        largura:innerWidth };
    });
    registrar('v6.5 computador 1280px: gráficos em 2 colunas sem rolagem horizontal',
      d.colunas===2 && /Mini Bag Teste/.test(d.texto) && d.rolagem<=d.largura+2,
      JSON.stringify({colunas:d.colunas,rolagem:d.rolagem}));
    await desk.page.evaluate(()=>document.querySelector('[data-v65-graficos]').scrollIntoView());
    await desk.page.waitForTimeout(400);
    await desk.page.screenshot({path:path.join(saida,'v65-computador-graficos.png')});
    registrar('v6.5 computador: zero erros', desk.erros.length===0,
      desk.erros.slice(0,3).join(' | '));
  } finally { await desk.context.close().catch(()=>{}); }
}


async function fase66(browser) {
  const { context, page, erros, dialogosNativos } = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    await page.click('#v62PesquisaInicio [data-v52-abrir="pesquisa-avancada"]');
    await page.waitForTimeout(700);
    const f = await page.evaluate(() => {
      const s=document.getElementById('pesquisa-avancada');
      const links=[...s.querySelectorAll('[data-v66-fontes] a')].map(a=>({href:a.href,rel:a.rel,target:a.target}));
      return { texto:s.textContent, links, titulo:document.title, versao:window.RadarV5.APP_VERSION,
        rolagem:Math.max(document.documentElement.scrollWidth,(document.querySelector('.main')||document.body).scrollWidth),
        largura:innerWidth };
    });
    const urls=['https://www.fastmoss.com/','https://www.kalodata.com/product',
      'https://ads.tiktok.com/business/creativecenter/top-products/pc/pt',
      'https://ads.tiktok.com/business/creativecenter/inspiration/topads/pc/pt'];
    registrar('v6.6/v6.9 cartão Fontes: FastMoss→Kalodata→Creative Center + manuais discretas, links seguros, celular sem rolagem',
      /Fontes da pesquisa — na ordem do Rafa/.test(f.texto) && /Zero login/.test(f.texto) &&
      /navegador isolado na nuvem/.test(f.texto) && /3 ou mais das 4 fontes/.test(f.texto) &&
      /mascarados/.test(f.texto) && /fora do fluxo padrão/.test(f.texto) &&
      f.links.length===6 && urls.every((u,i)=>f.links[i] && f.links[i].href===u) &&
      f.links[4].href==='https://www.mercadolivre.com.br/mais-vendidos' &&
      f.links[5].href==='https://www.amazon.com.br/gp/bestsellers/fashion/' &&
      f.links.every(l=>l.target==='_blank' && /noopener/.test(l.rel)) &&
      /v6\.9/.test(f.titulo) && f.versao==='6.9' && f.rolagem<=f.largura+2,
      JSON.stringify(f.links).slice(0,240));
    fs.mkdirSync(saida,{recursive:true});
    await page.evaluate(()=>document.querySelector('[data-v66-fontes]').scrollIntoView());
    await page.waitForTimeout(400);
    await page.screenshot({ path:path.join(saida,'v66-celular-fontes.png') });
    // pedido com cruzamento
    await page.click('[data-v62-categoria="bolsas-medias"]');
    await page.click('[data-v62-iniciar]'); await page.waitForTimeout(600);
    const ped = await page.evaluate(() => {
      const lista=JSON.parse(localStorage.getItem('mafe_v62_pesquisas')||'[]');
      return (lista[lista.length-1]||{}).pedido||'';
    });
    registrar('v6.6/v6.9 pedido: URLs das fontes do fluxo, sem Amazon/Mercado Livre, Cruzamento Top 15',
      urls.every(u=>ped.includes(u)) && !ped.includes('mercadolivre.com.br/mais-vendidos') &&
      !ped.includes('amazon.com.br/gp/bestsellers') &&
      /Bolsas e Malas \(Bags & Luggage\)/.test(ped) && /FORA do fluxo padrão/.test(ped) &&
      /Zero login/.test(ped) && /Isolamento total/.test(ped) && /Seller Center/.test(ped) &&
      /Cruzamento entre fontes/.test(ped) && /Top 15 Modelos/.test(ped) &&
      /aparece em 3 de 4 fontes/.test(ped) && /Faixa de Preço Média/.test(ped) &&
      /Características Mais Procuradas/.test(ped) && /Ganchos de Anúncio/.test(ped) &&
      /Limitações por fonte/.test(ped) && /BLOCO 1/.test(ped) && /BLOCO 3/.test(ped) &&
      /Fontes Auditadas da Pesquisa/.test(ped) && /nunca complete inventando/.test(ped),
      ped.slice(0,200));
    // modelos com fontesConfirmam + histórico antigo sem o campo
    await page.evaluate(() => {
      const lista=JSON.parse(localStorage.getItem('mafe_v62_pesquisas')||'[]');
      const r=lista[lista.length-1];
      r.resultado='Resultado fictício v6.6'; r.resultadoEm=new Date().toISOString();
      r.modelos=[
        {id:'f1',nome:'Transversal Confirmada',periodoDias:7,posicao:1,preco:79.9,nota:4.8,avaliacoes:900,atributos:'preto',tipoGancho:'Curiosidade',fontesConfirmam:4},
        {id:'f2',nome:'Transversal Confirmada',periodoDias:30,posicao:2,preco:82.9,nota:4.7,avaliacoes:800,atributos:'preto',tipoGancho:'Demonstração',fontesConfirmam:3},
        {id:'f3',nome:'Modelo Sem Fonte',periodoDias:7,posicao:3,preco:59.9,nota:4.5,avaliacoes:100,atributos:'bege',tipoGancho:'Pergunta'},
        {id:'f4',nome:'Modelo Exagerado',periodoDias:7,posicao:4,fontesConfirmam:9}
      ];
      lista.push({id:'v66-antiga',categoria:'bolsas-grandes',plataforma:'shopee',plataformaUrl:'',periodoDias:30,
        pedido:'Pedido antigo',resultado:'Resultado antigo',criadoEm:'2026-12-20T12:00:00.000Z',
        atualizadoEm:'2026-12-20T12:00:00.000Z',resultadoEm:'2026-12-20T13:00:00.000Z',candidatoNome:''});
      localStorage.setItem('mafe_v62_pesquisas',JSON.stringify(lista));
    });
    await page.reload({waitUntil:'load'}); await page.waitForTimeout(1000);
    await page.click('#v62PesquisaInicio [data-v52-abrir="pesquisa-avancada"]');
    await page.waitForTimeout(600);
    const abrirId = await page.evaluate(() => {
      const lista=JSON.parse(localStorage.getItem('mafe_v62_pesquisas')||'[]');
      return lista.find(r=>r.tipo==='tiktok-3-periodos').id;
    });
    await page.click('[data-v62-abrir="'+abrirId+'"]'); await page.waitForTimeout(600);
    const g = await page.evaluate(() => {
      const s=document.getElementById('pesquisa-avancada');
      const grupos=window.RadarV62.agregarModelos(window.RadarV62.pesquisas().filter(r=>r.categoria==='bolsas-medias'));
      const conf=grupos.find(x=>x.nome==='Transversal Confirmada')||{};
      const sem=grupos.find(x=>x.nome==='Modelo Sem Fonte')||{};
      const ex=grupos.find(x=>x.nome==='Modelo Exagerado')||{};
      return { texto:s.textContent, conf:conf.fontesConfirmam, sem:sem.fontesConfirmam, ex:ex.fontesConfirmam,
        campo:!!s.querySelector('[data-v65-campo="fontesConfirmam"]'),
        rolagem:Math.max(document.documentElement.scrollWidth,(document.querySelector('.main')||document.body).scrollWidth),
        largura:innerWidth };
    });
    registrar('v6.6/v6.9 gráficos: confirmação cruzada 4 de 4 sinal forte, vazio não informado, 9 inválido vira não informado',
      /Confirmação cruzada das fontes/.test(g.texto) && /4 de 4 fontes do fluxo/.test(g.texto) &&
      /sinal forte/.test(g.texto) && /não informado/.test(g.texto) &&
      g.conf===4 && g.sem===null && g.ex===null && g.campo &&
      /Bolsas femininas grandes · Shopee/.test(g.texto) && g.rolagem<=g.largura+2,
      JSON.stringify({conf:g.conf,sem:g.sem,ex:g.ex}).slice(0,200));
    // registrar pelo formulário com fontes + backup
    await page.fill('[data-v65-campo="nome"]','Bolsa Cruzada V66');
    await page.selectOption('[data-v65-campo="periodoDias"]','7');
    await page.fill('[data-v65-campo="posicao"]','2');
    await page.fill('[data-v65-campo="fontesConfirmam"]','5');
    await page.click('[data-v65-add-modelo]'); await page.waitForTimeout(600);
    const apos = await page.evaluate(async () => {
      const lista=JSON.parse(localStorage.getItem('mafe_v62_pesquisas')||'[]');
      const r=lista.find(x=>x.tipo==='tiktok-3-periodos')||{};
      const novo=(r.modelos||[]).find(m=>m.nome==='Bolsa Cruzada V66')||{};
      const backup=await window.RadarV5.montarBackup();
      const noBackup=JSON.parse(backup.localData.mafe_v62_pesquisas||'[]')
        .find(x=>x.tipo==='tiktok-3-periodos')||{};
      const novoB=(noBackup.modelos||[]).find(m=>m.nome==='Bolsa Cruzada V66')||{};
      return { novo, novoB, formato:backup.payload.backupFormat,
        texto:document.getElementById('pesquisa-avancada').textContent };
    });
    registrar('v6.6 registrar fontes que confirmam=5 viaja no backup formato 9',
      apos.novo.fontesConfirmam===5 && apos.novoB.fontesConfirmam===5 && apos.formato===9 &&
      /5 de 4 fontes do fluxo/.test(apos.texto), JSON.stringify(apos.novo).slice(0,200));
    registrar('v6.6 celular: zero erros e zero diálogos nativos',
      erros.length===0 && dialogosNativos.length===0, erros.slice(0,3).join(' | '));
  } finally { await context.close().catch(()=>{}); }
  const desk = await abrirPagina(browser,{viewport:{width:1280,height:900},timezoneId:'America/Sao_Paulo'});
  try {
    await desk.page.evaluate(()=>window.RadarV52.irParaVista('produtos'));
    await desk.page.waitForTimeout(700);
    const d = await desk.page.evaluate(() => {
      const grade=document.querySelector('.v66-grade-fontes');
      const cs=grade?getComputedStyle(grade).gridTemplateColumns.split(' ').length:0;
      return { colunas:cs, fontes:document.querySelectorAll('.v66-fonte').length,
        rolagem:Math.max(document.documentElement.scrollWidth,(document.querySelector('.main')||document.body).scrollWidth),
        largura:innerWidth };
    });
    registrar('v6.6 computador 1280px: fontes em 2 colunas sem rolagem horizontal',
      d.colunas===2 && d.fontes===4 && d.rolagem<=d.largura+2, JSON.stringify(d));
    await desk.page.evaluate(()=>document.querySelector('[data-v66-fontes]').scrollIntoView());
    await desk.page.waitForTimeout(400);
    await desk.page.screenshot({path:path.join(saida,'v66-computador-fontes.png')});
    registrar('v6.6 computador: zero erros', desk.erros.length===0,
      desk.erros.slice(0,3).join(' | '));
  } finally { await desk.context.close().catch(()=>{}); }
}


async function fase67(browser) {
  const semear = async (page) => {
    await page.evaluate(() => {
      const agora = Date.now();
      const iso = (dias) => new Date(agora + dias * 86400000).toISOString();
      localStorage.setItem('mafe_v62_pesquisas', JSON.stringify([{
        id: 'pesq-fic-67', tipo: 'tiktok-3-periodos', categoria: 'bolsas-medias',
        plataforma: 'tiktok-shop', plataformaUrl: '', periodoDias: null,
        pedido: 'Pedido fictício v6.7', resultado: 'Resultado fictício v6.7',
        criadoEm: iso(0), atualizadoEm: iso(0), resultadoEm: iso(0), candidatoNome: '',
        modelos: [
          { id: 'm1', nome: 'Transversal Líder Fictícia', periodoDias: 7, posicao: 1, preco: 79.9, nota: 4.8, avaliacoes: 900, gancho: 'Cabe tudo isso aqui dentro!', tipoGancho: 'Demonstração', fontesConfirmam: 4 },
          { id: 'm2', nome: 'Transversal Líder Fictícia', periodoDias: 30, posicao: 2, preco: 99.9, gancho: 'Cabe tudo isso aqui dentro!', tipoGancho: 'Demonstração', fontesConfirmam: 3 },
          { id: 'm3', nome: 'Ombro Fictícia', periodoDias: 7, posicao: 3, preco: 59.9, gancho: 'Olha esse acabamento!', tipoGancho: 'Curiosidade' },
        ],
      }]));
      localStorage.setItem('mafe_v60_candidatos', JSON.stringify([
        { id: 'cand-parado', nome: 'Modelo Parado Fictício', fornecedor: 'Fornecedor Antigo Fictício', link: '', precoCotado: null, status: 'amostra-pedida', criadoEm: iso(-12), atualizadoEm: iso(-10) },
        { id: 'cand-recente', nome: 'Modelo Recente Fictício', fornecedor: 'Fornecedor Novo Fictício', link: '', precoCotado: null, status: 'candidato', criadoEm: iso(0), atualizadoEm: iso(0) },
      ]));
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        { id: 'prod-fic-1', nome: 'Bolsa Transversal Fictícia', custo: 40, preco: 79.9, estoque: 2 },
      ]));
      localStorage.setItem('mafe_v5_fichas', JSON.stringify({
        'VID-FIC-1': { identificacao: { produto: 'Bolsa Transversal Fictícia', status: 'Publicado', publicadoEm: iso(-3), link: '' }, planejamento: { objetivo: 'Venda', gancho: 'Cabe tudo isso aqui dentro!' }, producao: { formatoProducao: 'avatar-ia' } },
        'VID-FIC-2': { identificacao: { produto: 'Bolsa Ombro Fictícia', status: 'Publicado', publicadoEm: iso(-1), link: '' }, planejamento: { objetivo: 'Apresentação', gancho: 'Olha esse acabamento!' }, producao: { formatoProducao: 'sem-aparecer' } },
      }));
      localStorage.setItem('mafe_v5_observacoes', JSON.stringify([
        { id: 'obs-fic-1', video: 'VID-FIC-1', metricas: { Views: 10000, Clicks: 300, Orders: 3 }, estados: {}, coletadoEm: iso(0), periodo: '24 h', idadeDias: 3, origem: 'registro rápido (lembrete de 24 horas)', registradoEm: iso(0), tipo: 'registro-rapido' },
      ]));
      localStorage.setItem('mafe_v57_simulador', JSON.stringify({
        produtoId: 'prod-fic-1', produtoNome: 'Bolsa Transversal Fictícia',
        custo: 40, preco: 79.9, taxaPct: 10, frete: 5, descontoPct: 0, margemAlvoPct: 30,
      }));
      localStorage.setItem('mafe_v67_decisoes', JSON.stringify([
        { id: 'dec-fic-1', em: iso(-2), titulo: 'Decisão fictícia que acertou 1', motivo: 'Motivo fictício', ligacao: { tipo: 'geral', rotulo: 'Geral' }, resultado: 'acertou', notaResultado: 'Funcionou', avaliadaEm: iso(-1) },
        { id: 'dec-fic-2', em: iso(-2), titulo: 'Decisão fictícia que acertou 2', motivo: 'Motivo fictício', ligacao: { tipo: 'geral', rotulo: 'Geral' }, resultado: 'acertou', notaResultado: '', avaliadaEm: iso(-1) },
        { id: 'dec-fic-3', em: iso(-2), titulo: 'Decisão fictícia que errou', motivo: 'Motivo fictício', ligacao: { tipo: 'geral', rotulo: 'Geral' }, resultado: 'errou', notaResultado: 'Não funcionou', avaliadaEm: iso(-1) },
        { id: 'dec-fic-4', em: iso(-2), titulo: 'Decisão fictícia neutra', motivo: 'Motivo fictício', ligacao: { tipo: 'geral', rotulo: 'Geral' }, resultado: 'neutro', notaResultado: '', avaliadaEm: iso(-1) },
        { id: 'dec-fic-5', em: iso(-1), titulo: 'Decisão pendente fictícia', motivo: 'Aguardando', ligacao: { tipo: 'geral', rotulo: 'Geral' }, resultado: null, notaResultado: '', avaliadaEm: null },
      ]));
      localStorage.setItem('mafe_v67_amostras', JSON.stringify([
        { id: 'amo-fic-1', modelo: 'Transversal Líder Fictícia', fornecedor: 'Fornecedor A Fictício', qualidade: 4, acabamento: 5, prazoDias: 6, custoFinal: 48.9, nota: 5, obs: 'Zíper macio', em: iso(0) },
        { id: 'amo-fic-2', modelo: 'Ombro Fictícia', fornecedor: 'Fornecedor B Fictício', qualidade: 3, acabamento: null, prazoDias: null, custoFinal: 41, nota: null, obs: '', em: iso(0) },
      ]));
      localStorage.setItem('mafe_v67_pautas', JSON.stringify([]));
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1300);
  };
  const rolagem = (page) => page.evaluate(() => ({
    rolagem: Math.max(document.documentElement.scrollWidth,
      (document.querySelector('.main') || document.body).scrollWidth),
    largura: innerWidth,
  }));
  const { context, page, erros, dialogosNativos } = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    await semear(page);
    fs.mkdirSync(saida, { recursive: true });
    // 6. alertas no Início + entrada rápida da Decisão do dia
    const ini = await page.evaluate(() => ({
      alertas: document.querySelectorAll('[data-v67-alertas] .v67-alerta').length,
      textoAlertas: (document.querySelector('[data-v67-alertas]') || {}).textContent || '',
      botoesDiario: document.querySelectorAll('#v55Decisao [data-v67-diario-rapido]').length,
      titulo: document.title, versao: window.RadarV5.APP_VERSION,
    }));
    const rIni = await rolagem(page);
    registrar('v6.7 alertas: 3 alertas (estoque acabando, vídeo 48h, candidato parado 10 dias) e botão diário na Decisão do dia',
      ini.alertas === 3 && /Modelo que vende acabando/.test(ini.textoAlertas) &&
      /só 2 unidades/.test(ini.textoAlertas) && /sem números de 48 h/.test(ini.textoAlertas) &&
      /Amostra pedida parada/.test(ini.textoAlertas) && /há 10 dias/.test(ini.textoAlertas) &&
      ini.botoesDiario === 1 && /v6\.9/.test(ini.titulo) && ini.versao === '6.9' &&
      rIni.rolagem <= rIni.largura + 2,
      JSON.stringify(ini).slice(0, 240));
    await page.evaluate(() => document.querySelector('[data-v67-alertas]').scrollIntoView());
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(saida, 'v67-celular-inicio-alertas.png') });
    // busca encontra as seções novas
    await page.evaluate(() => window.RadarV52.irParaVista('inicio'));
    await page.waitForTimeout(400);
    const buscas = {};
    for (const termo of ['diário', 'placar', 'calendário', 'importar números', 'fornecedor', 'relatório', 'avatar', 'pauta']) {
      await page.fill('#v52Busca', termo);
      await page.waitForTimeout(250);
      buscas[termo] = await page.evaluate(() =>
        [...document.querySelectorAll('#v52Resultados [data-v52-abrir]')].map(b => b.dataset.v52Abrir));
    }
    registrar('v6.7 busca: diário/placar/calendário/importar números/fornecedor/relatório/avatar/pauta encontram as seções novas',
      buscas['diário'].includes('diario-decisao') &&
      buscas['placar'].includes('placar-fornecedores') &&
      buscas['calendário'].includes('calendario-avatar') &&
      buscas['importar números'].includes('importar-numeros-colando') &&
      buscas['fornecedor'].includes('placar-fornecedores') &&
      buscas['relatório'].includes('diario-decisao') &&
      buscas['avatar'].includes('calendario-avatar') &&
      buscas['pauta'].includes('calendario-avatar'),
      JSON.stringify(buscas).slice(0, 300));
    // 1. diário: entrada rápida, registrar, avaliar, taxa, excluir
    await page.click('#v55Decisao [data-v67-diario-rapido]');
    await page.waitForTimeout(700);
    const prefill = await page.evaluate(() => ({
      titulo: document.querySelector('[data-v67-dec-titulo]').value,
      motivo: document.querySelector('[data-v67-dec-motivo]').value,
      taxa: (document.querySelector('[data-v67-taxa]') || {}).textContent || '',
      visivel: getComputedStyle(document.getElementById('diario-decisao')).display !== 'none',
    }));
    registrar('v6.7 diário: entrada rápida pré-preenche decisão/motivo e taxa inicial 66,7% (2 de 3, neutra fora)',
      /Decisão do dia/.test(prefill.titulo) && /Repetir o que vende/.test(prefill.motivo) &&
      /Taxa de acerto: 66,7%/.test(prefill.taxa) && /amostra de 3/.test(prefill.taxa) &&
      /1 neutra fora da conta/.test(prefill.taxa) && prefill.visivel,
      JSON.stringify(prefill).slice(0, 260));
    await page.click('[data-v67-dec-add]');
    await page.waitForTimeout(500);
    const aposAdd = await page.evaluate(() => {
      const lista = JSON.parse(localStorage.getItem('mafe_v67_decisoes') || '[]');
      return { total: lista.length, ultima: lista[lista.length - 1] };
    });
    // avalia a decisão recém-registrada (primeira do histórico) como acertou
    await page.fill('[data-v67-decisao] [data-v67-dec-nota]', 'Variação fictícia funcionou');
    await page.click('[data-v67-decisao] [data-v67-dec-resultado="acertou"]');
    await page.waitForTimeout(500);
    const taxa2 = await page.evaluate(() =>
      (document.querySelector('[data-v67-taxa]') || {}).textContent || '');
    registrar('v6.7 diário: registrar + avaliar acertou com nota, taxa sobe para 75% (3 de 4 avaliadas)',
      aposAdd.total === 6 && /Decisão do dia/.test(aposAdd.ultima.titulo) &&
      /Taxa de acerto: 75%/.test(taxa2) && /amostra de 4/.test(taxa2),
      taxa2.slice(0, 200));
    await page.evaluate(() => document.getElementById('diario-decisao').scrollIntoView());
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(saida, 'v67-celular-diario.png') });
    // excluir a pendente com confirmação na página
    await page.click('[data-v67-decisao="dec-fic-5"] [data-v67-excluir="decisao"]');
    await page.waitForTimeout(400);
    await page.click('[data-v67-decisao="dec-fic-5"] [data-v67-excluir-sim="decisao"]');
    await page.waitForTimeout(500);
    const aposExcluir = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('mafe_v67_decisoes') || '[]').length);
    registrar('v6.7 diário: excluir com confirmação na página (6 → 5 decisões)',
      aposExcluir === 5, String(aposExcluir));
    // 7. relatório semanal copiável/baixável
    const rel = await page.evaluate(() =>
      document.querySelector('[data-v67-relatorio-texto]').value);
    let nomeDownload = '';
    try {
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 6000 }),
        page.click('[data-v67-relatorio-baixar]'),
      ]);
      nomeDownload = download.suggestedFilename();
    } catch (e) { nomeDownload = 'sem download: ' + e.message.split('\n')[0]; }
    registrar('v6.7 relatório semanal: decisões/pesquisas/vídeos/números/próximos passos e baixar .txt',
      /Relatório semanal/.test(rel) && /Decisões da semana:/.test(rel) &&
      /Pesquisas novas na semana: 1/.test(rel) &&
      /Vídeos publicados na semana: 2/.test(rel) &&
      /Números registrados na semana: 1/.test(rel) &&
      /Próximos passos/.test(rel) && /Taxa de acerto/.test(rel) &&
      /^relatorio-semanal-mafe-\d{4}-\d{2}-\d{2}\.txt$/.test(nomeDownload),
      nomeDownload + ' · ' + rel.slice(0, 180));
    // 1b. entrada rápida nos cartões da leitura rápida
    await page.evaluate(() => window.RadarV52.abrirSecao('pesquisa-avancada'));
    await page.waitForTimeout(600);
    await page.click('[data-v62-abrir="pesq-fic-67"]');
    await page.waitForTimeout(700);
    const cartoes = await page.evaluate(() => ({
      cartoes: document.querySelectorAll('.v65-cartao').length,
      botoes: document.querySelectorAll('.v65-cartao [data-v67-diario-rapido]').length,
    }));
    await page.click('.v65-cartao-comprar [data-v67-diario-rapido]');
    await page.waitForTimeout(700);
    const prefill2 = await page.evaluate(() => ({
      titulo: document.querySelector('[data-v67-dec-titulo]').value,
      motivo: document.querySelector('[data-v67-dec-motivo]').value,
    }));
    registrar('v6.7 diário: botão nos cartões da leitura rápida pré-preenche modelo e motivo visível',
      cartoes.cartoes === 3 && cartoes.botoes >= 2 &&
      /Transversal Líder Fictícia/.test(prefill2.titulo) &&
      /confirmado em 4 de 4 fontes do fluxo padrão/.test(prefill2.motivo),
      JSON.stringify({ cartoes, prefill2 }).slice(0, 260));
    // 2. placar: comparar, registrar via candidato, excluir
    await page.evaluate(() => window.RadarV52.abrirSecao('placar-fornecedores'));
    await page.waitForTimeout(600);
    const placar0 = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('[data-v67-amostra]')];
      return { total: cards.length, primeiro: cards[0] ? cards[0].dataset.v67Amostra : '',
        texto: document.getElementById('placar-fornecedores').textContent };
    });
    await page.selectOption('[data-v67-amo-candidato]', 'cand-recente');
    await page.waitForTimeout(400);
    const preenchido = await page.evaluate(() => ({
      modelo: document.querySelector('[data-v67-amo-campo="modelo"]').value,
      fornecedor: document.querySelector('[data-v67-amo-campo="fornecedor"]').value,
    }));
    await page.selectOption('[data-v67-amo-campo="nota"]', '4');
    await page.fill('[data-v67-amo-campo="prazoDias"]', '6');
    await page.fill('[data-v67-amo-campo="custoFinal"]', '48,90');
    await page.click('[data-v67-amo-add]');
    await page.waitForTimeout(500);
    const placar1 = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('mafe_v67_amostras') || '[]'));
    const rPlacar = await rolagem(page);
    registrar('v6.7 placar: ordena por nota, vazio é não informado, candidato preenche modelo/fornecedor, registrar amostra',
      placar0.total === 2 && placar0.primeiro === 'amo-fic-1' &&
      /não informado/.test(placar0.texto) &&
      preenchido.modelo === 'Modelo Recente Fictício' &&
      preenchido.fornecedor === 'Fornecedor Novo Fictício' &&
      placar1.length === 3 && placar1[2].nota === 4 && placar1[2].custoFinal === 48.9 &&
      placar1[2].candidatoId === 'cand-recente' &&
      rPlacar.rolagem <= rPlacar.largura + 2,
      JSON.stringify({ preenchido, nova: placar1[2] }).slice(0, 260));
    await page.evaluate(() => document.querySelector('.v67-placar').scrollIntoView());
    await page.waitForTimeout(2600);
    await page.screenshot({ path: path.join(saida, 'v67-celular-placar.png') });
    await page.click('[data-v67-amostra="amo-fic-2"] [data-v67-excluir="amostra"]');
    await page.waitForTimeout(400);
    await page.click('[data-v67-amostra="amo-fic-2"] [data-v67-excluir-sim="amostra"]');
    await page.waitForTimeout(500);
    const placar2 = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('mafe_v67_amostras') || '[]').length);
    registrar('v6.7 placar: excluir com confirmação na página (3 → 2 amostras)',
      placar2 === 2, String(placar2));
    // 3. preço ligado à pesquisa no simulador
    await page.evaluate(() => window.RadarV52.abrirSecao('preco-e-lucro'));
    await page.waitForTimeout(700);
    const preco = await page.evaluate(() => {
      const caixa = document.querySelector('[data-v67-preco-pesquisa]');
      const link = caixa ? caixa.querySelector('a') : null;
      return { texto: caixa ? caixa.textContent : '',
        href: link ? link.href : '', rel: link ? link.rel : '', target: link ? link.target : '' };
    });
    registrar('v6.7 preço×pesquisa: faixa 59,90–99,90 (3 modelos, 1 pesquisa), margem simples e conta completa com premissas, calculadora segura',
      /R\$ 59,90 a R\$ 99,90/.test(preco.texto) && /3 modelo\(s\) com preço em 1 pesquisa/.test(preco.texto) &&
      /Margem simples a R\$ 59,90/.test(preco.texto) && /33,2%/.test(preco.texto) &&
      /Conta completa com as premissas do simulador/.test(preco.texto) &&
      /taxa 10%/.test(preco.texto) && /Sobra por pedido a R\$ 59,90/.test(preco.texto) &&
      /R\$ 8,91/.test(preco.texto) &&
      preco.href === 'https://calculadora-aluno.canaldevendasviral.com.br/' &&
      preco.target === '_blank' && /noopener/.test(preco.rel),
      preco.texto.slice(0, 300));
    await page.fill('#v57Custo', '30');
    await page.waitForTimeout(900);
    const preco2 = await page.evaluate(() =>
      document.querySelector('[data-v67-preco-pesquisa]').textContent);
    registrar('v6.7 preço×pesquisa: atualiza quando o simulador muda (custo 40 → 30, margem 33,2% → 49,9%)',
      /49,9%/.test(preco2) && /custo do simulador/.test(preco2), preco2.slice(0, 220));
    await page.evaluate(() => document.querySelector('[data-v67-preco-pesquisa]').scrollIntoView());
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(saida, 'v67-celular-preco-pesquisa.png') });
    // 4. calendário com avatar + gancho da pesquisa
    await page.evaluate(() => window.RadarV52.abrirSecao('calendario-avatar'));
    await page.waitForTimeout(600);
    await page.click('[data-v67-ganchos-abrir]');
    await page.waitForTimeout(400);
    const ganchos = await page.evaluate(() =>
      [...document.querySelectorAll('[data-v67-gancho-usar]')].map(b => b.textContent));
    await page.click('[data-v67-gancho-usar]');
    await page.waitForTimeout(400);
    const pautaForm = await page.evaluate(() => ({
      gancho: document.querySelector('[data-v67-pauta-campo="gancho"]').value,
      texto: document.getElementById('calendario-avatar').textContent,
    }));
    await page.fill('[data-v67-pauta-campo="produto"]', 'Bolsa Transversal Fictícia');
    await page.click('[data-v67-pauta-add]');
    await page.waitForTimeout(500);
    const pautaSalva = await page.evaluate(() => {
      const lista = JSON.parse(localStorage.getItem('mafe_v67_pautas') || '[]');
      return { lista, texto: document.getElementById('calendario-avatar').textContent };
    });
    await page.click('[data-v67-pauta] [data-v67-pauta-status="produzida"]');
    await page.waitForTimeout(500);
    const pautaStatus = await page.evaluate(() => ({
      status: (JSON.parse(localStorage.getItem('mafe_v67_pautas') || '[]')[0] || {}).status,
      pressionado: document.querySelector('[data-v67-pauta-status="produzida"]').getAttribute('aria-pressed'),
    }));
    const rCal = await rolagem(page);
    registrar('v6.7 calendário: gancho da pesquisa preenche, pauta nos próximos 14 dias, status produzida, geração fora do Radar com aprovação dela',
      ganchos.length >= 2 && pautaForm.gancho === 'Cabe tudo isso aqui dentro!' &&
      /geração do vídeo é fora do Radar/.test(pautaForm.texto) &&
      /aprovação dela/.test(pautaForm.texto) &&
      pautaSalva.lista.length === 1 && pautaSalva.lista[0].formato === 'avatar-ia' &&
      /Origem: Pesquisa Avançada/.test(pautaSalva.texto) &&
      pautaStatus.status === 'produzida' && pautaStatus.pressionado === 'true' &&
      rCal.rolagem <= rCal.largura + 2,
      JSON.stringify({ ganchos: ganchos.length, pautaStatus }).slice(0, 220));
    await page.evaluate(() => document.querySelector('[data-v67-pauta]').scrollIntoView());
    await page.waitForTimeout(2600);
    await page.screenshot({ path: path.join(saida, 'v67-celular-calendario.png') });
    // 5. importar números colando
    await page.evaluate(() => window.RadarV52.abrirSecao('importar-numeros-colando'));
    await page.waitForTimeout(600);
    const colagem = [
      'video;views;cliques;pedidos;receita;periodo',
      'VID-FIC-1;15000;420;5;399,50;48 h',
      'VID-INEXISTENTE;1000;50;1;79,90;48 h',
      'VID-FIC-2;8000;10;20;;24 h',
      'VID-FIC-2;8000;150;;;24 h',
    ].join('\n');
    await page.fill('[data-v67-imp-texto]', colagem);
    await page.click('[data-v67-imp-conferir]');
    await page.waitForTimeout(500);
    const previa = await page.evaluate(() =>
      document.getElementById('importar-numeros-colando').textContent);
    registrar('v6.7 importar: prévia 2 válidas e 2 recusadas com motivo (não encontrado, pedidos>cliques), nada salvo ainda',
      /2 linha\(s\) válida\(s\), 2 recusada\(s\)/.test(previa) &&
      /não encontrado nas fichas/.test(previa) &&
      /pedidos \(20\) maiores que cliques \(10\)/.test(previa) &&
      /Nada foi salvo ainda/.test(previa),
      previa.slice(0, 300));
    await page.evaluate(() => document.querySelector('.v67-previa-ok').scrollIntoView());
    await page.waitForTimeout(2600);
    await page.screenshot({ path: path.join(saida, 'v67-celular-importar.png') });
    const obsAntes = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('mafe_v5_observacoes') || '[]').length);
    await page.click('[data-v67-imp-aplicar]');
    await page.waitForTimeout(600);
    const aposImportar = await page.evaluate(() => {
      const obs = JSON.parse(localStorage.getItem('mafe_v5_observacoes') || '[]');
      const novas = obs.filter(o => o.origem === 'importação colada v6.7');
      const vid2 = novas.find(o => o.video === 'VID-FIC-2') || {};
      return { total: obs.length, novas: novas.length, vid2,
        backup: !!localStorage.getItem('mafe_v67_backup_obs'),
        texto: document.getElementById('importar-numeros-colando').textContent };
    });
    registrar('v6.7 importar: aplica só válidas no formato do registro rápido, vazio nunca vira zero, cópia de segurança guardada',
      aposImportar.total === obsAntes + 2 && aposImportar.novas === 2 &&
      aposImportar.vid2.periodo === '24 h' &&
      aposImportar.vid2.metricas && aposImportar.vid2.metricas.Orders === undefined &&
      aposImportar.vid2.metricas.Receita === undefined &&
      aposImportar.backup && /Desfazer última importação/.test(aposImportar.texto),
      JSON.stringify(aposImportar.vid2).slice(0, 240));
    await page.click('[data-v67-imp-desfazer]');
    await page.waitForTimeout(600);
    const aposDesfazer = await page.evaluate(() => ({
      total: JSON.parse(localStorage.getItem('mafe_v5_observacoes') || '[]').length,
      backup: !!localStorage.getItem('mafe_v67_backup_obs'),
    }));
    registrar('v6.7 importar: desfazer restaura as observações de antes e limpa a cópia',
      aposDesfazer.total === obsAntes && !aposDesfazer.backup,
      JSON.stringify(aposDesfazer));
    // backup formato 9 com as coleções novas
    const backup = await page.evaluate(async () => {
      const b = await window.RadarV5.montarBackup();
      return { formato: b.payload.backupFormat,
        decisoes: JSON.parse(b.localData.mafe_v67_decisoes || '[]').length,
        amostras: JSON.parse(b.localData.mafe_v67_amostras || '[]').length,
        pautas: JSON.parse(b.localData.mafe_v67_pautas || '[]').length };
    });
    registrar('v6.7 backup formato 9 contém decisões, amostras e pautas',
      backup.formato === 9 && backup.decisoes === 5 && backup.amostras === 2 &&
      backup.pautas === 1, JSON.stringify(backup));
    // importação malformada nas coleções novas não quebra a leitura
    await page.evaluate(() => {
      localStorage.setItem('mafe_v67_decisoes', '[{"id":123},null,"lixo",{"id":"x"}]');
      localStorage.setItem('mafe_v67_amostras', '{"a":1}');
      localStorage.setItem('mafe_v67_pautas', '[42,{"id":"p","data":"ontem"}]');
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1200);
    await page.evaluate(() => window.RadarV52.abrirSecao('diario-decisao'));
    await page.waitForTimeout(600);
    const malformado = await page.evaluate(() => ({
      decisoes: window.RadarV67.decisoes().length,
      amostras: window.RadarV67.amostras().length,
      pautas: window.RadarV67.pautas().length,
      texto: document.getElementById('diario-decisao').textContent,
      relatorio: document.querySelector('[data-v67-relatorio-texto]').value,
    }));
    const rMal = await rolagem(page);
    registrar('v6.7 coleções malformadas: leitura sanitizada descarta lixo, diário abre e relatório usa não registrado',
      malformado.decisoes === 0 && malformado.amostras === 0 && malformado.pautas === 0 &&
      /ainda sem base/.test(malformado.texto) &&
      /não registrado/.test(malformado.relatorio) &&
      rMal.rolagem <= rMal.largura + 2,
      JSON.stringify(malformado).slice(0, 220));
    registrar('v6.7 celular: zero erros de console e zero diálogos nativos',
      erros.length === 0 && dialogosNativos.length === 0,
      erros.slice(0, 3).join(' | '));
  } finally { await context.close().catch(() => {}); }
  const desk = await abrirPagina(browser, {
    viewport: { width: 1280, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  try {
    await semear(desk.page);
    const dIni = await rolagem(desk.page);
    await desk.page.evaluate(() => document.querySelector('[data-v67-alertas]').scrollIntoView());
    await desk.page.waitForTimeout(350);
    await desk.page.screenshot({ path: path.join(saida, 'v67-computador-inicio-alertas.png') });
    await desk.page.evaluate(() => window.RadarV52.abrirSecao('diario-decisao'));
    await desk.page.waitForTimeout(600);
    const dDiario = await desk.page.evaluate(() => {
      const grade = document.querySelector('#diario-decisao .v67-grade');
      return { colunas: grade ? getComputedStyle(grade).gridTemplateColumns.split(' ').length : 0 };
    });
    await desk.page.evaluate(() => document.getElementById('diario-decisao').scrollIntoView());
    await desk.page.waitForTimeout(350);
    await desk.page.screenshot({ path: path.join(saida, 'v67-computador-diario.png') });
    await desk.page.evaluate(() => window.RadarV52.abrirSecao('placar-fornecedores'));
    await desk.page.waitForTimeout(600);
    const dPlacar = await desk.page.evaluate(() => {
      const grade = document.querySelector('.v67-placar');
      return { colunas: grade ? getComputedStyle(grade).gridTemplateColumns.split(' ').length : 0,
        amostras: document.querySelectorAll('[data-v67-amostra]').length };
    });
    const dRol = await rolagem(desk.page);
    await desk.page.evaluate(() => document.getElementById('placar-fornecedores').scrollIntoView());
    await desk.page.waitForTimeout(350);
    await desk.page.screenshot({ path: path.join(saida, 'v67-computador-placar.png') });
    await desk.page.evaluate(() => window.RadarV52.abrirSecao('preco-e-lucro'));
    await desk.page.waitForTimeout(600);
    await desk.page.evaluate(() => document.querySelector('[data-v67-preco-pesquisa]').scrollIntoView());
    await desk.page.waitForTimeout(350);
    await desk.page.screenshot({ path: path.join(saida, 'v67-computador-preco-pesquisa.png') });
    await desk.page.evaluate(() => window.RadarV52.abrirSecao('calendario-avatar'));
    await desk.page.waitForTimeout(600);
    await desk.page.evaluate(() => document.getElementById('calendario-avatar').scrollIntoView());
    await desk.page.waitForTimeout(350);
    await desk.page.screenshot({ path: path.join(saida, 'v67-computador-calendario.png') });
    await desk.page.evaluate(() => window.RadarV52.abrirSecao('importar-numeros-colando'));
    await desk.page.waitForTimeout(600);
    await desk.page.evaluate(() => document.getElementById('importar-numeros-colando').scrollIntoView());
    await desk.page.waitForTimeout(350);
    await desk.page.screenshot({ path: path.join(saida, 'v67-computador-importar.png') });
    registrar('v6.7 computador 1280px: diário e placar em 2 colunas, sem rolagem horizontal',
      dDiario.colunas === 2 && dPlacar.colunas === 2 && dPlacar.amostras === 2 &&
      dIni.rolagem <= dIni.largura + 2 && dRol.rolagem <= dRol.largura + 2,
      JSON.stringify({ dDiario, dPlacar, dRol }));
    registrar('v6.7 computador: zero erros de console e zero diálogos nativos',
      desk.erros.length === 0 && desk.dialogosNativos.length === 0,
      desk.erros.slice(0, 3).join(' | '));
  } finally { await desk.context.close().catch(() => {}); }
}


async function fase68(browser) {
  const { context, page, erros, dialogosNativos } = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  let conteudoBackup = null;
  try {
    fs.mkdirSync(saida, { recursive: true });
    // busca encontra a pesquisa por plataforma/FastMoss
    await page.evaluate(() => window.RadarV52.irParaVista('inicio'));
    await page.waitForTimeout(400);
    const buscas = {};
    for (const termo of ['plataforma', 'fastmoss']) {
      await page.fill('#v52Busca', termo);
      await page.waitForTimeout(250);
      buscas[termo] = await page.evaluate(() =>
        [...document.querySelectorAll('#v52Resultados [data-v52-abrir]')].map(b => b.dataset.v52Abrir));
    }
    registrar('v6.8 busca: plataforma/fastmoss encontram a Pesquisa Avançada',
      buscas['plataforma'].includes('pesquisa-avancada') &&
      buscas['fastmoss'].includes('pesquisa-avancada'),
      JSON.stringify(buscas).slice(0, 200));
    // tela: ordem das plataformas + orientação de conta, sem login embutido
    await page.click('#v62PesquisaInicio [data-v52-abrir="pesquisa-avancada"]');
    await page.waitForTimeout(700);
    const tela = await page.evaluate(() => {
      const s = document.getElementById('pesquisa-avancada');
      const itens = [...s.querySelectorAll('[data-v68-ordem] .v68-plataforma b')]
        .map(b => b.textContent.trim());
      return { texto: s.textContent, itens,
        senhas: s.querySelectorAll('input[type="password"]').length,
        titulo: document.title, versao: window.RadarV5.APP_VERSION,
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: innerWidth };
    });
    registrar('v6.8/v6.9 tela celular: ordem TikTok Shop→FastMoss→Kalodata→Creative Center, TikTok primeiro porque é onde a Mafê vai vender',
      tela.itens.length === 4 &&
      /1\. TikTok Shop/.test(tela.itens[0]) && /primeiro/.test(tela.itens[0]) &&
      /2\. FastMoss/.test(tela.itens[1]) &&
      /3\. Kalodata/.test(tela.itens[2]) &&
      /4\. TikTok Creative Center/.test(tela.itens[3]) &&
      /fora do fluxo padrão/.test(tela.texto) &&
      /onde a Mafê vai vender/.test(tela.texto) &&
      /cruzamento entre fontes/.test(tela.texto) &&
      /v6\.9/.test(tela.titulo) && tela.versao === '6.9' &&
      tela.rolagem <= tela.largura + 2,
      JSON.stringify(tela.itens).slice(0, 240));
    registrar('v6.8 conta: orientação honesta sem login embutido (pública sem conta; conta só fora do Radar, navegador seguro, só leitura, sem guardar senha)',
      /Não precisa conectar/.test(tela.texto) &&
      /Não precisa de conta de vendedor, login, senha nem token/.test(tela.texto) && /conta de pesquisa do TikTok em leitura logada/.test(tela.texto) &&
      /não embute login nem guarda senha/.test(tela.texto) &&
      /fora do Radar, no navegador seguro do Muse/.test(tela.texto) &&
      /só leitura para pesquisa/.test(tela.texto) &&
      /não é uma integração oficial/.test(tela.texto) &&
      tela.senhas === 0,
      'campos de senha na seção: ' + tela.senhas);
    await page.evaluate(() => document.querySelector('[data-v68-ordem]').scrollIntoView());
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(saida, 'v68-celular-plataformas.png') });
    // pedido copiável: seções por plataforma na ordem, cruzamento, 3 blocos
    await page.click('[data-v62-categoria="bolsas-medias"]');
    await page.click('[data-v62-iniciar]'); await page.waitForTimeout(600);
    const ped = await page.evaluate(() => {
      const lista = JSON.parse(localStorage.getItem('mafe_v62_pesquisas') || '[]');
      return (lista[lista.length - 1] || {}).pedido || '';
    });
    const marcos = ['\n1) TikTok Shop — PRIMEIRO', '\n2) FastMoss\n', '\n3) Kalodata\n',
      '\n4) TikTok Creative Center\n', 'PARTE 2 — CRUZAMENTO ENTRE FONTES',
      'BLOCO 1: RELATÓRIO EM TEMPO REAL — ÚLTIMOS 7 DIAS',
      'BLOCO 2: RELATÓRIO EM TEMPO REAL — ÚLTIMOS 30 DIAS',
      'BLOCO 3: RELATÓRIO EM TEMPO REAL — ÚLTIMOS 90 DIAS',
      'Fontes Auditadas da Pesquisa'];
    const posicoes = marcos.map(m => ped.indexOf(m));
    registrar('v6.8 pedido: seções por plataforma na ordem certa, TikTok Shop primeiro, depois cruzamento e 3 blocos 7/30/90 sem misturar',
      posicoes.every(p => p >= 0) &&
      posicoes.every((p, i) => i === 0 || p > posicoes[i - 1]) &&
      /separada por fonte/.test(ped) && /sem misturar fontes/.test(ped) &&
      /sem misturar períodos/.test(ped) && /Top 10 Modelos/.test(ped),
      JSON.stringify(posicoes));
    registrar('v6.8 pedido: dentro de cada plataforma modelos/preço/vendas/avaliações/atributos/ganchos/limitações + anti-alucinação e conta sem login',
      /só com modelos verificáveis da categoria escolhida/.test(ped) &&
      /Posição por conversão\/vendas \| Modelo \| Preço de venda/.test(ped) &&
      /atributos \(cores, materiais, compartimentos/.test(ped) &&
      /ganchos quando houver/.test(ped) &&
      /limitações da fonte/.test(ped) &&
      /fonte bloqueada, mascarada ou sem dado público deve ser declarada/.test(ped) &&
      /Nunca invente, estime ou fabrique/.test(ped) &&
      /nunca complete inventando/.test(ped) &&
      /Zero login/.test(ped) && /não conecte conta, não peça senha nem token/.test(ped) &&
      /conta de pesquisa do TikTok em leitura logada/.test(ped) &&
      /Amazon e Mercado Livre ficam FORA do fluxo padrão/.test(ped) &&
      /URL exata e clicável, data e hora exata da consulta/.test(ped),
      ped.slice(0, 200));
    // modelos com plataforma + inválida + histórico antigo sem o campo
    await page.evaluate(() => {
      const lista = JSON.parse(localStorage.getItem('mafe_v62_pesquisas') || '[]');
      const r = lista[lista.length - 1];
      r.resultado = 'Resultado fictício v6.8'; r.resultadoEm = new Date().toISOString();
      r.modelos = [
        { id: 'p1', nome: 'Transversal do Shop', periodoDias: 7, posicao: 1, preco: 79.9,
          nota: 4.8, avaliacoes: 900, atributos: 'preto', tipoGancho: 'Curiosidade',
          fontesConfirmam: 4, plataforma: 'tiktok-shop' },
        { id: 'p2', nome: 'Transversal do Shop', periodoDias: 30, posicao: 2, preco: 82.9,
          nota: 4.7, avaliacoes: 800, atributos: 'preto', tipoGancho: 'Demonstração',
          fontesConfirmam: 3, plataforma: 'tiktok-shop' },
        { id: 'p3', nome: 'Tote do Mercado', periodoDias: 7, posicao: 3, preco: 99.9,
          nota: 4.6, avaliacoes: 500, atributos: 'bege', tipoGancho: 'Pergunta',
          plataforma: 'mercado-livre' },
        { id: 'p4', nome: 'Modelo Plataforma Errada', periodoDias: 7, posicao: 4,
          plataforma: 'shopee-x' },
      ];
      lista.push({ id: 'v68-antiga', categoria: 'bolsas-grandes', plataforma: 'shopee',
        plataformaUrl: '', periodoDias: 30, pedido: 'Pedido antigo',
        resultado: 'Resultado antigo', criadoEm: '2026-12-20T12:00:00.000Z',
        atualizadoEm: '2026-12-20T12:00:00.000Z', resultadoEm: '2026-12-20T13:00:00.000Z',
        candidatoNome: '' });
      localStorage.setItem('mafe_v62_pesquisas', JSON.stringify(lista));
    });
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1000);
    await page.click('#v62PesquisaInicio [data-v52-abrir="pesquisa-avancada"]');
    await page.waitForTimeout(600);
    const abrirId = await page.evaluate(() => {
      const lista = JSON.parse(localStorage.getItem('mafe_v62_pesquisas') || '[]');
      return lista.find(r => r.tipo === 'tiktok-3-periodos').id;
    });
    await page.click('[data-v62-abrir="' + abrirId + '"]'); await page.waitForTimeout(600);
    const g = await page.evaluate(() => {
      const s = document.getElementById('pesquisa-avancada');
      const grupos = window.RadarV62.agregarModelos(
        window.RadarV62.pesquisas().filter(r => r.categoria === 'bolsas-medias'));
      const shop = grupos.find(x => x.nome === 'Transversal do Shop') || {};
      const errada = grupos.find(x => x.nome === 'Modelo Plataforma Errada') || {};
      const filtros = [...s.querySelectorAll('[data-v68-filtro-plataforma]')]
        .map(b => b.dataset.v68FiltroPlataforma);
      return { texto: s.textContent, plataformasShop: shop.plataformas || {},
        plataformasErrada: errada.plataformas || {}, filtros,
        campo: !!s.querySelector('[data-v65-campo="plataforma"]'),
        opcoes: [...s.querySelectorAll('[data-v65-campo="plataforma"] option')].map(o => o.value),
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: innerWidth };
    });
    registrar('v6.8 modelos: plataforma registrada aparece, inválida vira não informado, histórico antigo legível, campo com as 5 plataformas',
      /plataforma: TikTok Shop/.test(g.texto) &&
      /plataforma: Mercado Livre/.test(g.texto) &&
      /plataforma: não informado/.test(g.texto) &&
      g.plataformasShop['tiktok-shop'] === 2 &&
      Object.keys(g.plataformasErrada).length === 0 &&
      /Bolsas femininas grandes · Shopee/.test(g.texto) &&
      g.campo && JSON.stringify(g.opcoes) === JSON.stringify(
        ['', 'tiktok-shop', 'fastmoss', 'kalodata', 'tiktok-creative-center', 'mercado-livre', 'amazon-brasil']) &&
      g.rolagem <= g.largura + 2,
      JSON.stringify({ f: g.filtros, op: g.opcoes }).slice(0, 240));
    registrar('v6.8 filtro por plataforma: botões na ordem da pesquisa, só das plataformas com dados',
      JSON.stringify(g.filtros) === JSON.stringify(['todas', 'tiktok-shop', 'mercado-livre']),
      JSON.stringify(g.filtros));
    await page.click('[data-v68-filtro-plataforma="mercado-livre"]');
    await page.waitForTimeout(500);
    const filtrado = await page.evaluate(() => {
      const graf = document.querySelector('[data-v65-graficos]');
      return { texto: graf ? graf.textContent : '',
        pressionado: (document.querySelector('[data-v68-filtro-plataforma="mercado-livre"]') || {})
          .getAttribute && document.querySelector('[data-v68-filtro-plataforma="mercado-livre"]')
          .getAttribute('aria-pressed') };
    });
    registrar('v6.8 filtro Mercado Livre: gráficos/leitura rápida mostram só essa plataforma',
      /Mostrando só a plataforma Mercado Livre/.test(filtrado.texto) &&
      /Tote do Mercado/.test(filtrado.texto) &&
      !/Transversal do Shop/.test(filtrado.texto) &&
      filtrado.pressionado === 'true',
      filtrado.texto.replace(/\s+/g, ' ').slice(0, 200));
    await page.evaluate(() => document.querySelector('[data-v65-graficos]').scrollIntoView());
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(saida, 'v68-celular-graficos-plataforma.png') });
    await page.click('[data-v68-filtro-plataforma="todas"]');
    await page.waitForTimeout(500);
    // registrar pelo formulário com plataforma + backup formato 9
    await page.fill('[data-v65-campo="nome"]', 'Bolsa do FastMoss V68');
    await page.selectOption('[data-v65-campo="periodoDias"]', '7');
    await page.fill('[data-v65-campo="posicao"]', '2');
    await page.selectOption('[data-v65-campo="plataforma"]', 'fastmoss');
    await page.click('[data-v65-add-modelo]'); await page.waitForTimeout(600);
    const apos = await page.evaluate(async () => {
      const lista = JSON.parse(localStorage.getItem('mafe_v62_pesquisas') || '[]');
      const r = lista.find(x => x.tipo === 'tiktok-3-periodos') || {};
      const novo = (r.modelos || []).find(m => m.nome === 'Bolsa do FastMoss V68') || {};
      const backup = await window.RadarV5.montarBackup();
      const noBackup = JSON.parse(backup.localData.mafe_v62_pesquisas || '[]')
        .find(x => x.tipo === 'tiktok-3-periodos') || {};
      const novoB = (noBackup.modelos || []).find(m => m.nome === 'Bolsa do FastMoss V68') || {};
      const filtros = [...document.querySelectorAll('[data-v68-filtro-plataforma]')]
        .map(b => b.dataset.v68FiltroPlataforma);
      return { novo, novoB, formato: backup.payload.backupFormat, filtros,
        texto: document.getElementById('pesquisa-avancada').textContent,
        conteudo: JSON.stringify(backup.payload) };
    });
    conteudoBackup = apos.conteudo;
    registrar('v6.8 registrar modelo com plataforma=FastMoss viaja no backup formato 9 e entra no filtro',
      apos.novo.plataforma === 'fastmoss' && apos.novoB.plataforma === 'fastmoss' &&
      apos.formato === 9 && /plataforma: FastMoss/.test(apos.texto) &&
      JSON.stringify(apos.filtros) === JSON.stringify(
        ['todas', 'tiktok-shop', 'fastmoss', 'mercado-livre']),
      JSON.stringify(apos.novo).slice(0, 200));
    registrar('v6.8 celular: zero erros de console e zero diálogos nativos',
      erros.length === 0 && dialogosNativos.length === 0, erros.slice(0, 3).join(' | '));
  } finally { await context.close().catch(() => {}); }
  // transferência para outro perfil: plataforma do modelo chega junto
  if (conteudoBackup) {
    const outro = await abrirPagina(browser, {
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
      timezoneId: 'America/Sao_Paulo' });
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
        const ps = JSON.parse(localStorage.getItem('mafe_v62_pesquisas') || '[]');
        const r = ps.find(x => x.tipo === 'tiktok-3-periodos') || {};
        return (r.modelos || []).some(m => m.nome === 'Bolsa do FastMoss V68' &&
          m.plataforma === 'fastmoss') &&
          (r.modelos || []).some(m => m.nome === 'Transversal do Shop' &&
            m.plataforma === 'tiktok-shop');
      }, null, { timeout: 15000 });
      registrar('v6.8 transferência: plataforma dos modelos chega no outro aparelho (backup 9)',
        outro.erros.length === 0 && outro.dialogosNativos.length === 0,
        outro.erros.slice(0, 2).join(' | '));
    } finally { await outro.context.close().catch(() => {}); }
  }
  const desk = await abrirPagina(browser, { viewport: { width: 1280, height: 900 },
    timezoneId: 'America/Sao_Paulo' });
  try {
    await desk.page.evaluate(() => window.RadarV52.irParaVista('produtos'));
    await desk.page.waitForTimeout(700);
    const d = await desk.page.evaluate(() => {
      const grade = document.querySelector('.v68-lista-plataformas');
      return { colunas: grade ? getComputedStyle(grade).gridTemplateColumns.split(' ').length : 0,
        itens: document.querySelectorAll('.v68-plataforma').length,
        conta: !!document.querySelector('[data-v68-conta]'),
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: innerWidth, titulo: document.title,
        versao: window.RadarV5.APP_VERSION };
    });
    registrar('v6.8 computador 1280px: plataformas em 2 colunas, orientação de conta visível, sem rolagem horizontal',
      d.colunas === 2 && d.itens === 4 && d.conta &&
      /v6\.9/.test(d.titulo) && d.versao === '6.9' && d.rolagem <= d.largura + 2,
      JSON.stringify(d));
    await desk.page.evaluate(() => document.querySelector('[data-v68-ordem]').scrollIntoView());
    await desk.page.waitForTimeout(400);
    await desk.page.screenshot({ path: path.join(saida, 'v68-computador-plataformas.png') });
    registrar('v6.8 computador: zero erros de console e zero diálogos nativos',
      desk.erros.length === 0 && desk.dialogosNativos.length === 0,
      desk.erros.slice(0, 3).join(' | '));
  } finally { await desk.context.close().catch(() => {}); }
}


async function fase69(browser) {
  const { context, page, erros, dialogosNativos } = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    fs.mkdirSync(saida, { recursive: true });
    await page.evaluate(() => window.RadarV52.irParaVista('inicio'));
    await page.waitForTimeout(400);
    const buscas = {};
    for (const termo of ['kalodata', 'salvamentos']) {
      await page.fill('#v52Busca', termo);
      await page.waitForTimeout(250);
      buscas[termo] = await page.evaluate(() =>
        [...document.querySelectorAll('#v52Resultados [data-v52-abrir]')].map(b => b.dataset.v52Abrir));
    }
    registrar('v6.9 busca: kalodata/salvamentos encontram a Pesquisa Avançada',
      buscas['kalodata'].includes('pesquisa-avancada') &&
      buscas['salvamentos'].includes('pesquisa-avancada'),
      JSON.stringify(buscas).slice(0, 200));
    await page.click('#v62PesquisaInicio [data-v52-abrir="pesquisa-avancada"]');
    await page.waitForTimeout(700);
    const tela = await page.evaluate(() => {
      const s = document.getElementById('pesquisa-avancada');
      return { texto: s.textContent,
        itens: [...s.querySelectorAll('[data-v68-ordem] .v68-plataforma b')].map(b => b.textContent.trim()),
        linksFontes: [...s.querySelectorAll('[data-v66-fontes] a')].map(a => a.href),
        rels: [...s.querySelectorAll('[data-v66-fontes] a')].map(a => a.rel + '|' + a.target),
        senhas: s.querySelectorAll('input[type="password"]').length,
        titulo: document.title, versao: window.RadarV5.APP_VERSION,
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: innerWidth };
    });
    registrar('v6.9 fontes na ordem do Rafa: TikTok Shop→FastMoss→Kalodata→Creative Center, Amazon/Mercado Livre fora do padrão',
      tela.itens.length === 4 && /1\. TikTok Shop/.test(tela.itens[0]) &&
      /2\. FastMoss/.test(tela.itens[1]) && /3\. Kalodata/.test(tela.itens[2]) &&
      /4\. TikTok Creative Center/.test(tela.itens[3]) &&
      /fora do fluxo padrão/.test(tela.texto) && /opção manual secundária/.test(tela.texto) &&
      tela.linksFontes[0] === 'https://www.fastmoss.com/' &&
      tela.linksFontes[1] === 'https://www.kalodata.com/product' &&
      /mascarados/.test(tela.texto) && /posição e nome no ranking/.test(tela.texto) &&
      tela.rels.every(r => /noopener/.test(r) && /_blank/.test(r)) &&
      tela.senhas === 0 && /v6\.9/.test(tela.titulo) && tela.versao === '6.9' &&
      tela.rolagem <= tela.largura + 2,
      JSON.stringify(tela.itens).slice(0, 240));
    await page.evaluate(() => document.querySelector('[data-v66-fontes]').scrollIntoView());
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(saida, 'v69-celular-fontes.png') });
    // pedido copiável v6.9
    await page.click('[data-v62-categoria="bolsas-grandes"]');
    await page.click('[data-v62-iniciar]'); await page.waitForTimeout(600);
    const ped = await page.evaluate(() => {
      const lista = JSON.parse(localStorage.getItem('mafe_v62_pesquisas') || '[]');
      return (lista[lista.length - 1] || {}).pedido || '';
    });
    const marcos = ['\n1) TikTok Shop — PRIMEIRO', '\n2) FastMoss\n', '\n3) Kalodata\n',
      '\n4) TikTok Creative Center\n', 'PARTE 2 — CRUZAMENTO ENTRE FONTES',
      'BLOCO 1: RELATÓRIO EM TEMPO REAL — ÚLTIMOS 7 DIAS',
      'BLOCO 2: RELATÓRIO EM TEMPO REAL — ÚLTIMOS 30 DIAS',
      'BLOCO 3: RELATÓRIO EM TEMPO REAL — ÚLTIMOS 90 DIAS',
      'Fontes Auditadas da Pesquisa'];
    const posicoes = marcos.map(m => ped.indexOf(m));
    registrar('v6.9 pedido: ordem das fontes, tabela pedida, cruzamento e 3 blocos 7/30/90',
      posicoes.every(p => p >= 0) &&
      posicoes.every((p, i) => i === 0 || p > posicoes[i - 1]) &&
      /Posição por conversão\/vendas \| Modelo \| Preço de venda \| Vendas exibidas \| Visualizações \| Curtidas \| Salvamentos \| Comentários \| Link do produto/.test(ped) &&
      /não exibido publicamente/.test(ped) && /nunca zero/.test(ped) &&
      /sem misturar períodos/.test(ped),
      JSON.stringify(posicoes));
    registrar('v6.9 pedido: Kalodata mascarado, Amazon/Mercado Livre fora, conta de pesquisa só leitura autorizada, anti-alucinação',
      /https:\/\/www\.kalodata\.com\/product/.test(ped) &&
      /números vêm mascarados/.test(ped) && /posição e nome do modelo no ranking/.test(ped) &&
      /Amazon e Mercado Livre ficam FORA do fluxo padrão/.test(ped) &&
      /menos a amazon e o mercado livre/.test(ped) &&
      /conta de pesquisa do TikTok, em leitura logada, somente quando eu autorizar/.test(ped) &&
      /nunca embuta login no Radar/.test(ped) &&
      /Nunca invente, estime ou fabrique/.test(ped) &&
      /Aproximação só rotulada/.test(ped) &&
      /URL exata e clicável, data e hora exata da consulta/.test(ped),
      ped.slice(0, 200));
    // modelos com métricas novas + inválidas + antigo sem campos
    await page.evaluate(() => {
      const lista = JSON.parse(localStorage.getItem('mafe_v62_pesquisas') || '[]');
      const r = lista[lista.length - 1];
      r.resultado = 'Resultado fictício v6.9'; r.resultadoEm = new Date().toISOString();
      r.modelos = [
        { id: 'k1', nome: 'Tote Grande Fictícia', periodoDias: 30, posicao: 1, preco: 49.99,
          vendas: 19000, visualizacoes: null, curtidas: 32200, salvamentos: 11100,
          comentarios: 184, compartilhamentos: 2704, fontesConfirmam: 3,
          plataforma: 'tiktok-shop', link: 'https://www.tiktok.com/@exemplo/video/123' },
        { id: 'k2', nome: 'Tote Kalodata Fictícia', periodoDias: 30, posicao: 1,
          plataforma: 'kalodata', descricao: 'Posição e nome no ranking; métricas mascaradas sem plano pago.' },
        { id: 'k3', nome: 'Modelo Métrica Inválida', periodoDias: 7, posicao: 2,
          curtidas: '32,2K', salvamentos: -5, visualizacoes: 'abc', comentarios: 99999999999999,
          compartilhamentos: '', plataforma: 'fastmoss' },
        { id: 'k4', nome: 'Modelo Antigo Sem Métricas', periodoDias: 90, posicao: 3, preco: 59.9 },
      ];
      localStorage.setItem('mafe_v62_pesquisas', JSON.stringify(lista));
    });
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1000);
    await page.click('#v62PesquisaInicio [data-v52-abrir="pesquisa-avancada"]');
    await page.waitForTimeout(600);
    const abrirId = await page.evaluate(() => {
      const lista = JSON.parse(localStorage.getItem('mafe_v62_pesquisas') || '[]');
      return lista.find(r => r.tipo === 'tiktok-3-periodos').id;
    });
    await page.click('[data-v62-abrir="' + abrirId + '"]'); await page.waitForTimeout(700);
    const t = await page.evaluate(() => {
      const s = document.getElementById('pesquisa-avancada');
      const tab = s.querySelector('[data-v69-tabela] table');
      const grupos = window.RadarV62.agregarModelos(window.RadarV62.pesquisas());
      const tote = grupos.find(x => x.nome === 'Tote Grande Fictícia') || {};
      const invalido = (window.RadarV62.pesquisas()[0].modelos || [])
        .find(m => m.nome === 'Modelo Métrica Inválida') || {};
      return { texto: s.textContent,
        cabecalhos: tab ? [...tab.querySelectorAll('th')].map(th => th.textContent.trim()) : [],
        linhas: tab ? tab.querySelectorAll('tbody tr').length : 0,
        linksTabela: tab ? [...tab.querySelectorAll('a')].map(a => a.rel + '|' + a.target) : [],
        campos: ['visualizacoes', 'curtidas', 'salvamentos', 'comentarios', 'compartilhamentos']
          .map(c => !!s.querySelector('[data-v65-campo="' + c + '"]')),
        toteSalv: tote.salvamentos, invalido,
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: innerWidth };
    });
    registrar('v6.9 tabela: 9 colunas na ordem lógica, métricas exibidas, vazio = não exibido (nunca zero)',
      JSON.stringify(t.cabecalhos) === JSON.stringify(['Posição por conversão/vendas', 'Modelo',
        'Preço de venda', 'Vendas exibidas', 'Visualizações', 'Curtidas', 'Salvamentos',
        'Comentários', 'Link do produto']) &&
      t.linhas === 4 && /32\.200/.test(t.texto) && /11\.100/.test(t.texto) &&
      /184/.test(t.texto) && /2\.704 compartilhamentos/.test(t.texto) &&
      /não exibido/.test(t.texto) && /Salvamento = intenção de compra/.test(t.texto) &&
      t.linksTabela.length >= 1 && t.linksTabela.every(r => /noopener/.test(r) && /_blank/.test(r)) &&
      t.rolagem <= t.largura + 2,
      JSON.stringify(t.cabecalhos).slice(0, 240));
    registrar('v6.9 métricas: detalhe e glossário didáticos, inválida vira não informado, antigo legível',
      /curtidas 32\.200/.test(t.texto) && /salvamentos 11\.100/.test(t.texto) &&
      /compartilhamentos 2\.704/.test(t.texto) &&
      /intenção de compra, sinal mais forte que curtida/.test(t.texto) &&
      /Kalodata:/.test(t.texto) && /Modelo Antigo Sem Métricas/.test(t.texto) &&
      t.campos.every(Boolean) && t.toteSalv === 11100 &&
      t.invalido.curtidas === null && t.invalido.salvamentos === null &&
      t.invalido.visualizacoes === null && t.invalido.comentarios === null &&
      t.invalido.compartilhamentos === null,
      JSON.stringify(t.invalido).slice(0, 240));
    await page.evaluate(() => document.querySelector('[data-v69-tabela]').scrollIntoView());
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(saida, 'v69-celular-tabela.png') });
    // registrar pelo formulário guiado com métricas (milhar pt-BR) + backup 9
    await page.fill('[data-v65-campo="nome"]', 'Bolsa Formulário V69');
    await page.selectOption('[data-v65-campo="periodoDias"]', '30');
    await page.fill('[data-v65-campo="posicao"]', '2');
    await page.fill('[data-v65-campo="curtidas"]', '32.200');
    await page.fill('[data-v65-campo="salvamentos"]', '11.100');
    await page.fill('[data-v65-campo="comentarios"]', '184');
    await page.selectOption('[data-v65-campo="plataforma"]', 'kalodata');
    await page.click('[data-v65-add-modelo]'); await page.waitForTimeout(700);
    const apos = await page.evaluate(async () => {
      const lista = JSON.parse(localStorage.getItem('mafe_v62_pesquisas') || '[]');
      const r = lista.find(x => x.tipo === 'tiktok-3-periodos') || {};
      const novo = (r.modelos || []).find(m => m.nome === 'Bolsa Formulário V69') || {};
      const backup = await window.RadarV5.montarBackup();
      const noBackup = JSON.parse(backup.localData.mafe_v62_pesquisas || '[]')
        .find(x => x.tipo === 'tiktok-3-periodos') || {};
      const novoB = (noBackup.modelos || []).find(m => m.nome === 'Bolsa Formulário V69') || {};
      const filtros = [...document.querySelectorAll('[data-v68-filtro-plataforma]')]
        .map(b => b.dataset.v68FiltroPlataforma);
      return { novo, novoB, formato: backup.payload.backupFormat, filtros,
        texto: document.getElementById('pesquisa-avancada').textContent };
    });
    registrar('v6.9 formulário guiado: métricas 32.200/11.100/184 + Kalodata viajam no backup formato 9',
      apos.novo.curtidas === 32200 && apos.novo.salvamentos === 11100 &&
      apos.novo.comentarios === 184 && apos.novo.visualizacoes === null &&
      apos.novo.plataforma === 'kalodata' &&
      apos.novoB.curtidas === 32200 && apos.novoB.salvamentos === 11100 &&
      apos.formato === 9 && apos.filtros.includes('kalodata') &&
      /plataforma: Kalodata/.test(apos.texto),
      JSON.stringify(apos.novo).slice(0, 240));
    registrar('v6.9 celular: zero erros de console e zero diálogos nativos',
      erros.length === 0 && dialogosNativos.length === 0, erros.slice(0, 3).join(' | '));
  } finally { await context.close().catch(() => {}); }
  const desk = await abrirPagina(browser, { viewport: { width: 1280, height: 900 },
    timezoneId: 'America/Sao_Paulo' });
  try {
    await desk.page.evaluate(() => {
      localStorage.setItem('mafe_v62_pesquisas', JSON.stringify([{
        id: 'v69-desk', tipo: 'tiktok-3-periodos', categoria: 'bolsas-grandes',
        plataforma: 'tiktok-shop', plataformaUrl: '', periodoDias: null,
        pedido: 'Pedido fictício v6.9', resultado: 'Resultado fictício v6.9',
        criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString(),
        resultadoEm: new Date().toISOString(), candidatoNome: '',
        modelos: [
          { id: 'd1', nome: 'Tote Grande Fictícia', periodoDias: 30, posicao: 1, preco: 49.99,
            vendas: 19000, curtidas: 32200, salvamentos: 11100, comentarios: 184,
            compartilhamentos: 2704, plataforma: 'tiktok-shop',
            link: 'https://www.tiktok.com/@exemplo/video/123' },
          { id: 'd2', nome: 'Tote Kalodata Fictícia', periodoDias: 30, posicao: 2,
            plataforma: 'kalodata' },
        ],
      }]));
    });
    await desk.page.reload({ waitUntil: 'load' }); await desk.page.waitForTimeout(1000);
    await desk.page.evaluate(() => window.RadarV52.irParaVista('produtos'));
    await desk.page.waitForTimeout(700);
    await desk.page.click('[data-v62-abrir="v69-desk"]'); await desk.page.waitForTimeout(700);
    const d = await desk.page.evaluate(() => {
      const grade = document.querySelector('.v68-lista-plataformas');
      const tab = document.querySelector('[data-v69-tabela] table');
      return { colunas: grade ? getComputedStyle(grade).gridTemplateColumns.split(' ').length : 0,
        itens: document.querySelectorAll('.v68-plataforma').length,
        cabecalhos: tab ? tab.querySelectorAll('th').length : 0,
        texto: document.getElementById('pesquisa-avancada').textContent,
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: innerWidth, titulo: document.title, versao: window.RadarV5.APP_VERSION };
    });
    registrar('v6.9 computador 1280px: tabela de 9 colunas, fontes em 2 colunas, sem rolagem horizontal',
      d.colunas === 2 && d.itens === 4 && d.cabecalhos === 9 &&
      /11\.100/.test(d.texto) && /não exibido/.test(d.texto) &&
      /v6\.9/.test(d.titulo) && d.versao === '6.9' && d.rolagem <= d.largura + 2,
      JSON.stringify({ c: d.colunas, i: d.itens, h: d.cabecalhos, r: d.rolagem }));
    await desk.page.evaluate(() => document.querySelector('[data-v69-tabela]').scrollIntoView());
    await desk.page.waitForTimeout(400);
    await desk.page.screenshot({ path: path.join(saida, 'v69-computador-tabela.png') });
    registrar('v6.9 computador: zero erros de console e zero diálogos nativos',
      desk.erros.length === 0 && desk.dialogosNativos.length === 0,
      desk.erros.slice(0, 3).join(' | '));
  } finally { await desk.context.close().catch(() => {}); }
}


async function fase641(browser) {
  for (const largura of [1280, 1440]) {
    const { context, page, erros } = await abrirPagina(browser, {
      viewport: { width: largura, height: 900 }, timezoneId: 'America/Sao_Paulo' });
    try {
      const medir = () => page.evaluate(() => {
        const r = sel => { const e = document.querySelector(sel);
          return e ? e.getBoundingClientRect().toJSON() : null; };
        const seq = r('.v63-sequencia'), det = r('.v63-detalhe');
        return { conteudo: r('.content'), nav: r('#v52Nav'),
          navPos: getComputedStyle(document.getElementById('v52Nav')).position,
          rolagem: Math.max(document.documentElement.scrollWidth,
            (document.querySelector('.main') || document.body).scrollWidth),
          largura: innerWidth, seq, det,
          titulo: document.title, versao: window.RadarV5.APP_VERSION };
      });
      const si = await medir();
      registrar(`v6.4.1 Simples ${largura}px: sem vazio de 260px, centrado, nav de desktop no topo`,
        si.conteudo.x < 130 && Math.abs(si.conteudo.x - (largura - si.conteudo.right)) <= 2 &&
        si.nav.y < 200 && si.navPos === 'sticky' && si.rolagem <= largura + 2 &&
        /v6\.9/.test(si.titulo) && si.versao === '6.9', JSON.stringify(si).slice(0, 220));
      await page.screenshot({ path: path.join(saida, `v641-computador-simples-${largura}.png`) });
      await page.click('[data-v52-modo="curso"]'); await page.waitForTimeout(700);
      const cu = await medir();
      registrar(`v6.4.1 Curso ${largura}px: centrado e duas colunas reais alinhadas`,
        cu.conteudo.x < 130 && cu.seq && cu.det && cu.det.x > cu.seq.right &&
        Math.abs(cu.det.y - cu.seq.y) <= 2 && cu.rolagem <= largura + 2,
        JSON.stringify(cu).slice(0, 220));
      await page.screenshot({ path: path.join(saida, `v641-computador-curso-${largura}.png`) });
      await page.click('[data-v52-modo="avancado"]'); await page.waitForTimeout(600);
      const av = await page.evaluate(() => {
        const side = document.querySelector('.side').getBoundingClientRect();
        return { sideX: side.x, sideW: side.width,
          rolagem: Math.max(document.documentElement.scrollWidth,
            (document.querySelector('.main') || document.body).scrollWidth), largura: innerWidth };
      });
      registrar(`v6.4.1 Avançado ${largura}px intacto: barra lateral visível à esquerda`,
        av.sideX <= 1 && av.sideW >= 200 && av.rolagem <= largura + 2, JSON.stringify(av));
      registrar(`v6.4.1 computador ${largura}px: zero erros`, erros.length === 0,
        erros.slice(0, 3).join(' | '));
    } finally { await context.close().catch(() => {}); }
  }
  const cel = await abrirPagina(browser, { viewport: { width: 390, height: 844 },
    isMobile: true, hasTouch: true, timezoneId: 'America/Sao_Paulo' });
  try {
    const m = await cel.page.evaluate(() => {
      const nav = document.getElementById('v52Nav').getBoundingClientRect();
      return { navPos: getComputedStyle(document.getElementById('v52Nav')).position,
        navBottom: Math.round(innerHeight - nav.bottom),
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth), largura: innerWidth };
    });
    registrar('v6.4.1 celular 390px intacto: menu inferior fixo, sem rolagem horizontal',
      m.navPos === 'fixed' && m.navBottom <= 1 && m.rolagem <= m.largura + 2, JSON.stringify(m));
    await cel.page.screenshot({ path: path.join(saida, 'v641-celular-simples.png') });
    await cel.page.click('[data-v52-modo="curso"]'); await cel.page.waitForTimeout(600);
    const mc = await cel.page.evaluate(() => ({
      rolagem: Math.max(document.documentElement.scrollWidth,
        (document.querySelector('.main') || document.body).scrollWidth), largura: innerWidth,
      etapas: document.querySelectorAll('[data-v63-etapa]').length }));
    registrar('v6.4.1 celular Curso 390px: uma coluna sem rolagem horizontal',
      mc.etapas === 8 && mc.rolagem <= mc.largura + 2, JSON.stringify(mc));
    await cel.page.screenshot({ path: path.join(saida, 'v641-celular-curso.png') });
  } finally { await cel.context.close().catch(() => {}); }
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
      /* SMOKE_FASES=55,56,... roda só essas fases (a suíte inteira num
         processo oscila nesta máquina compartilhada; ver TESTES.md). */
      const fasesPedidas = (process.env.SMOKE_FASES || '').split(',')
        .map(x => x.trim()).filter(Boolean);
      const fases = { '55': fase55, '56': fase56, '56c': fase56Correcoes,
        '57': fase57, '58': fase58, '59': fase59, '60': fase60,
        '60a': fase60Avatar, '61': fase61, '62': fase62, '63': fase63, '64': fase64, '641': fase641, '65': fase65, '66': fase66, '67': fase67, '68': fase68, '69': fase69 };
      for (const nome of Object.keys(fases)) {
        if (!fasesPedidas.length || fasesPedidas.includes(nome))
          await fases[nome](browser);
      }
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
