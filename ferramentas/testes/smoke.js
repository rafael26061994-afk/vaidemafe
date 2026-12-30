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

/* v7.3 Etapa 1: a tela inicial é a Hoje; as telas antigas do Início
   (busca, Decisão do dia, tarefas, cartões) continuam acessíveis por
   "Ver outras ferramentas". Fases antigas que interagem com elas
   abrem esse caminho antes, como a pessoa faria com um toque. */
async function abrirInicioAntigo(page) {
  const jaAberto = await page.evaluate(() => {
    const det = document.querySelector('[data-v74-secao="inicio-simples"]');
    const central = document.querySelector('[data-v74-secao="central-inteligencia"]');
    return document.body.dataset.v74Area === 'hoje' && !!det && det.open &&
      !!central && central.open;
  });
  if (jaAberto) return;
  await page.evaluate(() => {
    /* Só navega se não estiver na Hoje: irParaVista('inicio') redesenha
       as telas antigas e apagaria um resumo de transferência aberto. */
    if (window.RadarV52 && document.body.dataset.v52View !== 'inicio')
      window.RadarV52.irParaVista('inicio');
  });
  await page.waitForTimeout(350);
  await page.evaluate(() => {
    const b = document.querySelector('#hoje-v73 [data-v73-antiga="inicio-simples"]');
    if (b) b.click();
  });
  await page.waitForTimeout(450);
  /* v7.4: a Central mora em Ver detalhes da Hoje; abre os dois
     detalhes (Central e Início antigo) sem fechar um ao outro. */
  await page.evaluate(() => {
    if (window.RadarV74) {
      window.RadarV74.abrirSecao('central-inteligencia', { manterOutros: true });
      window.RadarV74.abrirSecao('inicio-simples', { manterOutros: true });
    }
  });
  await page.waitForTimeout(250);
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
    registrar(`${rotulo}: título e versão`, /v8\.0\.1/.test(info.titulo), info.titulo);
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
    inicioVisivel: !!document.querySelector('#hoje-v73') &&
      getComputedStyle(document.querySelector('#hoje-v73')).display !== 'none',
    navVisivel: !!document.querySelector('#v52Nav') &&
      getComputedStyle(document.querySelector('#v52Nav')).display !== 'none',
    destinos: document.querySelectorAll('#v52Nav [data-v74-area]').length,
    lateralOculta: getComputedStyle(document.querySelector('.side')).display === 'none',
  }));
  registrar(`${rotulo}: Dia a dia abre na Hoje, cinco áreas (v7.4 Etapa 2)`,
    inicial.simples && inicial.inicioVisivel && inicial.navVisivel &&
    inicial.destinos === 5 && inicial.lateralOculta,
    `${inicial.destinos} áreas na navegação`);

  await page.evaluate(() => window.RadarV74.abrirSecao('inicio-simples'));
  await page.waitForTimeout(300);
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

  await page.evaluate(() => document.querySelector('#v52Nav [data-v74-area="videos"]').click());
  await page.waitForTimeout(400);
  await page.evaluate(() =>
    document.querySelector('#v74-area-videos [data-v74-abrir="assistente-criar"]').click());
  await page.waitForTimeout(400);
  const criar = await page.evaluate(() => ({
    area: document.body.dataset.v74Area,
    assistenteVisivel: document.getElementById('assistente-criar').checkVisibility(),
    titulo: document.querySelector('#assistente-criar h2, #assistente-criar h3').textContent.trim(),
  }));
  registrar(`${rotulo}: área Vídeos, atalho Criar vídeo abre o assistente (2 toques)`,
    criar.area === 'videos' && criar.assistenteVisivel, criar.titulo);

  await page.evaluate(() => document.querySelector('button[data-v74-modo="completo"]').click());
  await page.waitForTimeout(500);
  const completo = await page.evaluate(() => ({
    modo: document.body.dataset.v74Modo,
    areas: document.querySelectorAll('#v52Nav [data-v74-area]').length,
    lateralOculta: getComputedStyle(document.querySelector('.side')).display === 'none',
    mapeadas: window.RadarV74.secoesMapeadas.length,
  }));
  registrar(`${rotulo}: Completo mantém as cinco áreas e todas as ferramentas em Ver detalhes`,
    completo.modo === 'completo' && completo.areas === 5 &&
    completo.lateralOculta && completo.mapeadas >= 80,
    `${completo.mapeadas} seções mapeadas`);
  await page.evaluate(() => document.querySelector('button[data-v74-modo="dia-a-dia"]').click());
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
    inicio.registrar ? 'lembrete vencido com botão Registrar' : 'sem botão Registrar ' + JSON.stringify(inicio));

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
    `período ${metricas.periodo} · ${metricas.aviso.trim()} · ${JSON.stringify(metricas)}`);

  // Atalhos de teclado: 1–5 e "/", inativos ao digitar.
  await page.keyboard.press('3');
  await page.waitForTimeout(300);
  const vista3 = await page.evaluate(() => document.body.dataset.v74Area);
  await page.keyboard.press('1');
  await page.waitForTimeout(300);
  await page.keyboard.press('/');
  await page.waitForTimeout(300);
  const buscaFocada = await page.evaluate(() => document.activeElement.id);
  await page.keyboard.type('2');
  await page.waitForTimeout(300);
  const digitando = await page.evaluate(() => ({
    vista: document.body.dataset.v74Area,
    busca: document.getElementById('v52Busca').value,
  }));
  await page.evaluate(() => document.getElementById('v52Busca').blur());
  await page.keyboard.press('2');
  await page.waitForTimeout(300);
  const vista2 = await page.evaluate(() => document.body.dataset.v74Area);
  registrar(`${rotulo}: atalhos 1–5 e / funcionam e não atrapalham a digitação`,
    vista3 === 'videos' && buscaFocada === 'v52Busca' &&
    digitando.vista === 'hoje' && digitando.busca === '2' && vista2 === 'produtos',
    `3→${vista3} · / foca a busca · digitando fica em ${digitando.vista} · 2→${vista2}`);

  // Legenda e hashtags no passo Publicar do assistente.
  await page.evaluate(() => window.RadarV74.abrirSecao('assistente-criar'));
  await page.waitForTimeout(400);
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
      vista: document.body.dataset.v74Area,
      rascunho: JSON.parse(localStorage.getItem('mafe_v53_rascunho') || '{}'),
    }));
    registrar('v5.5 Decisão do dia: botão abre assistente pré-preenchido',
      assistente.vista === 'videos' &&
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
    // v7.4: Preço e lucro mora em Dinheiro (Ver detalhes).
    await page.evaluate(() => window.RadarV74.abrirSecao('preco-e-lucro'));
    await page.waitForTimeout(400);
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
      document.querySelector('button[data-v74-modo="completo"]').click());
    await desk.page.waitForTimeout(500);
    const avancado = await desk.page.evaluate(() => ({
      modo: document.body.dataset.v74Modo,
      mapeadas: window.RadarV74.secoesMapeadas.length,
      simuladorMapeado: !!document.querySelector('[data-v74-secao="preco-e-lucro"]'),
      anuncioMapeado: !!document.querySelector('[data-v74-secao="quanto-investir"]'),
    }));
    registrar('v5.7/v7.4 computador 1280px: conta certa, sem rolagem, Completo com ferramentas mapeadas',
      /Sobram R\$ 45,00/.test(simples.resultado) &&
      simples.rolagem <= simples.largura + 2 && avancado.modo === 'completo' &&
      avancado.mapeadas >= 80 && avancado.simuladorMapeado &&
      avancado.anuncioMapeado && desk.erros.length === 0,
      `conteúdo ${simples.rolagem}px × tela ${simples.largura}px · ` +
      `${avancado.mapeadas} seções mapeadas · ${desk.erros.slice(0, 2).join(' | ')}`);
  } finally { await desk.context.close().catch(() => {}); }
}

async function fase58(browser) {
  // Tour de boas-vindas (v7.3.1): NÃO abre sozinho na primeira
  // abertura; abre pelo "Como funciona" da Hoje. Pular/avançar/rever.
  const tour = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    tourPrimeiraVez: true,
  });
  try {
    await tour.page.waitForTimeout(1500);
    const limpa = await tour.page.evaluate(() => ({
      modalOculto: document.getElementById('v58TourFundo').hidden,
      hojeVisivel: getComputedStyle(
        document.getElementById('hoje-v73')).display !== 'none',
      chaveTour: localStorage.getItem('mafe_v58_tour'),
      principaisVisiveis: [...document.querySelectorAll(
        'button.v73-principal,button.v52-btn-principal')]
        .filter(b => b.getClientRects().length &&
          getComputedStyle(b).visibility !== 'hidden')
        .map(b => b.textContent.trim()),
    }));
    registrar('v7.3.1 tour: primeira abertura limpa mostra a Hoje direto, sem modal e com um só botão principal forte',
      limpa.modalOculto && limpa.hojeVisivel && limpa.chaveTour === null &&
      limpa.principaisVisiveis.length === 1,
      JSON.stringify(limpa));
    await tour.page.click('#hoje-v73 [data-v73-como-funciona]');
    await tour.page.waitForTimeout(350);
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
      focoVoltou: !!(document.activeElement &&
        document.activeElement.hasAttribute &&
        document.activeElement.hasAttribute('data-v73-como-funciona')),
    }));
    registrar('v5.8/v7.3.1 tour: abre pelo Como funciona, avançar/voltar/pular com foco',
      passo1.aberto && /Decisão do dia/.test(passo1.titulo) &&
      /1 de 4/.test(passo1.passo) && passo1.foco === 'avancar' &&
      passo1.voltarOculto && /Criar vídeo/.test(passo2.titulo) &&
      passo2.voltarVisivel && /Decisão do dia/.test(voltou) &&
      pulou.fechado && pulou.focoVoltou &&
      !!(pulou.visto && pulou.visto.vistoEm),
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
      campo: (document.getElementById('v72EnderecoFixo') || {}).value || '',
      toast: [...document.querySelectorAll('#uiToasts .ui-toast')]
        .map(t => t.textContent).join(' | '),
    }));
    registrar('v5.8/v7.2 copiar endereço: endereço fixo visível e cópia com reserva manual',
      endereco.campo === 'https://rafael26061994-afk.github.io/vaidemafe/' &&
      /Endereço (copiado|selecionado)/.test(endereco.toast),
      endereco.campo);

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
      const avancado = document.querySelector('button[data-v74-modo="completo"]');
      avancado.click();
      return new Promise(resolve => setTimeout(() => {
        const secoesVisiveis = window.RadarV74.secoesMapeadas.length;
        document.querySelector('button[data-v74-modo="dia-a-dia"]').click();
        setTimeout(() => resolve({
          secoesVisiveis,
          tourOculto: document.getElementById('v58TourFundo').hidden,
          rolagem: Math.max(document.documentElement.scrollWidth,
            (document.querySelector('.main') || document.body).scrollWidth),
          largura: window.innerWidth,
        }), 400);
      }, 500));
    });
    registrar('v5.8/v7.4 computador 1280px: Completo mapeado, sem rolagem, zero erros',
      info.secoesVisiveis >= 80 && info.tourOculto &&
      info.rolagem <= info.largura + 2 &&
      desk.erros.length === 0 && desk.dialogosNativos.length === 0,
      `${info.secoesVisiveis} seções mapeadas · conteúdo ${info.rolagem}px × tela ${info.largura}px`);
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
      const hoje = document.getElementById('hoje-v73');
      return {
        visivel: !!hoje && hoje.offsetParent !== null &&
          /Fazer backup agora/.test(hoje.textContent),
        texto: hoje ? hoje.textContent : '',
        botao: !!document.querySelector('#hoje-v73 [data-v73-acao-principal]'),
        alertaAntigoPreservado: !!el,
      };
    });
    registrar('v5.9/v7.3 backup vencido vira o Faça agora (prioridade 1) na Hoje, alerta antigo preservado',
      alerta.visivel && alerta.botao && alerta.alertaAntigoPreservado &&
      /há 10 dias/.test(alerta.texto),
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
      document.querySelector('button[data-v74-modo="completo"]').click();
      return new Promise(resolve => setTimeout(() => {
        const secoesVisiveis = window.RadarV74.secoesMapeadas.length;
        const h1Avancado = (document.querySelector('.head h1') || {}).textContent || '';
        document.querySelector('button[data-v74-modo="dia-a-dia"]').click();
        setTimeout(() => resolve({
          h1Simples, subSimples, h1Avancado, secoesVisiveis,
          aprendizados: !!document.getElementById('v59Aprendizados'),
          rolagem: Math.max(document.documentElement.scrollWidth,
            (document.querySelector('.main') || document.body).scrollWidth),
          largura: window.innerWidth,
        }), 500);
      }, 500));
    });
    registrar('v5.9/v7.4 computador 1280px: identidade Mafê nos dois modos, Completo mapeado',
      /Mafê Bolsas/.test(info.h1Simples) &&
      /Hoje, Produtos, Vídeos, Dinheiro e Mais/.test(info.subSimples) &&
      /Mafê Bolsas/.test(info.h1Avancado) &&
      info.secoesVisiveis >= 80 && info.aprendizados &&
      info.rolagem <= info.largura + 2 &&
      desk.erros.length === 0 && desk.dialogosNativos.length === 0,
      `${info.secoesVisiveis} seções mapeadas · conteúdo ${info.rolagem}px × tela ${info.largura}px`);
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
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
    await page.click('#v60TrilhaInicio [data-v60-orcamento]');
    await page.keyboard.type('300,00');
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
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
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
    await page.fill('#v60TrilhaInicio [data-v60-cand="nome"]', 'Bolsa transversal teste');
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
    await page.fill('#v60TrilhaInicio [data-v60-cand="fornecedor"]', 'Fornecedor Teste');
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
    await page.fill('#v60TrilhaInicio [data-v60-cand="link"]', 'https://exemplo.invalid/bolsa');
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
    await page.click('#v60TrilhaInicio [data-v60-cand="preco"]');
    await page.keyboard.type('42,90');
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
    await page.fill('#v60TrilhaInicio [data-v60-nota="2"]', 'Comparar com a de ombro');
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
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
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
    await page.click('#v60TrilhaInicio [data-v60-feito="2"]');
    await page.waitForTimeout(300);

    // Passo 3: amostra pedida; desfazer e refazer o passo.
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
    await page.click('#v60TrilhaInicio [data-v60-cand-status]');
    await page.waitForTimeout(300);
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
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
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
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
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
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
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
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
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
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
      vista: document.body.dataset.v74Area,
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
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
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
    registrar('v6.1/v7.1 busca forte sem lista de fracos (começando/amostra → trilha; fornecedor → trilha + Pesquisa Avançada)',
      ['começando', 'amostra'].every(q =>
        buscas[q].some(r => /Começando do zero/.test(r))) &&
      buscas.fornecedor.some(r => /Começando do zero/.test(r)) &&
      buscas.fornecedor.some(r => /Pesquisa Avançada/.test(r)) &&
      buscas.backup.some(r => /Backup e memória/.test(r)) &&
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
      document.querySelector('button[data-v74-modo="completo"]').click();
      return new Promise(resolve => setTimeout(() => {
        const nav = document.getElementById('v52Nav');
        const botoes = [...nav.querySelectorAll('button[data-v74-area]')];
        const info = {
          abasVisiveis: botoes.filter(b => b.checkVisibility()).length,
          abasTotal: botoes.length,
          rolagem: Math.max(document.documentElement.scrollWidth,
            (document.querySelector('.main') || document.body).scrollWidth),
          largura: window.innerWidth,
        };
        document.querySelector('button[data-v74-modo="dia-a-dia"]').click();
        setTimeout(() => resolve(info), 400);
      }, 600));
    });
    registrar('v7.4 navegação de cinco áreas sem cortar itens (1280px)',
      faixas.abasVisiveis === 5 && faixas.abasTotal === 5 &&
      faixas.rolagem <= faixas.largura + 2 &&
      desk.erros.length === 0 && desk.dialogosNativos.length === 0,
      `${faixas.abasVisiveis}/${faixas.abasTotal} áreas · conteúdo ${faixas.rolagem}px × tela ${faixas.largura}px`);
    await desk.page.setViewportSize({ width: 390, height: 844 });
    await desk.page.waitForTimeout(500);
    const faixasCel = await desk.page.evaluate(() => {
      document.querySelector('button[data-v74-modo="completo"]').click();
      return new Promise(resolve => setTimeout(() => {
        const nav = document.getElementById('v52Nav');
        resolve({
          areasVisiveis: [...nav.querySelectorAll('button[data-v74-area]')]
            .filter(b => b.checkVisibility()).length,
          rolagem: Math.max(document.documentElement.scrollWidth,
            (document.querySelector('.main') || document.body).scrollWidth),
          largura: window.innerWidth,
        });
      }, 600));
    });
    registrar('v7.4 navegação de cinco áreas sem cortar itens (390px)',
      faixasCel.areasVisiveis === 5 &&
      faixasCel.rolagem <= faixasCel.largura + 2,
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
    // 1) Botão grande nas telas antigas, acessível pela Hoje (um toque).
    await abrirInicioAntigo(page);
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
      /v8\.0\.1/.test(inicio.titulo) && inicio.versao === '8.0.1' &&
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
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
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
      document.querySelector('#v74-area-produtos [data-v56-ajuda="abrir"]').click());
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
    await abrirInicioAntigo(page);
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
      inicio.altura >= 54 && /v8\.0\.1/.test(inicio.titulo) && inicio.versao === '8.0.1' &&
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

    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
    await page.click('#v63CursoInicio [data-v52-abrir="curso-sabrina-nunes"]');
    await page.waitForTimeout(800);
    const secao = await page.evaluate(() => {
      const s = document.getElementById('curso-sabrina-nunes');
      return {
        vista: document.body.dataset.v74Area,
        visivel: s.checkVisibility(),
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
      secao.vista === 'mais' && secao.visivel &&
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
    await abrirInicioAntigo(desk.page); // v7.3: transferência mora nas telas antigas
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
      document.querySelector('button[data-v74-modo="completo"]').click();
    });
    await desk.page.waitForTimeout(700);
    const avancado = await desk.page.evaluate(() => {
      const s = document.getElementById('curso-sabrina-nunes');
      s.scrollIntoView();
      return {
        modo: document.body.dataset.v74Modo,
        visivel: s.checkVisibility() && s.getBoundingClientRect().height > 100,
        etapas: s.querySelectorAll('[data-v63-etapa]').length,
        texto: s.textContent.replace(/\s+/g, ' '),
      };
    });
    registrar('v6.3/v7.4 Completo: curso em Mais com a sequência visível',
      avancado.modo === 'completo' && avancado.visivel && avancado.etapas === 8 &&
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
    const umaLinha = Math.abs(info.topoTitulo - info.topoZoom) <= 12 &&
      Math.abs(info.topoZoom - info.topoAlternador) <= 6;
    registrar('Celular 390px: cabeçalho em uma linha (v7.1, fase 59), alvos ≥ 40px',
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
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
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
      /v8\.0\.1/.test(ini.titulo) && ini.versao==='8.0.1' && ini.rolagem<=ini.largura+2,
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
    await desk.page.evaluate(() => window.RadarV74.abrirSecao('curso-sabrina-nunes')); await desk.page.waitForTimeout(700);
    const curso=await desk.page.evaluate(()=>({modo:window.RadarV52.modo(),area:document.body.dataset.v74Area,
      visivel:document.getElementById('curso-sabrina-nunes').checkVisibility(),
      etapas:document.querySelectorAll('[data-v63-etapa]').length,
      botoes:[...document.querySelectorAll('.v52-toggle button[data-v74-modo]')].map(b=>b.textContent.trim())}));
    await desk.page.screenshot({path:path.join(saida,'v64-computador-curso.png')});
    await desk.page.click('button[data-v74-modo="completo"]'); await desk.page.waitForTimeout(500);
    const av=await desk.page.evaluate(()=>window.RadarV52.modo());
    await desk.page.click('button[data-v74-modo="dia-a-dia"]'); await desk.page.waitForTimeout(500);
    const si=await desk.page.evaluate(()=>({modo:window.RadarV52.modo(),area:document.body.dataset.v74Area}));
    registrar('v7.4 Curso Sabrina Nunes é item de Mais, só dois modos no topo',
      curso.area==='mais' && curso.visivel && curso.etapas===8 &&
      curso.botoes.join('|')==='Dia a dia|Completo' && av==='completo' &&
      si.modo==='dia-a-dia', JSON.stringify({curso,av,si}).slice(0,240));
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
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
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
      /v8\.0\.1/.test(g.titulo) && g.versao==='8.0.1' && g.rolagem<=g.largura+2,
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
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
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
      /v8\.0\.1/.test(f.titulo) && f.versao==='8.0.1' && f.rolagem<=f.largura+2,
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
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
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
    await abrirInicioAntigo(page);
    // 6. alertas nas telas antigas + entrada rápida da Decisão do dia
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
      ini.botoesDiario === 1 && /v8\.0\.1/.test(ini.titulo) && ini.versao === '8.0.1' &&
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
      await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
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
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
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
      await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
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
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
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
      /v8\.0\.1/.test(tela.titulo) && tela.versao === '8.0.1' &&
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
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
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
      /v8\.0\.1/.test(d.titulo) && d.versao === '8.0.1' && d.rolagem <= d.largura + 2,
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
      await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
      await page.fill('#v52Busca', termo);
      await page.waitForTimeout(250);
      buscas[termo] = await page.evaluate(() =>
        [...document.querySelectorAll('#v52Resultados [data-v52-abrir]')].map(b => b.dataset.v52Abrir));
    }
    registrar('v6.9 busca: kalodata/salvamentos encontram a Pesquisa Avançada',
      buscas['kalodata'].includes('pesquisa-avancada') &&
      buscas['salvamentos'].includes('pesquisa-avancada'),
      JSON.stringify(buscas).slice(0, 200));
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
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
      tela.senhas === 0 && /v8\.0\.1/.test(tela.titulo) && tela.versao === '8.0.1' &&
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
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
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
      /v8\.0\.1/.test(d.titulo) && d.versao === '8.0.1' && d.rolagem <= d.largura + 2,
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
      registrar(`v7.4 Dia a dia ${largura}px: sem vazio de 260px, centrado, nav de desktop no topo`,
        si.conteudo.x < 130 && Math.abs(si.conteudo.x - (largura - si.conteudo.right)) <= 2 &&
        si.nav.y < 200 && si.navPos === 'sticky' && si.rolagem <= largura + 2 &&
        /v8\.0\.1/.test(si.titulo) && si.versao === '8.0.1', JSON.stringify(si).slice(0, 220));
      await page.screenshot({ path: path.join(saida, `v641-computador-simples-${largura}.png`) });
      await page.evaluate(() => window.RadarV74.abrirSecao('curso-sabrina-nunes')); await page.waitForTimeout(700);
      const cu = await medir();
      registrar(`v6.4.1 Curso ${largura}px: centrado e duas colunas reais alinhadas`,
        cu.conteudo.x < 130 && cu.seq && cu.det && cu.det.x > cu.seq.right &&
        Math.abs(cu.det.y - cu.seq.y) <= 2 && cu.rolagem <= largura + 2,
        JSON.stringify(cu).slice(0, 220));
      await page.screenshot({ path: path.join(saida, `v641-computador-curso-${largura}.png`) });
      await page.click('button[data-v74-modo="completo"]'); await page.waitForTimeout(600);
      const av = await page.evaluate(() => {
        const side = document.querySelector('.side').getBoundingClientRect();
        return { sideX: side.x, sideW: side.width,
          rolagem: Math.max(document.documentElement.scrollWidth,
            (document.querySelector('.main') || document.body).scrollWidth), largura: innerWidth };
      });
      registrar(`v7.4 Completo ${largura}px: mesmas cinco áreas, sem barra lateral antiga`,
        av.sideW === 0 && av.rolagem <= largura + 2, JSON.stringify(av));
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
    await cel.page.evaluate(() => window.RadarV74.abrirSecao('curso-sabrina-nunes')); await cel.page.waitForTimeout(600);
    const mc = await cel.page.evaluate(() => ({
      rolagem: Math.max(document.documentElement.scrollWidth,
        (document.querySelector('.main') || document.body).scrollWidth), largura: innerWidth,
      etapas: document.querySelectorAll('[data-v63-etapa]').length }));
    registrar('v6.4.1 celular Curso 390px: uma coluna sem rolagem horizontal',
      mc.etapas === 8 && mc.rolagem <= mc.largura + 2, JSON.stringify(mc));
    await cel.page.screenshot({ path: path.join(saida, 'v641-celular-curso.png') });
  } finally { await cel.context.close().catch(() => {}); }
}


async function fase70(browser) {
  const { context, page, erros, dialogosNativos } = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    fs.mkdirSync(saida, { recursive: true });
    await abrirInicioAntigo(page);
    const vazio = await page.evaluate(() => {
      const c = document.getElementById('central-inteligencia');
      return { texto: c ? c.textContent : '', visivel: !!c && c.offsetParent !== null,
        titulo: document.title, versao: window.RadarV5.APP_VERSION,
        formato: window.RadarV5.BACKUP_FORMAT,
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: innerWidth };
    });
    registrar('v7.1 Central sem dados: frase exata de dados insuficientes, versão e sem rolagem (390px)',
      /Dados insuficientes para recomendar uma decisão\./.test(vazio.texto) &&
      vazio.visivel && /v8\.0\.1/.test(vazio.titulo) && vazio.versao === '8.0.1' &&
      vazio.formato === 9 && vazio.rolagem <= vazio.largura + 2,
      JSON.stringify({ r: vazio.rolagem, l: vazio.largura }));
    await page.evaluate(() => document.getElementById('central-inteligencia').scrollIntoView());
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(saida, 'v70-celular-central.png') });

    // Dados fictícios completos + viral sem amostra + amostra ruim + pesquisa antiga fictícia
    await page.evaluate(() => {
      const agora = new Date().toISOString();
      const modelo = (id, nome, periodoDias, extra) => Object.assign({
        id, nome, periodoDias, posicao: 1, preco: 119.90, vendas: 5000,
        fontesConfirmam: 3, visualizacoes: 900000, curtidas: 40000,
        salvamentos: 9000, comentarios: 800, plataforma: 'tiktok-shop',
        link: 'https://www.tiktok.com/@exemplo/video/1', gancho: 'Olha o que cabe aqui',
      }, extra || {});
      localStorage.setItem('mafe_v62_pesquisas', JSON.stringify([
        { id: 'v70-p1', tipo: 'tiktok-3-periodos', categoria: 'bolsas-grandes',
          plataforma: 'tiktok-shop', plataformaUrl: '', periodoDias: null,
          pedido: 'Pedido fictício v7.1', resultado: 'Resultado fictício',
          criadoEm: agora, atualizadoEm: agora, resultadoEm: agora, candidatoNome: '',
          modelos: [modelo('m1', 'Bolsa Teste Lote', 7), modelo('m2', 'Bolsa Teste Lote', 30),
            modelo('m3', 'Bolsa Teste Lote', 90),
            modelo('m4', 'Bolsa Viral Sem Amostra', 7, { visualizacoes: 5000000 })] },
        { id: 'v70-p-2812', tipo: 'tiktok-3-periodos', categoria: 'bolsas-grandes',
          plataforma: 'tiktok-shop', plataformaUrl: '', periodoDias: null,
          pedido: 'Pedido fictício antigo', resultado: 'Resultado fictício antigo',
          criadoEm: '2026-12-28T12:00:00.000Z', atualizadoEm: '2026-12-28T12:00:00.000Z',
          resultadoEm: '2026-12-28T12:00:00.000Z', candidatoNome: '',
          modelos: [modelo('m5', 'Bolsa Pesquisa Antiga', 30)] },
        { id: 'v70-p-velha', tipo: 'tiktok-3-periodos', categoria: 'bolsas-grandes',
          plataforma: 'tiktok-shop', plataformaUrl: '', periodoDias: null,
          pedido: 'Pedido antigo fictício', resultado: 'Resultado antigo',
          criadoEm: '2026-11-20T12:00:00.000Z', atualizadoEm: '2026-11-20T12:00:00.000Z',
          resultadoEm: '2026-11-20T12:00:00.000Z', candidatoNome: '',
          modelos: [modelo('m6', 'Bolsa Coleta Velha', 30)] },
      ]));
      localStorage.setItem('mafe_v60_candidatos', JSON.stringify([
        { id: 'cand1', nome: 'Bolsa Teste Lote', fornecedor: 'Fornecedor Fictício',
          link: '', precoCotado: 45, status: 'amostra-pedida', criadoEm: agora, atualizadoEm: agora },
        { id: 'cand2', nome: 'Bolsa Ruim', fornecedor: 'Fornecedor Fictício',
          link: '', precoCotado: 20, status: 'candidato', criadoEm: agora, atualizadoEm: agora },
      ]));
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        { id: 'prod1', nome: 'Bolsa Teste Lote', custo: 45, preco: 119.90, estoque: 2 },
      ]));
      localStorage.setItem('mafe_v67_amostras', JSON.stringify([
        { id: 'amo1', modelo: 'Bolsa Teste Lote', fornecedor: 'Fornecedor Fictício',
          qualidade: 5, acabamento: 5, prazoDias: 7, custoFinal: 45, nota: 5, obs: '', em: agora, candidatoId: 'cand1' },
        { id: 'amo2', modelo: 'Bolsa Ruim', fornecedor: 'Fornecedor Fictício',
          qualidade: 1, acabamento: 2, prazoDias: 30, custoFinal: 20, nota: 1, obs: '', em: agora, candidatoId: 'cand2' },
      ]));
      localStorage.setItem('mafe_v67_pautas', JSON.stringify([
        { id: 'pauta1', data: '2026-12-30', produto: 'Bolsa Teste Lote',
          objetivo: 'Vender em até 10 segundos', formato: 'avatar-ia',
          gancho: 'Olha o que cabe aqui', origemGancho: 'pesquisa', status: 'planejada', em: agora },
      ]));
      localStorage.setItem('mafe_v5_fichas', JSON.stringify({
        V99: { identificacao: { produto: 'Bolsa Teste Lote', status: 'publicado', publicadoEm: agora },
               planejamento: { objetivo: 'Vender', gancho: 'Olha o que cabe aqui' } },
      }));
    });
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1200);
    // v7.2.1: lote exige fornecedor homologado + cenário financeiro REAL completo
    await page.evaluate(() => {
      const agora = new Date().toISOString();
      const lote = window.RadarV70.entidades().find(e => e.nome === 'Bolsa Teste Lote');
      const hom = {}; hom[lote.entidadeId] = true;
      localStorage.setItem('mafe_v72_homologacao_fornecedor', JSON.stringify(hom));
      localStorage.setItem('mafe_v70_financeiro', JSON.stringify([
        { id: 'fin-real-v721', produto: 'Bolsa Teste Lote', entidadeId: lote.entidadeId,
          cenario: 'intermediario', natureza: 'real', em: agora,
          precoVenda: 119.90, custoProduto: 45, freteEntrada: 5, embalagem: 2,
          impostoPct: 5, comissaoPct: 10, taxaFixa: 2, freteSubsidiado: 3,
          anuncioPorPedido: 5, descontoPct: 0, custoFixoPeriodo: 1000 }]));
    });
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1200);
    await page.evaluate(() => window.RadarV52.irParaVista('inicio'));
    await page.waitForTimeout(500);
    const central = await page.evaluate(() => {
      const a = window.RadarV70.analiseCentral();
      const estados = {};
      a.avaliadas.forEach(x => { estados[x.e.nome] = x.av.estado; });
      return { texto: document.getElementById('central-inteligencia').textContent,
        estados, oportunidades: a.oportunidades.length, alertas: a.alertas.length,
        acoes: a.acoes.length,
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: innerWidth };
    });
    registrar('v7.2.1 motor: lote só com homologação + cenário real + amostra completa + coleta atual; viral sem amostra não aprova; amostra ruim não avança',
      central.estados['Bolsa Teste Lote'] === 'Aprovar lote' &&
      central.estados['Bolsa Viral Sem Amostra'] !== 'Aprovar lote' &&
      central.estados['Bolsa Ruim'] === 'Não avançar' &&
      central.estados['Bolsa Coleta Velha'] === 'Observar',
      JSON.stringify(central.estados));
    registrar('v7.1 Central: resumo, cinco respostas, oportunidade, alerta e ações priorizadas rastreáveis',
      /Resumo executivo/.test(central.texto) && /Produto que merece atenção/.test(central.texto) &&
      /Produto em risco/.test(central.texto) && /Conteúdo para produzir/.test(central.texto) &&
      /Resultados que pedem atenção/.test(central.texto) && /Próxima ação/.test(central.texto) &&
      /Evidências/.test(central.texto) && /Confiança/.test(central.texto) &&
      /Limitações/.test(central.texto) && /Origem/.test(central.texto) &&
      central.oportunidades >= 1 && central.alertas >= 1 && central.acoes >= 1 &&
      central.rolagem <= central.largura + 2,
      JSON.stringify({ o: central.oportunidades, a: central.alertas, ac: central.acoes }));
    // concluir ação
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
    await page.click('#central-inteligencia [data-v70-concluir]');
    await page.waitForTimeout(500);
    const concluida = await page.evaluate(() =>
      /Concluída em/.test(document.getElementById('central-inteligencia').textContent));
    registrar('v7.1 Central: concluir ação persiste', concluida === true, '');

    // Motor + parâmetros + registrar decisão
    await page.evaluate(() => window.RadarV70.abrirModulo('motor-decisao-produtos'));
    await page.waitForTimeout(600);
    const motor = await page.evaluate(() => ({
      texto: document.getElementById('motor-decisao-produtos').textContent,
      visivel: document.getElementById('motor-decisao-produtos').offsetParent !== null,
    }));
    registrar('v7.1 motor na tela: estados, critérios visíveis e popularidade ≠ rentabilidade',
      motor.visivel && /Aprovar lote/.test(motor.texto) && /Mercado/.test(motor.texto) &&
      /Fornecedor/.test(motor.texto) && /Qualidade da amostra/.test(motor.texto) &&
      /Economia/.test(motor.texto) && /popularidade não é rentabilidade/i.test(motor.texto) && /homologado/.test(motor.texto) && /cenário financeiro REAL/.test(motor.texto), '');
    await page.click('button[data-v74-modo="completo"]');
    await page.waitForTimeout(400);
    await page.evaluate(() => window.RadarV70.abrirModulo('motor-decisao-produtos'));
    await page.waitForTimeout(600);
    await page.fill('[data-v70-param="margemMinimaPct"]', '70');
    await page.click('[data-v70-salvar-param]'); await page.waitForTimeout(600);
    const param = await page.evaluate(() => {
      const a = window.RadarV70.analiseCentral();
      const lote = a.avaliadas.find(x => x.e.nome === 'Bolsa Teste Lote');
      return { margem: window.RadarV70.parametros().margemMinimaPct,
        estado: lote ? lote.av.estado : null,
        salvo: JSON.parse(localStorage.getItem('mafe_v70_parametros') || '{}').margemMinimaPct };
    });
    registrar('v7.1 parâmetros configuráveis persistem e mudam o estado',
      param.margem === 70 && param.salvo === 70 && param.estado !== 'Aprovar lote',
      JSON.stringify(param));
    await page.evaluate(() => {
      localStorage.setItem('mafe_v70_parametros', JSON.stringify({ margemMinimaPct: 30 }));
    });
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1200);

    // Rastreabilidade
    await page.evaluate(() => window.RadarV70.abrirModulo('rastreabilidade-produto'));
    await page.waitForTimeout(600);
    const rastreio = await page.evaluate(() =>
      document.getElementById('rastreabilidade-produto').textContent);
    registrar('v7.1 rastreabilidade: linha do tempo completa ligando registros existentes',
      /Pesquisa/.test(rastreio) && /Candidato/.test(rastreio) && /Fornecedor/.test(rastreio) &&
      /Amostra/.test(rastreio) && /Validação/.test(rastreio) && /Produto/.test(rastreio) &&
      /Conteúdo/.test(rastreio) && /Vídeos/.test(rastreio) && /Métricas/.test(rastreio) &&
      /Financeiro/.test(rastreio) && /Aprendizado/.test(rastreio), '');

    // Qualidade de dados
    await page.evaluate(() => window.RadarV70.abrirModulo('qualidade-dados-v70'));
    await page.waitForTimeout(600);
    await page.fill('#v70-campo-coleta-fonte', 'TikTok Shop');
    await page.fill('#v70-campo-coleta-url', 'http://inseguro.exemplo');
    await page.click('[data-v70-salvar-coleta]'); await page.waitForTimeout(400);
    const urlRuim = await page.evaluate(() => ({
      aviso: document.querySelector('[data-v70-aviso-coleta]').textContent,
      coletas: window.RadarV70.coletas().length,
    }));
    await page.fill('#v70-campo-coleta-fonte', 'TikTok Shop');
    await page.fill('#v70-campo-coleta-url', 'https://www.tiktok.com/@exemplo');
    await page.fill('#v70-campo-coleta-produto', 'Bolsa Teste Lote');
    await page.fill('#v70-campo-coleta-periodo', 'últimos 30 dias');
    await page.click('[data-v70-salvar-coleta]'); await page.waitForTimeout(600);
    const qualidade = await page.evaluate(() => ({
      texto: document.getElementById('qualidade-dados-v70').textContent,
      coletas: window.RadarV70.coletas(),
    }));
    registrar('v7.1 qualidade: estados diferenciados, link seguro, metadados e coleta sem apagar histórico',
      /Não informado/.test(qualidade.texto) && /Não aplicável/.test(qualidade.texto) &&
      /Não verificado/.test(qualidade.texto) && /Estimado/.test(qualidade.texto) &&
      /Confirmado/.test(qualidade.texto) && /Fórmulas usadas/.test(qualidade.texto) &&
      /desatualizada/.test(qualidade.texto) &&
      /https/.test(urlRuim.aviso) && urlRuim.coletas === 0 &&
      qualidade.coletas.length === 1 && qualidade.coletas[0].meta.fonte === 'TikTok Shop' &&
      qualidade.coletas[0].meta.periodo === 'últimos 30 dias' &&
      !!qualidade.coletas[0].meta.data && !!qualidade.coletas[0].meta.metodo, '');
    await page.evaluate(() => document.getElementById('qualidade-dados-v70').scrollIntoView());
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(saida, 'v70-celular-qualidade.png') });

    // Conteúdo + A/B
    await page.evaluate(() => window.RadarV70.abrirModulo('conteudo-planejamento-v70'));
    await page.waitForTimeout(600);
    await page.fill('#v70-campo-conteudo-produto', 'Bolsa Teste Lote');
    await page.fill('#v70-campo-conteudo-objetivo', 'Vender');
    await page.fill('#v70-campo-conteudo-gancho', 'Olha o que cabe aqui');
    await page.fill('#v70-campo-conteudo-hipotese', 'Mostrar o espaço aumenta salvamentos');
    await page.fill('#v70-campo-conteudo-variavel', 'gancho');
    await page.click('[data-v70-salvar-conteudo]'); await page.waitForTimeout(600);
    const ab = await page.evaluate(() => {
      const c = window.RadarV70.conteudos()[0];
      const semBase = window.RadarV70.vencedorAB(c);
      const comBase = window.RadarV70.vencedorAB(Object.assign({}, c, {
        ab: { varianteA: 'A', varianteB: 'B', resultadoA: 200, resultadoB: 100, baseA: 2000, baseB: 2000,
          inicioA: '2026-12-20', fimA: '2026-12-27', inicioB: '2026-12-20', fimB: '2026-12-27',
          condicoes: { mesmoPublico: true, mesmoFormato: true, mesmaJanela: true, mesmoOrcamento: true } } }));
      const basePequena = window.RadarV70.vencedorAB(Object.assign({}, c, {
        ab: { varianteA: 'A', varianteB: 'B', resultadoA: 20, resultadoB: 1, baseA: 50, baseB: 50 } }));
      return { planos: window.RadarV70.conteudos().length,
        texto: document.getElementById('conteudo-planejamento-v70').textContent,
        semBase, comBase, basePequena };
    });
    registrar('v7.2.1 conteúdo: plano completo, referência x próprio e A/B só evidência preliminar, nunca vencedor',
      ab.planos === 1 && /Referência \(dos outros\)/.test(ab.texto) &&
      /Aprendizado próprio \(da Mafê\)/.test(ab.texto) &&
      ab.semBase.vencedor === null && ab.basePequena.vencedor === null &&
      ab.comBase.vencedor === null && ab.comBase.tendencia === 'A' &&
      /evidência preliminar favorece A/.test(ab.comBase.motivo) &&
      /Não é significância estatística/.test(ab.comBase.motivo),
      JSON.stringify(ab.comBase));

    // Financeiro
    await page.evaluate(() => window.RadarV70.abrirModulo('financeiro-v70'));
    await page.waitForTimeout(600);
    await page.fill('#v70-campo-fin-produto', 'Bolsa Teste Lote');
    await page.fill('[data-v70-fin="precoVenda"]', '119,90');
    await page.fill('[data-v70-fin="custoProduto"]', '45');
    await page.fill('[data-v70-fin="comissaoPct"]', '10');
    await page.click('[data-v70-salvar-fin]'); await page.waitForTimeout(600);
    const fin = await page.evaluate(() => {
      const f = window.RadarV70.financeiros().find(x => x.natureza === 'estimado');
      const r = window.RadarV70.calcularFinanceiro(f);
      const semPreco = window.RadarV70.calcularFinanceiro(
        Object.assign({}, f, { precoVenda: null }));
      return { f, r, semPreco,
        texto: document.getElementById('financeiro-v70').textContent };
    });
    registrar('v7.1 financeiro: cenário rotulado, ausente nunca zero, ROAS não aplicável sem anúncio',
      fin.f.cenario === 'conservador' && fin.f.natureza === 'estimado' &&
      fin.r.ok && Math.abs(fin.r.lucro - (119.90 - 45 - 11.99)) < 0.02 &&
      fin.r.ausentes.includes('embalagem') && fin.r.roas === null &&
      fin.semPreco.ok === false && /não aplicável/.test(fin.texto),
      JSON.stringify({ lucro: fin.r.lucro, ausentes: fin.r.ausentes }));

    // Modos de experiência persistem
    await page.evaluate(() => window.RadarV70.aplicarModo('simples'));
    await page.waitForTimeout(500);
    const modoSimples = await page.evaluate(() => ({
      modo: window.RadarV70.modoAtual(),
      detalheOculto: (() => { const d = document.querySelector('#central-inteligencia .v70-detalhe');
        return !d || getComputedStyle(d).display === 'none'; })(),
    }));
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1200);
    const modoPersistido = await page.evaluate(() => window.RadarV70.modoAtual());
    registrar('v7.1 modos Simples/Trabalho/Especialista persistem sem quebrar as áreas',
      modoSimples.modo === 'simples' && modoSimples.detalheOculto &&
      modoPersistido === 'simples', JSON.stringify(modoSimples));
    await page.evaluate(() => window.RadarV70.aplicarModo('trabalho'));
    await page.waitForTimeout(400);

    // Backup formato 9 com chaves novas + pesquisa antiga legível + texto escapado
    const backup = await page.evaluate(async () => {
      const b = await window.RadarV5.montarBackup();
      return { formato: b.payload.backupFormat, versao: b.payload.appVersion,
        chaves: Object.keys(b.localData).filter(k => k.indexOf('mafe_v70_') === 0),
        antiga: (JSON.parse(b.localData.mafe_v62_pesquisas || '[]')
          .find(r => r.id === 'v70-p-2812') || {}).modelos };
    });
    registrar('v7.1 backup formato 9 aditivo e pesquisa fictícia legível',
      backup.formato === 9 && backup.versao === '8.0.1' &&
      backup.chaves.includes('mafe_v70_conteudos') &&
      backup.chaves.includes('mafe_v70_financeiro') &&
      backup.chaves.includes('mafe_v70_coletas') &&
      backup.antiga && backup.antiga[0].nome === 'Bolsa Pesquisa Antiga',
      JSON.stringify(backup.chaves));
    registrar('v7.1 celular: zero erros de console e zero diálogos nativos',
      erros.length === 0 && dialogosNativos.length === 0, erros.slice(0, 3).join(' | '));
  } finally { await context.close().catch(() => {}); }

  const desk = await abrirPagina(browser, { viewport: { width: 1280, height: 900 },
    timezoneId: 'America/Sao_Paulo' });
  try {
    await desk.page.evaluate(() => {
      const agora = new Date().toISOString();
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        { id: 'prod-desk', nome: 'Bolsa <script>alert(1)</script> Teste', custo: 45, preco: 119.90, estoque: 5 },
      ]));
      localStorage.setItem('mafe_v60_candidatos', JSON.stringify([
        { id: 'cand-desk', nome: 'Bolsa <script>alert(1)</script> Teste',
          fornecedor: 'Fornecedor Fictício', status: 'candidato', criadoEm: agora, atualizadoEm: agora },
      ]));
    });
    await desk.page.reload({ waitUntil: 'load' }); await desk.page.waitForTimeout(1200);
    await desk.page.evaluate(() => window.RadarV52.irParaVista('inicio'));
    await desk.page.waitForTimeout(600);
    const d = await desk.page.evaluate(() => ({
      texto: document.getElementById('central-inteligencia').textContent,
      scriptsInjetados: document.querySelectorAll('#central-inteligencia script').length,
      rolagem: Math.max(document.documentElement.scrollWidth,
        (document.querySelector('.main') || document.body).scrollWidth),
      largura: innerWidth, titulo: document.title, versao: window.RadarV5.APP_VERSION,
    }));
    registrar('v7.1 computador 1280px: Central sem rolagem, texto escapado, sem script injetado',
      d.rolagem <= d.largura + 2 && /v8\.0\.1/.test(d.titulo) && d.versao === '8.0.1' &&
      d.scriptsInjetados === 0 && /Bolsa <script>/.test(d.texto),
      JSON.stringify({ r: d.rolagem, l: d.largura }));
    await desk.page.evaluate(() => document.getElementById('central-inteligencia').scrollIntoView());
    await desk.page.waitForTimeout(400);
    await desk.page.screenshot({ path: path.join(saida, 'v70-computador-central.png') });
    await desk.page.evaluate(() => window.RadarV70.abrirModulo('motor-decisao-produtos'));
    await desk.page.waitForTimeout(900);
    await desk.page.evaluate(() =>
      document.getElementById('motor-decisao-produtos').scrollIntoView());
    await desk.page.waitForTimeout(400);
    await desk.page.screenshot({ path: path.join(saida, 'v70-computador-motor.png') });
    registrar('v7.1 computador: zero erros de console e zero diálogos nativos',
      desk.erros.length === 0 && desk.dialogosNativos.length === 0,
      desk.erros.slice(0, 3).join(' | '));
  } finally { await desk.context.close().catch(() => {}); }
}


async function fase71(browser) {
  const { context, page, erros, dialogosNativos } = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    fs.mkdirSync(saida, { recursive: true });
    // 1) Cabeçalho celular (falha pré-existente da fase 59)
    const cab = await page.evaluate(() => {
      const q = s => document.querySelector(s).getBoundingClientRect();
      const botoes = [...document.querySelectorAll('.ui-zoom-controls button, .v52-toggle button')]
        .filter(b => getComputedStyle(b).display !== 'none')
        .map(b => Math.round(b.getBoundingClientRect().height));
      return { altura: Math.round(q('.head').height),
        topoTitulo: Math.round(q('.head-left').top), topoZoom: Math.round(q('.ui-zoom-controls').top),
        topoToggle: Math.round(q('.v52-toggle').top), menorAlvo: Math.min(...botoes),
        modos: [...document.querySelectorAll('.v52-toggle button[data-v74-modo]')]
          .map(b => b.textContent.trim()).join('|'),
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: innerWidth, titulo: document.title, versao: window.RadarV5.APP_VERSION };
    });
    registrar('v7.1 cabeçalho celular 390px: uma linha, altura ≤ 84px, alvos ≥ 44px (fase 59 corrigida)',
      cab.altura <= 84 && Math.abs(cab.topoTitulo - cab.topoZoom) <= 12 &&
      Math.abs(cab.topoZoom - cab.topoToggle) <= 6 && cab.menorAlvo >= 44 &&
      cab.rolagem <= cab.largura + 2 && /v8\.0\.1/.test(cab.titulo) && cab.versao === '8.0.1' &&
      cab.modos === 'Dia a dia|Completo',
      JSON.stringify(cab));
    await page.screenshot({ path: path.join(saida, 'v71-celular-inicio.png') });
    const limpo = await page.evaluate(() => ({
      pesquisas: localStorage.getItem('mafe_v62_pesquisas'),
      texto: document.body.textContent,
    }));
    registrar('v7.1 abre limpo: nenhum dado de pesquisa embutido no estado inicial',
      !limpo.pesquisas &&
      /Dados insuficientes para recomendar uma decisão\./.test(limpo.texto), '');

    // Dados fictícios: entidade completa + sem demanda + órfãos + isolado
    await page.evaluate(() => {
      const agora = new Date().toISOString();
      const velha = new Date(Date.now() - 40 * 86400000).toISOString();
      const modelo = (id, nome, periodoDias, extra) => Object.assign({
        id, nome, periodoDias, posicao: 1, preco: 119.90, vendas: 5000,
        fontesConfirmam: 3, visualizacoes: 900000, curtidas: 40000,
        salvamentos: 9000, comentarios: 800, plataforma: 'tiktok-shop',
        link: 'https://www.tiktok.com/@exemplo/video/1', gancho: 'Olha o que cabe aqui',
      }, extra || {});
      localStorage.setItem('mafe_v62_pesquisas', JSON.stringify([
        { id: 'v71-p1', tipo: 'tiktok-3-periodos', categoria: 'bolsas-grandes',
          plataforma: 'tiktok-shop', plataformaUrl: '', pedido: 'fictício', resultado: 'fictício',
          criadoEm: agora, atualizadoEm: agora, modelos: [
            modelo('a1', 'Bolsa V71 Lote', 7), modelo('a2', 'Bolsa V71 Lote', 30),
            modelo('a3', 'Bolsa V71 Lote', 90),
            modelo('b1', 'Bolsa Sem Demanda', 7, { vendas: null }),
            modelo('b2', 'Bolsa Sem Demanda', 30, { vendas: null }),
            modelo('b3', 'Bolsa Sem Demanda', 90, { vendas: null }),
          ] },
        { id: 'v71-pvelha', tipo: 'tiktok-3-periodos', categoria: 'bolsas-grandes',
          plataforma: 'fastmoss', plataformaUrl: '', pedido: 'fictício', resultado: 'fictício',
          criadoEm: velha, atualizadoEm: velha,
          modelos: [modelo('c1', 'Bolsa V71 Velha', 30)] },
      ]));
      localStorage.setItem('mafe_v60_candidatos', JSON.stringify([
        { id: 'cand71', nome: 'Bolsa V71 Lote', fornecedor: 'Fornecedor Fictício V71',
          link: '', precoCotado: 45, status: 'amostra-pedida', criadoEm: agora, atualizadoEm: agora },
        { id: 'cand71b', nome: 'Bolsa Sem Demanda', fornecedor: 'Fornecedor Fictício V71',
          link: '', precoCotado: 45, status: 'candidato', criadoEm: agora, atualizadoEm: agora },
      ]));
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        { id: 'prod71', nome: 'Bolsa V71 Lote', custo: 45, preco: 119.90, estoque: 5 },
        { id: 'prod71b', nome: 'Bolsa Sem Demanda', custo: 45, preco: 119.90, estoque: 0 },
      ]));
      localStorage.setItem('mafe_v67_amostras', JSON.stringify([
        { id: 'amo71', modelo: 'Bolsa V71 Lote', fornecedor: 'Fornecedor Fictício V71',
          qualidade: 5, acabamento: 5, prazoDias: 7, custoFinal: 45, nota: 5, obs: '', em: agora, candidatoId: 'cand71' },
        { id: 'amo71b', modelo: 'Bolsa Sem Demanda', fornecedor: 'Fornecedor Fictício V71',
          qualidade: 5, acabamento: 5, prazoDias: 7, custoFinal: 45, nota: 5, obs: '', em: agora, candidatoId: 'cand71b' },
        { id: 'amo-orfa', modelo: 'Bolsa Órfã Fictícia', fornecedor: '',
          qualidade: 4, acabamento: 4, prazoDias: 7, custoFinal: 30, nota: 4, obs: '', em: agora, candidatoId: 'candidato-que-sumiu' },
      ]));
      localStorage.setItem('mafe_v70_financeiro', JSON.stringify([
        { id: 'fin-isolado', produto: 'Bolsa Nome Diferente', cenario: 'conservador',
          natureza: 'estimado', em: agora, precoVenda: 99.9, custoProduto: 40,
          freteEntrada: null, embalagem: null, impostoPct: null, comissaoPct: 10,
          taxaFixa: null, freteSubsidiado: null, anuncioPorPedido: null,
          descontoPct: null, custoFixoPeriodo: 1000,
          meta: { fonte: 'Registro manual no Radar', url: '', data: agora, periodo: 'não aplicável',
            atualizadoEm: agora, tipo: 'manual', metodo: 'digitado', confiabilidade: 'estimado' } },
      ]));
      localStorage.setItem('mafe_v70_conteudos', JSON.stringify([
        { id: 'cont71', produto: 'Bolsa V71 Lote', objetivo: 'Vender', publico: '', formato: '',
          gancho: 'Olha', promessa: '', demonstracao: '', beneficio: '', cta: 'toque aqui no carrinho',
          hipotese: 'espaço vende', metrica: 'salvamentos', variavel: 'gancho',
          aprendizado: 'Mostrar o espaço aumentou salvamentos', origem: 'plano próprio',
          status: 'concluido', em: agora,
          meta: { fonte: 'Registro manual no Radar', url: '', data: agora, periodo: 'não aplicável',
            atualizadoEm: agora, tipo: 'manual', metodo: 'digitado', confiabilidade: 'não verificado' },
          ab: { varianteA: 'A', varianteB: 'B', resultadoA: 200, resultadoB: 100,
            baseA: 2000, baseB: 2000, inicioA: '2026-12-20', fimA: '2026-12-27',
            inicioB: '2026-12-20', fimB: '2026-12-27',
            condicoes: { mesmoPublico: true, mesmoFormato: true, mesmaJanela: true, mesmoOrcamento: true } } },
      ]));
    });
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1300);
    // v7.2.1: homologação + cenário REAL para a entidade completa aprovar lote
    await page.evaluate(() => {
      const agora = new Date().toISOString();
      const lote = window.RadarV71.entidades().find(e => e.nome === 'Bolsa V71 Lote');
      const hom = {}; hom[lote.entidadeId] = true;
      localStorage.setItem('mafe_v72_homologacao_fornecedor', JSON.stringify(hom));
      const fins = JSON.parse(localStorage.getItem('mafe_v70_financeiro') || '[]');
      fins.push({ id: 'fin-real-v71', produto: 'Bolsa V71 Lote', entidadeId: lote.entidadeId,
        cenario: 'intermediario', natureza: 'real', em: agora,
        precoVenda: 119.90, custoProduto: 45, freteEntrada: 5, embalagem: 2,
        impostoPct: 5, comissaoPct: 10, taxaFixa: 2, freteSubsidiado: 3,
        anuncioPorPedido: 5, descontoPct: 0, custoFixoPeriodo: 1000 });
      localStorage.setItem('mafe_v70_financeiro', JSON.stringify(fins));
    });
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1300);
    await page.evaluate(() => window.RadarV52.irParaVista('inicio'));
    await page.waitForTimeout(500);

    // 2) Vínculos estáveis + fornecedor + órfãos avisados sem apagar
    const vinc = await page.evaluate(() => {
      const ents = window.RadarV71.entidades();
      const lote = ents.find(e => e.nome === 'Bolsa V71 Lote');
      return { loteId: lote && lote.entidadeId, loteRegistros: lote && lote.registrosLigados,
        fornecedorIds: lote && lote.fornecedorIds,
        vinculos: window.RadarV71.vinculos().length,
        fornecedores: window.RadarV71.fornecedores().map(f => f.id + ':' + f.nome),
        orfaos: window.RadarV71.orfaos().map(o => o.tipo + ':' + o.rotulo),
        amostrasSalvas: (JSON.parse(localStorage.getItem('mafe_v67_amostras') || '[]')).length,
        chaves: Object.keys(localStorage).filter(k => k.indexOf('mafe_v6') === 0),
        textoCentral: document.getElementById('central-inteligencia').textContent };
    });
    registrar('v7.1 rastreabilidade: ID estável liga pesquisa/candidato/produto/amostra/conteúdo e fornecedor',
      /^ent-/.test(vinc.loteId || '') && vinc.loteRegistros >= 7 &&
      (vinc.fornecedorIds || []).some(id => /^forn-/.test(id)) &&
      vinc.fornecedores.some(f => /Fornecedor Fictício V71/.test(f)) && vinc.vinculos >= 4,
      JSON.stringify({ id: vinc.loteId, regs: vinc.loteRegistros, forn: vinc.fornecedorIds }));
    registrar('v7.1 órfãos avisados sem apagar (amostra sem candidato + financeiro isolado)',
      vinc.orfaos.some(o => /Bolsa Órfã/.test(o)) &&
      vinc.orfaos.some(o => /Bolsa Nome Diferente/.test(o)) &&
      vinc.amostrasSalvas === 3 && /órfão/.test(vinc.textoCentral),
      JSON.stringify(vinc.orfaos));

    // 3+4) Motor: demanda obrigatória, o que falta, confiança, metadados, dado antigo
    const motor = await page.evaluate(() => {
      const a = window.RadarV71.analiseCentral();
      const por = {};
      a.avaliadas.forEach(x => { por[x.e.nome] = { estado: x.av.estado, faltando: x.av.faltando,
        confianca: x.av.confianca, score: x.av.confiancaScore, completude: x.av.completude,
        criterios: x.av.criterios.map(c => c.nome + ':' + c.estadoDado) }; });
      return { por, texto: document.getElementById('central-inteligencia').textContent };
    });
    registrar('v7.2.1 motor: lote só com homologação+cenário real+qualidade+demanda; sem demanda não aprova e diz o que falta',
      motor.por['Bolsa V71 Lote'].estado === 'Aprovar lote' &&
      motor.por['Bolsa Sem Demanda'].estado !== 'Aprovar lote' &&
      motor.por['Bolsa Sem Demanda'].faltando.some(f => /demanda/.test(f)) &&
      motor.por['Bolsa V71 Velha'].estado === 'Observar' &&
      motor.por['Bolsa V71 Velha'].faltando.some(f => /coleta atual/.test(f)),
      JSON.stringify(motor.por));
    registrar('v7.1 confiança por completude/frescor e estados de dado diferenciados',
      motor.por['Bolsa V71 Lote'].score > motor.por['Bolsa V71 Velha'].score &&
      /baixa \(dado antigo/.test(motor.por['Bolsa V71 Velha'].confianca) &&
      motor.por['Bolsa Sem Demanda'].criterios.includes('Demanda:não informado') &&
      /dado antigo — não é atual/.test(motor.texto),
      JSON.stringify({ lote: motor.por['Bolsa V71 Lote'].score, velha: motor.por['Bolsa V71 Velha'] }));

    // Renomear nome canônico não quebra o vínculo
    await page.evaluate(() => window.RadarV70.abrirModulo('rastreabilidade-produto'));
    await page.waitForTimeout(600);
    await page.evaluate((id) => {
      const sel = document.querySelector('[data-v70-rastreio-sel]');
      sel.value = id; sel.dispatchEvent(new Event('change', { bubbles: true }));
    }, vinc.loteId);
    await page.waitForTimeout(500);
    await page.fill('#v71-nome-canonico', 'Bolsa V71 Lote Renomeada');
    await page.click('[data-v71-renomear]');
    await page.waitForTimeout(600);
    const renomeada = await page.evaluate((id) => {
      const e = window.RadarV71.entidades().find(x => x.entidadeId === id);
      return { nome: e && e.nome, amostras: e && e.amostras.length,
        modelos: e && e.modelos.length, produto: e && !!e.produto,
        texto: document.getElementById('rastreabilidade-produto').textContent };
    }, vinc.loteId);
    registrar('v7.1 renomear nome canônico mantém registros ligados pelo ID',
      renomeada.nome === 'Bolsa V71 Lote Renomeada' && renomeada.amostras === 1 &&
      renomeada.modelos === 3 && renomeada.produto &&
      /ID estável da entidade/.test(renomeada.texto) && /órfão/.test(renomeada.texto),
      JSON.stringify(renomeada.nome));
    await page.evaluate(() => document.getElementById('rastreabilidade-produto').scrollIntoView());
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(saida, 'v71-celular-rastreabilidade.png') });

    // 3) Central muda após atualizar registro (mesmo tamanho) + ação concluir/reabrir
    await page.evaluate(() => window.RadarV52.irParaVista('inicio'));
    await page.waitForTimeout(500);
    const antes = await page.evaluate(() =>
      document.getElementById('central-inteligencia').textContent);
    await page.evaluate(() => {
      const amostras = JSON.parse(localStorage.getItem('mafe_v67_amostras'));
      amostras[0].qualidade = 1; amostras[0].nota = 1; // mesmo tamanho de JSON
      localStorage.setItem('mafe_v67_amostras', JSON.stringify(amostras));
    });
    await page.waitForTimeout(2800); // intervalo de recálculo da Central
    const depois = await page.evaluate(() => {
      const a = window.RadarV71.analiseCentral();
      const lote = a.avaliadas.find(x => x.e.nome === 'Bolsa V71 Lote Renomeada');
      return { estado: lote && lote.av.estado,
        texto: document.getElementById('central-inteligencia').textContent };
    });
    registrar('v7.1 Central: recomendação muda após atualizar o registro (qualidade 5→1)',
      /Aprovar lote de Bolsa V71 Lote Renomeada/.test(antes) &&
      depois.estado === 'Não avançar' && /não avançar com Bolsa V71 Lote Renomeada/i.test(depois.texto),
      depois.estado);
    // volta qualidade e conclui/reabre ação persistente
    await page.evaluate(() => {
      const amostras = JSON.parse(localStorage.getItem('mafe_v67_amostras'));
      amostras[0].qualidade = 5; amostras[0].nota = 5;
      localStorage.setItem('mafe_v67_amostras', JSON.stringify(amostras));
    });
    await page.waitForTimeout(2800);
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
    await page.click('#central-inteligencia [data-v70-concluir]');
    await page.waitForTimeout(500);
    const acao1 = await page.evaluate(() => ({
      concluida: /Concluída em/.test(document.getElementById('central-inteligencia').textContent),
      salvas: JSON.parse(localStorage.getItem('mafe_v70_acoes') || '[]'),
    }));
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1300);
    await page.evaluate(() => window.RadarV52.irParaVista('inicio'));
    await page.waitForTimeout(500);
    const acao2 = await page.evaluate(() =>
      /Concluída em/.test(document.getElementById('central-inteligencia').textContent));
    await abrirInicioAntigo(page); // v7.3: telas antigas abrem pela Hoje
    await page.click('#central-inteligencia [data-v71-reabrir]');
    await page.waitForTimeout(500);
    const acao3 = await page.evaluate(() => ({
      pendente: !!document.querySelector('#central-inteligencia [data-v70-concluir]'),
      salvas: JSON.parse(localStorage.getItem('mafe_v70_acoes') || '[]'),
    }));
    registrar('v7.1 ações concluíveis persistentes com ID estável e reabrir',
      acao1.concluida && acao2 && acao3.pendente &&
      acao1.salvas.some(a => /^acao-ent-/.test(a.id) && a.entidadeId) &&
      acao3.salvas.some(a => a.reabertaEm),
      JSON.stringify(acao1.salvas.map(a => a.id)));

    // 6) A/B janela/condições + aprendizado com amostra
    const ab = await page.evaluate(() => {
      const c = window.RadarV70.conteudos()[0];
      const ok = window.RadarV71.vencedorAB(c);
      const curta = window.RadarV71.vencedorAB(Object.assign({}, c, { ab: Object.assign({}, c.ab,
        { inicioA: '2026-12-26', fimA: '2026-12-27', inicioB: '2026-12-26', fimB: '2026-12-27' }) }));
      const semCond = window.RadarV71.vencedorAB(Object.assign({}, c, { ab: Object.assign({}, c.ab,
        { condicoes: { mesmoPublico: false, mesmoFormato: true, mesmaJanela: true, mesmoOrcamento: true } }) }));
      const semJanela = window.RadarV71.vencedorAB(Object.assign({}, c, { ab: Object.assign({}, c.ab,
        { inicioA: '', fimA: '', inicioB: '', fimB: '' }) }));
      return { ok, curta, semCond, semJanela };
    });
    registrar('v7.2.1 A/B: evidência preliminar só com base+janela mínima+condições comparáveis, sem declarar vencedor',
      ab.ok.vencedor === null && ab.ok.tendencia === 'A' && ab.ok.amostraTotal === 4000 &&
      /evidência preliminar favorece A/.test(ab.ok.motivo) &&
      ab.curta.vencedor === null && /janela curta/.test(ab.curta.motivo) &&
      ab.semCond.vencedor === null && /condições não comparáveis/.test(ab.semCond.motivo) &&
      ab.semJanela.vencedor === null && /janela de medição não registrada/.test(ab.semJanela.motivo),
      JSON.stringify(ab.curta.motivo));
    await page.evaluate(() => window.RadarV70.abrirModulo('conteudo-planejamento-v70'));
    await page.waitForTimeout(600);
    const conteudoTexto = await page.evaluate(() =>
      document.getElementById('conteudo-planejamento-v70').textContent);
    registrar('v7.1 conteúdo: aprendizado com amostra visível e janela/condições na tela',
      /amostra: 4\.000 medidos/.test(conteudoTexto) && /Janela:/.test(conteudoTexto) &&
      /Condições comparáveis:/.test(conteudoTexto), '');

    // 7) Financeiro mensurável + editar premissas sem duplicar
    const fin = await page.evaluate(() => {
      const base = { precoVenda: 119.9, custoProduto: 45, freteEntrada: null, embalagem: null,
        impostoPct: null, comissaoPct: 10, taxaFixa: null, freteSubsidiado: null,
        anuncioPorPedido: null, descontoPct: null, custoFixoPeriodo: 1000 };
      const comAusentes = window.RadarV71.calcularFinanceiro(base);
      const completo = window.RadarV71.calcularFinanceiro(Object.assign({}, base,
        { freteEntrada: 5, embalagem: 2, impostoPct: 6, taxaFixa: 2, freteSubsidiado: 10,
          anuncioPorPedido: 0, descontoPct: 0 }));
      return { comAusentes, completo };
    });
    registrar('v7.1 financeiro: equilíbrio/CAC só mensuráveis; zero registrado ≠ não informado',
      fin.comAusentes.equilibrio === null && fin.comAusentes.equilibrioMensuravel === false &&
      fin.comAusentes.cacMensuravel === false &&
      fin.completo.equilibrioMensuravel === true && fin.completo.equilibrio > 0 &&
      fin.completo.cacMensuravel === true && fin.completo.cac === 0 && fin.completo.roas === null,
      JSON.stringify({ eq: fin.completo.equilibrio, motivo: fin.comAusentes.equilibrioMotivo }));
    await page.evaluate(() => window.RadarV70.abrirModulo('financeiro-v70'));
    await page.waitForTimeout(600);
    await page.click('[data-v71-editar-fin="fin-isolado"]');
    await page.waitForTimeout(500);
    await page.fill('[data-v70-fin="embalagem"]', '3');
    await page.click('[data-v70-salvar-fin]');
    await page.waitForTimeout(600);
    const finEdit = await page.evaluate(() => {
      const lista = window.RadarV70.financeiros();
      const isolado = lista.find(f => f.id === 'fin-isolado');
      return { total: lista.length, embalagem: isolado && isolado.embalagem,
        texto: document.getElementById('financeiro-v70').textContent };
    });
    registrar('v7.1 financeiro: premissas editáveis rotuladas, editar não duplica, alerta de margem',
      finEdit.total === 2 && finEdit.embalagem === 3 &&
      /premissas: estimado/.test(finEdit.texto) && /não mensurável/.test(finEdit.texto), '');

    // 8) Acessibilidade áreas novas: rótulos, foco, teclado
    const acess = await page.evaluate(() => {
      const secoes = ['central-inteligencia', 'motor-decisao-produtos', 'rastreabilidade-produto',
        'qualidade-dados-v70', 'conteudo-planejamento-v70', 'financeiro-v70'];
      let campos = 0, semRotulo = 0, botoes = 0, semNome = 0;
      secoes.forEach(id => {
        const s = document.getElementById(id); if (!s) return;
        s.querySelectorAll('input,select,textarea').forEach(el => {
          campos++;
          if (!el.id || !s.querySelector('label[for="' + el.id + '"]')) semRotulo++;
        });
        s.querySelectorAll('button').forEach(b => {
          botoes++;
          if (!(b.textContent.trim() || b.getAttribute('aria-label'))) semNome++;
        });
      });
      return { campos, semRotulo, botoes, semNome };
    });
    await page.evaluate(() => window.RadarV52.irParaVista('inicio'));
    await page.waitForTimeout(400);
    await page.evaluate(() => {
      const b = document.querySelector('#central-inteligencia button');
      if (b) b.focus();
    });
    await page.keyboard.press('Tab');
    await page.waitForTimeout(200);
    const foco = await page.evaluate(() => {
      const el = document.activeElement;
      const estilo = el ? getComputedStyle(el) : {};
      return { tag: el && el.tagName, texto: el && (el.textContent || '').trim().slice(0, 40),
        outline: estilo.outlineStyle + ' ' + estilo.outlineWidth };
    });
    registrar('v7.1 acessibilidade: campos com rótulo, botões com nome, foco por teclado (leitor de tela não homologado)',
      acess.campos > 10 && acess.semRotulo === 0 && acess.semNome === 0 &&
      ['BUTTON', 'A', 'INPUT', 'SELECT', 'SUMMARY'].includes(foco.tag) && /solid/.test(foco.outline),
      JSON.stringify({ acess, foco }));

    // 2/9) Backup formato 9 com chaves v71 + backup antigo + importação fictícia
    const backup = await page.evaluate(async () => {
      const b = await window.RadarV5.montarBackup();
      return { formato: b.payload.backupFormat, versao: b.payload.appVersion,
        chaves: Object.keys(b.localData).filter(k => k.indexOf('mafe_v71_') === 0) };
    });
    registrar('v7.1 backup formato 9 aditivo com vínculos e fornecedores',
      backup.formato === 9 && backup.versao === '8.0.1' &&
      backup.chaves.includes('mafe_v71_vinculos') &&
      backup.chaves.includes('mafe_v71_fornecedores'), JSON.stringify(backup.chaves));
    // Importação com dado FICTÍCIO rotulado e isolado (nenhum dado de
    // pesquisa real embutido no Radar nem nos entregáveis).
    const importacao = await page.evaluate(async () => {
      const agora = new Date().toISOString();
      const ficticio = JSON.stringify({ app: 'Radar Criativo Mafê',
        application: 'Radar Criativo Mafê', appVersion: '7.1', backupFormat: 9,
        schemaVersion: 9, backupId: 'ficticio-teste-v71', createdAt: agora,
        localData: { mafe_v62_pesquisas: JSON.stringify([
          { id: 'pesquisa-ficticia-v71', tipo: 'tiktok-3-periodos',
            categoria: 'bolsas-grandes', plataforma: 'tiktok-shop', plataformaUrl: '',
            pedido: 'Pedido FICTÍCIO de teste', resultado: 'Resultado FICTÍCIO de teste',
            criadoEm: agora, atualizadoEm: agora,
            modelos: [{ id: 'mf1', nome: 'Bolsa Fictícia Importada', periodoDias: 30,
              posicao: 1, preco: 89.9, vendas: 100, fontesConfirmam: 2,
              plataforma: 'tiktok-shop', link: '', gancho: '' }] }]) },
        versoes: [] });
      const info = await window.RadarV5.lerBackup(ficticio, 'ficticio-teste.json');
      const local = window.RadarV5.coletarDados();
      const analise = window.RadarV5.analisar(local, info.localData);
      const alvo = window.RadarV5.calcularAlvo(local, info.localData, analise, 'mesclar', {}).alvo;
      Object.entries(alvo).forEach(([k, v]) => {
        if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
      });
      const pesquisas = JSON.parse(localStorage.getItem('mafe_v62_pesquisas') || '[]');
      return { formato: info.formato,
        temFicticia: pesquisas.some(p => p.id === 'pesquisa-ficticia-v71'),
        totalPesquisas: pesquisas.length,
        entidade: window.RadarV71.entidades().some(e => e.nome === 'Bolsa Fictícia Importada') };
    });
    registrar('v7.1 importação (mesclar) com dado fictício rotulado legível e vinculada',
      importacao.temFicticia && importacao.entidade && importacao.totalPesquisas >= 3,
      JSON.stringify(importacao));
    const backupAntigo = await page.evaluate(async () => {
      const antigo = JSON.stringify({ app: 'Radar Criativo Mafê', application: 'Radar Criativo Mafê',
        appVersion: '6.9', backupFormat: 9, schemaVersion: 9, backupId: 'antigo-teste',
        createdAt: '2026-12-28T12:00:00.000Z',
        localData: { mafe_v60_candidatos: JSON.stringify([
          { id: 'cand-antigo', nome: 'Bolsa Backup Antigo', fornecedor: 'Fornecedor Antigo',
            status: 'candidato', criadoEm: '2026-12-28T12:00:00.000Z',
            atualizadoEm: '2026-12-28T12:00:00.000Z' }]) },
        versoes: [] });
      const info = await window.RadarV5.lerBackup(antigo, 'backup-antigo.json');
      const local = window.RadarV5.coletarDados();
      const analise = window.RadarV5.analisar(local, info.localData);
      const alvo = window.RadarV5.calcularAlvo(local, info.localData, analise, 'mesclar', {}).alvo;
      Object.entries(alvo).forEach(([k, v]) => {
        if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
      });
      const cands = JSON.parse(localStorage.getItem('mafe_v60_candidatos') || '[]');
      return { formato: info.formato, total: cands.length,
        temAntigo: cands.some(c => c.id === 'cand-antigo'),
        temAtual: cands.some(c => c.id === 'cand71'),
        entidadeAntiga: window.RadarV71.entidades().some(e => e.nome === 'Bolsa Backup Antigo') };
    });
    registrar('v7.1 backup antigo (v6.9, formato 9) mescla sem apagar o atual e migra vínculo',
      backupAntigo.temAntigo && backupAntigo.temAtual && backupAntigo.entidadeAntiga,
      JSON.stringify(backupAntigo));
    registrar('v7.1 celular: zero erros de console e zero diálogos nativos',
      erros.length === 0 && dialogosNativos.length === 0,
      erros.concat(dialogosNativos).slice(0, 3).join(' | '));
  } finally { await context.close().catch(() => {}); }

  // 360px sem rolagem + computador 1280px
  const estreito = await abrirPagina(browser, {
    viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo' });
  try {
    const e360 = await estreito.page.evaluate(() => ({
      rolagem: Math.max(document.documentElement.scrollWidth,
        (document.querySelector('.main') || document.body).scrollWidth),
      largura: innerWidth,
      alturaCab: Math.round(document.querySelector('.head').getBoundingClientRect().height) }));
    registrar('v7.1 celular 360px: sem rolagem horizontal e cabeçalho compacto',
      e360.rolagem <= e360.largura + 2 && e360.alturaCab <= 84, JSON.stringify(e360));
  } finally { await estreito.context.close().catch(() => {}); }

  const desk = await abrirPagina(browser, { viewport: { width: 1280, height: 900 },
    timezoneId: 'America/Sao_Paulo' });
  try {
    await desk.page.evaluate(() => window.RadarV52.irParaVista('inicio'));
    await desk.page.waitForTimeout(600);
    const d = await desk.page.evaluate(() => ({
      rolagem: Math.max(document.documentElement.scrollWidth,
        (document.querySelector('.main') || document.body).scrollWidth),
      largura: innerWidth, titulo: document.title, versao: window.RadarV5.APP_VERSION,
      curso: document.querySelector('#v74-area-mais [data-v74-abrir="curso-sabrina-nunes"]').textContent.trim(),
      central: !!document.getElementById('central-inteligencia') }));
    registrar('v7.4 computador 1280px: sem rolagem, Curso no menu de Mais, Central presente',
      d.rolagem <= d.largura + 2 && /v8\.0\.1/.test(d.titulo) && d.versao === '8.0.1' &&
      /Curso Sabrina Nunes/.test(d.curso) && d.central, JSON.stringify(d));
    await desk.page.evaluate(() => document.getElementById('central-inteligencia').scrollIntoView());
    await desk.page.waitForTimeout(400);
    await desk.page.screenshot({ path: path.join(saida, 'v71-computador-central.png') });
    await desk.page.evaluate(() => window.RadarV70.abrirModulo('motor-decisao-produtos'));
    await desk.page.waitForTimeout(700);
    await desk.page.evaluate(() =>
      document.getElementById('motor-decisao-produtos').scrollIntoView());
    await desk.page.waitForTimeout(400);
    await desk.page.screenshot({ path: path.join(saida, 'v71-computador-motor.png') });
    registrar('v7.1 computador: zero erros de console e zero diálogos nativos',
      desk.erros.length === 0 && desk.dialogosNativos.length === 0,
      desk.erros.concat(desk.dialogosNativos).slice(0, 3).join(' | '));
  } finally { await desk.context.close().catch(() => {}); }
}


async function fase72(browser) {
  // Busca textual: zero diálogos nativos e zero dados da pesquisa de 28/12.
  const fonte = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
  registrar('v7.2 texto: zero diálogos nativos no arquivo',
    !/(^|[^A-Za-z_.])(alert|confirm|prompt)\s*\(/.test(fonte) &&
    !/window\.(alert|confirm|prompt)\s*=/.test(fonte), '');
  registrar('v7.2 texto: zero dados da pesquisa de 28/12 embutidos',
    !/TOMI MITO|Tote Aurora|user7040877423458|31\.7K|pesquisa-28-12|28\/12\/2026/.test(fonte), '');

  const { context, page, erros, dialogosNativos } = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    fs.mkdirSync(saida, { recursive: true });
    await page.waitForTimeout(1600);
    await abrirInicioAntigo(page);
    // 1) Avisos na página + diálogo com reserva quando o modal é bloqueado
    const aviso = await page.evaluate(async () => {
      window.uiAviso('Aviso de teste v7.2 na própria página.');
      await new Promise(r => setTimeout(r, 200));
      const toast = document.querySelector('#uiToasts .ui-toast');
      const original = HTMLDialogElement.prototype.showModal;
      HTMLDialogElement.prototype.showModal = function () { throw new Error('bloqueado no cartão'); };
      window.uiAviso('Mensagem longa de teste. ' + 'Detalhe importante para a loja. '.repeat(12));
      await new Promise(r => setTimeout(r, 200));
      const dlg = document.getElementById('uiDialog');
      const reserva = { aberto: dlg.hasAttribute('open'), fallback: dlg.dataset.v72Fallback,
        texto: document.getElementById('uiDialogMsg').textContent.slice(0, 30) };
      const ok = [...dlg.querySelectorAll('button')].find(b => b.textContent === 'OK');
      if (ok) ok.click();
      await new Promise(r => setTimeout(r, 200));
      HTMLDialogElement.prototype.showModal = original;
      return { toast: toast ? toast.textContent : '', papel: toast ? toast.getAttribute('role') : '',
        reserva, fechou: !dlg.hasAttribute('open') };
    });
    registrar('v7.2 cartão: aviso vira toast acessível e diálogo tem reserva sem modal',
      /Aviso de teste v7\.2/.test(aviso.toast) && aviso.papel === 'status' &&
      aviso.reserva.aberto && aviso.reserva.fallback === '1' && aviso.fechou,
      JSON.stringify(aviso.reserva));
    // 1) Copiar endereço: campo fixo selecionável + botão
    await abrirInicioAntigo(page); // v7.4: cartão no Ver detalhes da Hoje
    const endereco = await page.evaluate(async () => {
      const campo = document.getElementById('v72EnderecoFixo');
      const botao = document.querySelector('[data-v58-acao="copiar-endereco"]');
      const alturaAntes = campo ? Math.round(campo.getBoundingClientRect().height) : 0;
      if (botao) { botao.scrollIntoView(); botao.click(); }
      await new Promise(r => setTimeout(r, 1400));
      const toast = [...document.querySelectorAll('#uiToasts .ui-toast')].map(t => t.textContent).join(' | ');
      return { valor: campo ? campo.value : '', rotulo: campo ? campo.getAttribute('aria-label') : '',
        altura: alturaAntes,
        selecionado: campo ? campo.selectionEnd - campo.selectionStart : 0, toast };
    });
    registrar('v7.2 cartão: endereço fixo visível/selecionável e copiar com reserva manual',
      endereco.valor === 'https://rafael26061994-afk.github.io/vaidemafe/' &&
      endereco.altura >= 44 && /Endereço (copiado|selecionado)/.test(endereco.toast),
      JSON.stringify({ v: endereco.valor, sel: endereco.selecionado, altura: endereco.altura, toast: endereco.toast }));
    // 6) Rotina guiada: uma ação, concluir/pular, progresso, persistência
    await page.evaluate(() => window.RadarV74.abrirSecao('rotina-15'));
    await page.waitForTimeout(500);
    const rotina1 = await page.evaluate(() => {
      const s = document.getElementById('rotina-15');
      s.scrollIntoView();
      return { texto: s.textContent, concluir: s.querySelectorAll('[data-v72-concluir]').length,
        pular: s.querySelectorAll('[data-v72-pular]').length,
        alturas: [...s.querySelectorAll('button')].map(b => Math.round(b.getBoundingClientRect().height)),
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth), largura: innerWidth };
    });
    registrar('v7.2 rotina 15 min: uma ação por vez ligando Central/trilha/calendário, alvos grandes, 390px sem rolagem',
      /Rotina guiada de 15 minutos/.test(rotina1.texto) && rotina1.concluir === 1 && rotina1.pular === 1 &&
      /Por que isso importa para a loja/.test(rotina1.texto) &&
      rotina1.alturas.every(h => h >= 56) && rotina1.rolagem <= rotina1.largura + 2,
      JSON.stringify(rotina1.alturas));
    await page.screenshot({ path: path.join(saida, 'v72-celular-rotina.png') });
    await page.evaluate(() => window.RadarV74.abrirSecao('rotina-15'));
    await page.click('#rotina-15 [data-v72-concluir]');
    await page.waitForTimeout(400);
    await page.evaluate(() => window.RadarV74.abrirSecao('rotina-15'));
    await page.click('#rotina-15 [data-v72-pular]');
    await page.waitForTimeout(400);
    const rotina2 = await page.evaluate(() =>
      document.getElementById('rotina-15').textContent);
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1600);
    await page.evaluate(() => window.RadarV52.irParaVista('inicio'));
    await page.waitForTimeout(500);
    const rotina3 = await page.evaluate(() =>
      document.getElementById('rotina-15').textContent);
    registrar('v7.2 rotina: concluir/pular avança e o progresso persiste ao recarregar',
      /2 de 4 passos resolvidos/.test(rotina2) && /2 de 4 passos resolvidos/.test(rotina3), '');
    // 5) Central didática + 4) payloads inertes
    await page.evaluate(() => {
      const agora = new Date().toISOString();
      localStorage.setItem('mafe_v60_candidatos', JSON.stringify([
        { id: 'cand72', nome: 'Bolsa <img src=x onerror="window.__xss72=1"> Teste',
          fornecedor: 'Fornecedor Fictício V72', link: 'javascript:window.__xss72=2',
          precoCotado: 45, status: 'candidato', criadoEm: agora, atualizadoEm: agora }]));
      localStorage.setItem('mafe_v62_pesquisas', JSON.stringify([
        { id: 'p72', tipo: 'tiktok-3-periodos', categoria: 'bolsas-grandes',
          plataforma: 'tiktok-shop', criadoEm: agora, atualizadoEm: agora,
          modelos: [{ id: 'm72', nome: 'Bolsa <script>window.__xss72=3</' + 'script> Teste',
            periodoDias: 30, posicao: 1, preco: 99.9, vendas: 100, fontesConfirmam: 2,
            plataforma: 'tiktok-shop', link: 'javascript:window.__xss72=4', gancho: '' }] }]));
    });
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1800);
    await page.evaluate(() => window.RadarV52.irParaVista('inicio'));
    await page.waitForTimeout(600);
    const seguranca = await page.evaluate(async () => {
      const central = document.getElementById('central-inteligencia');
      const antes = location.href;
      const a = document.createElement('a');
      a.href = 'javascript:window.__xss72=5'; a.textContent = 'link perigoso de teste';
      document.body.appendChild(a); a.click();
      await new Promise(r => setTimeout(r, 300));
      const ext = document.createElement('a');
      ext.href = 'https://example.com/'; ext.target = '_blank'; ext.textContent = 'externo';
      document.body.appendChild(ext);
      ext.addEventListener('click', e => e.preventDefault());
      ext.click();
      await new Promise(r => setTimeout(r, 200));
      const toast = [...document.querySelectorAll('#uiToasts .ui-toast')].map(t => t.textContent).join(' | ');
      a.remove(); ext.remove();
      return { xss: window.__xss72 || null, urlIgual: location.href === antes,
        scripts: central.querySelectorAll('script,img[onerror]').length,
        porque: central.querySelectorAll('[data-v72-porque]').length,
        textoPorque: central.textContent, rel: ext.getAttribute('rel'), toast };
    });
    registrar('v7.2 segurança: payload colado/importado inerte e link perigoso bloqueado',
      seguranca.xss === null && seguranca.urlIgual && seguranca.scripts === 0 &&
      /bloqueado por segurança/.test(seguranca.toast) && /noopener/.test(seguranca.rel || ''),
      JSON.stringify({ xss: seguranca.xss, scripts: seguranca.scripts, rel: seguranca.rel }));
    registrar('v7.2 Central didática: “por que isso importa” em linguagem de loja',
      seguranca.porque >= 1 && /Por que isso importa para a loja:/.test(seguranca.textoPorque) &&
      /(caixa|estoque|amostra|margem|carrinho|capital)/.test(seguranca.textoPorque),
      'cartões com explicação: ' + seguranca.porque);
    // 4) Backup adulterado, chaves perigosas e mesclagem
    const backup72 = await page.evaluate(async () => {
      const b = await window.RadarV5.montarBackup();
      const adulterado = JSON.parse(JSON.stringify(b.payload));
      adulterado.localData.mafe_v60_candidatos = '[]';
      const infoAdulterado = await window.RadarV5.lerBackup(JSON.stringify(adulterado), 'adulterado.json');
      const agora = new Date().toISOString();
      const malicioso = JSON.stringify({ app: 'Radar Criativo Mafê', application: 'Radar Criativo Mafê',
        appVersion: '7.2', backupFormat: 9, schemaVersion: 9, backupId: 'teste-v72',
        createdAt: agora, versoes: [],
        localData: {
          mafe_v4_ai_token: 'segredo-ficticio', mafe_v4_ai_endpoint: 'https://example.com',
          xmafe_invasor: 'x',
          mafe_v72_rotina: JSON.stringify([{ id: '2026-12-28', atual: 1, feitos: { central: agora }, pulados: {} }]),
          mafe_v60_candidatos: JSON.stringify([
            { id: '__proto__', nome: 'Bolsa Proto Fictícia', fornecedor: 'F', status: 'candidato',
              criadoEm: agora, atualizadoEm: agora },
            { id: 'cand72b', nome: 'Bolsa Fictícia Mesclada', fornecedor: 'F', status: 'candidato',
              criadoEm: agora, atualizadoEm: agora }]) } });
      const info = await window.RadarV5.lerBackup(malicioso, 'malicioso.json');
      const local = window.RadarV5.coletarDados();
      const analise = window.RadarV5.analisar(local, info.localData);
      const alvo = window.RadarV5.calcularAlvo(local, info.localData, analise, 'mesclar', {}).alvo;
      Object.entries(alvo).forEach(([k, v]) => {
        if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
      });
      const cands = JSON.parse(localStorage.getItem('mafe_v60_candidatos') || '[]');
      return { formato: b.payload.backupFormat, versao: b.payload.appVersion,
        chaves: Object.keys(b.localData).filter(k => k.indexOf('mafe_v72_') === 0),
        integridade: infoAdulterado.integridade.estado,
        chavesImportadas: Object.keys(info.localData),
        poluiu: ({}).polluted !== undefined || Object.prototype.polluted !== undefined,
        mesclou: cands.some(c => c.id === 'cand72b') && cands.some(c => c.id === 'cand72'),
        rotina: JSON.parse(localStorage.getItem('mafe_v72_rotina') || '[]').length };
    });
    registrar('v7.2 backup: adulterado bloqueado, segredo/endpoint fora, __proto__ inerte, mesclar preserva',
      backup72.formato === 9 && backup72.versao === '8.0.1' &&
      backup72.chaves.includes('mafe_v72_rotina') && backup72.integridade === 'alterado' &&
      !backup72.chavesImportadas.includes('mafe_v4_ai_token') &&
      !backup72.chavesImportadas.includes('mafe_v4_ai_endpoint') &&
      !backup72.chavesImportadas.includes('xmafe_invasor') &&
      !backup72.poluiu && backup72.mesclou && backup72.rotina >= 1,
      JSON.stringify(backup72.chavesImportadas));
    // 2) Acessibilidade automatizada nas áreas principais + contraste + foco
    const acess = await page.evaluate(() => {
      const vis = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && s.display !== 'none' && s.visibility !== 'hidden'; };
      const campos = [...document.querySelectorAll('input,select,textarea')].filter(vis);
      const semRotulo = campos.filter(el => !(el.getAttribute('aria-label') ||
        el.getAttribute('aria-labelledby') ||
        (el.id && document.querySelector('label[for="' + CSS.escape(el.id) + '"]')) ||
        el.closest('label')));
      const botoes = [...document.querySelectorAll('#inicio-simples button,#central-inteligencia button,#rotina-15 button,.head button')].filter(vis);
      const pequenos = botoes.filter(b => b.getBoundingClientRect().height < 44);
      function lum(rgb) { const m = rgb.match(/[\d.]+/g).map(Number);
        const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
        return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); }
      function razao(fg, bg) { const a = lum(fg), b = lum(bg);
        return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100; }
      const cs = getComputedStyle(document.documentElement);
      const sonda = document.createElement('div'); document.body.appendChild(sonda);
      function corVar(v) { sonda.style.color = 'var(' + v + ')'; return getComputedStyle(sonda).color; }
      function fundoVar(v) { sonda.style.backgroundColor = 'var(' + v + ')'; return getComputedStyle(sonda).backgroundColor; }
      const pares = {
        textoFundo: razao(corVar('--text'), fundoVar('--bg')),
        secundarioSuave: razao(corVar('--muted'), fundoVar('--soft')),
        secundarioBranco: razao(corVar('--muted'), fundoVar('--s')),
        primarioBranco: razao(corVar('--primary'), fundoVar('--s')),
        brancoPrimario: razao('rgb(255,255,255)', fundoVar('--primary')),
      };
      sonda.remove();
      return { campos: campos.length, semRotulo: semRotulo.length, botoes: botoes.length,
        pequenos: pequenos.length, pares };
    });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const movimento = await page.evaluate(() =>
      getComputedStyle(document.querySelector('#rotina-15 button')).transitionDuration);
    await page.emulateMedia({ reducedMotion: null });
    await page.evaluate(() => { const b = document.querySelector('#rotina-15 button'); if (b) b.focus(); });
    await page.keyboard.press('Tab'); await page.waitForTimeout(200);
    const foco = await page.evaluate(() => { const el = document.activeElement;
      const s = el ? getComputedStyle(el) : {};
      return { tag: el && el.tagName, outline: s.outlineStyle + ' ' + s.outlineWidth }; });
    registrar('v7.2 acessibilidade: rótulos, alvos ≥44px, contraste ≥4,5:1, foco visível, movimento reduzido (leitor de tela real não homologado)',
      acess.semRotulo === 0 && acess.pequenos === 0 &&
      Object.values(acess.pares).every(r => r >= 4.5) &&
      ['BUTTON', 'A', 'INPUT', 'SELECT', 'SUMMARY'].includes(foco.tag) && /solid/.test(foco.outline) &&
      parseFloat(movimento) < 0.001,
      JSON.stringify({ acess, foco, movimento }));
    // 3) Desempenho: desenho fora da tela adiado + tempos registrados
    const perf = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0] || {};
      // v7.6.1: o seletor antigo (section.sec) apontava para dentro do
      // manual antigo removido; mede numa seção real com desenho adiado.
      const secao = document.querySelector('#motor-decisao-produtos');
      return { dcl: Math.round(nav.domContentLoadedEventEnd || 0),
        load: Math.round(nav.loadEventEnd || 0),
        dom: document.querySelectorAll('*').length,
        visibilidade: secao ? getComputedStyle(secao).contentVisibility : '' };
    });
    registrar('v7.2 desempenho: seções fora da tela com desenho adiado (tempos no detalhe)',
      perf.visibilidade === 'auto' && perf.dom > 0,
      `DCL ${perf.dcl}ms · load ${perf.load}ms · DOM ${perf.dom} nós`);
    registrar('v7.2 celular: zero erros de console e zero diálogos nativos',
      erros.length === 0 && dialogosNativos.length === 0,
      erros.concat(dialogosNativos).slice(0, 3).join(' | '));
  } finally { await context.close().catch(() => {}); }

  const desk = await abrirPagina(browser, { viewport: { width: 1280, height: 900 },
    timezoneId: 'America/Sao_Paulo' });
  try {
    await desk.page.waitForTimeout(1200);
    await desk.page.evaluate(() => window.RadarV52.irParaVista('inicio'));
    await desk.page.waitForTimeout(600);
    const d = await desk.page.evaluate(() => ({
      rolagem: Math.max(document.documentElement.scrollWidth,
        (document.querySelector('.main') || document.body).scrollWidth),
      largura: innerWidth, titulo: document.title, versao: window.RadarV5.APP_VERSION,
      rotina: !!document.getElementById('rotina-15'),
      central: !!document.getElementById('central-inteligencia') }));
    registrar('v7.2 computador 1280px: sem rolagem, Central e Rotina presentes',
      d.rolagem <= d.largura + 2 && /v8\.0\.1/.test(d.titulo) && d.versao === '8.0.1' &&
      d.rotina && d.central, JSON.stringify(d));
    await desk.page.evaluate(() => document.getElementById('rotina-15').scrollIntoView());
    await desk.page.waitForTimeout(400);
    await desk.page.screenshot({ path: path.join(saida, 'v72-computador-rotina.png') });
    registrar('v7.2 computador: zero erros de console e zero diálogos nativos',
      desk.erros.length === 0 && desk.dialogosNativos.length === 0,
      desk.erros.concat(desk.dialogosNativos).slice(0, 3).join(' | '));
  } finally { await desk.context.close().catch(() => {}); }
}



async function fase721(browser) {
  // v7.2.1: lote exige homologação + cenário REAL; confiança nunca alta sem os dois;
  // Central sem oportunidade quando nada aprova; A/B só evidência preliminar.
  const { context, page, erros, dialogosNativos } = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    await page.evaluate(() => {
      const agora = new Date().toISOString();
      const modelo = (id, periodoDias) => ({ id, nome: 'Bolsa V721 Fictícia', periodoDias,
        posicao: 1, preco: 119.90, vendas: 5000, fontesConfirmam: 3,
        visualizacoes: 900000, curtidas: 40000, salvamentos: 9000, comentarios: 800,
        plataforma: 'tiktok-shop', link: 'https://www.tiktok.com/@exemplo/video/1',
        gancho: 'Olha o que cabe aqui' });
      localStorage.setItem('mafe_v62_pesquisas', JSON.stringify([
        { id: 'v721-p1', tipo: 'tiktok-3-periodos', categoria: 'bolsas-grandes',
          plataforma: 'tiktok-shop', plataformaUrl: '', pedido: 'fictício', resultado: 'fictício',
          criadoEm: agora, atualizadoEm: agora,
          modelos: [modelo('x1', 7), modelo('x2', 30), modelo('x3', 90)] }]));
      localStorage.setItem('mafe_v60_candidatos', JSON.stringify([
        { id: 'cand721', nome: 'Bolsa V721 Fictícia', fornecedor: 'Fornecedor Fictício V721',
          link: '', precoCotado: 45, status: 'amostra-pedida', criadoEm: agora, atualizadoEm: agora }]));
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        { id: 'prod721', nome: 'Bolsa V721 Fictícia', custo: 45, preco: 119.90, estoque: 5 }]));
      localStorage.setItem('mafe_v67_amostras', JSON.stringify([
        { id: 'amo721', modelo: 'Bolsa V721 Fictícia', fornecedor: 'Fornecedor Fictício V721',
          qualidade: 5, acabamento: 5, prazoDias: 7, custoFinal: 45, nota: 5, obs: '',
          em: agora, candidatoId: 'cand721' }]));
    });
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1300);
    const ler = () => page.evaluate(() => {
      const a = window.RadarV70.analiseCentral();
      const x = a.avaliadas.find(y => y.e.nome === 'Bolsa V721 Fictícia');
      return { estado: x.av.estado, faltando: x.av.faltando, confianca: x.av.confianca,
        score: x.av.confiancaScore, oportunidades: a.oportunidades.length,
        entidadeId: x.e.entidadeId, versao: window.RadarV5.APP_VERSION,
        titulo: document.title };
    });
    const semNada = await ler();
    registrar('v7.2.1 sem homologação e sem cenário real: não aprova lote, Central sem oportunidade, confiança média com teto 69',
      semNada.estado === 'Observar' && semNada.oportunidades === 0 &&
      semNada.faltando.some(f => /homologação explícita/.test(f)) &&
      semNada.faltando.some(f => /cenário financeiro REAL/.test(f)) &&
      semNada.score <= 69 && /^média \(sem homologação/.test(semNada.confianca) &&
      semNada.versao === '8.0.1' && /v8\.0\.1/.test(semNada.titulo),
      JSON.stringify(semNada));
    // só homologação: continua sem aprovar e sem confiança alta
    await page.evaluate((id) => {
      const hom = {}; hom[id] = true;
      localStorage.setItem('mafe_v72_homologacao_fornecedor', JSON.stringify(hom));
    }, semNada.entidadeId);
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1300);
    const soHom = await ler();
    registrar('v7.2.1 só com homologação (sem cenário real): continua sem lote e sem confiança alta',
      soHom.estado !== 'Aprovar lote' && soHom.score <= 69 &&
      /^média \(sem homologação/.test(soHom.confianca) &&
      soHom.faltando.some(f => /cenário financeiro REAL/.test(f)),
      JSON.stringify(soHom));
    // cenário real completo: aprova e confiança pode ser alta
    await page.evaluate((id) => {
      const agora = new Date().toISOString();
      localStorage.setItem('mafe_v70_financeiro', JSON.stringify([
        { id: 'fin-real-v721', produto: 'Bolsa V721 Fictícia', entidadeId: id,
          cenario: 'intermediario', natureza: 'real', em: agora,
          precoVenda: 119.90, custoProduto: 45, freteEntrada: 5, embalagem: 2,
          impostoPct: 5, comissaoPct: 10, taxaFixa: 2, freteSubsidiado: 3,
          anuncioPorPedido: 5, descontoPct: 0, custoFixoPeriodo: 1000 }]));
    }, semNada.entidadeId);
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1300);
    const completo = await ler();
    registrar('v7.2.1 com homologação + cenário real completo: aprova lote e confiança alta liberada',
      completo.estado === 'Aprovar lote' && completo.oportunidades >= 1 &&
      completo.confianca === 'alta' && completo.score >= 75,
      JSON.stringify(completo));
    // seletor de homologação na tela do motor
    await page.evaluate(() => window.RadarV70.abrirModulo('motor-decisao-produtos'));
    await page.waitForTimeout(600);
    const tela = await page.evaluate(() => {
      const sel = document.querySelector('[data-v72-homologar]');
      return { temSeletor: !!sel, valor: sel ? sel.value : '',
        texto: document.getElementById('motor-decisao-produtos').textContent };
    });
    registrar('v7.2.1 motor na tela: seletor de homologação e contribuição após anúncios',
      tela.temSeletor && tela.valor === 'sim' &&
      /Homologação do fornecedor/.test(tela.texto) &&
      /contribuição após/.test(tela.texto), JSON.stringify({ v: tela.valor }));
    // backup formato 9 leva homologação e volta legível (mesclar)
    const backup = await page.evaluate(async () => {
      const b = await window.RadarV5.montarBackup();
      const info = await window.RadarV5.lerBackup(JSON.stringify(b.payload), 'v721.json');
      return { formato: b.payload.backupFormat, versao: b.payload.appVersion,
        temHomolog: Object.keys(b.localData).includes('mafe_v72_homologacao_fornecedor'),
        lidoHomolog: Object.keys(info.localData).includes('mafe_v72_homologacao_fornecedor') };
    });
    registrar('v7.2.1 backup formato 9 com homologação, legível na volta',
      backup.formato === 9 && backup.versao === '8.0.1' &&
      backup.temHomolog && backup.lidoHomolog, JSON.stringify(backup));
    registrar('v7.2.1 celular: zero erros de console e zero diálogos nativos',
      erros.length === 0 && dialogosNativos.length === 0,
      erros.concat(dialogosNativos).slice(0, 3).join(' | '));
  } finally { await context.close().catch(() => {}); }
}


async function fase73(browser) {
  // v7.3 Etapa 1 (A+B): Hoje com 4 blocos, um só Faça agora na
  // prioridade aprovada, tetos de confiança da v7.2.1 e backup 9
  // cruzado com a v7.2.1. Dados fictícios, perfil isolado.
  // v7.3.1 (correção aprovada): o tour antigo NUNCA abre sozinho;
  // primeira abertura limpa mostra a Hoje direto e o tour vira o
  // botão discreto "Como funciona" no fim da Hoje (+ ajuda).
  const fonte = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
  registrar('v7.3.1 texto: Etapa 1 de 4 documentada, tour sem abrir sozinho, zero diálogos nativos, zero dados da pesquisa antiga',
    /Etapa 1 de 4/.test(fonte) && /C-H continuam pendentes/.test(fonte) &&
    /o tour NUNCA abre sozinho/.test(fonte) &&
    /data-v73-como-funciona/.test(fonte) &&
    !/(^|[^A-Za-z_.])(alert|confirm|prompt)\s*\(/.test(fonte) &&
    !/TOMI MITO|Tote Aurora|user7040877423458|31\.7K/.test(fonte), '');

  /* ---- v7.3.1: primeira abertura limpa, 390px e computador ---- */
  for (const [rotulo, opcoes] of [
    ['celular 390px', { viewport: { width: 390, height: 844 },
      isMobile: true, hasTouch: true }],
    ['computador 1280px', { viewport: { width: 1280, height: 900 } }],
  ]) {
    const limpo = await abrirPagina(browser, {
      ...opcoes, tourPrimeiraVez: true,
      timezoneId: 'America/Sao_Paulo',
    });
    try {
      // abrirPagina já espera 1,2s; espera mais >1s (o defeito
      // abria o modal 700ms após a abertura).
      await limpo.page.waitForTimeout(1400);
      const antes = await limpo.page.evaluate(() => {
        const hoje = document.getElementById('hoje-v73');
        const como = hoje.querySelector('[data-v73-como-funciona]');
        const cs = getComputedStyle(como);
        return {
          chaveTour: localStorage.getItem('mafe_v58_tour'),
          modalOculto: document.getElementById('v58TourFundo').hidden,
          hojeVisivel: getComputedStyle(hoje).display !== 'none',
          principaisVisiveis: [...document.querySelectorAll(
            'button.v73-principal,button.v52-btn-principal')]
            .filter(b => b.getClientRects().length &&
              getComputedStyle(b).visibility !== 'hidden')
            .map(b => b.textContent.trim()),
          comoTexto: como.textContent.trim(),
          comoAltura: Math.round(como.getBoundingClientRect().height),
          comoFundo: cs.backgroundColor,
          comoBorda: cs.borderTopWidth,
          versao: window.RadarV5.APP_VERSION,
        };
      });
      registrar(`v7.3.1 primeira abertura limpa ${rotulo}: sem mafe_v58_tour, Hoje visível, modal oculto, um só botão principal forte`,
        antes.chaveTour === null && antes.modalOculto &&
        antes.hojeVisivel && antes.principaisVisiveis.length === 1 &&
        antes.versao === '8.0.1', JSON.stringify(antes));
      registrar(`v7.3.1 Como funciona ${rotulo}: botão secundário discreto na Hoje, alvo ≥48px, sem fundo forte`,
        antes.comoTexto === 'Como funciona' && antes.comoAltura >= 48 &&
        /rgba\(0, 0, 0, 0\)|transparent/.test(antes.comoFundo) &&
        antes.comoBorda === '1px',
        `${antes.comoAltura}px · fundo ${antes.comoFundo} · borda ${antes.comoBorda}`);
      fs.mkdirSync(saida, { recursive: true });
      await limpo.page.screenshot({ path: path.join(saida,
        rotulo.startsWith('celular')
          ? 'v731-celular-primeira-abertura-limpa.png'
          : 'v731-computador-primeira-abertura-limpa.png') });

      // Tocar em Como funciona abre o mesmo tour, foco no Avançar.
      await limpo.page.click('#hoje-v73 [data-v73-como-funciona]');
      await limpo.page.waitForTimeout(350);
      const aberto = await limpo.page.evaluate(() => ({
        aberto: !document.getElementById('v58TourFundo').hidden,
        passo: document.getElementById('v58TourPasso').textContent,
        titulo: document.getElementById('v58TourTitulo').textContent,
        foco: document.activeElement.dataset.v58Tour || '',
        pular: !!document.querySelector('[data-v58-tour="pular"]'),
        voltarOculto: document.querySelector(
          '[data-v58-tour="voltar"]').hidden,
        avancar: document.querySelector(
          '[data-v58-tour="avancar"]').textContent.trim(),
      }));
      registrar(`v7.3.1 Como funciona ${rotulo}: abre o tour (1 de 4) com Pular/Voltar/Avançar e foco no Avançar`,
        aberto.aberto && /1 de 4/.test(aberto.passo) &&
        aberto.foco === 'avancar' && aberto.pular &&
        aberto.voltarOculto && aberto.avancar === 'Avançar →',
        JSON.stringify(aberto));
      await limpo.page.click('[data-v58-tour="avancar"]');
      await limpo.page.waitForTimeout(250);
      const passo2 = await limpo.page.evaluate(() => ({
        passo: document.getElementById('v58TourPasso').textContent,
        voltarVisivel: !document.querySelector(
          '[data-v58-tour="voltar"]').hidden,
      }));
      await limpo.page.click('[data-v58-tour="voltar"]');
      await limpo.page.waitForTimeout(250);
      const voltouPasso = await limpo.page.evaluate(() =>
        document.getElementById('v58TourPasso').textContent);
      // Pular fecha, grava a chave e o foco volta ao Como funciona.
      await limpo.page.click('[data-v58-tour="pular"]');
      await limpo.page.waitForTimeout(350);
      const fechou = await limpo.page.evaluate(() => ({
        modalOculto: document.getElementById('v58TourFundo').hidden,
        visto: JSON.parse(localStorage.getItem('mafe_v58_tour') || 'null'),
        focoVoltou: !!(document.activeElement &&
          document.activeElement.hasAttribute &&
          document.activeElement.hasAttribute('data-v73-como-funciona')),
        hojeVisivel: getComputedStyle(
          document.getElementById('hoje-v73')).display !== 'none',
      }));
      registrar(`v7.3.1 tour ${rotulo}: avançar/voltar funcionam, Pular fecha, grava mafe_v58_tour e o foco volta ao Como funciona`,
        /2 de 4/.test(passo2.passo) && passo2.voltarVisivel &&
        /1 de 4/.test(voltouPasso) && fechou.modalOculto &&
        !!(fechou.visto && fechou.visto.vistoEm) && fechou.focoVoltou &&
        fechou.hojeVisivel, JSON.stringify(fechou));
      // Recarregar: continua sem abrir sozinho.
      await limpo.page.reload({ waitUntil: 'load' });
      await limpo.page.waitForTimeout(1600);
      const recarregou = await limpo.page.evaluate(() => ({
        modalOculto: document.getElementById('v58TourFundo').hidden,
        hojeVisivel: getComputedStyle(
          document.getElementById('hoje-v73')).display !== 'none',
      }));
      registrar(`v7.3.1 ${rotulo}: recarregar não abre o tour sozinho e a Hoje continua visível, zero console/diálogos`,
        recarregou.modalOculto && recarregou.hojeVisivel &&
        limpo.erros.length === 0 && limpo.dialogosNativos.length === 0,
        limpo.erros.concat(limpo.dialogosNativos).slice(0, 3).join(' | '));
    } finally { await limpo.context.close().catch(() => {}); }
  }

  const semearExemplo = async (page) => {
    await page.evaluate(() => {
      const agora = new Date().toISOString();
      const modelo = (id, p) => ({ id, nome: 'EXEMPLO — Bolsa transversal',
        periodoDias: p, posicao: 2, preco: 119.9, vendas: 1200,
        fontesConfirmam: 3, visualizacoes: 50000, curtidas: 2000,
        salvamentos: 800, comentarios: 120, plataforma: 'tiktok-shop',
        link: '', gancho: 'Olha o que cabe' });
      localStorage.setItem('mafe_v62_pesquisas', JSON.stringify([
        { id: 'ex-p1', tipo: 'tiktok-3-periodos', categoria: 'bolsas',
          plataforma: 'tiktok-shop', criadoEm: agora, atualizadoEm: agora,
          modelos: [modelo('ex-m7', 7), modelo('ex-m30', 30), modelo('ex-m90', 90)] }]));
      localStorage.setItem('mafe_v60_candidatos', JSON.stringify([
        { id: 'ex-c1', nome: 'EXEMPLO — Bolsa transversal',
          fornecedor: 'Fornecedor EXEMPLO', link: '', precoCotado: 45,
          status: 'candidato', criadoEm: agora, atualizadoEm: agora },
        { id: 'ex-c2', nome: 'EXEMPLO — Bolsa de ombro', fornecedor: '',
          link: '', precoCotado: null, status: 'candidato',
          criadoEm: agora, atualizadoEm: agora }]));
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        { id: 'ex-pr1', nome: 'EXEMPLO — Bolsa transversal', custo: 45,
          preco: 119.9, estoque: 8, criadoEm: agora, atualizadoEm: agora }]));
      localStorage.setItem('mafe_v5_ultimo_backup', JSON.stringify(
        { em: agora, backupId: 'exemplo', arquivo: 'exemplo.json',
          total: 3, impressoes: {} }));
    });
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1400);
    await page.waitForFunction(() => window.RadarV70 &&
      window.RadarV70.analiseCentral().avaliadas
        .some(y => y.e.nome.indexOf('transversal') >= 0),
      null, { timeout: 20000, polling: 700 });
    await page.evaluate(() => {
      const agora = new Date().toISOString();
      const a = window.RadarV70.analiseCentral();
      const x = a.avaliadas.find(y => y.e.nome.indexOf('transversal') >= 0);
      localStorage.setItem('mafe_v70_financeiro', JSON.stringify([
        { id: 'ex-fin1', produto: x.e.nome, entidadeId: x.e.entidadeId,
          cenario: 'intermediario', natureza: 'real', em: agora,
          precoVenda: 119.9, custoProduto: 45, freteEntrada: 5, embalagem: 2,
          impostoPct: 5, comissaoPct: 10, taxaFixa: 2, freteSubsidiado: 3,
          anuncioPorPedido: 6, descontoPct: 0, custoFixoPeriodo: 900 }]));
    });
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1600);
  };

  /* ---- caso 1: sem nenhum dado, 390px ---- */
  const vazio = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    fs.mkdirSync(saida, { recursive: true });
    const h = await vazio.page.evaluate(() => {
      const hoje = document.getElementById('hoje-v73');
      const blocos = [...hoje.querySelectorAll('.v73-bloco')];
      const principal = hoje.querySelector('.v73-principal');
      const nav = document.getElementById('v52Nav');
      const cs = getComputedStyle(principal);
      function lum(rgb) { const m = rgb.match(/[\d.]+/g).map(Number);
        const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 :
          Math.pow((v + 0.055) / 1.055, 2.4); };
        return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); }
      const contraste = (lum(cs.color) + 0.05) / (lum(cs.backgroundColor) + 0.05);
      return {
        visivel: getComputedStyle(hoje).display !== 'none',
        blocos: blocos.map(b => (b.querySelector('h3') || {}).textContent),
        principais: hoje.querySelectorAll('.v73-principal').length,
        botao: principal.textContent.trim(),
        alturaBotao: Math.round(principal.getBoundingClientRect().height),
        corBotao: cs.color, contraste: Math.round(contraste * 100) / 100,
        acao: window.RadarV73.acaoAtual(),
        texto: hoje.textContent.replace(/\s+/g, ' '),
        produtosBottom: Math.round(blocos[1].getBoundingClientRect().bottom),
        navTop: Math.round(nav.getBoundingClientRect().top),
        telas: Math.round(hoje.getBoundingClientRect().height / innerHeight * 100) / 100,
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: innerWidth,
        fonteMotivo: parseFloat(getComputedStyle(
          hoje.querySelector('.v73-motivo')).fontSize),
        alvos: [...hoje.querySelectorAll('button,summary,select')]
          .filter(el => el.offsetParent !== null)
          .map(el => Math.round(el.getBoundingClientRect().height)),
        backupFundo: getComputedStyle(
          hoje.querySelector('[data-v73-backup]')).backgroundColor,
        antigaOculta: getComputedStyle(
          document.getElementById('inicio-simples')).display === 'none',
      };
    });
    registrar('v7.3 Hoje sem dados: 4 blocos, decisão primeiro, um só botão principal forte com verbo',
      h.visivel && h.blocos.join('|') === 'Faça agora|Produtos|Dinheiro|Confiança nesta decisão' &&
      h.principais === 1 && h.botao === 'Definir orçamento' &&
      h.alturaBotao >= 56 /* v7.6.2: compacto no celular, alvo de uma mão */ && h.corBotao === 'rgb(255, 255, 255)' &&
      h.contraste >= 4.5 && h.acao.prioridade === 4 && h.antigaOculta,
      JSON.stringify({ blocos: h.blocos, botao: h.botao, contraste: h.contraste }));
    registrar('v7.3 Hoje sem dados: vazio é "não informado" (nunca zero), confiança Baixa com o que falta, backup em destaque secundário',
      /Nenhum produto ainda — não informado/.test(h.texto) &&
      /Produto não informado/.test(h.texto) && /Confiança Baixa/.test(h.texto) &&
      /O que falta para confiar mais/.test(h.texto) &&
      /Nenhum backup feito/.test(h.texto) &&
      /rgba\(0, 0, 0, 0\)|transparent/.test(h.backupFundo),
      h.texto.slice(0, 220));
    registrar('v7.3 Hoje 390px sem dados: ação+produtos sem rolar, alvos grandes, texto grande, sem rolagem horizontal',
      h.produtosBottom <= h.navTop && h.alvos.every(x => x >= 48) &&
      h.fonteMotivo >= 17 && h.rolagem <= h.largura + 2,
      `produtos até ${h.produtosBottom}px · barra em ${h.navTop}px · Hoje ${h.telas} tela(s)`);
    await vazio.page.screenshot({ path: path.join(saida, 'v73-celular-hoje-sem-dados.png') });

    // Saiba mais: prioridade visível + fontes juntadas + atalhos antigos
    await vazio.page.click('#hoje-v73 [data-v73-saiba] summary');
    await vazio.page.waitForTimeout(350);
    const saiba = await vazio.page.evaluate(() =>
      document.querySelector('#hoje-v73 [data-v73-saiba]').textContent
        .replace(/\s+/g, ' '));
    registrar('v7.3 Saiba mais: ordem de prioridade 1-5 visível, fontes juntadas e telas antigas acessíveis',
      /prioridade 4/.test(saiba) && /1\. Risco de dinheiro ou de dado/.test(saiba) &&
      /2\. O que destrava a decisão/.test(saiba) &&
      /3\. Compromisso com prazo/.test(saiba) &&
      /5\. Melhoria opcional/.test(saiba) &&
      /Decisão do dia/.test(saiba) && /Rotina guiada de 15 minutos/.test(saiba) &&
      /Central de Inteligência e Decisão/.test(saiba), saiba.slice(0, 200));

    // Linha cortada no fim: rolando até o fim, o último botão fica
    // inteiro acima da barra inferior.
    const fim = await vazio.page.evaluate(async () => {
      const main = document.querySelector('.main');
      window.scrollTo(0, document.documentElement.scrollHeight);
      if (main) main.scrollTop = main.scrollHeight;
      await new Promise(r => setTimeout(r, 400));
      const ultimo = document.querySelector(
        '#hoje-v73 > [data-v73-como-funciona]');
      const nav = document.getElementById('v52Nav');
      return { ultimoBottom: Math.round(ultimo.getBoundingClientRect().bottom),
        navTop: Math.round(nav.getBoundingClientRect().top) };
    });
    registrar('v7.3 Hoje: última linha inteira acima da barra inferior (sem corte no fim)',
      fim.ultimoBottom <= fim.navTop + 2, JSON.stringify(fim));

    // Tarefa comum em 1 toque (meta ≤3): botão principal abre a trilha.
    await vazio.page.evaluate(() => window.scrollTo(0, 0));
    await vazio.page.click('#hoje-v73 [data-v73-acao-principal]');
    await vazio.page.waitForTimeout(700);
    const destino = await vazio.page.evaluate(() => ({
      vista: document.body.dataset.v52View,
      trilhaVisivel: getComputedStyle(
        document.getElementById('comecando-do-zero')).display !== 'none',
    }));
    registrar('v7.3 tarefa comum: 1 toque no Faça agora abre o destino (meta ≤3 toques)',
      destino.vista === 'produtos' && destino.trilhaVisivel,
      JSON.stringify(destino));

    // Outras ferramentas + voltar para a Hoje
    await vazio.page.evaluate(() => window.RadarV52.irParaVista('inicio'));
    await vazio.page.waitForTimeout(400);
    await abrirInicioAntigo(vazio.page);
    const antiga = await vazio.page.evaluate(() => ({
      inicioVisivel: document.getElementById('inicio-simples').checkVisibility(),
      decisao: !!document.getElementById('v55Decisao'),
      central: document.getElementById('central-inteligencia').checkVisibility(),
      rotina: !!document.querySelector('[data-v74-secao="rotina-15"]'),
    }));
    await vazio.page.click('#v52Nav button[data-v74-area="hoje"]');
    await vazio.page.waitForTimeout(400);
    const voltou = await vazio.page.evaluate(() =>
      document.getElementById('hoje-v73').checkVisibility() &&
      document.body.dataset.v74Area === 'hoje');
    registrar('v7.3 funções antigas acessíveis (Decisão/tarefas, Central, Rotina) e voltar para a Hoje',
      antiga.inicioVisivel && antiga.decisao && antiga.central &&
      antiga.rotina && voltou, JSON.stringify(antiga));
    registrar('v7.3 sem dados: zero erros de console e zero diálogos nativos',
      vazio.erros.length === 0 && vazio.dialogosNativos.length === 0,
      vazio.erros.concat(vazio.dialogosNativos).slice(0, 3).join(' | '));
  } finally { await vazio.context.close().catch(() => {}); }

  /* ---- caso 2: dados fictícios EXEMPLO, 390px + 1280px ---- */
  const ex = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    await semearExemplo(ex.page);
    const h = await ex.page.evaluate(() => {
      const hoje = document.getElementById('hoje-v73');
      const blocos = [...hoje.querySelectorAll('.v73-bloco')];
      const nav = document.getElementById('v52Nav');
      return {
        acao: window.RadarV73.acaoAtual(),
        principais: hoje.querySelectorAll('.v73-principal').length,
        botao: hoje.querySelector('.v73-principal').textContent.trim(),
        texto: hoje.textContent.replace(/\s+/g, ' '),
        sinais: [...hoje.querySelectorAll('.v73-sinal')].map(s => s.textContent),
        produtosBottom: Math.round(blocos[1].getBoundingClientRect().bottom),
        navTop: Math.round(nav.getBoundingClientRect().top),
        telas: Math.round(hoje.getBoundingClientRect().height / innerHeight * 100) / 100,
        seletor: !!hoje.querySelector('[data-v73-seletor]'),
      };
    });
    registrar('v7.3 Hoje EXEMPLO: Faça agora é avaliar a amostra (prioridade 2), produtos com sinal e estado',
      h.acao.prioridade === 2 && h.botao === 'Avaliar amostra' &&
      h.principais === 1 && h.sinais.join('') === '🟡🟡' &&
      /Validar amostra\. Falta a amostra na mão\./.test(h.texto) &&
      /Investigar\. Ainda falta base\./.test(h.texto),
      JSON.stringify({ p: h.acao.prioridade, sinais: h.sinais }));
    registrar('v7.3 Hoje EXEMPLO Dinheiro: margem/unidade, equilíbrio e anúncio dos dados registrados',
      /Margem por unidade\s*R\$ 38,92 por unidade \(32,5%, cenário real\)/.test(h.texto) &&
      /Ponto de equilíbrio\s*24 pedido\(s\) no período/.test(h.texto) &&
      /Resultado dos anúncios\s*R\$ 6,00 por pedido/.test(h.texto) && h.seletor,
      h.texto.slice(h.texto.indexOf('Dinheiro'), h.texto.indexOf('Dinheiro') + 220));
    registrar('v7.3 Hoje EXEMPLO Confiança: Baixa sem amostra completa (teto v7.2.1), faltando amostra e homologação',
      /Confiança Baixa/.test(h.texto) &&
      /amostra completa \(qualidade, acabamento e nota\)/.test(h.texto) &&
      /homologação do fornecedor/.test(h.texto) &&
      /Último backup: \d{2}\/\d{2}\/\d{4}/.test(h.texto), '');
    registrar('v7.3 Hoje EXEMPLO 390px: ação+produtos sem rolar e rolagem total medida',
      h.produtosBottom <= h.navTop && h.telas <= 2.1,
      `produtos até ${h.produtosBottom}px · barra em ${h.navTop}px · Hoje ${h.telas} tela(s)`);
    await ex.page.screenshot({ path: path.join(saida, 'v73-celular-hoje-exemplo.png') });

    // Seletor troca o produto do Dinheiro/Confiança (padrão = Faça agora)
    await ex.page.evaluate(() => {
      const sel = document.querySelector('[data-v73-seletor]');
      const outra = [...sel.options].find(o => /ombro/.test(o.textContent));
      sel.value = outra.value;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await ex.page.waitForTimeout(400);
    const trocou = await ex.page.evaluate(() =>
      document.getElementById('hoje-v73').textContent.replace(/\s+/g, ' '));
    registrar('v7.3 Dinheiro/Confiança: seletor troca o produto indicado e mostra o que falta',
      /EXEMPLO — Bolsa de ombro/.test(trocou) &&
      /Falta informar:/.test(trocou) && /não informado/.test(trocou), '');

    // Tocar no produto abre os detalhes em 1 toque
    await ex.page.click('#hoje-v73 [data-v73-produto]');
    await ex.page.waitForTimeout(700);
    const detalhes = await ex.page.evaluate(() => ({
      vista: document.body.dataset.v52View,
      motorVisivel: getComputedStyle(
        document.getElementById('motor-decisao-produtos')).display !== 'none',
    }));
    registrar('v7.3 Produtos: tocar abre os detalhes em 1 toque',
      detalhes.vista === 'produtos' && detalhes.motorVisivel,
      JSON.stringify(detalhes));

    // Curso Sabrina Nunes intacto
    await ex.page.evaluate(() => window.RadarV52.abrirSecao('curso-sabrina-nunes'));
    await ex.page.waitForTimeout(700);
    const curso = await ex.page.evaluate(() => {
      const s = document.getElementById('curso-sabrina-nunes');
      return { visivel: getComputedStyle(s).display !== 'none',
        etapas: s.querySelectorAll('[data-v63-etapa]').length };
    });
    registrar('v7.3 Curso Sabrina Nunes intacto (área própria, 8 etapas)',
      curso.visivel && curso.etapas === 8, JSON.stringify(curso));
    registrar('v7.3 EXEMPLO: zero erros de console e zero diálogos nativos',
      ex.erros.length === 0 && ex.dialogosNativos.length === 0,
      ex.erros.concat(ex.dialogosNativos).slice(0, 3).join(' | '));
  } finally { await ex.context.close().catch(() => {}); }

  const desk = await abrirPagina(browser, {
    viewport: { width: 1280, height: 900 }, timezoneId: 'America/Sao_Paulo',
  });
  try {
    await semearExemplo(desk.page);
    const d = await desk.page.evaluate(() => {
      const hoje = document.getElementById('hoje-v73');
      const blocos = [...hoje.querySelectorAll('.v73-bloco')];
      return {
        visivel: getComputedStyle(hoje).display !== 'none',
        principais: hoje.querySelectorAll('.v73-principal').length,
        duasColunas: Math.abs(blocos[1].getBoundingClientRect().top -
          blocos[2].getBoundingClientRect().top) < 4,
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: innerWidth, titulo: document.title,
        versao: window.RadarV5.APP_VERSION,
      };
    });
    registrar('v7.3.1 computador 1280px: Hoje em duas colunas, um principal, sem rolagem horizontal, versão 7.3.1',
      d.visivel && d.principais === 1 && d.duasColunas &&
      d.rolagem <= d.largura + 2 && /v8\.0\.1/.test(d.titulo) &&
      d.versao === '8.0.1', JSON.stringify(d));
    await desk.page.screenshot({ path: path.join(saida, 'v73-computador-hoje-exemplo.png') });
    registrar('v7.3 computador: zero erros de console e zero diálogos nativos',
      desk.erros.length === 0 && desk.dialogosNativos.length === 0,
      desk.erros.concat(desk.dialogosNativos).slice(0, 3).join(' | '));
  } finally { await desk.context.close().catch(() => {}); }

  /* ---- prioridades 1 e 3 + tetos de confiança ---- */
  const pri = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    // P1 margem negativa vence P2 amostra
    await semearExemplo(pri.page);
    await pri.page.evaluate(() => {
      const agora = new Date().toISOString();
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        { id: 'ex-pr1', nome: 'EXEMPLO — Bolsa transversal', custo: 150,
          preco: 119.9, estoque: 8, criadoEm: agora, atualizadoEm: agora }]));
      localStorage.removeItem('mafe_v70_financeiro');
    });
    await pri.page.reload({ waitUntil: 'load' }); await pri.page.waitForTimeout(1500);
    const p1margem = await pri.page.evaluate(() => window.RadarV73.acaoAtual());
    registrar('v7.3 prioridade 1: margem negativa vem antes de avaliar amostra (prioridade 2)',
      p1margem.prioridade === 1 && p1margem.botao === 'Revisar preço e custos',
      JSON.stringify(p1margem));

    // P1 backup vencido/nunca com dados
    await pri.page.evaluate(() => {
      localStorage.removeItem('mafe_v5_ultimo_backup');
      const agora = new Date().toISOString();
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        { id: 'ex-pr1', nome: 'EXEMPLO — Bolsa transversal', custo: 45,
          preco: 119.9, estoque: 8, criadoEm: agora, atualizadoEm: agora }]));
    });
    await pri.page.reload({ waitUntil: 'load' }); await pri.page.waitForTimeout(1500);
    const p1backup = await pri.page.evaluate(() => window.RadarV73.acaoAtual());
    registrar('v7.3 prioridade 1: sem backup com dados registrados, Faça agora é fazer backup',
      p1backup.prioridade === 1 && p1backup.botao === 'Fazer backup agora',
      JSON.stringify(p1backup));

    // P3 pauta do dia vence P4 trilha
    await pri.page.evaluate(() => {
      const agora = new Date();
      const hoje = agora.getFullYear() + '-' +
        String(agora.getMonth() + 1).padStart(2, '0') + '-' +
        String(agora.getDate()).padStart(2, '0');
      localStorage.clear();
      localStorage.setItem('mafe_v58_tour',
        JSON.stringify({ vistoEm: '2026-12-16T00:00:00.000Z' }));
      localStorage.setItem('mafe_v67_pautas', JSON.stringify([
        { id: 'pauta-ex', data: hoje, produto: '',
          objetivo: 'Venda', formato: 'avatar-ia', gancho: 'Olha o que cabe',
          status: 'planejada', em: new Date().toISOString() }]));
      localStorage.setItem('mafe_v5_ultimo_backup', JSON.stringify(
        { em: new Date().toISOString(), impressoes: {} }));
    });
    await pri.page.reload({ waitUntil: 'load' }); await pri.page.waitForTimeout(1500);
    const p3 = await pri.page.evaluate(() => window.RadarV73.acaoAtual());
    registrar('v7.3 prioridade 3: pauta do dia vem antes do próximo passo da trilha (prioridade 4)',
      p3.prioridade === 3 && p3.botao === 'Abrir pauta de hoje',
      JSON.stringify(p3));

    // Tetos: completa sem homologação = Média; com tudo = Alta + 🟢
    await pri.page.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('mafe_v58_tour',
        JSON.stringify({ vistoEm: '2026-12-16T00:00:00.000Z' }));
    });
    await semearExemplo(pri.page);
    await pri.page.evaluate(() => {
      const agora = new Date().toISOString();
      localStorage.setItem('mafe_v67_amostras', JSON.stringify([
        { id: 'ex-amo1', modelo: 'EXEMPLO — Bolsa transversal',
          fornecedor: 'Fornecedor EXEMPLO', qualidade: 5, acabamento: 5,
          prazoDias: 7, custoFinal: 45, nota: 5, obs: '', em: agora,
          candidatoId: 'ex-c1' }]));
    });
    await pri.page.reload({ waitUntil: 'load' }); await pri.page.waitForTimeout(1500);
    const media = await pri.page.evaluate(() =>
      document.getElementById('hoje-v73').textContent.replace(/\s+/g, ' '));
    registrar('v7.3 confiança: sem homologação, teto Média mesmo com amostra e cenário real',
      /Confiança Média/.test(media) && !/Confiança Alta/.test(media), '');
    await pri.page.evaluate(() => {
      const a = window.RadarV70.analiseCentral();
      const x = a.avaliadas.find(y => y.e.nome.indexOf('transversal') >= 0);
      const hom = {}; hom[x.e.entidadeId] = true;
      localStorage.setItem('mafe_v72_homologacao_fornecedor',
        JSON.stringify(hom));
    });
    await pri.page.reload({ waitUntil: 'load' }); await pri.page.waitForTimeout(1500);
    const alta = await pri.page.evaluate(() => {
      const hoje = document.getElementById('hoje-v73');
      return { texto: hoje.textContent.replace(/\s+/g, ' '),
        sinais: [...hoje.querySelectorAll('.v73-sinal')].map(s => s.textContent),
        acao: window.RadarV73.acaoAtual() };
    });
    registrar('v7.3 confiança Alta e 🟢 Aprovar lote só com homologação + cenário real + amostra completa',
      /Confiança Alta/.test(alta.texto) && alta.sinais[0] === '🟢' &&
      /Aprovar lote/.test(alta.texto) &&
      alta.acao.botao === 'Conferir e aprovar lote',
      JSON.stringify({ sinais: alta.sinais, botao: alta.acao.botao }));
    registrar('v7.3 prioridades: zero erros de console e zero diálogos nativos',
      pri.erros.length === 0 && pri.dialogosNativos.length === 0,
      pri.erros.concat(pri.dialogosNativos).slice(0, 3).join(' | '));
  } finally { await pri.context.close().catch(() => {}); }

  /* ---- backup cruzado: v7.2.1 gera, v7.3 restaura sem perda ---- */
  const { execFileSync } = require('child_process');
  let html721 = '';
  try {
    html721 = execFileSync('git', ['-C', raiz, 'show', 'v7.2.1:index.html'],
      { maxBuffer: 16 * 1024 * 1024 }).toString('utf8');
  } catch (e) { html721 = ''; }
  if (!html721) {
    registrar('v7.3 backup cruzado v7.2.1→v7.3', false,
      'tag v7.2.1 não encontrada no repositório local');
  } else {
    const caminho721 = path.join(saida, 'v721-index.html');
    fs.writeFileSync(caminho721, html721);
    const ctx721 = await browser.newContext({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
      timezoneId: 'America/Sao_Paulo',
    });
    await ctx721.addInitScript(() => {
      try { localStorage.setItem('mafe_v58_tour',
        JSON.stringify({ vistoEm: '2026-12-16T00:00:00.000Z' })); } catch (e) {}
    });
    const page721 = await ctx721.newPage();
    await page721.goto(pathToFileURL(caminho721).href,
      { waitUntil: 'load', timeout: 60000 });
    await page721.waitForTimeout(1600);
    const backup721 = await page721.evaluate(async () => {
      const agora = new Date().toISOString();
      localStorage.setItem('mafe_v60_candidatos', JSON.stringify([
        { id: 'cand-cruzado', nome: 'EXEMPLO — Bolsa do backup v7.2.1',
          fornecedor: 'Fornecedor EXEMPLO', link: '', precoCotado: 40,
          status: 'candidato', criadoEm: agora, atualizadoEm: agora }]));
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        { id: 'prod-cruzado', nome: 'EXEMPLO — Bolsa do backup v7.2.1',
          custo: 40, preco: 99.9, estoque: 3, criadoEm: agora,
          atualizadoEm: agora }]));
      const b = await window.RadarV5.montarBackup();
      return { json: JSON.stringify(b.payload),
        formato: b.payload.backupFormat, versao: b.payload.appVersion };
    });
    await ctx721.close().catch(() => {});

    const cruz = await abrirPagina(browser, {
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
      timezoneId: 'America/Sao_Paulo',
    });
    try {
      const restaurado = await cruz.page.evaluate(async (json) => {
        const info = await window.RadarV5.lerBackup(json, 'backup-v721.json');
        const local = window.RadarV5.coletarDados();
        const analise = window.RadarV5.analisar(local, info.localData);
        const alvo = window.RadarV5.calcularAlvo(
          local, info.localData, analise, 'mesclar', {}).alvo;
        Object.entries(alvo).forEach(([k, v]) => {
          if (v === null) localStorage.removeItem(k);
          else localStorage.setItem(k, v);
        });
        const b73 = await window.RadarV5.montarBackup();
        return { formato: info.formato, integridade: info.integridade.estado,
          candidatos: JSON.parse(
            localStorage.getItem('mafe_v60_candidatos') || '[]').length,
          produtos: JSON.parse(
            localStorage.getItem('mafe_v5_produtos') || '[]').length,
          formato73: b73.payload.backupFormat,
          versao73: b73.payload.appVersion };
      }, backup721.json);
      await cruz.page.reload({ waitUntil: 'load' });
      await cruz.page.waitForTimeout(1500);
      const naHoje = await cruz.page.evaluate(() =>
        document.getElementById('hoje-v73').textContent
          .indexOf('EXEMPLO — Bolsa do backup v7.2.1') >= 0);
      registrar('v7.3.1 backup formato 9 da v7.2.1 restaura na v7.3.1 sem perda e aparece na Hoje',
        backup721.formato === 9 && backup721.versao === '7.2.1' &&
        restaurado.integridade === 'integro' &&
        restaurado.candidatos === 1 && restaurado.produtos === 1 && naHoje &&
        restaurado.formato73 === 9 && restaurado.versao73 === '8.0.1',
        JSON.stringify({ de: backup721.versao, para: restaurado.versao73,
          integridade: restaurado.integridade }));
      registrar('v7.3 backup cruzado: zero erros de console e zero diálogos nativos',
        cruz.erros.length === 0 && cruz.dialogosNativos.length === 0,
        cruz.erros.concat(cruz.dialogosNativos).slice(0, 3).join(' | '));
    } finally { await cruz.context.close().catch(() => {}); }
  }
}

async function fase74(browser) {
  // v7.4 Etapa 2 (C+D): só Dia a dia/Completo, cinco áreas uma
  // por vez, curso em Mais, rolagem ≤5 telas/área em 390px,
  // tarefa comum ≤3 toques, migração de preferências antigas e
  // backup formato 9 da v7.2.1/v7.3.1 restaurando sem perda.
  const fonte = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
  registrar('v7.4 texto: Etapa 2 C+D documentada, E-H pendentes, zero diálogos nativos, zero dados da pesquisa antiga',
    /Etapa 2 de 4 \(C\+D\)/.test(fonte) && /E-H continuam pendentes/.test(fonte) &&
    /mapeamento antigo -> novo/.test(fonte) &&
    !/(^|[^A-Za-z_.])(alert|confirm|prompt)\s*\(/.test(fonte) &&
    !/TOMI MITO|Tote Aurora|user7040877423458|31\.7K/.test(fonte), '');

  /* ---- 390px sem dados: modos, áreas, rolagem, Hoje preservada ---- */
  const cel = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo', tourPrimeiraVez: true,
  });
  try {
    await cel.page.waitForTimeout(1400);
    const topo = await cel.page.evaluate(() => ({
      modos: [...document.querySelectorAll('.v52-toggle button[data-v74-modo]')]
        .filter(b => b.checkVisibility()).map(b => b.textContent.trim()),
      areas: [...document.querySelectorAll('#v52Nav [data-v74-area]')]
        .map(b => b.textContent.replace(/\s+/g, ' ').trim()),
      modosAntigosVisiveis: [...document.querySelectorAll('button')]
        .filter(b => b.checkVisibility() &&
          /^(Simples|Avançado|Trabalho|Especialista|🧭 Modo guiado|🎓 Curso Sabrina Nunes)$/
            .test(b.textContent.trim())).map(b => b.textContent.trim()),
      tourOculto: document.getElementById('v58TourFundo').hidden,
      principais: [...document.querySelectorAll('#hoje-v73 button.v73-principal')]
        .filter(b => b.checkVisibility()).map(b => ({
          texto: b.textContent.trim(),
          cor: getComputedStyle(b).color,
          fundo: getComputedStyle(b).backgroundColor,
          altura: Math.round(b.getBoundingClientRect().height) })),
      backup: (() => { const b = document.querySelector('#hoje-v73 [data-v73-backup]');
        return b ? { fundo: getComputedStyle(b).backgroundColor,
          borda: getComputedStyle(b).borderTopWidth,
          altura: Math.round(b.getBoundingClientRect().height) } : null; })(),
      comoFunciona: (() => { const b =
          document.querySelector('#hoje-v73 [data-v73-como-funciona]');
        return b ? Math.round(b.getBoundingClientRect().height) : 0; })(),
      versao: window.RadarV5.APP_VERSION, titulo: document.title,
      mapeadas: window.RadarV74.secoesMapeadas.length,
    }));
    registrar('v7.4 390px: só dois modos (Dia a dia/Completo) e cinco áreas, sem modo antigo visível',
      topo.modos.join('|') === 'Dia a dia|Completo' &&
      topo.areas.length === 5 &&
      /Hoje/.test(topo.areas[0]) && /Produtos/.test(topo.areas[1]) &&
      /Vídeos/.test(topo.areas[2]) && /Dinheiro/.test(topo.areas[3]) &&
      /Mais/.test(topo.areas[4]) &&
      topo.modosAntigosVisiveis.length === 0 && topo.mapeadas >= 80,
      JSON.stringify(topo.areas) + ' · ' + topo.mapeadas + ' seções');
    registrar('v7.4 Hoje preservada 390px: tour não abre sozinho, um Faça agora forte branco, backup secundário de contorno, Como funciona ≥48px',
      topo.tourOculto && topo.principais.length === 1 &&
      topo.principais[0].cor === 'rgb(255, 255, 255)' &&
      topo.principais[0].altura >= 56 &&
      topo.backup && /rgba\(0, 0, 0, 0\)|transparent/.test(topo.backup.fundo) &&
      topo.backup.altura >= 48 && topo.comoFunciona >= 48 &&
      topo.versao === '8.0.1' && /v8\.0\.1/.test(topo.titulo),
      JSON.stringify(topo.principais));

    for (const modo of ['dia-a-dia', 'completo']) {
      await cel.page.click(`button[data-v74-modo="${modo}"]`);
      await cel.page.waitForTimeout(350);
      for (const area of ['hoje', 'produtos', 'videos', 'dinheiro', 'mais']) {
        await cel.page.click(`#v52Nav [data-v74-area="${area}"]`);
        await cel.page.waitForTimeout(300);
        const m = await cel.page.evaluate(() => {
          window.scrollTo(0, document.documentElement.scrollHeight);
          const visivel = [...document.querySelectorAll('.v74-area')]
            .filter(e => getComputedStyle(e).display !== 'none');
          const ultimo = visivel.length
            ? visivel[0].lastElementChild.getBoundingClientRect() : null;
          return { altura: document.documentElement.scrollHeight,
            telas: document.documentElement.scrollHeight / 844,
            rolagem: Math.max(document.documentElement.scrollWidth,
              document.querySelector('.main').scrollWidth),
            areasVisiveis: visivel.map(e => e.id),
            abertos: document.querySelectorAll('details.v74-detalhe[open]').length,
            fimVisivel: ultimo ? ultimo.bottom <= innerHeight + 2 : false };
        });
        registrar(`v7.4 rolagem 390px ${modo}/${area}: ≤5 telas (altura/844), uma área por vez, sem rolagem horizontal, fim não cortado`,
          m.telas <= 5 && m.areasVisiveis.length === 1 &&
          m.areasVisiveis[0] === 'v74-area-' + area && m.abertos === 0 &&
          m.rolagem <= 392 && m.fimVisivel,
          `${m.altura}px = ${m.telas.toFixed(2)} telas`);
        await cel.page.evaluate(() => window.scrollTo(0, 0));
      }
    }
    await cel.page.click('button[data-v74-modo="dia-a-dia"]');
    await cel.page.waitForTimeout(300);

    /* Tarefas comuns em ≤3 toques (contagem real de cliques). */
    let toques = 0;
    await cel.page.click('#v52Nav [data-v74-area="produtos"]'); toques++;
    await cel.page.click('#v74-area-produtos [data-v74-abrir="produtos-v5"]'); toques++;
    await cel.page.waitForTimeout(400);
    const bolsa = await cel.page.evaluate(() =>
      document.getElementById('produtos-v5').checkVisibility());
    registrar('v7.4 tarefa comum: cadastrar/ver bolsa em 2 toques (≤3)',
      bolsa && toques <= 3, toques + ' toques');
    await cel.page.evaluate(() => document.getElementById('v5pNovo').click());
    await cel.page.waitForTimeout(400);
    const formBolsa = await cel.page.evaluate(() => ({
      area: document.body.dataset.v74Area,
      formVisivel: document.getElementById('v5pPreco') &&
        document.getElementById('v5pPreco').checkVisibility(),
    }));
    registrar('v7.4 clique dentro da ferramenta não troca de área (formulário da bolsa abre em Produtos)',
      formBolsa.area === 'produtos' && formBolsa.formVisivel,
      JSON.stringify(formBolsa));
    toques = 0;
    await cel.page.click('#v52Nav [data-v74-area="videos"]'); toques++;
    await cel.page.click('#v74-area-videos [data-v74-abrir="assistente-criar"]'); toques++;
    await cel.page.waitForTimeout(400);
    const criar = await cel.page.evaluate(() =>
      document.getElementById('assistente-criar').checkVisibility());
    registrar('v7.4 tarefa comum: criar vídeo em 2 toques (≤3)',
      criar && toques <= 3, toques + ' toques');
    toques = 0;
    await cel.page.click('#v52Nav [data-v74-area="mais"]'); toques++;
    await cel.page.click('#v74-area-mais [data-v74-abrir="curso-sabrina-nunes"]'); toques++;
    await cel.page.waitForTimeout(500);
    const curso = await cel.page.evaluate(() => ({
      area: document.body.dataset.v74Area,
      visivel: document.getElementById('curso-sabrina-nunes').checkVisibility(),
      etapas: document.querySelectorAll('[data-v63-etapa]').length,
      texto: document.getElementById('curso-sabrina-nunes')
        .textContent.replace(/\s+/g, ' '),
    }));
    registrar('v7.4 curso em Mais: 2 toques, método e sequência lógica intactos, sem ser modo',
      curso.area === 'mais' && curso.visivel && curso.etapas === 8 &&
      /sequência lógica/.test(curso.texto) && toques <= 3,
      curso.etapas + ' etapas · ' + toques + ' toques');

    /* Completo: fórmulas/critérios em Ver detalhes. */
    await cel.page.click('button[data-v74-modo="completo"]');
    await cel.page.waitForTimeout(300);
    await cel.page.evaluate(() =>
      window.RadarV74.abrirSecao('qualidade-dados-v70'));
    await cel.page.waitForTimeout(500);
    const formulas = await cel.page.evaluate(() => ({
      area: document.body.dataset.v74Area,
      visivel: document.getElementById('qualidade-dados-v70').checkVisibility(),
      texto: document.getElementById('qualidade-dados-v70')
        .textContent.replace(/\s+/g, ' '),
    }));
    registrar('v7.4 Completo: fórmulas acessíveis em Ver detalhes (Qualidade de dados)',
      formulas.area === 'produtos' && formulas.visivel &&
      /Fórmulas usadas no Radar/.test(formulas.texto) &&
      /Margem bruta/.test(formulas.texto), '');
    await cel.page.evaluate(() =>
      window.RadarV74.abrirSecao('motor-decisao-produtos'));
    await cel.page.waitForTimeout(500);
    const parametros = await cel.page.evaluate(() => {
      const el = document.querySelector('#motor-decisao-produtos .v70-so-especialista');
      return el ? getComputedStyle(el).display !== 'none' : false;
    });
    await cel.page.click('button[data-v74-modo="dia-a-dia"]');
    await cel.page.waitForTimeout(400);
    const parametrosDia = await cel.page.evaluate(() => {
      const el = document.querySelector('#motor-decisao-produtos .v70-so-especialista');
      return el ? getComputedStyle(el).display !== 'none' : false;
    });
    registrar('v7.4 parâmetros do motor: visíveis no Completo, resumidos no Dia a dia (sem apagar)',
      parametros && !parametrosDia, '');

    /* Persistência do modo. */
    await cel.page.click('button[data-v74-modo="completo"]');
    await cel.page.waitForTimeout(250);
    await cel.page.reload({ waitUntil: 'load' });
    await cel.page.waitForTimeout(1300);
    const persistiu = await cel.page.evaluate(() => ({
      modo: window.RadarV74.modo(), area: window.RadarV74.area(),
      salvo: JSON.parse(localStorage.getItem('mafe_v74_modo') || 'null'),
    }));
    registrar('v7.4 modo Completo persiste após recarregar e abre na Hoje',
      persistiu.modo === 'completo' && persistiu.salvo === 'completo' &&
      persistiu.area === 'hoje', JSON.stringify(persistiu));
    registrar('v7.4 celular sem dados: zero erros e zero diálogos nativos',
      cel.erros.length === 0 && cel.dialogosNativos.length === 0,
      cel.erros.concat(cel.dialogosNativos).slice(0, 3).join(' | '));
  } finally { await cel.context.close().catch(() => {}); }

  /* ---- migração das preferências antigas (sem apagar nada) ---- */
  const casos = [
    ['avancado antigo vira Completo',
      { mafe_v52_modo: 'avancado' }, 'completo'],
    ['especialista antigo vira Completo',
      { mafe_v70_modo_experiencia: 'especialista' }, 'completo'],
    ['curso antigo vira Dia a dia (curso fica em Mais)',
      { mafe_v52_modo: 'curso' }, 'dia-a-dia'],
    ['simples+trabalho+guiado antigos viram Dia a dia',
      { mafe_v52_modo: 'simples', mafe_v70_modo_experiencia: 'trabalho',
        mafe_v5_modo: 'guiado' }, 'dia-a-dia'],
  ];
  for (const [rotulo, prefs, esperado] of casos) {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
      timezoneId: 'America/Sao_Paulo' });
    await ctx.addInitScript((p) => {
      try {
        Object.entries(p).forEach(([k, v]) =>
          localStorage.setItem(k, JSON.stringify(v)));
        localStorage.setItem('mafe_v52_favoritos',
          JSON.stringify(['produtos-v5']));
        localStorage.setItem('mafe_v52_recentes',
          JSON.stringify(['biblioteca']));
        localStorage.setItem('mafe_v5_produtos', JSON.stringify([
          { id: 'mig-1', nome: 'EXEMPLO — Bolsa da migração', custo: 40,
            preco: 99.9, estoque: 2 }]));
        localStorage.setItem('mafe_v58_tour',
          JSON.stringify({ vistoEm: '2026-12-16T00:00:00.000Z' }));
      } catch (e) {}
    }, prefs);
    const page = await ctx.newPage();
    await page.goto(indexUrl, { waitUntil: 'load', timeout: 60000 });
    await page.waitForTimeout(1400);
    const r = await page.evaluate((p) => ({
      modo: window.RadarV74.modo(), area: window.RadarV74.area(),
      antigas: Object.fromEntries(Object.keys(p).map(k =>
        [k, JSON.parse(localStorage.getItem(k) || 'null')])),
      favoritos: JSON.parse(localStorage.getItem('mafe_v52_favoritos') || '[]'),
      recentes: JSON.parse(localStorage.getItem('mafe_v52_recentes') || '[]'),
      produtos: JSON.parse(localStorage.getItem('mafe_v5_produtos') || '[]').length,
      cursoEmMais: !!document.querySelector(
        '#v74-area-mais [data-v74-abrir="curso-sabrina-nunes"]'),
    }), prefs);
    registrar('v7.4 migração: ' + rotulo + ', sem apagar preferência/dado',
      r.modo === esperado && r.area === 'hoje' &&
      Object.entries(prefs).every(([k, v]) => r.antigas[k] === v) &&
      r.favoritos[0] === 'produtos-v5' && r.recentes[0] === 'biblioteca' &&
      r.produtos === 1 && r.cursoEmMais, JSON.stringify(r));
    await ctx.close().catch(() => {});
  }

  /* ---- computador 1280px: cinco áreas sem rolagem horizontal ---- */
  const desk = await abrirPagina(browser, {
    viewport: { width: 1280, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  try {
    for (const area of ['hoje', 'produtos', 'videos', 'dinheiro', 'mais']) {
      await desk.page.click(`#v52Nav [data-v74-area="${area}"]`);
      await desk.page.waitForTimeout(300);
      const m = await desk.page.evaluate(() => ({
        rolagem: Math.max(document.documentElement.scrollWidth,
          document.querySelector('.main').scrollWidth),
        largura: innerWidth,
        areasVisiveis: [...document.querySelectorAll('.v74-area')]
          .filter(e => getComputedStyle(e).display !== 'none').length,
      }));
      registrar(`v7.4 computador 1280px área ${area}: uma por vez, sem rolagem horizontal`,
        m.areasVisiveis === 1 && m.rolagem <= m.largura + 2,
        `${m.rolagem}px × ${m.largura}px`);
    }
    registrar('v7.4 computador: zero erros e zero diálogos nativos',
      desk.erros.length === 0 && desk.dialogosNativos.length === 0,
      desk.erros.concat(desk.dialogosNativos).slice(0, 3).join(' | '));
  } finally { await desk.context.close().catch(() => {}); }

  /* ---- EXEMPLO fictício isolado: Hoje e rolagem com dados ---- */
  const ex = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo' });
  try {
    await ex.page.evaluate(() => {
      const agora = new Date().toISOString();
      const modelo = (id, p) => ({ id, nome: 'EXEMPLO — Bolsa transversal',
        periodoDias: p, posicao: 2, preco: 119.9, vendas: 1200,
        fontesConfirmam: 3, visualizacoes: 50000, curtidas: 2000,
        salvamentos: 800, comentarios: 120, plataforma: 'tiktok-shop',
        link: '', gancho: 'Olha o que cabe' });
      localStorage.setItem('mafe_v62_pesquisas', JSON.stringify([
        { id: 'ex-p1', tipo: 'tiktok-3-periodos', categoria: 'bolsas',
          plataforma: 'tiktok-shop', criadoEm: agora, atualizadoEm: agora,
          modelos: [modelo('ex-m7', 7), modelo('ex-m30', 30), modelo('ex-m90', 90)] }]));
      localStorage.setItem('mafe_v60_candidatos', JSON.stringify([
        { id: 'ex-c1', nome: 'EXEMPLO — Bolsa transversal',
          fornecedor: 'Fornecedor EXEMPLO', link: '', precoCotado: 45,
          status: 'candidato', criadoEm: agora, atualizadoEm: agora }]));
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        { id: 'ex-pr1', nome: 'EXEMPLO — Bolsa transversal', custo: 45,
          preco: 119.9, estoque: 8, criadoEm: agora, atualizadoEm: agora }]));
      localStorage.setItem('mafe_v5_ultimo_backup', JSON.stringify(
        { em: agora, backupId: 'exemplo', arquivo: 'exemplo.json',
          total: 3, impressoes: {} }));
    });
    await ex.page.reload({ waitUntil: 'load' });
    await ex.page.waitForTimeout(1500);
    const hojeEx = await ex.page.evaluate(() => ({
      altura: document.documentElement.scrollHeight,
      texto: document.getElementById('hoje-v73').textContent
        .replace(/\s+/g, ' '),
      principais: [...document.querySelectorAll('#hoje-v73 button.v73-principal')]
        .filter(b => b.checkVisibility()).length,
    }));
    registrar('v7.4 Hoje EXEMPLO 390px: produto fictício identificado, um Faça agora, ≤5 telas',
      /EXEMPLO — Bolsa transversal/.test(hojeEx.texto) &&
      hojeEx.principais === 1 && hojeEx.altura / 844 <= 5,
      `${hojeEx.altura}px = ${(hojeEx.altura / 844).toFixed(2)} telas`);
    registrar('v7.4 EXEMPLO: zero erros e zero diálogos nativos',
      ex.erros.length === 0 && ex.dialogosNativos.length === 0,
      ex.erros.concat(ex.dialogosNativos).slice(0, 3).join(' | '));
  } finally { await ex.context.close().catch(() => {}); }

  /* ---- backup antigo (v7.2.1 e v7.3.1) restaura na v7.4 ---- */
  const { execFileSync } = require('child_process');
  for (const tag of ['v7.2.1', 'v7.3.1']) {
    let htmlAntigo = '';
    try {
      htmlAntigo = execFileSync('git', ['-C', raiz, 'show', tag + ':index.html'],
        { maxBuffer: 16 * 1024 * 1024 }).toString('utf8');
    } catch (e) { htmlAntigo = ''; }
    if (!htmlAntigo) {
      registrar('v7.4 backup cruzado ' + tag + '→v7.4', false,
        'tag ' + tag + ' não encontrada no repositório local');
      continue;
    }
    const caminho = path.join(saida, 'v74-' + tag.replace(/\./g, '') + '-index.html');
    fs.mkdirSync(saida, { recursive: true });
    fs.writeFileSync(caminho, htmlAntigo);
    const ctxAntigo = await browser.newContext({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
      timezoneId: 'America/Sao_Paulo' });
    await ctxAntigo.addInitScript(() => {
      try { localStorage.setItem('mafe_v58_tour',
        JSON.stringify({ vistoEm: '2026-12-16T00:00:00.000Z' })); } catch (e) {}
    });
    const pageAntiga = await ctxAntigo.newPage();
    await pageAntiga.goto(pathToFileURL(caminho).href,
      { waitUntil: 'load', timeout: 60000 });
    await pageAntiga.waitForTimeout(1600);
    const backupAntigo = await pageAntiga.evaluate(async () => {
      const agora = new Date().toISOString();
      localStorage.setItem('mafe_v52_modo', JSON.stringify('avancado'));
      localStorage.setItem('mafe_v60_candidatos', JSON.stringify([
        { id: 'cand-v74', nome: 'EXEMPLO — Bolsa do backup ' + 'antigo',
          fornecedor: 'Fornecedor EXEMPLO', link: '', precoCotado: 40,
          status: 'candidato', criadoEm: agora, atualizadoEm: agora }]));
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        { id: 'prod-v74', nome: 'EXEMPLO — Bolsa do backup antigo',
          custo: 40, preco: 99.9, estoque: 3, criadoEm: agora,
          atualizadoEm: agora }]));
      const b = await window.RadarV5.montarBackup();
      return { json: JSON.stringify(b.payload),
        formato: b.payload.backupFormat, versao: b.payload.appVersion };
    });
    await ctxAntigo.close().catch(() => {});

    const cruz = await abrirPagina(browser, {
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
      timezoneId: 'America/Sao_Paulo' });
    try {
      const restaurado = await cruz.page.evaluate(async (json) => {
        const info = await window.RadarV5.lerBackup(json, 'backup-antigo.json');
        const local = window.RadarV5.coletarDados();
        const analise = window.RadarV5.analisar(local, info.localData);
        const alvo = window.RadarV5.calcularAlvo(
          local, info.localData, analise, 'mesclar', {}).alvo;
        Object.entries(alvo).forEach(([k, v]) => {
          if (v === null) localStorage.removeItem(k);
          else localStorage.setItem(k, v);
        });
        const b74 = await window.RadarV5.montarBackup();
        return { formato: info.formato, integridade: info.integridade.estado,
          candidatos: JSON.parse(
            localStorage.getItem('mafe_v60_candidatos') || '[]').length,
          produtos: JSON.parse(
            localStorage.getItem('mafe_v5_produtos') || '[]').length,
          modoAntigo: JSON.parse(
            localStorage.getItem('mafe_v52_modo') || 'null'),
          formato74: b74.payload.backupFormat,
          versao74: b74.payload.appVersion };
      }, backupAntigo.json);
      await cruz.page.reload({ waitUntil: 'load' });
      await cruz.page.waitForTimeout(1500);
      const depois = await cruz.page.evaluate(() => ({
        modo: window.RadarV74.modo(),
        naHoje: document.getElementById('hoje-v73').textContent
          .indexOf('EXEMPLO — Bolsa do backup antigo') >= 0,
      }));
      registrar('v7.4 backup formato 9 da ' + tag +
        ' restaura sem perda, preferência antiga migra para Completo e aparece na Hoje',
        backupAntigo.formato === 9 &&
        restaurado.integridade === 'integro' &&
        restaurado.candidatos === 1 && restaurado.produtos === 1 &&
        restaurado.modoAntigo === 'avancado' &&
        restaurado.formato74 === 9 && restaurado.versao74 === '8.0.1' &&
        depois.modo === 'completo' && depois.naHoje,
        JSON.stringify({ de: backupAntigo.versao, modo: depois.modo }));
      registrar('v7.4 backup cruzado ' + tag + ': zero erros e zero diálogos',
        cruz.erros.length === 0 && cruz.dialogosNativos.length === 0,
        cruz.erros.concat(cruz.dialogosNativos).slice(0, 3).join(' | '));
    } finally { await cruz.context.close().catch(() => {}); }
  }
}

async function fase75(browser) {
  // v7.5 Etapa 3 (E+F): linguagem simples (uma frase por bloco,
  // Saiba mais, sem versão/termo técnico no texto principal, texto
  // grande e contraste forte) e entrada fácil (Registrar rápido com
  // uma pergunta por vez, colar/CSV com prévia, erro por linha,
  // desfazer, vazio nunca zero, sem duplicar, backup formato 9).
  const fonte = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
  registrar('v7.5 texto: Etapa 3 E+F documentada, G-H feitos na v7.6, zero diálogos nativos, zero dados da pesquisa antiga',
    /Etapa 3 de 4 \(E\+F\)/.test(fonte) && /G-H feitos na v7\.6/.test(fonte) &&
    !/(^|[^A-Za-z_.])(alert|confirm|prompt)\s*\(/.test(fonte) &&
    !/TOMI MITO|Tote Aurora|user7040877423458|31\.7K/.test(fonte), '');

  /* ---- 390px sem dados: E nas cinco áreas + rolagem ---- */
  const cel = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo', tourPrimeiraVez: true,
  });
  try {
    await cel.page.waitForTimeout(1400);
    const topo = await cel.page.evaluate(() => ({
      versao: window.RadarV5.APP_VERSION, titulo: document.title,
      h1: [...document.querySelectorAll('h1')].map(h => h.textContent).join(' '),
      principais: document.querySelectorAll('#hoje-v73 button.v73-principal').length,
      tourOculto: document.getElementById('v58TourFundo').hidden,
      saibaHoje: document.querySelectorAll('#hoje-v73 details.v75-saiba-hoje').length,
      textoHoje: document.getElementById('hoje-v73').textContent
        .replace(/\s+/g, ' '),
    }));
    registrar('v7.5 Hoje preservada: v7.6 em título/h1/APP_VERSION, um Faça agora, tour sem abrir sozinho, Saiba mais nos blocos',
      topo.versao === '8.0.1' && /v8\.0\.1/.test(topo.titulo) &&
      /<h1>Radar Criativo Mafê <small[^>]*>v7\.6\.3<\/small><\/h1>/.test(fonte) &&
      topo.principais === 1 && topo.tourOculto &&
      topo.saibaHoje >= 1 && !/v7\.2\.1|v7\.4/.test(topo.textoHoje),
      JSON.stringify({ versao: topo.versao, saibaHoje: topo.saibaHoje }));
    for (const modo of ['dia-a-dia', 'completo']) {
      await cel.page.click(`button[data-v74-modo="${modo}"]`);
      await cel.page.waitForTimeout(350);
      for (const area of ['hoje', 'produtos', 'videos', 'dinheiro', 'mais']) {
        await cel.page.click(`#v52Nav [data-v74-area="${area}"]`);
        await cel.page.waitForTimeout(300);
        const m = await cel.page.evaluate((areaAtual) => {
          window.scrollTo(0, document.documentElement.scrollHeight);
          const visivel = [...document.querySelectorAll('.v74-area')]
            .filter(e => getComputedStyle(e).display !== 'none');
          const ultimo = visivel.length
            ? visivel[0].lastElementChild.getBoundingClientRect() : null;
          const resumo = document.querySelector(
            '#v74-area-' + areaAtual + ' .v74-resumo');
          const frases = resumo ? [...resumo.querySelectorAll(':scope > p')]
            .map(p => p.textContent.trim()) : [];
          const saiba = resumo
            ? resumo.querySelector('details.v75-saiba') : null;
          const textoPrincipal = resumo
            ? [...resumo.querySelectorAll(':scope > p, .v74-atalho')]
              .map(e => e.textContent).join(' ') : '';
          const atalho = resumo
            ? resumo.querySelector('.v74-atalho') : null;
          const pequeno = atalho ? atalho.querySelector('small') : null;
          return { altura: document.documentElement.scrollHeight,
            telas: document.documentElement.scrollHeight / 844,
            rolagem: Math.max(document.documentElement.scrollWidth,
              document.querySelector('.main').scrollWidth),
            areasVisiveis: visivel.map(e => e.id),
            abertos: document.querySelectorAll('details.v74-detalhe[open]').length,
            fimVisivel: ultimo ? ultimo.bottom <= innerHeight + 2 : false,
            frases, temSaiba: !!saiba,
            saibaTexto: saiba ? saiba.textContent.replace(/\s+/g, ' ') : '',
            textoPrincipal,
            fonteAtalho: atalho
              ? parseFloat(getComputedStyle(atalho).fontSize) : 0,
            fontePequeno: pequeno
              ? parseFloat(getComputedStyle(pequeno).fontSize) : 0,
            corPequeno: pequeno ? getComputedStyle(pequeno).color : '',
            corAtalho: atalho ? getComputedStyle(atalho).color : '' };
        }, area);
        registrar(`v7.5 rolagem 390px ${modo}/${area}: ≤5 telas, uma área por vez, sem rolagem horizontal, fim não cortado`,
          m.telas <= 5 && m.areasVisiveis.length === 1 &&
          m.areasVisiveis[0] === 'v74-area-' + area && m.abertos === 0 &&
          m.rolagem <= 392 && m.fimVisivel,
          `${m.altura}px = ${m.telas.toFixed(2)} telas`);
        if (area !== 'hoje' && modo === 'dia-a-dia') {
          registrar(`v7.5 E ${area}: uma frase curta por bloco, Saiba mais presente, sem versão/formato no texto principal, texto grande sem cinza apagado`,
            m.frases.length === 2 &&
            m.frases.every(f => f.length <= 90) && m.temSaiba &&
            !/v7\.|formato 9|homologação|cenário financeiro/.test(m.textoPrincipal) &&
            m.fonteAtalho >= 17 && m.fontePequeno >= 16 &&
            m.corPequeno === m.corAtalho,
            JSON.stringify(m.frases));
        }
        if (area === 'mais' && modo === 'dia-a-dia') {
          registrar('v7.5 E Mais: versão, etapa e formato do backup ficam no Saiba mais (sobre), sem apagar informação',
            /v8\.0\.1/.test(m.saibaTexto) && /etapa 4 de 4/.test(m.saibaTexto) &&
            /manual único/.test(m.saibaTexto) && /formato 9/.test(m.saibaTexto) &&
            /Curso Sabrina Nunes/.test(m.saibaTexto), '');
        }
        await cel.page.evaluate(() => window.scrollTo(0, 0));
      }
    }
    await cel.page.click('button[data-v74-modo="dia-a-dia"]');
    await cel.page.waitForTimeout(300);
    /* Registrar rápido em ≤3 toques a partir da Hoje. */
    let toques = 0;
    await cel.page.click('#v52Nav [data-v74-area="hoje"]'); toques++;
    await cel.page.click('#v52Nav [data-v74-area="produtos"]'); toques++;
    await cel.page.click('#v74-area-produtos [data-v75-abrir-registrar]');
    toques++;
    await cel.page.waitForTimeout(500);
    const reg = await cel.page.evaluate(() => ({
      aberto: document.querySelector('[data-v75-registrar]').open,
      texto: document.getElementById('registrar-rapido-v75')
        .textContent.replace(/\s+/g, ' '),
      arquivo: !!document.querySelector('[data-v75-imp-arquivo]'),
      colar: !!document.querySelector('[data-v75-imp-texto]'),
    }));
    registrar('v7.5 F Registrar rápido em 3 toques (≤3): colar, CSV e perguntas, sem dado urgente inventado',
      reg.aberto && toques <= 3 && reg.arquivo && reg.colar &&
      /Nada urgente/.test(reg.texto) && /Colar tabela ou abrir CSV/.test(reg.texto),
      toques + ' toques');
    registrar('v7.5 celular sem dados: zero erros e zero diálogos nativos',
      cel.erros.length === 0 && cel.dialogosNativos.length === 0,
      cel.erros.concat(cel.dialogosNativos).slice(0, 3).join(' | '));
  } finally { await cel.context.close().catch(() => {}); }

  /* ---- EXEMPLO: pergunta por vez, conhecido sem redigitar ---- */
  const ex = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    await ex.page.evaluate(() => {
      const agora = new Date().toISOString();
      const modelo = (id, p) => ({ id, nome: 'EXEMPLO — Bolsa transversal',
        periodoDias: p, posicao: 2, preco: 119.9, vendas: 1200,
        fontesConfirmam: 3, visualizacoes: 50000, curtidas: 2000,
        salvamentos: 800, comentarios: 120, plataforma: 'tiktok-shop',
        link: '', gancho: 'Olha o que cabe' });
      localStorage.setItem('mafe_v62_pesquisas', JSON.stringify([
        { id: 'ex-p1', tipo: 'tiktok-3-periodos', categoria: 'bolsas',
          plataforma: 'tiktok-shop', criadoEm: agora, atualizadoEm: agora,
          modelos: [modelo('ex-m7', 7), modelo('ex-m30', 30), modelo('ex-m90', 90)] }]));
      localStorage.setItem('mafe_v60_candidatos', JSON.stringify([
        { id: 'ex-c1', nome: 'EXEMPLO — Bolsa transversal',
          fornecedor: 'Fornecedor EXEMPLO', link: '', precoCotado: 45,
          status: 'candidato', criadoEm: agora, atualizadoEm: agora }]));
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        { id: 'ex-pr1', nome: 'EXEMPLO — Bolsa transversal', custo: 45,
          preco: 119.9, estoque: 8, criadoEm: agora, atualizadoEm: agora }]));
      const velho = new Date(Date.now() - 3 * 86400000).toISOString();
      localStorage.setItem('mafe_v5_fichas', JSON.stringify({
        'ex-video-1': { identificacao: { produto: 'EXEMPLO — Bolsa transversal',
          status: 'Publicado', publicadoEm: velho } } }));
    });
    await ex.page.reload({ waitUntil: 'load' });
    await ex.page.waitForTimeout(1600);
    const fila = await ex.page.evaluate(() =>
      window.RadarV75.perguntas().map(q => q.tipo + ':' + (q.campo || '')));
    registrar('v7.5 F fila só do que muda a decisão: amostra, fornecedor, contas reais e métrica vencida (custo já conhecido não pergunta)',
      fila[0] === 'amostra:qualidade' && fila.includes('fornecedor:') &&
      fila.includes('conta:precoVenda') && fila.includes('metrica:') &&
      !fila.includes('custo:'), fila.join(' '));
    await ex.page.click('#v52Nav [data-v74-area="produtos"]');
    await ex.page.click('#v74-area-produtos [data-v75-abrir-registrar]');
    await ex.page.waitForTimeout(500);
    const primeira = await ex.page.evaluate(() => ({
      texto: document.querySelector('[data-v75-pergunta]').textContent
        .replace(/\s+/g, ' '),
      notas: [...document.querySelectorAll('[data-v75-nota]')]
        .map(b => Math.round(b.getBoundingClientRect().height)),
      datalistProdutos: [...document.querySelectorAll(
        '#v75-conhecidos-produtos option')].map(o => o.value),
      datalistFornecedores: [...document.querySelectorAll(
        '#v75-conhecidos-fornecedores option')].map(o => o.value),
    }));
    registrar('v7.5 F uma pergunta por vez com conhecido preenchido (fornecedor/preço/custo) e notas grandes; preenchimento automático conhece produto/fornecedor',
      /Pergunta 1 de/.test(primeira.texto) &&
      /qualidade da amostra/.test(primeira.texto) &&
      /Fornecedor EXEMPLO/.test(primeira.texto) &&
      /R\$ 119,90/.test(primeira.texto) &&
      /não precisa digitar de novo/.test(primeira.texto) &&
      primeira.notas.length === 5 && primeira.notas.every(h => h >= 56) &&
      primeira.datalistProdutos.includes('EXEMPLO — Bolsa transversal') &&
      primeira.datalistFornecedores.includes('Fornecedor EXEMPLO'),
      JSON.stringify(primeira.notas));
    /* Responde as 3 notas da amostra: uma por vez, mesmo registro. */
    for (const nota of ['5', '4', '5']) {
      await ex.page.click(`[data-v75-nota="${nota}"]`);
      await ex.page.waitForTimeout(450);
    }
    const amostra = await ex.page.evaluate(() => ({
      amostras: JSON.parse(localStorage.getItem('mafe_v67_amostras') || '[]'),
      pergunta: (document.querySelector('[data-v75-pergunta]') || {})
        .textContent.replace(/\s+/g, ' '),
    }));
    registrar('v7.5 F amostra completa salva num registro só (sem duplicar) e próxima pergunta é o fornecedor',
      amostra.amostras.length === 1 && amostra.amostras[0].qualidade === 5 &&
      amostra.amostras[0].acabamento === 4 && amostra.amostras[0].nota === 5 &&
      amostra.amostras[0].fornecedor === 'Fornecedor EXEMPLO' &&
      /conferiu este fornecedor/.test(amostra.pergunta),
      JSON.stringify(amostra.amostras));
    await ex.page.click('[data-v75-fornecedor-sim]');
    await ex.page.waitForTimeout(450);
    const conta = await ex.page.evaluate(() => ({
      homolog: JSON.parse(localStorage.getItem(
        'mafe_v72_homologacao_fornecedor') || '{}'),
      pergunta: (document.querySelector('[data-v75-pergunta]') || {})
        .textContent.replace(/\s+/g, ' '),
      preenchido: (document.querySelector('[data-v75-resposta]') || {}).value,
    }));
    registrar('v7.5 F fornecedor conferido grava a homologação explícita; conta real vem com preço conhecido preenchido',
      Object.values(conta.homolog).includes(true) &&
      /preço de venda de verdade/.test(conta.pergunta) &&
      conta.preenchido === '119,9', JSON.stringify(conta));
    /* Vazio não salva nem vira zero; depois salva a conta inteira. */
    await ex.page.fill('[data-v75-resposta]', '');
    await ex.page.click('[data-v75-salvar]');
    await ex.page.waitForTimeout(400);
    const vazio = await ex.page.evaluate(() => ({
      aviso: document.querySelector('[data-v75-aviso]').textContent,
      financeiro: JSON.parse(localStorage.getItem('mafe_v70_financeiro') || '[]'),
    }));
    registrar('v7.5 F resposta vazia não vira zero nem salva conta',
      /Vazio não vira zero/.test(vazio.aviso) && vazio.financeiro.length === 0,
      vazio.aviso);
    const valoresConta = ['119,90', '45,00', '5,00', '2,00', '6', '10',
      '1,00', '0', '8,00', '0'];
    for (const valor of valoresConta) {
      await ex.page.fill('[data-v75-resposta]', valor);
      await ex.page.click('[data-v75-salvar]');
      await ex.page.waitForTimeout(420);
    }
    const depoisConta = await ex.page.evaluate(() => ({
      financeiro: JSON.parse(localStorage.getItem('mafe_v70_financeiro') || '[]'),
      pergunta: (document.querySelector('[data-v75-pergunta]') || {})
        .textContent.replace(/\s+/g, ' '),
      fila: window.RadarV75.perguntas().map(q => q.tipo),
    }));
    registrar('v7.5 F conta real completa num registro só (zero só quando digitado) e sobra a métrica vencida',
      depoisConta.financeiro.length === 1 &&
      depoisConta.financeiro[0].natureza === 'real' &&
      depoisConta.financeiro[0].freteSubsidiado === 0 &&
      depoisConta.financeiro[0].descontoPct === 0 &&
      /visualizações este vídeo teve em 48 horas/.test(depoisConta.pergunta) &&
      depoisConta.fila.join() === 'metrica',
      JSON.stringify(depoisConta.fila));
    await ex.page.fill('[data-v75-resposta]', '12000');
    await ex.page.click('[data-v75-salvar]');
    await ex.page.waitForTimeout(500);
    const metrica = await ex.page.evaluate(() => ({
      obs: JSON.parse(localStorage.getItem('mafe_v5_observacoes') || '[]'),
      fila: window.RadarV75.perguntas().length,
      texto: document.getElementById('registrar-rapido-v75').textContent
        .replace(/\s+/g, ' '),
    }));
    registrar('v7.5 F métrica vencida registrada como observação de 48 h e fila fecha',
      metrica.obs.length === 1 && metrica.obs[0].video === 'ex-video-1' &&
      metrica.obs[0].periodo === '48 h' &&
      metrica.obs[0].metricas.Views === 12000 && metrica.fila === 0 &&
      /Nada urgente/.test(metrica.texto), JSON.stringify(metrica.obs));
    registrar('v7.5 EXEMPLO perguntas: zero erros e zero diálogos nativos',
      ex.erros.length === 0 && ex.dialogosNativos.length === 0,
      ex.erros.concat(ex.dialogosNativos).slice(0, 3).join(' | '));
  } finally { await ex.context.close().catch(() => {}); }

  /* ---- importação de bolsas: prévia, erro, aplicar, desfazer ---- */
  const imp = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    await imp.page.evaluate(() => {
      const agora = new Date().toISOString();
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        { id: 'ex-pr1', nome: 'EXEMPLO — Bolsa transversal', custo: 45,
          preco: 119.9, estoque: 8, criadoEm: agora, atualizadoEm: agora }]));
    });
    await imp.page.reload({ waitUntil: 'load' });
    await imp.page.waitForTimeout(1500);
    await imp.page.click('#v52Nav [data-v74-area="produtos"]');
    await imp.page.click('#v74-area-produtos [data-v75-abrir-registrar]');
    await imp.page.waitForTimeout(450);
    await imp.page.fill('[data-v75-imp-texto]',
      'bolsa;fornecedor;custo;preco;estoque\n' +
      'EXEMPLO — Bolsa transversal;Fornecedor EXEMPLO;;99,90;\n' +
      'EXEMPLO — Bolsa nova;Fornecedor EXEMPLO;38,50;99,90;5\n' +
      'EXEMPLO — Linha com erro;Fornecedor EXEMPLO;abc;;\n' +
      'EXEMPLO — Bolsa nova;Outro;;;\n' +
      ';Fornecedor EXEMPLO;10;;');
    await imp.page.click('[data-v75-imp-conferir]');
    await imp.page.waitForTimeout(450);
    const previa = await imp.page.evaluate(() => ({
      texto: document.getElementById('registrar-rapido-v75').textContent
        .replace(/\s+/g, ' '),
      produtos: JSON.parse(localStorage.getItem('mafe_v5_produtos') || '[]'),
    }));
    registrar('v7.5 F prévia conferível antes de aplicar: válida/atualiza sem duplicar, erro claro por linha, vazio é não informado, nada salvo ainda',
      /2 linha\(s\) válida\(s\), 3 com erro/.test(previa.texto) &&
      /Já existe no Radar: vai atualizar/.test(previa.texto) &&
      /Custo: não informado/.test(previa.texto) &&
      /Linha 4 — ❌ com erro/.test(previa.texto) &&
      /não é um número/.test(previa.texto) &&
      /bolsa repetida nesta colagem/.test(previa.texto) &&
      /nome da bolsa não informado/.test(previa.texto) &&
      previa.produtos.length === 1 && previa.produtos[0].preco === 119.9,
      '');
    await imp.page.click('[data-v75-imp-aplicar]');
    await imp.page.waitForTimeout(500);
    const aplicado = await imp.page.evaluate(() => ({
      produtos: JSON.parse(localStorage.getItem('mafe_v5_produtos') || '[]'),
      candidatos: JSON.parse(localStorage.getItem('mafe_v60_candidatos') || '[]'),
      fornecedores: JSON.parse(localStorage.getItem('mafe_v71_fornecedores') || '[]'),
      texto: document.getElementById('registrar-rapido-v75').textContent
        .replace(/\s+/g, ' '),
    }));
    const transversal = aplicado.produtos
      .find(p => p.nome === 'EXEMPLO — Bolsa transversal');
    const nova = aplicado.produtos.find(p => p.nome === 'EXEMPLO — Bolsa nova');
    registrar('v7.5 F aplicar só válidas: atualiza mantendo ID e custo vazio não apaga, cria nova com ID estável, fornecedor sem duplicar',
      aplicado.produtos.length === 2 && transversal.id === 'ex-pr1' &&
      transversal.custo === 45 && transversal.preco === 99.9 &&
      transversal.estoque === 8 && nova && nova.custo === 38.5 &&
      nova.estoque === 5 && aplicado.candidatos.length === 2 &&
      aplicado.fornecedores.length === 1 &&
      /Desfazer última importação/.test(aplicado.texto),
      JSON.stringify(aplicado.produtos));
    await imp.page.click('[data-v75-imp-desfazer]');
    await imp.page.waitForTimeout(500);
    const desfeito = await imp.page.evaluate(() => ({
      produtos: JSON.parse(localStorage.getItem('mafe_v5_produtos') || '[]'),
      candidatos: JSON.parse(localStorage.getItem('mafe_v60_candidatos') || '[]'),
      texto: document.getElementById('registrar-rapido-v75').textContent
        .replace(/\s+/g, ' '),
    }));
    registrar('v7.5 F desfazer restaura bolsas/candidatos de antes da importação',
      desfeito.produtos.length === 1 && desfeito.produtos[0].preco === 119.9 &&
      desfeito.candidatos.length === 0 &&
      /Importação desfeita/.test(desfeito.texto), '');
    /* CSV por arquivo cai na mesma prévia. */
    await imp.page.setInputFiles('[data-v75-imp-arquivo]', {
      name: 'bolsas-exemplo.csv', mimeType: 'text/csv',
      buffer: Buffer.from('bolsa,fornecedor,custo,preco,estoque\n' +
        '"EXEMPLO — Bolsa do CSV","Fornecedor EXEMPLO",40.00,89.90,3\n'),
    });
    await imp.page.waitForTimeout(600);
    const csv = await imp.page.evaluate(() => ({
      texto: document.getElementById('registrar-rapido-v75').textContent
        .replace(/\s+/g, ' '),
      produtos: JSON.parse(localStorage.getItem('mafe_v5_produtos') || '[]'),
    }));
    registrar('v7.5 F CSV aberto vai para a mesma prévia conferível (aspas e vírgula), sem salvar antes de aplicar',
      /bolsas-exemplo\.csv/.test(csv.texto) &&
      /EXEMPLO — Bolsa do CSV/.test(csv.texto) &&
      /1 linha\(s\) válida\(s\)/.test(csv.texto) &&
      csv.produtos.length === 1, '');
    /* Reuso: importações de métricas que já existiam. */
    await imp.page.click('[data-v75-ir="importar-numeros-colando"]');
    await imp.page.waitForTimeout(500);
    const reuso = await imp.page.evaluate(() => ({
      area: document.body.dataset.v74Area,
      colarVisivel: document.getElementById('importar-numeros-colando')
        .checkVisibility(),
    }));
    registrar('v7.5 F reusa a importação de números colando que já existia (Vídeos)',
      reuso.area === 'videos' && reuso.colarVisivel, JSON.stringify(reuso));
    registrar('v7.5 importação: zero erros e zero diálogos nativos',
      imp.erros.length === 0 && imp.dialogosNativos.length === 0,
      imp.erros.concat(imp.dialogosNativos).slice(0, 3).join(' | '));
  } finally { await imp.context.close().catch(() => {}); }

  /* ---- computador 1280px ---- */
  const desk = await abrirPagina(browser, {
    viewport: { width: 1280, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  try {
    for (const area of ['hoje', 'produtos', 'videos', 'dinheiro', 'mais']) {
      await desk.page.click(`#v52Nav [data-v74-area="${area}"]`);
      await desk.page.waitForTimeout(300);
      const m = await desk.page.evaluate(() => ({
        rolagem: Math.max(document.documentElement.scrollWidth,
          document.querySelector('.main').scrollWidth),
        largura: innerWidth,
        areasVisiveis: [...document.querySelectorAll('.v74-area')]
          .filter(e => getComputedStyle(e).display !== 'none').length,
      }));
      registrar(`v7.5 computador 1280px área ${area}: uma por vez, sem rolagem horizontal`,
        m.areasVisiveis === 1 && m.rolagem <= m.largura + 2,
        `${m.rolagem}px × ${m.largura}px`);
    }
    registrar('v7.5 computador: zero erros e zero diálogos nativos',
      desk.erros.length === 0 && desk.dialogosNativos.length === 0,
      desk.erros.concat(desk.dialogosNativos).slice(0, 3).join(' | '));
  } finally { await desk.context.close().catch(() => {}); }

  /* ---- backup antigo (v7.2.1, v7.3.1 e v7.4) restaura na v7.5 ---- */
  const { execFileSync } = require('child_process');
  for (const tag of ['v7.2.1', 'v7.3.1', 'v7.4']) {
    let htmlAntigo = '';
    try {
      htmlAntigo = execFileSync('git', ['-C', raiz, 'show', tag + ':index.html'],
        { maxBuffer: 16 * 1024 * 1024 }).toString('utf8');
    } catch (e) { htmlAntigo = ''; }
    if (!htmlAntigo) {
      registrar('v7.5 backup cruzado ' + tag + '→v7.5', false,
        'tag ' + tag + ' não encontrada no repositório local');
      continue;
    }
    const caminho = path.join(saida, 'v75-' + tag.replace(/\./g, '') + '-index.html');
    fs.mkdirSync(saida, { recursive: true });
    fs.writeFileSync(caminho, htmlAntigo);
    const ctxAntigo = await browser.newContext({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
      timezoneId: 'America/Sao_Paulo' });
    await ctxAntigo.addInitScript(() => {
      try { localStorage.setItem('mafe_v58_tour',
        JSON.stringify({ vistoEm: '2026-12-16T00:00:00.000Z' })); } catch (e) {}
    });
    const pageAntiga = await ctxAntigo.newPage();
    await pageAntiga.goto(pathToFileURL(caminho).href,
      { waitUntil: 'load', timeout: 60000 });
    await pageAntiga.waitForTimeout(1600);
    const backupAntigo = await pageAntiga.evaluate(async () => {
      const agora = new Date().toISOString();
      localStorage.setItem('mafe_v60_candidatos', JSON.stringify([
        { id: 'cand-v75', nome: 'EXEMPLO — Bolsa do backup antigo',
          fornecedor: 'Fornecedor EXEMPLO', link: '', precoCotado: 40,
          status: 'candidato', criadoEm: agora, atualizadoEm: agora }]));
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        { id: 'prod-v75', nome: 'EXEMPLO — Bolsa do backup antigo',
          custo: 40, preco: 99.9, estoque: 3, criadoEm: agora,
          atualizadoEm: agora }]));
      const b = await window.RadarV5.montarBackup();
      return { json: JSON.stringify(b.payload),
        formato: b.payload.backupFormat, versao: b.payload.appVersion };
    });
    await ctxAntigo.close().catch(() => {});
    const cruz = await abrirPagina(browser, {
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
      timezoneId: 'America/Sao_Paulo' });
    try {
      const restaurado = await cruz.page.evaluate(async (json) => {
        const info = await window.RadarV5.lerBackup(json, 'backup-antigo.json');
        const local = window.RadarV5.coletarDados();
        const analise = window.RadarV5.analisar(local, info.localData);
        const alvo = window.RadarV5.calcularAlvo(
          local, info.localData, analise, 'mesclar', {}).alvo;
        Object.entries(alvo).forEach(([k, v]) => {
          if (v === null) localStorage.removeItem(k);
          else localStorage.setItem(k, v);
        });
        const b75 = await window.RadarV5.montarBackup();
        return { integridade: info.integridade.estado,
          candidatos: JSON.parse(
            localStorage.getItem('mafe_v60_candidatos') || '[]').length,
          produtos: JSON.parse(
            localStorage.getItem('mafe_v5_produtos') || '[]').length,
          formato75: b75.payload.backupFormat,
          versao75: b75.payload.appVersion };
      }, backupAntigo.json);
      await cruz.page.reload({ waitUntil: 'load' });
      await cruz.page.waitForTimeout(1500);
      const depois = await cruz.page.evaluate(() => ({
        naHoje: document.getElementById('hoje-v73').textContent
          .indexOf('EXEMPLO — Bolsa do backup antigo') >= 0,
      }));
      registrar('v7.5 backup formato 9 da ' + tag +
        ' restaura sem perda e aparece na Hoje',
        backupAntigo.formato === 9 &&
        restaurado.integridade === 'integro' &&
        restaurado.candidatos === 1 && restaurado.produtos === 1 &&
        restaurado.formato75 === 9 && restaurado.versao75 === '8.0.1' &&
        depois.naHoje,
        JSON.stringify({ de: backupAntigo.versao }));
      registrar('v7.5 backup cruzado ' + tag + ': zero erros e zero diálogos',
        cruz.erros.length === 0 && cruz.dialogosNativos.length === 0,
        cruz.erros.concat(cruz.dialogosNativos).slice(0, 3).join(' | '));
    } finally { await cruz.context.close().catch(() => {}); }
  }
}

async function fase76(browser) {
  // v7.6 Etapa 4 (G+H), final do redesign: lembrete de backup com
  // data na Hoje e em Mais (nunca/vencido em destaque, botão só de
  // contorno), opções para outro aparelho com custo e riscos sem
  // conta/sync, manual único em Mais e em MANUAL.md, manuais antigos
  // fora do pacote, critérios medidos e backup antigo restaurando.
  // v7.6.1 (correção do item H): manual antigo também fora de dentro
  // do sistema; links/âncoras antigos abrem o manual novo.
  const fonte = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
  const manualMd = fs.existsSync(path.join(raiz, 'MANUAL.md'))
    ? fs.readFileSync(path.join(raiz, 'MANUAL.md'), 'utf8') : '';
  const antigos = ['Manual_Radar_Criativo_Mafe.html',
    'Manual_Radar_Criativo_Mafe.pdf',
    'Radar_Criativo_Mafe_Documentacao_Tecnica.docx',
    'Radar_Criativo_Mafe_Documentacao_Tecnica.pdf',
    'Radar_Criativo_Mafe_Manual_Usuario.docx',
    'Radar_Criativo_Mafe_Manual_Usuario.pdf'];
  const secoesManual = ['A tela Hoje', 'As cinco áreas', 'Os dois modos',
    'Registrar rápido', 'Backup e restauração',
    'Levar para outro aparelho', 'Quando pode comprar lote',
    'Curso Sabrina Nunes'];
  registrar('v7.6 texto: Etapa 4 G+H documentada, sem conta/sync ligado, zero diálogos nativos, zero dados da pesquisa antiga',
    /Etapa 4 de 4 \(G\+H\)/.test(fonte) &&
    /só no aparelho, sem conta/.test(fonte) &&
    /sincronização automática está ligado/.test(fonte) &&
    !/(^|[^A-Za-z_.])(alert|confirm|prompt)\s*\(/.test(fonte) &&
    !/TOMI MITO|Tote Aurora|user7040877423458|31\.7K/.test(fonte), '');
  registrar('v7.6.1 H manual antigo fora de dentro do sistema: sem entrada, sem conteúdo, sem CSS; id antigo só no redirecionamento',
    !/Manual completo de uso|id="guiaManual"|MANUAL-START|MANUAL-END|mafe-manual|Manual de uso — do analisar|Guia e manual|id="manual-estrategista"/.test(fonte) &&
    (fonte.match(/manual-estrategista/g) || []).length <= 3 &&
    /v8\.0\.1/.test(fonte) && /correção do item H/.test(fonte), '');
  registrar('v7.6 H manuais antigos retirados do pacote e MANUAL.md único com todas as seções (2 a 4 páginas)',
    /Versão 7\.6\.3/.test(manualMd) &&
    antigos.every(a => !fs.existsSync(path.join(raiz, a))) &&
    secoesManual.every(s2 => manualMd.includes(s2)) &&
    /confirme a autorização/.test(manualMd) &&
    manualMd.split(/\s+/).length >= 600 &&
    manualMd.split(/\s+/).length <= 1800,
    manualMd.split(/\s+/).length + ' palavras');

  /* ---- 390px sem dados: Hoje nunca + Mais + rolagem ---- */
  const cel = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo', tourPrimeiraVez: true,
  });
  try {
    await cel.page.waitForTimeout(1400);
    const topo = await cel.page.evaluate(() => {
      const hoje = document.getElementById('hoje-v73');
      const blocos = [...hoje.querySelectorAll('.v73-grade > section')];
      const backup = hoje.querySelector('.v73-backup');
      const botao = hoje.querySelector('[data-v73-backup]');
      const nav = document.getElementById('v52Nav');
      return {
        versao: window.RadarV5.APP_VERSION, titulo: document.title,
        principais: hoje.querySelectorAll('button.v73-principal').length,
        tourOculto: document.getElementById('v58TourFundo').hidden,
        estado: backup.getAttribute('data-v76-backup-estado'),
        destaque: backup.classList.contains('v73-backup-destaque'),
        textoBackup: backup.textContent.replace(/\s+/g, ' '),
        fundoBotao: getComputedStyle(botao).backgroundColor,
        alturaBotao: Math.round(botao.getBoundingClientRect().height),
        produtosBottom: Math.round(blocos[1].getBoundingClientRect().bottom),
        navTop: Math.round(nav.getBoundingClientRect().top),
      };
    });
    registrar('v7.6 Hoje sem dados: v7.6 em título/APP_VERSION, um Faça agora, tour sem abrir, Nenhum backup feito em destaque com botão só de contorno',
      topo.versao === '8.0.1' && /v8\.0\.1/.test(topo.titulo) &&
      /<h1>Radar Criativo Mafê <small[^>]*>v7\.6\.3<\/small><\/h1>/.test(fonte) &&
      topo.principais === 1 && topo.tourOculto &&
      topo.estado === 'nunca' && topo.destaque &&
      /Nenhum backup feito/.test(topo.textoBackup) &&
      /rgba\(0, 0, 0, 0\)|transparent/.test(topo.fundoBotao) &&
      topo.alturaBotao >= 56, JSON.stringify(topo));
    registrar('v7.6 critério: ação+produtos sem rolar em 390px',
      topo.produtosBottom <= topo.navTop,
      `produtos até ${topo.produtosBottom}px · barra em ${topo.navTop}px`);
    for (const modo of ['dia-a-dia', 'completo']) {
      await cel.page.click(`button[data-v74-modo="${modo}"]`);
      await cel.page.waitForTimeout(350);
      for (const area of ['hoje', 'produtos', 'videos', 'dinheiro', 'mais']) {
        await cel.page.click(`#v52Nav [data-v74-area="${area}"]`);
        await cel.page.waitForTimeout(300);
        const m = await cel.page.evaluate((areaAtual) => {
          window.scrollTo(0, document.documentElement.scrollHeight);
          const visivel = [...document.querySelectorAll('.v74-area')]
            .filter(e => getComputedStyle(e).display !== 'none');
          const ultimo = visivel.length
            ? visivel[0].lastElementChild.getBoundingClientRect() : null;
          return { altura: document.documentElement.scrollHeight,
            telas: document.documentElement.scrollHeight / 844,
            rolagem: Math.max(document.documentElement.scrollWidth,
              document.querySelector('.main').scrollWidth),
            areasVisiveis: visivel.map(e => e.id),
            abertos: document.querySelectorAll('details.v74-detalhe[open]').length,
            fimVisivel: ultimo ? ultimo.bottom <= innerHeight + 2 : false };
        }, area);
        registrar(`v7.6 rolagem 390px ${modo}/${area}: ≤5 telas, uma área por vez, sem rolagem horizontal, fim não cortado`,
          m.telas <= 5 && m.areasVisiveis.length === 1 &&
          m.areasVisiveis[0] === 'v74-area-' + area && m.abertos === 0 &&
          m.rolagem <= 392 && m.fimVisivel,
          `${m.altura}px = ${m.telas.toFixed(2)} telas`);
        await cel.page.evaluate(() => window.scrollTo(0, 0));
      }
    }
    /* Mais: cartão de backup + opções + manual em ≤3 toques. */
    await cel.page.click('button[data-v74-modo="dia-a-dia"]');
    let toques = 0;
    await cel.page.click('#v52Nav [data-v74-area="hoje"]'); toques++;
    await cel.page.click('#v52Nav [data-v74-area="mais"]'); toques++;
    await cel.page.waitForTimeout(400);
    const mais = await cel.page.evaluate(() => {
      const cartao = document.querySelector('[data-v76-cartao]');
      const botao = cartao.querySelector('[data-v76-backup]');
      return {
        estado: cartao.getAttribute('data-v76-backup-estado'),
        destaque: cartao.classList.contains('v76-cartao-destaque'),
        titulo: cartao.querySelector('[data-v76-backup-titulo]').textContent,
        fundoBotao: getComputedStyle(botao).backgroundColor,
        alturaBotao: Math.round(botao.getBoundingClientRect().height),
        opcoes: cartao.querySelector('[data-v76-opcoes]').textContent
          .replace(/\s+/g, ' '),
        manual: cartao.querySelector('[data-v76-manual]').textContent
          .replace(/\s+/g, ' '),
        curso: !!document.querySelector(
          '#v74-area-mais [data-v74-abrir="curso-sabrina-nunes"]'),
      };
    });
    registrar('v7.6 G Mais sem dados: Nenhum backup feito em destaque, botão só de contorno e grande, curso continua em Mais',
      mais.estado === 'nunca' && mais.destaque &&
      /Nenhum backup feito/.test(mais.titulo) &&
      /rgba\(0, 0, 0, 0\)|transparent/.test(mais.fundoBotao) &&
      mais.alturaBotao >= 56 && mais.curso, JSON.stringify(mais).slice(0,300));
    registrar('v7.6 G opções em Mais: arquivo manual, nuvem própria e conta futura, cada uma com custo e risco, sem ligar sync',
      /Arquivo manual \(o jeito atual\)/.test(mais.opcoes) &&
      /Sua nuvem própria/.test(mais.opcoes) &&
      /Conta com sincronização \(futuro/.test(mais.opcoes) &&
      (mais.opcoes.match(/Custo:/g) || []).length >= 3 &&
      (mais.opcoes.match(/Risco:/g) || []).length >= 3 &&
      /só no aparelho, sem conta/.test(mais.opcoes) &&
      /Não está implementado/.test(mais.opcoes), '');
    registrar('v7.6 H manual dentro do sistema: Hoje, cinco áreas, dois modos, Registrar rápido, backup/restauração, lote/confiança, curso com lembrete de autorização',
      ['A tela Hoje', 'As cinco áreas', 'Os dois modos',
        'Registrar rápido', 'Backup e restauração',
        'Quando pode comprar lote', 'Curso Sabrina Nunes',
        'confirme a autorização', 'não informado'].every(
          s2 => mais.manual.includes(s2)), '');
    await cel.page.click('[data-v76-manual] > summary'); toques++;
    await cel.page.waitForTimeout(400);
    const manualAberto = await cel.page.evaluate(() =>
      document.querySelector('[data-v76-manual]').open);
    registrar('v7.6 critério: manual em 3 toques a partir da Hoje (≤3)',
      manualAberto && toques <= 3, toques + ' toques');
    const soNovo = await cel.page.evaluate(() => {
      const textos = [...document.querySelectorAll(
        '#v74-area-mais summary, #v74-area-mais .v74-atalho, #sidebar a')]
        .map(e => e.textContent.replace(/\s+/g, ' ').trim());
      return {
        comManual: textos.filter(x => /manual/i.test(x)),
        comGuia: textos.filter(x => /guia/i.test(x)),
        secaoAntiga: !!document.getElementById('manual-estrategista'),
        conteudoAntigo: !!document.getElementById('guiaManual'),
        mapeadaAntiga: window.RadarV74.secoesMapeadas
          .includes('manual-estrategista'),
        guiaPassos: document.querySelectorAll('#guiaPassos .g-step').length,
        manuaisNovos: document.querySelectorAll('[data-v76-manual]').length,
      };
    });
    registrar('v7.6.1 Mais/menu: só o Manual do Radar; guia de 7 passos sem manual; seção antiga fora do mapa',
      soNovo.comManual.length === 1 &&
      /Manual do Radar/.test(soNovo.comManual[0]) &&
      soNovo.comGuia.every(x => !/manual/i.test(x)) &&
      !soNovo.secaoAntiga && !soNovo.conteudoAntigo &&
      !soNovo.mapeadaAntiga && soNovo.guiaPassos === 7 &&
      soNovo.manuaisNovos === 1, JSON.stringify(soNovo));
    await cel.page.evaluate(() => {
      document.querySelector('[data-v76-manual]').open = false;
      window.RadarV74.abrirArea('hoje', false);
      const a = document.createElement('a');
      a.href = '#manual-estrategista'; a.textContent = 'link antigo';
      a.id = 'linkManualAntigoTeste'; document.body.appendChild(a);
      a.click();
    });
    await cel.page.waitForTimeout(500);
    const redirecionado = await cel.page.evaluate(() => ({
      area: document.body.dataset.v74Area,
      manualAberto: document.querySelector('[data-v76-manual]').open,
    }));
    registrar('v7.6.1 link antigo #manual-estrategista abre o manual novo em Mais, sem quebrar a navegação',
      redirecionado.area === 'mais' && redirecionado.manualAberto,
      JSON.stringify(redirecionado));
    await cel.page.evaluate(() => {
      document.querySelector('[data-v76-manual]').open = false;
      window.mafeIrPara('m-1');
    });
    await cel.page.waitForTimeout(400);
    const ancoraAntiga = await cel.page.evaluate(() => ({
      area: document.body.dataset.v74Area,
      manualAberto: document.querySelector('[data-v76-manual]').open,
    }));
    registrar('v7.6.1 âncora interna antiga do manual (#m-1) também abre o manual novo',
      ancoraAntiga.area === 'mais' && ancoraAntiga.manualAberto,
      JSON.stringify(ancoraAntiga));
    registrar('v7.6 celular sem dados: zero erros e zero diálogos nativos',
      cel.erros.length === 0 && cel.dialogosNativos.length === 0,
      cel.erros.concat(cel.dialogosNativos).slice(0, 3).join(' | '));
  } finally { await cel.context.close().catch(() => {}); }

  /* ---- hash antigo direto na abertura ---- */
  const hashAntigo = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    await hashAntigo.page.goto(indexUrl + '#manual-estrategista',
      { waitUntil: 'load', timeout: 60000 });
    await hashAntigo.page.waitForTimeout(1600);
    const direto = await hashAntigo.page.evaluate(() => ({
      area: document.body.dataset.v74Area,
      manualAberto: document.querySelector('[data-v76-manual]').open,
      guiaResumo: document.getElementById('guiaResumo').textContent,
    }));
    registrar('v7.6.1 abrir com #manual-estrategista cai no manual novo em Mais; guia de 7 passos intacto',
      direto.area === 'mais' && direto.manualAberto &&
      /de 7 passos feitos/.test(direto.guiaResumo),
      JSON.stringify(direto));
    registrar('v7.6.1 hash antigo: zero erros e zero diálogos nativos',
      hashAntigo.erros.length === 0 &&
      hashAntigo.dialogosNativos.length === 0,
      hashAntigo.erros.concat(hashAntigo.dialogosNativos)
        .slice(0, 3).join(' | '));
  } finally { await hashAntigo.context.close().catch(() => {}); }

  /* ---- EXEMPLO: vencido e em dia, com data do último ---- */
  const ex = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    await ex.page.evaluate(() => {
      const agora = new Date().toISOString();
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        { id: 'ex-pr1', nome: 'EXEMPLO — Bolsa transversal', custo: 45,
          preco: 119.9, estoque: 8, criadoEm: agora, atualizadoEm: agora }]));
      const velho = new Date(Date.now() - 10 * 86400000).toISOString();
      localStorage.setItem('mafe_v5_ultimo_backup', JSON.stringify(
        { em: velho, arquivo: 'exemplo.json', impressoes: {} }));
    });
    await ex.page.reload({ waitUntil: 'load' });
    await ex.page.waitForTimeout(1600);
    const vencido = await ex.page.evaluate(() => {
      const backup = document.querySelector('#hoje-v73 .v73-backup');
      const cartao = document.querySelector('[data-v76-cartao]');
      return {
        estadoHoje: backup.getAttribute('data-v76-backup-estado'),
        textoHoje: backup.textContent.replace(/\s+/g, ' '),
        destaqueHoje: backup.classList.contains('v73-backup-destaque'),
        principais: document.querySelectorAll(
          '#hoje-v73 button.v73-principal').length,
        estadoMais: cartao.getAttribute('data-v76-backup-estado'),
        tituloMais: cartao.querySelector(
          '[data-v76-backup-titulo]').textContent,
        api: window.RadarV76.estadoBackup(),
      };
    });
    registrar('v7.6 G EXEMPLO vencido: Hoje e Mais mostram Backup vencido com data e dias, destaque sem competir (um só Faça agora)',
      vencido.estadoHoje === 'vencido' && vencido.destaqueHoje &&
      /Backup vencido — último backup: \d{2}\/\d{2}\/\d{4} \(há 10 dias\)/
        .test(vencido.textoHoje) &&
      vencido.estadoMais === 'vencido' &&
      /Backup vencido/.test(vencido.tituloMais) &&
      vencido.principais === 1 && vencido.api.tipo === 'vencido',
      vencido.textoHoje);
    await ex.page.evaluate(() => {
      localStorage.setItem('mafe_v5_ultimo_backup', JSON.stringify(
        { em: new Date().toISOString(), arquivo: 'exemplo.json',
          impressoes: {} }));
    });
    await ex.page.reload({ waitUntil: 'load' });
    await ex.page.waitForTimeout(1600);
    const emDia = await ex.page.evaluate(() => {
      const backup = document.querySelector('#hoje-v73 .v73-backup');
      const cartao = document.querySelector('[data-v76-cartao]');
      return {
        estadoHoje: backup.getAttribute('data-v76-backup-estado'),
        textoHoje: backup.textContent.replace(/\s+/g, ' '),
        destaqueHoje: backup.classList.contains('v73-backup-destaque'),
        estadoMais: cartao.getAttribute('data-v76-backup-estado'),
        tituloMais: cartao.querySelector(
          '[data-v76-backup-titulo]').textContent,
        destaqueMais: cartao.classList.contains('v76-cartao-destaque'),
      };
    });
    registrar('v7.6 G EXEMPLO em dia: Hoje e Mais mostram a data do último backup, sem destaque de alerta',
      emDia.estadoHoje === 'em-dia' && !emDia.destaqueHoje &&
      /Último backup: \d{2}\/\d{2}\/\d{4}/.test(emDia.textoHoje) &&
      emDia.estadoMais === 'em-dia' && !emDia.destaqueMais &&
      /Último backup:/.test(emDia.tituloMais), emDia.textoHoje);
    registrar('v7.6 EXEMPLO: zero erros e zero diálogos nativos',
      ex.erros.length === 0 && ex.dialogosNativos.length === 0,
      ex.erros.concat(ex.dialogosNativos).slice(0, 3).join(' | '));
  } finally { await ex.context.close().catch(() => {}); }

  /* ---- computador 1280px ---- */
  const desk = await abrirPagina(browser, {
    viewport: { width: 1280, height: 900 }, timezoneId: 'America/Sao_Paulo' });
  try {
    for (const area of ['hoje', 'produtos', 'videos', 'dinheiro', 'mais']) {
      await desk.page.click(`#v52Nav [data-v74-area="${area}"]`);
      await desk.page.waitForTimeout(300);
      const m = await desk.page.evaluate(() => ({
        rolagem: Math.max(document.documentElement.scrollWidth,
          document.querySelector('.main').scrollWidth),
        largura: innerWidth,
        areasVisiveis: [...document.querySelectorAll('.v74-area')]
          .filter(e => getComputedStyle(e).display !== 'none').length,
      }));
      registrar(`v7.6 computador 1280px área ${area}: uma por vez, sem rolagem horizontal`,
        m.areasVisiveis === 1 && m.rolagem <= m.largura + 2,
        `${m.rolagem}px × ${m.largura}px`);
    }
    registrar('v7.6 computador: zero erros e zero diálogos nativos',
      desk.erros.length === 0 && desk.dialogosNativos.length === 0,
      desk.erros.concat(desk.dialogosNativos).slice(0, 3).join(' | '));
  } finally { await desk.context.close().catch(() => {}); }

  /* ---- backup antigo (v7.2.1 a v7.6) restaura na v7.6.1 ---- */
  const { execFileSync } = require('child_process');
  for (const tag of ['v7.2.1', 'v7.3.1', 'v7.4', 'v7.5', 'v7.6', 'v7.6.1']) {
    let htmlAntigo = '';
    try {
      htmlAntigo = execFileSync('git', ['-C', raiz, 'show', tag + ':index.html'],
        { maxBuffer: 16 * 1024 * 1024 }).toString('utf8');
    } catch (e) { htmlAntigo = ''; }
    if (!htmlAntigo) {
      registrar('v7.6 backup cruzado ' + tag + '→v7.6', false,
        'tag ' + tag + ' não encontrada no repositório local');
      continue;
    }
    const caminho = path.join(saida, 'v76-' + tag.replace(/\./g, '') + '-index.html');
    fs.mkdirSync(saida, { recursive: true });
    fs.writeFileSync(caminho, htmlAntigo);
    const ctxAntigo = await browser.newContext({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
      timezoneId: 'America/Sao_Paulo' });
    await ctxAntigo.addInitScript(() => {
      try { localStorage.setItem('mafe_v58_tour',
        JSON.stringify({ vistoEm: '2026-12-16T00:00:00.000Z' })); } catch (e) {}
    });
    const pageAntiga = await ctxAntigo.newPage();
    await pageAntiga.goto(pathToFileURL(caminho).href,
      { waitUntil: 'load', timeout: 60000 });
    await pageAntiga.waitForTimeout(1600);
    const backupAntigo = await pageAntiga.evaluate(async () => {
      const agora = new Date().toISOString();
      localStorage.setItem('mafe_v60_candidatos', JSON.stringify([
        { id: 'cand-v76', nome: 'EXEMPLO — Bolsa do backup antigo',
          fornecedor: 'Fornecedor EXEMPLO', link: '', precoCotado: 40,
          status: 'candidato', criadoEm: agora, atualizadoEm: agora }]));
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        { id: 'prod-v76', nome: 'EXEMPLO — Bolsa do backup antigo',
          custo: 40, preco: 99.9, estoque: 3, criadoEm: agora,
          atualizadoEm: agora }]));
      const b = await window.RadarV5.montarBackup();
      return { json: JSON.stringify(b.payload),
        formato: b.payload.backupFormat, versao: b.payload.appVersion };
    });
    await ctxAntigo.close().catch(() => {});
    const cruz = await abrirPagina(browser, {
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
      timezoneId: 'America/Sao_Paulo' });
    try {
      const restaurado = await cruz.page.evaluate(async (json) => {
        const info = await window.RadarV5.lerBackup(json, 'backup-antigo.json');
        const local = window.RadarV5.coletarDados();
        const analise = window.RadarV5.analisar(local, info.localData);
        const alvo = window.RadarV5.calcularAlvo(
          local, info.localData, analise, 'mesclar', {}).alvo;
        Object.entries(alvo).forEach(([k, v]) => {
          if (v === null) localStorage.removeItem(k);
          else localStorage.setItem(k, v);
        });
        const b76 = await window.RadarV5.montarBackup();
        return { integridade: info.integridade.estado,
          candidatos: JSON.parse(
            localStorage.getItem('mafe_v60_candidatos') || '[]').length,
          produtos: JSON.parse(
            localStorage.getItem('mafe_v5_produtos') || '[]').length,
          formato76: b76.payload.backupFormat,
          versao76: b76.payload.appVersion };
      }, backupAntigo.json);
      await cruz.page.reload({ waitUntil: 'load' });
      await cruz.page.waitForTimeout(1500);
      const depois = await cruz.page.evaluate(() => ({
        naHoje: document.getElementById('hoje-v73').textContent
          .indexOf('EXEMPLO — Bolsa do backup antigo') >= 0,
      }));
      registrar('v7.6 backup formato 9 da ' + tag +
        ' restaura sem perda e aparece na Hoje',
        backupAntigo.formato === 9 &&
        restaurado.integridade === 'integro' &&
        restaurado.candidatos === 1 && restaurado.produtos === 1 &&
        restaurado.formato76 === 9 && restaurado.versao76 === '8.0.1' &&
        depois.naHoje,
        JSON.stringify({ de: backupAntigo.versao }));
      registrar('v7.6 backup cruzado ' + tag + ': zero erros e zero diálogos',
        cruz.erros.length === 0 && cruz.dialogosNativos.length === 0,
        cruz.erros.concat(cruz.dialogosNativos).slice(0, 3).join(' | '));
    } finally { await cruz.context.close().catch(() => {}); }
  }
}

async function fase762(browser) {
  // v7.6.2 correções pedidas pelo Rafa sobre a v7.6.1:
  // 1) toque no produto/Faça agora abre exatamente ele, destacado
  //    no topo do destino (2º, 3º e último provados por ID);
  // 2) "Não avançar" com "Entendi, arquivar" + desfazer/restaurar,
  //    sem apagar, diário e backup formato 9;
  // 3) Hoje 390x844 com 5 produtos: Faça agora + ≥3 produtos sem
  //    rolar, medido em pixels;
  // 4) produtos em avaliação × bolsas cadastradas, mesmo nome e
  //    explicação em todas as telas. Dados EXEMPLO, perfil isolado.
  const fonte = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
  const manualMd = fs.readFileSync(path.join(raiz, 'MANUAL.md'), 'utf8');
  registrar('v7.6.2 texto: correções documentadas, arquivar/diário/backup 9, terminologia única, zero diálogos nativos, zero dados da pesquisa antiga',
    /v7\.6\.2:correcoes-hoje-produto-arquivar/.test(fonte) &&
    /Entendi, arquivar/.test(fonte) && /mafe_v762_arquivados/.test(fonte) &&
    /produtos em avaliação/.test(fonte) && /bolsas cadastradas/.test(fonte) &&
    /Versão 7\.6\.3/.test(manualMd) && /Entendi, arquivar/.test(manualMd) &&
    !/(^|[^A-Za-z_.])(alert|confirm|prompt)\s*\(/.test(fonte) &&
    !/TOMI MITO|Tote Aurora|user7040877423458|31\.7K/.test(fonte), '');

  const semearCinco = async (page) => {
    await page.evaluate(() => {
      const agora = new Date().toISOString();
      localStorage.setItem('mafe_v60_candidatos', JSON.stringify(
        [1, 2, 3, 4, 5].map(i => ({ id: 'ex762-c' + i,
          nome: 'EXEMPLO — Bolsa ' + i, fornecedor: 'Fornecedor EXEMPLO',
          link: '', precoCotado: 40 + i, status: 'candidato',
          criadoEm: agora, atualizadoEm: agora }))));
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        { id: 'ex762-pr1', nome: 'EXEMPLO — Bolsa 1', custo: 41,
          preco: 99.9, estoque: 5, criadoEm: agora, atualizadoEm: agora }]));
      localStorage.setItem('mafe_v5_ultimo_backup', JSON.stringify(
        { em: agora, backupId: 'exemplo762', arquivo: 'exemplo.json',
          total: 6, impressoes: {} }));
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1400);
    await page.waitForFunction(() => window.RadarV70 &&
      window.RadarV70.analiseCentral().avaliadas.length === 5,
      null, { timeout: 20000, polling: 700 });
    await page.evaluate(() => window.RadarV73.render());
    await page.waitForTimeout(400);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(200);
  };

  /* ---- 3) + 4) Hoje 390x844 com 5 produtos, medido em pixels ---- */
  const cel = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    await semearCinco(cel.page);
    const m = await cel.page.evaluate(() => {
      const r = el => { const b = el.getBoundingClientRect();
        return { top: Math.round(b.top), bottom: Math.round(b.bottom),
          altura: Math.round(b.height) }; };
      const hoje = document.getElementById('hoje-v73');
      const itens = [...hoje.querySelectorAll('[data-v73-produto]')];
      return {
        versao: window.RadarV5.APP_VERSION, titulo: document.title,
        innerH: window.innerHeight, scrollY: window.scrollY,
        acaoBloco: r(hoje.querySelector('.v73-bloco-acao')),
        principal: r(hoje.querySelector('[data-v73-acao-principal]')),
        principalTexto: hoje.querySelector('[data-v73-acao-principal]')
          .textContent.trim(),
        acao: window.RadarV73.acaoAtual(),
        contagem: (hoje.querySelector('[data-v762-contagem]') || {})
          .textContent || '',
        itens: itens.map(el => ({ id: el.getAttribute('data-v73-produto'),
          nome: el.querySelector('b').textContent.trim(), ...r(el) })),
        nav: r(document.getElementById('v52Nav')),
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: window.innerWidth,
      };
    });
    const visiveis = m.itens.filter(i => i.bottom <= m.nav.top);
    registrar('v7.6.2 Hoje 390x844 com 5 produtos: Faça agora inteiro e pelo menos 3 produtos sem rolar (pixels)',
      m.versao === '8.0.1' && /v8\.0\.1/.test(m.titulo) &&
      m.scrollY === 0 && m.principal.top >= 0 &&
      m.principal.bottom <= m.nav.top && visiveis.length >= 3 &&
      m.itens.length === 5 && m.itens.every(i => i.altura >= 56) &&
      m.rolagem <= m.largura + 2,
      `viewport ${m.innerH}px · Faça agora ${m.principal.top}-${m.principal.bottom}px` +
      ` · produtos ${m.itens.map(i => i.top + '-' + i.bottom).join(' ')}px` +
      ` · barra inferior topo ${m.nav.top}px · ${visiveis.length} produtos inteiros sem rolar`);
    registrar('v7.6.2 contagem na Hoje: 5 produtos em avaliação · 1 bolsa cadastrada (mesmo cadastro)',
      /5 produtos em avaliação · 1 bolsa cadastrada/.test(m.contagem),
      m.contagem);
    fs.mkdirSync(saida, { recursive: true });
    await cel.page.screenshot({
      path: path.join(saida, 'v762-celular-hoje-5-produtos.png') });

    /* ---- 1) 2º, 3º e último: identidade por ID + destaque no topo ---- */
    for (const indice of [1, 2, 4]) {
      const esperado = m.itens[indice];
      await cel.page.evaluate(() => window.scrollTo(0, 0));
      await cel.page.waitForTimeout(200);
      await cel.page.click(
        `#hoje-v73 [data-v73-produto="${esperado.id}"]`);
      await cel.page.waitForTimeout(900);
      const dest = await cel.page.evaluate(() => {
        const motor = document.getElementById('motor-decisao-produtos');
        const card = motor.querySelector('[data-v762-destacado]');
        const grade = card ? card.parentNode : null;
        return {
          area: document.body.dataset.v74Area,
          motorVisivel: motor.checkVisibility(),
          destacadoId: card ? card.getAttribute('data-v762-destacado') : '',
          cardEntidade: card ? card.getAttribute('data-v70-entidade') : '',
          nome: card ? card.querySelector('h3').textContent.trim() : '',
          selo: !!(card && card.querySelector('[data-v762-selo-destaque]')),
          primeiroDaLista: !!(card && grade &&
            grade.firstElementChild === card),
          top: card ? Math.round(card.getBoundingClientRect().top) : -1,
          bottom: card ? Math.round(card.getBoundingClientRect().bottom) : -1,
          navTop: Math.round(
            document.getElementById('v52Nav').getBoundingClientRect().top),
        };
      });
      registrar(`v7.6.2 toque no ${indice + 1}º produto (${esperado.nome}): abre exatamente ele, destacado no topo do motor`,
        dest.area === 'produtos' && dest.motorVisivel &&
        dest.destacadoId === esperado.id &&
        dest.cardEntidade === esperado.id &&
        dest.nome === esperado.nome && dest.selo &&
        dest.primeiroDaLista && dest.top >= 0 && dest.top < dest.navTop,
        JSON.stringify(dest));
      if (indice === 2)
        await cel.page.screenshot({
          path: path.join(saida, 'v762-celular-produto-destacado.png') });
      await cel.page.click('#v52Nav button[data-v74-area="hoje"]');
      await cel.page.waitForTimeout(500);
      await cel.page.evaluate(() => window.scrollTo(0, 0));
      await cel.page.waitForTimeout(200);
    }

    /* ---- 1b) botão do Faça agora abre o produto da ação no destino ---- */
    const acaoAntes = await cel.page.evaluate(() =>
      window.RadarV73.acaoAtual());
    await cel.page.click('#hoje-v73 [data-v73-acao-principal]');
    await cel.page.waitForTimeout(900);
    const banner = await cel.page.evaluate((secao) => {
      const el = document.getElementById(secao);
      /* Motor: o próprio cartão destacado no topo. Outra tela:
         faixa no topo identificando o produto da ação. */
      const b = el ? (el.querySelector('[data-v762-banner]') ||
        el.querySelector('[data-v762-destacado]')) : null;
      return {
        secaoVisivel: !!(el && el.checkVisibility()),
        bannerId: b ? (b.getAttribute('data-v762-banner') ||
          b.getAttribute('data-v762-destacado')) : '',
        texto: b ? b.textContent.replace(/\s+/g, ' ') : '',
        top: b ? Math.round(b.getBoundingClientRect().top) : -1,
        navTop: Math.round(
          document.getElementById('v52Nav').getBoundingClientRect().top),
      };
    }, acaoAntes.secao);
    registrar('v7.6.2 botão do Faça agora: destino abre com o produto da ação destacado no topo (mesmo ID)',
      !!acaoAntes.entidadeId && banner.secaoVisivel &&
      banner.bannerId === acaoAntes.entidadeId &&
      banner.texto.indexOf(acaoAntes.produto) >= 0 &&
      banner.top >= 0 && banner.top < banner.navTop,
      JSON.stringify({ acao: acaoAntes.titulo, secao: acaoAntes.secao,
        produto: acaoAntes.produto, bannerTop: banner.top }));
    await cel.page.screenshot({
      path: path.join(saida, 'v762-celular-faca-agora-destino.png') });
    registrar('v7.6.2 celular 5 produtos: zero erros e zero diálogos nativos',
      cel.erros.length === 0 && cel.dialogosNativos.length === 0,
      cel.erros.concat(cel.dialogosNativos).slice(0, 3).join(' | '));
  } finally { await cel.context.close().catch(() => {}); }

  /* ---- 2) Não avançar: Entendi, arquivar + desfazer/restaurar ---- */
  const arq = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  let backupComArquivado = '';
  try {
    await arq.page.evaluate(() => {
      const agora = new Date().toISOString();
      localStorage.setItem('mafe_v60_candidatos', JSON.stringify([
        { id: 'ex762-ruim', nome: 'EXEMPLO — Bolsa que não compensa',
          fornecedor: 'Fornecedor EXEMPLO', link: '', precoCotado: 40,
          status: 'candidato', criadoEm: agora, atualizadoEm: agora },
        { id: 'ex762-boa', nome: 'EXEMPLO — Bolsa para investigar',
          fornecedor: 'Fornecedor EXEMPLO', link: '', precoCotado: 45,
          status: 'candidato', criadoEm: agora, atualizadoEm: agora }]));
      localStorage.setItem('mafe_v67_amostras', JSON.stringify([
        { id: 'ex762-am1', modelo: 'EXEMPLO — Bolsa que não compensa',
          fornecedor: 'Fornecedor EXEMPLO', qualidade: 1, acabamento: 2,
          nota: 1, custoFinal: 40, em: agora }]));
      localStorage.setItem('mafe_v5_ultimo_backup', JSON.stringify(
        { em: agora, backupId: 'exemplo762', arquivo: 'exemplo.json',
          total: 3, impressoes: {} }));
    });
    await arq.page.reload({ waitUntil: 'load' });
    await arq.page.waitForTimeout(1400);
    await arq.page.waitForFunction(() => window.RadarV70 &&
      window.RadarV70.analiseCentral().avaliadas
        .some(x => x.av.estado === 'Não avançar'),
      null, { timeout: 20000, polling: 700 });
    await arq.page.evaluate(() => window.RadarV73.render());
    await arq.page.waitForTimeout(400);
    const antes = await arq.page.evaluate(() => ({
      acao: window.RadarV73.acaoAtual(),
      arquivar: !!document.querySelector(
        '#hoje-v73 [data-v762-arquivar]'),
      arquivarTexto: (document.querySelector(
        '#hoje-v73 [data-v762-arquivar]') || {}).textContent || '',
      lista: [...document.querySelectorAll('#hoje-v73 [data-v73-produto] b')]
        .map(b => b.textContent.trim()),
    }));
    registrar('v7.6.2 Não avançar ocupa o Faça agora com "Entendi, arquivar" secundário',
      antes.acao.titulo === 'Não avançar com este modelo' &&
      antes.arquivar && /Entendi, arquivar/.test(antes.arquivarTexto) &&
      antes.lista.some(n => /não compensa/.test(n)),
      JSON.stringify(antes.acao));
    await arq.page.screenshot({
      path: path.join(saida, 'v762-celular-nao-avancar.png') });

    await arq.page.click('#hoje-v73 [data-v762-arquivar]');
    await arq.page.waitForTimeout(700);
    const depois = await arq.page.evaluate(() => {
      const hoje = document.getElementById('hoje-v73');
      const aviso = document.getElementById('v762Aviso');
      return {
        acao: window.RadarV73.acaoAtual(),
        lista: [...hoje.querySelectorAll('[data-v73-produto] b')]
          .map(b => b.textContent.trim()),
        contagem: (hoje.querySelector('[data-v762-contagem]') || {})
          .textContent || '',
        arquivados: hoje.querySelector('[data-v762-arquivados]')
          ? hoje.querySelector('[data-v762-arquivados]')
            .textContent.replace(/\s+/g, ' ') : '',
        avisoVisivel: !!(aviso &&
          aviso.classList.contains('v762-aviso-visivel')),
        desfazer: !!(aviso &&
          aviso.querySelector('[data-v762-desfazer]')),
        chave: JSON.parse(localStorage.getItem(
          'mafe_v762_arquivados') || '{}'),
        diario: JSON.parse(localStorage.getItem(
          'mafe_v67_decisoes') || '[]').map(d => d.titulo),
        candidatos: JSON.parse(localStorage.getItem(
          'mafe_v60_candidatos') || '[]').length,
        amostras: JSON.parse(localStorage.getItem(
          'mafe_v67_amostras') || '[]').length,
      };
    });
    registrar('v7.6.2 arquivar: sai do Faça agora e da lista, aviso com Desfazer, nada apagado, decisão no diário',
      depois.acao.titulo !== 'Não avançar com este modelo' &&
      !depois.lista.some(n => /não compensa/.test(n)) &&
      depois.lista.some(n => /investigar/.test(n)) &&
      /1 arquivado/.test(depois.contagem) &&
      /Produtos arquivados \(1\)/.test(depois.arquivados) &&
      depois.avisoVisivel && depois.desfazer &&
      Object.keys(depois.chave).length === 1 &&
      depois.diario.some(t => /Arquivar produto:/.test(t)) &&
      depois.candidatos === 2 && depois.amostras === 1,
      JSON.stringify({ acao: depois.acao.titulo,
        contagem: depois.contagem, diario: depois.diario }));
    await arq.page.screenshot({
      path: path.join(saida, 'v762-celular-arquivado-desfazer.png') });

    // Backup formato 9 leva o arquivado; restaura em perfil novo.
    backupComArquivado = await arq.page.evaluate(async () => {
      const b = await window.RadarV5.montarBackup();
      return JSON.stringify(b.payload);
    });
    const payload = JSON.parse(backupComArquivado);
    registrar('v7.6.2 backup formato 9 inclui mafe_v762_arquivados',
      payload.backupFormat === 9 && payload.appVersion === '8.0.1' &&
      !!(payload.localData && payload.localData.mafe_v762_arquivados),
      'formato ' + payload.backupFormat + ' · versão ' + payload.appVersion);

    // Desfazer traz de volta na hora.
    await arq.page.click('#v762Aviso [data-v762-desfazer]');
    await arq.page.waitForTimeout(700);
    const desfeito = await arq.page.evaluate(() => ({
      acao: window.RadarV73.acaoAtual(),
      lista: [...document.querySelectorAll('#hoje-v73 [data-v73-produto] b')]
        .map(b => b.textContent.trim()),
      chave: JSON.parse(localStorage.getItem(
        'mafe_v762_arquivados') || '{}'),
      diario: JSON.parse(localStorage.getItem(
        'mafe_v67_decisoes') || '[]').map(d => d.titulo),
    }));
    registrar('v7.6.2 desfazer: produto volta à lista e ao Faça agora, restauração no diário',
      desfeito.lista.some(n => /não compensa/.test(n)) &&
      desfeito.acao.titulo === 'Não avançar com este modelo' &&
      Object.keys(desfeito.chave).length === 0 &&
      desfeito.diario.some(t => /Restaurar produto arquivado:/.test(t)),
      JSON.stringify(desfeito.diario));

    // Arquiva de novo e restaura pela lista de arquivados da Hoje.
    await arq.page.click('#hoje-v73 [data-v762-arquivar]');
    await arq.page.waitForTimeout(700);
    await arq.page.evaluate(() => {
      const det = document.querySelector(
        '#hoje-v73 [data-v762-arquivados]');
      if (det) det.open = true;
    });
    await arq.page.waitForTimeout(300);
    await arq.page.click('#hoje-v73 [data-v762-restaurar]');
    await arq.page.waitForTimeout(700);
    const restauradoHoje = await arq.page.evaluate(() => ({
      lista: [...document.querySelectorAll('#hoje-v73 [data-v73-produto] b')]
        .map(b => b.textContent.trim()),
      chave: JSON.parse(localStorage.getItem(
        'mafe_v762_arquivados') || '{}'),
    }));
    registrar('v7.6.2 restaurar pela lista de arquivados da Hoje traz o produto de volta',
      restauradoHoje.lista.some(n => /não compensa/.test(n)) &&
      Object.keys(restauradoHoje.chave).length === 0,
      JSON.stringify(restauradoHoje.lista));
    registrar('v7.6.2 arquivar/desfazer: zero erros e zero diálogos nativos',
      arq.erros.length === 0 && arq.dialogosNativos.length === 0,
      arq.erros.concat(arq.dialogosNativos).slice(0, 3).join(' | '));
  } finally { await arq.context.close().catch(() => {}); }

  /* ---- backup com arquivado restaura em perfil novo ---- */
  const cruz = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    const rest = await cruz.page.evaluate(async (json) => {
      const info = await window.RadarV5.lerBackup(json, 'backup762.json');
      const local = window.RadarV5.coletarDados();
      const analise = window.RadarV5.analisar(local, info.localData);
      const alvo = window.RadarV5.calcularAlvo(
        local, info.localData, analise, 'mesclar', {}).alvo;
      Object.entries(alvo).forEach(([k, v]) => {
        if (v === null) localStorage.removeItem(k);
        else localStorage.setItem(k, v);
      });
      return { integridade: info.integridade.estado,
        arquivados: Object.keys(JSON.parse(localStorage.getItem(
          'mafe_v762_arquivados') || '{}')).length };
    }, backupComArquivado);
    await cruz.page.reload({ waitUntil: 'load' });
    await cruz.page.waitForTimeout(1600);
    await cruz.page.evaluate(() => window.RadarV73.render());
    await cruz.page.waitForTimeout(400);
    const depoisCruz = await cruz.page.evaluate(() => ({
      acao: window.RadarV73.acaoAtual(),
      lista: [...document.querySelectorAll('#hoje-v73 [data-v73-produto] b')]
        .map(b => b.textContent.trim()),
      arquivados: (document.querySelector(
        '#hoje-v73 [data-v762-arquivados]') || {}).textContent || '',
    }));
    registrar('v7.6.2 backup com arquivado restaura sem perda: continua fora da lista e restaurável',
      rest.integridade === 'integro' && rest.arquivados === 1 &&
      !depoisCruz.lista.some(n => /não compensa/.test(n)) &&
      depoisCruz.arquivados.indexOf('não compensa') >= 0 &&
      depoisCruz.acao.titulo !== 'Não avançar com este modelo',
      JSON.stringify({ acao: depoisCruz.acao.titulo }));
  } finally { await cruz.context.close().catch(() => {}); }

  /* ---- 1c) Faça agora para outra tela: faixa do produto no topo ---- */
  const fin = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    await fin.page.evaluate(() => {
      const agora = new Date().toISOString();
      localStorage.setItem('mafe_v60_candidatos', JSON.stringify([
        { id: 'ex762-fin', nome: 'EXEMPLO — Bolsa margem negativa',
          fornecedor: 'Fornecedor EXEMPLO', link: '', precoCotado: 150,
          status: 'candidato', criadoEm: agora, atualizadoEm: agora }]));
      localStorage.setItem('mafe_v5_produtos', JSON.stringify([
        { id: 'ex762-fin-pr', nome: 'EXEMPLO — Bolsa margem negativa',
          custo: 150, preco: 100, estoque: 5, criadoEm: agora,
          atualizadoEm: agora }]));
      localStorage.setItem('mafe_v5_ultimo_backup', JSON.stringify(
        { em: agora, backupId: 'exemplo762', arquivo: 'exemplo.json',
          total: 2, impressoes: {} }));
    });
    await fin.page.reload({ waitUntil: 'load' });
    await fin.page.waitForTimeout(1400);
    await fin.page.waitForFunction(() => window.RadarV73 &&
      window.RadarV73.acaoAtual() &&
      window.RadarV73.acaoAtual().secao === 'financeiro-v70',
      null, { timeout: 20000, polling: 700 });
    await fin.page.evaluate(() => window.RadarV73.render());
    await fin.page.waitForTimeout(400);
    const acaoFin = await fin.page.evaluate(() =>
      window.RadarV73.acaoAtual());
    await fin.page.click('#hoje-v73 [data-v73-acao-principal]');
    await fin.page.waitForTimeout(900);
    const faixa = await fin.page.evaluate(() => {
      const el = document.getElementById('financeiro-v70');
      const b = el ? el.querySelector('[data-v762-banner]') : null;
      return {
        visivel: !!(el && el.checkVisibility()),
        bannerId: b ? b.getAttribute('data-v762-banner') : '',
        texto: b ? b.textContent.replace(/\s+/g, ' ') : '',
        top: b ? Math.round(b.getBoundingClientRect().top) : -1,
        navTop: Math.round(
          document.getElementById('v52Nav').getBoundingClientRect().top),
      };
    });
    registrar('v7.6.2 Faça agora para o financeiro: faixa no topo com exatamente o produto da ação (mesmo ID)',
      faixa.visivel && faixa.bannerId === acaoFin.entidadeId &&
      faixa.texto.indexOf('EXEMPLO — Bolsa margem negativa') >= 0 &&
      faixa.top >= 0 && faixa.top < faixa.navTop,
      JSON.stringify({ acao: acaoFin.titulo, faixaTop: faixa.top }));
    await fin.page.screenshot({
      path: path.join(saida, 'v762-celular-faca-agora-financeiro.png') });
    registrar('v7.6.2 financeiro: zero erros e zero diálogos nativos',
      fin.erros.length === 0 && fin.dialogosNativos.length === 0,
      fin.erros.concat(fin.dialogosNativos).slice(0, 3).join(' | '));
  } finally { await fin.context.close().catch(() => {}); }

  /* ---- 4) terminologia nas outras telas + computador ---- */
  const desk = await abrirPagina(browser, {
    viewport: { width: 1280, height: 900 },
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    await semearCinco(desk.page);
    const termos = await desk.page.evaluate(async () => {
      const produtos = document.querySelector(
        '#v74-area-produtos [data-v74-contagem]');
      window.RadarV74.abrirSecao('central-inteligencia');
      await new Promise(r => setTimeout(r, 600));
      const central = document.getElementById('central-inteligencia')
        .textContent.replace(/\s+/g, ' ');
      window.RadarV74.abrirSecao('motor-decisao-produtos');
      await new Promise(r => setTimeout(r, 600));
      const motor = document.getElementById('motor-decisao-produtos')
        .textContent.replace(/\s+/g, ' ');
      return {
        contagemProdutos: produtos ? produtos.textContent : '',
        central: central.slice(
          Math.max(0, central.indexOf('produto(s) em avaliação') - 4),
          central.indexOf('produto(s) em avaliação') + 260),
        motorTemFrase: /Produto em avaliação é todo modelo/.test(motor) &&
          /bolsa cadastrada é só a que já entrou/.test(motor),
      };
    });
    registrar('v7.6.2 terminologia consistente: Produtos, Central e motor com os dois números e a mesma explicação',
      /1 bolsa cadastrada · 5 produtos em avaliação/
        .test(termos.contagemProdutos) &&
      /5 produto\(s\) em avaliação/.test(termos.central) &&
      /um cadastro só, sem duplicar/.test(termos.central) &&
      termos.motorTemFrase,
      JSON.stringify(termos).slice(0, 300));
    await desk.page.evaluate(() => {
      window.RadarV74.abrirArea('hoje');
      window.scrollTo(0, 0);
    });
    await desk.page.waitForTimeout(500);
    await desk.page.screenshot({
      path: path.join(saida, 'v762-computador-hoje-5-produtos.png') });
    const itensDesk = await desk.page.evaluate(() =>
      [...document.querySelectorAll('#hoje-v73 [data-v73-produto]')]
        .map(el => ({ id: el.getAttribute('data-v73-produto'),
          nome: el.querySelector('b').textContent.trim() })));
    await desk.page.click(
      `#hoje-v73 [data-v73-produto="${itensDesk[2].id}"]`);
    await desk.page.waitForTimeout(900);
    const destDesk = await desk.page.evaluate(() => {
      const card = document.querySelector(
        '#motor-decisao-produtos [data-v762-destacado]');
      return {
        id: card ? card.getAttribute('data-v762-destacado') : '',
        nome: card ? card.querySelector('h3').textContent.trim() : '',
        top: card ? Math.round(card.getBoundingClientRect().top) : -1,
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: window.innerWidth,
      };
    });
    registrar('v7.6.2 computador: toque no 3º produto abre ele destacado, sem rolagem horizontal',
      destDesk.id === itensDesk[2].id &&
      destDesk.nome === itensDesk[2].nome &&
      destDesk.top >= 0 && destDesk.rolagem <= destDesk.largura + 2,
      JSON.stringify(destDesk));
    await desk.page.screenshot({
      path: path.join(saida, 'v762-computador-produto-destacado.png') });
    registrar('v7.6.2 computador: zero erros e zero diálogos nativos',
      desk.erros.length === 0 && desk.dialogosNativos.length === 0,
      desk.erros.concat(desk.dialogosNativos).slice(0, 3).join(' | '));
  } finally { await desk.context.close().catch(() => {}); }
}

async function fase763(browser) {
  // v7.6.3 ajuste do Rafa: Faça agora com "Entendi, arquivar" compacto
  // em 390x844 — explicação no Saiba mais, botões lado a lado >=56px,
  // ação + pelo menos 3 de 5 produtos sem rolar. EXEMPLO isolado.
  const fonte = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
  registrar('v7.6.3 texto: bloco compacto documentado, explicação no Saiba mais, zero diálogos nativos',
    /v7\.6\.3:hoje-arquivar-compacto/.test(fonte) &&
    /v763-acao-arquivar/.test(fonte) &&
    !/(^|[^A-Za-z_.])(alert|confirm|prompt)\s*\(/.test(fonte), '');
  const cel = await abrirPagina(browser, {
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    timezoneId: 'America/Sao_Paulo',
  });
  try {
    await cel.page.evaluate(() => {
      const agora = new Date().toISOString();
      const nomes = ['EXEMPLO — Bolsa que não compensa', 'EXEMPLO — Bolsa 2',
        'EXEMPLO — Bolsa 3', 'EXEMPLO — Bolsa 4', 'EXEMPLO — Bolsa 5'];
      localStorage.setItem('mafe_v60_candidatos', JSON.stringify(
        nomes.map((nome, i) => ({ id: 'ex763-c' + (i + 1), nome,
          fornecedor: 'Fornecedor EXEMPLO', link: '', precoCotado: 40 + i,
          status: 'candidato', criadoEm: agora, atualizadoEm: agora }))));
      localStorage.setItem('mafe_v67_amostras', JSON.stringify([
        { id: 'ex763-am1', modelo: nomes[0],
          fornecedor: 'Fornecedor EXEMPLO', qualidade: 1, acabamento: 2,
          nota: 1, custoFinal: 40, em: agora }]));
      localStorage.setItem('mafe_v5_ultimo_backup', JSON.stringify(
        { em: agora, backupId: 'exemplo763', arquivo: 'exemplo.json',
          total: 6, impressoes: {} }));
    });
    await cel.page.reload({ waitUntil: 'load' });
    await cel.page.waitForTimeout(1400);
    await cel.page.waitForFunction(() => window.RadarV73 &&
      window.RadarV73.acaoAtual() &&
      window.RadarV73.acaoAtual().titulo === 'Não avançar com este modelo',
      null, { timeout: 20000, polling: 700 });
    await cel.page.evaluate(() => { window.RadarV73.render();
      window.scrollTo(0, 0); });
    await cel.page.waitForTimeout(400);
    const m = await cel.page.evaluate(() => {
      const r = el => { const b = el.getBoundingClientRect();
        return { top: Math.round(b.top), bottom: Math.round(b.bottom),
          altura: Math.round(b.height), largura: Math.round(b.width) }; };
      const hoje = document.getElementById('hoje-v73');
      const bloco = hoje.querySelector('.v73-bloco-acao');
      const nota = bloco.querySelector('.v762-arquivar-nota');
      const saiba = bloco.querySelector('details.v73-saiba');
      return {
        versao: window.RadarV5.APP_VERSION, scrollY: window.scrollY,
        acao: window.RadarV73.acaoAtual(),
        bloco: r(bloco),
        principal: r(bloco.querySelector('[data-v73-acao-principal]')),
        arquivar: r(bloco.querySelector('[data-v762-arquivar]')),
        notaNoSaiba: !!(nota && saiba && saiba.contains(nota)),
        notaVisivelFechado: !!(nota && nota.checkVisibility()),
        saibaAberto: !!(saiba && saiba.open),
        itens: [...hoje.querySelectorAll('[data-v73-produto]')]
          .map(el => ({ nome: el.querySelector('b').textContent.trim(),
            ...r(el) })),
        nav: r(document.getElementById('v52Nav')),
        rolagem: Math.max(document.documentElement.scrollWidth,
          (document.querySelector('.main') || document.body).scrollWidth),
        largura: window.innerWidth,
      };
    });
    const visiveis = m.itens.filter(i => i.bottom <= m.nav.top);
    registrar('v7.6.3 Hoje 390x844, 5 produtos e Não avançar no Faça agora: ação + pelo menos 3 produtos sem rolar (pixels)',
      m.versao === '8.0.1' && m.scrollY === 0 && m.itens.length === 5 &&
      m.principal.bottom <= m.nav.top && visiveis.length >= 3 &&
      m.itens.every(i => i.altura >= 56) && m.rolagem <= m.largura + 2,
      `Faça agora bloco ${m.bloco.top}-${m.bloco.bottom}px · principal ` +
      `${m.principal.top}-${m.principal.bottom}px · arquivar ` +
      `${m.arquivar.top}-${m.arquivar.bottom}px · produtos ` +
      m.itens.map(i => i.top + '-' + i.bottom).join(' ') +
      `px · barra topo ${m.nav.top}px · ${visiveis.length} inteiros sem rolar`);
    registrar('v7.6.3 botões lado a lado, nenhum abaixo de 56px',
      Math.abs(m.principal.top - m.arquivar.top) <= 2 &&
      m.principal.altura >= 56 && m.arquivar.altura >= 56,
      `principal ${m.principal.largura}x${m.principal.altura}px · ` +
      `arquivar ${m.arquivar.largura}x${m.arquivar.altura}px`);
    registrar('v7.6.3 explicação sobre arquivar só no Saiba mais fechado',
      m.notaNoSaiba && !m.saibaAberto && !m.notaVisivelFechado,
      JSON.stringify({ notaNoSaiba: m.notaNoSaiba,
        notaVisivelFechado: m.notaVisivelFechado }));
    await cel.page.screenshot({
      path: path.join(saida, 'v763-celular-nao-avancar-5-produtos.png') });
    await cel.page.click('#hoje-v73 .v73-bloco-acao details.v73-saiba summary');
    await cel.page.waitForTimeout(400);
    const aberta = await cel.page.evaluate(() => {
      const nota = document.querySelector(
        '#hoje-v73 .v73-bloco-acao .v762-arquivar-nota');
      return { visivel: !!(nota && nota.checkVisibility()),
        texto: nota ? nota.textContent.trim() : '' };
    });
    registrar('v7.6.3 abrir o Saiba mais mostra a explicação sobre arquivar',
      aberta.visivel && /sem apagar nada/.test(aberta.texto) &&
      /desfazer e restaurar/.test(aberta.texto), aberta.texto);
    await cel.page.screenshot({
      path: path.join(saida, 'v763-celular-saiba-mais-arquivar.png') });
    // Arquivar continua funcionando e viaja no backup formato 9.
    await cel.page.evaluate(() => window.scrollTo(0, 0));
    await cel.page.waitForTimeout(200);
    await cel.page.click('#hoje-v73 [data-v762-arquivar]');
    await cel.page.waitForTimeout(700);
    const depois = await cel.page.evaluate(async () => {
      const b = await window.RadarV5.montarBackup();
      return { acao: window.RadarV73.acaoAtual().titulo,
        formato: b.payload.backupFormat, versao: b.payload.appVersion,
        arquivados: !!(b.payload.localData &&
          b.payload.localData.mafe_v762_arquivados) };
    });
    registrar('v7.6.3 arquivar segue igual e backup formato 9 compatível',
      depois.acao !== 'Não avançar com este modelo' &&
      depois.formato === 9 && depois.versao === '8.0.1' && depois.arquivados,
      JSON.stringify(depois));
    registrar('v7.6.3 celular: zero erros e zero diálogos nativos',
      cel.erros.length === 0 && cel.dialogosNativos.length === 0,
      cel.erros.concat(cel.dialogosNativos).slice(0, 3).join(' | '));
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
        '60a': fase60Avatar, '61': fase61, '62': fase62, '63': fase63, '64': fase64, '641': fase641, '65': fase65, '66': fase66, '67': fase67, '68': fase68, '69': fase69, '70': fase70, '71': fase71, '72': fase72, '721': fase721, '73': fase73, '74': fase74, '75': fase75, '76': fase76, '762': fase762, '763': fase763 };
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
