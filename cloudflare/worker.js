/**
 * Radar Criativo Mafê — Cloudflare Worker de pesquisa pública (Serper.dev)
 *
 * Endpoint usado pelo Radar:
 *   POST https://radar-mafe-search.rafael-26061994.workers.dev
 *   { "categoria": "...", "plataforma": "...", "customUrl": "...", "periodo": 30, "objetivo": "vendas" }
 *
 * Segredo obrigatório no Cloudflare (nunca no Radar/GitHub):
 *   SERPER_API_KEY
 *
 * Regra de veracidade: este Worker só normaliza campos retornados pela
 * Serper.dev. Ele não estima vendas, visualizações, curtidas ou conversão.
 * Métrica ausente volta como null e o Radar mostra "não informado".
 *
 * TikTok Shop (v8.6.1): objetivo configurável (vendas por sinais, salvamentos, curtidas, compartilhamentos, comentários ou melhores no geral) e 3 consultas Serper.dev separadas, cada uma com
 * num=10 (a conta gratuita recusa site: com num > 10) — 1) vídeos da
 * categoria pelo endpoint /videos, 2) produtos/anúncios da categoria
 * pelo /search, 3) achadinhos da
 * categoria — juntadas nesta ordem, sem repetir link, teto de 30.
 * Consome 3 créditos. O modal do Radar é só TikTok Shop (categoria e
 * período, plataforma fixa); outras plataformas seguem aceitas aqui
 * internamente com 1 consulta (1 crédito) por compatibilidade.
 * Se parte das 3 falhar, o aviso declara a falha parcial real e os
 * resultados vêm só das consultas que retornaram; se todas falharem,
 * volta o erro real, sem nenhum resultado inventado.
 */

const CATEGORIAS = new Set([
  'Bolsas femininas grandes',
  'Bolsas femininas médias',
  'Bolsas femininas pequenas',
  'Mochilas femininas grandes',
  'Mochilas femininas médias',
  'Mochilas femininas pequenas',
]);

const PLATAFORMAS = new Set([
  'TikTok Shop',
  'Shopee',
  'Mercado Livre',
  'Amazon',
  'Outro',
]);

const PERIODOS = new Set([3, 5, 7, 15, 30, 45, 60, 90]);

const OBJETIVOS = {
  vendas: {
    rotulo: 'Vendas (conversão por sinais)',
    termos: 'comprar carrinho preço promoção oferta loja',
    metrica: 'vendas',
  },
  salvamentos: {
    rotulo: 'Salvamentos',
    termos: 'salvar dica organização cabe tudo tutorial',
    metrica: 'salvamentos',
  },
  curtidas: {
    rotulo: 'Curtidas',
    termos: 'viral tendência vídeo popular',
    metrica: 'curtidas',
  },
  compartilhamentos: {
    rotulo: 'Compartilhamentos',
    termos: 'compartilhar manda para amiga indicação',
    metrica: 'compartilhamentos',
  },
  comentarios: {
    rotulo: 'Comentários',
    termos: 'opinião dúvida review comentários vale a pena',
    metrica: 'comentarios',
  },
  melhores: {
    rotulo: 'Melhores vídeos no geral',
    termos: 'melhores vídeos viral achadinhos TikTok Shop',
    metrica: null,
  },
};

const DOMINIOS = {
  'TikTok Shop': 'tiktok.com',
  Shopee: 'shopee.com.br',
  'Mercado Livre': 'mercadolivre.com.br',
  Amazon: 'amazon.com.br',
};

const ORIGENS_PERMITIDAS = new Set([
  'https://rafael26061994-afk.github.io',
  'http://localhost',
  'http://127.0.0.1',
  'null', // arquivo HTML aberto localmente (file://)
]);

function corsHeaders(request) {
  const origem = request.headers.get('Origin') || '';
  let permitida = '';
  if (ORIGENS_PERMITIDAS.has(origem)) permitida = origem;
  else {
    try {
      const url = new URL(origem);
      if (
        (url.hostname === 'localhost' || url.hostname === '127.0.0.1') &&
        (url.protocol === 'http:' || url.protocol === 'https:')
      ) permitida = origem;
    } catch (_) {
      // Origem ausente/inválida: sem cabeçalho CORS permissivo.
    }
  }
  return permitida
    ? {
        'Access-Control-Allow-Origin': permitida,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
      }
    : { Vary: 'Origin' };
}

function json(request, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders(request),
    },
  });
}

function erro(request, mensagem, status = 400) {
  return json(request, { erro: mensagem, resultados: [] }, status);
}

function texto(valor, limite = 1000) {
  return typeof valor === 'string' ? valor.trim().slice(0, limite) : '';
}

function numeroOuNull(valor) {
  if (typeof valor === 'number' && Number.isFinite(valor)) return valor;
  if (typeof valor === 'string' && valor.trim() !== '') {
    const n = Number(valor.replace(/\./g, '').replace(',', '.'));
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function primeiroNumero(item, campos) {
  for (const campo of campos) {
    const valor = numeroOuNull(item?.[campo]);
    if (valor !== null) return valor;
  }
  return null;
}

function linkValido(valor) {
  try {
    const url = new URL(texto(valor, 2000));
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch (_) {
    return '';
  }
}

function dominioPersonalizado(customUrl) {
  const link = linkValido(customUrl);
  if (!link) return '';
  return new URL(link).hostname.replace(/^www\./, '');
}

function dataGoogle(data) {
  const mm = String(data.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(data.getUTCDate()).padStart(2, '0');
  return `${mm}/${dd}/${data.getUTCFullYear()}`;
}

function filtroPeriodo(periodo, agora = new Date()) {
  const fim = new Date(Date.UTC(
    agora.getUTCFullYear(), agora.getUTCMonth(), agora.getUTCDate(),
  ));
  const inicio = new Date(fim.getTime() - (periodo - 1) * 86400000);
  return `cdr:1,cd_min:${dataGoogle(inicio)},cd_max:${dataGoogle(fim)}`;
}

function montarConsultas({ categoria, plataforma, customUrl, objetivo }) {
  const cat = categoria.toLowerCase();
  if (plataforma === 'TikTok Shop') {
    const termosObjetivo = OBJETIVOS[objetivo].termos;
    return [
      {
        rotulo: 'vídeos da categoria',
        tipo: 'videos',
        consulta: `${cat} ${termosObjetivo} vídeo Brasil TikTok Shop site:tiktok.com`,
      },
      {
        rotulo: 'produtos/anúncios da categoria',
        tipo: 'search',
        consulta: `${cat} ${termosObjetivo} produto anúncio TikTok Shop Brasil site:tiktok.com`,
      },
      {
        rotulo: 'achadinhos da categoria',
        tipo: 'search',
        consulta: `${cat} ${termosObjetivo} achadinhos TikTok Shop Brasil site:tiktok.com`,
      },
    ];
  }
  const dominio = plataforma === 'Outro'
    ? dominioPersonalizado(customUrl)
    : DOMINIOS[plataforma];
  const termos = [cat, 'Brasil'];
  if (dominio) termos.push(`site:${dominio}`);
  return [{ rotulo: plataforma, tipo: 'search', consulta: termos.join(' ') }];
}

function normalizarItem(item, indice, consultaOrigem = '', tipoConsulta = 'search') {
  const link = linkValido(item?.link || item?.url || '');
  const titulo = texto(item?.title || item?.titulo, 500);
  if (!link || !titulo) return null;

  const metricas = {
    visualizacoes: primeiroNumero(item, ['views', 'viewCount', 'visualizacoes']),
    curtidas: primeiroNumero(item, ['likes', 'likeCount', 'curtidas']),
    salvamentos: primeiroNumero(item, ['saves', 'saveCount', 'salvamentos']),
    compartilhamentos: primeiroNumero(item, ['shares', 'shareCount', 'compartilhamentos']),
    comentarios: primeiroNumero(item, ['comments', 'commentCount', 'comentarios']),
    // A Serper.dev é uma API de busca pública; normalmente não traz vendas.
    // Só repassamos se algum campo explícito vier na resposta.
    vendas: primeiroNumero(item, ['sales', 'sold', 'vendas']),
  };

  return {
    posicao: numeroOuNull(item?.position ?? item?.posicao) ?? indice + 1,
    titulo,
    trecho: texto(item?.snippet || item?.description || item?.trecho, 1200),
    dataDetectada: texto(item?.date || item?.dataDetectada, 100),
    link,
    criador: texto(item?.channel || item?.author || item?.criador, 300),
    duracao: texto(item?.duration || item?.duracao, 100),
    imagem: linkValido(item?.imageUrl || item?.thumbnail || item?.imagem || ''),
    metricas,
    consultaOrigem,
    consultaTipo: tipoConsulta,
    fonte: tipoConsulta === 'videos'
      ? 'Serper.dev /videos (busca pública de vídeos do Google)'
      : 'Serper.dev /search (busca pública do Google)',
    origemMetricas: Object.values(metricas).some((v) => v !== null)
      ? (tipoConsulta === 'videos'
        ? 'Serper.dev /videos (busca pública de vídeos do Google)'
        : 'Serper.dev /search (busca pública do Google)')
      : 'não informado pela Serper.dev',
  };
}

function sinaisDeVenda(item) {
  const textoBusca = `${item.titulo} ${item.trecho}`.toLowerCase();
  const sinais = [];
  if (/carrinho|comprar|compra|link na bio|loja/.test(textoBusca)) sinais.push('chamada/loja no texto público');
  if (/preço|preco|r\$|promoção|promocao|oferta|desconto|cupom/.test(textoBusca)) sinais.push('preço/oferta no texto público');
  if (/achadinho|tiktok shop|shop/.test(textoBusca)) sinais.push('contexto TikTok Shop/achadinhos');
  if (/review|unboxing|testei|vale a pena/.test(textoBusca)) sinais.push('demonstração/review no texto público');
  return sinais;
}

function ordenarPorObjetivo(resultados, objetivo) {
  const config = OBJETIVOS[objetivo];
  const comIndice = resultados.map((item, indice) => ({
    ...item,
    posicaoBusca: indice + 1,
    sinaisObjetivo: objetivo === 'vendas' ? sinaisDeVenda(item) : [],
    _indice: indice,
  }));
  const valor = (item) => config.metrica ? item.metricas?.[config.metrica] : null;
  const temMetrica = comIndice.some((item) => valor(item) !== null);
  let descricao;
  if (objetivo === 'vendas') {
    comIndice.sort((a, b) =>
      ((valor(b) ?? -1) - (valor(a) ?? -1)) ||
      (b.sinaisObjetivo.length - a.sinaisObjetivo.length) ||
      (a._indice - b._indice));
    descricao = temMetrica
      ? 'Ordenado primeiro pela métrica de vendas retornada pela API e depois por sinais textuais públicos de intenção de compra. Sinal não é venda nem conversão confirmada.'
      : 'Sem métrica de vendas retornada pela API: ordenado por sinais textuais públicos de intenção de compra (carrinho/loja, preço/oferta, TikTok Shop/achadinhos, review) e depois pela ordem da busca. Sinal não é venda nem conversão confirmada.';
  } else if (objetivo === 'melhores') {
    const pontuar = (item) => ['visualizacoes','curtidas','salvamentos','compartilhamentos','comentarios']
      .reduce((total, campo) => total + (item.metricas?.[campo] == null ? 0 : Math.log10(item.metricas[campo] + 1)), 0);
    const temAlguma = comIndice.some((item) => pontuar(item) > 0);
    if (temAlguma) comIndice.sort((a, b) => pontuar(b) - pontuar(a) || a._indice - b._indice);
    descricao = temAlguma
      ? 'Ordenado por combinação transparente das métricas públicas retornadas pela API; métrica ausente não vira zero de desempenho, apenas não entra na soma.'
      : 'Sem métricas retornadas pela API: mantida a ordem juntada da busca pública. “Melhores no geral” aqui é seleção da busca, não ranking comprovado de desempenho.';
  } else if (temMetrica) {
    comIndice.sort((a, b) => ((valor(b) ?? -1) - (valor(a) ?? -1)) || a._indice - b._indice);
    descricao = `Ordenado por ${config.rotulo.toLowerCase()} retornados pela API; resultado sem essa métrica fica depois e continua “não informado”, nunca zero.`;
  } else {
    descricao = `A API não retornou ${config.rotulo.toLowerCase()} estruturados: mantida a ordem da busca pública, sem inventar métrica nem ranking.`;
  }
  return {
    resultados: comIndice.map(({ _indice, ...item }, indice) => ({ ...item, posicao: indice + 1 })),
    descricao,
  };
}

async function buscarSerper(env, payload, tipo) {
  const endpoint = tipo === 'videos'
    ? 'https://google.serper.dev/videos'
    : 'https://google.serper.dev/search';

  const resposta = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'X-API-KEY': env.SERPER_API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  let dados = null;
  try { dados = await resposta.json(); } catch (_) { /* tratado abaixo */ }

  if (!resposta.ok) {
    const detalhe = texto(dados?.message || dados?.error || '', 300);
    const e = new Error(
      detalhe
        ? `A Serper.dev recusou a consulta (HTTP ${resposta.status}): ${detalhe}`
        : `A Serper.dev recusou a consulta (HTTP ${resposta.status}).`,
    );
    e.status = resposta.status === 401 || resposta.status === 403 ? 502 : 502;
    throw e;
  }
  if (!dados || typeof dados !== 'object') {
    throw new Error('A Serper.dev respondeu sem JSON válido. Nenhum resultado foi inventado.');
  }
  return dados;
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }
    if (request.method !== 'POST') {
      return erro(request, 'Use POST com categoria, plataforma, customUrl, periodo e objetivo.', 405);
    }
    if (!env || !texto(env.SERPER_API_KEY, 500)) {
      return erro(
        request,
        'O segredo SERPER_API_KEY ainda não foi configurado neste Worker. Configure-o no Cloudflare e tente de novo.',
        500,
      );
    }

    let entrada;
    try {
      entrada = await request.json();
    } catch (_) {
      return erro(request, 'O corpo da requisição precisa ser JSON válido.');
    }

    const categoria = texto(entrada?.categoria, 100);
    const plataforma = texto(entrada?.plataforma, 100);
    const customUrl = texto(entrada?.customUrl, 2000);
    const periodo = Number(entrada?.periodo);
    const objetivo = texto(entrada?.objetivo, 50) || 'melhores';

    if (!CATEGORIAS.has(categoria)) return erro(request, 'Categoria inválida.');
    if (!PLATAFORMAS.has(plataforma)) return erro(request, 'Plataforma inválida.');
    if (!PERIODOS.has(periodo)) return erro(request, 'Período inválido. Use 3, 5, 7, 15, 30, 45, 60 ou 90 dias.');
    if (!OBJETIVOS[objetivo]) return erro(request, 'Objetivo inválido. Use vendas, salvamentos, curtidas, compartilhamentos, comentarios ou melhores.');
    if (plataforma === 'Outro' && !dominioPersonalizado(customUrl)) {
      return erro(request, 'Informe uma URL válida do site/plataforma para a opção Outro.');
    }

    const consultas = montarConsultas({ categoria, plataforma, customUrl, objetivo });
    const teto = plataforma === 'TikTok Shop' ? 30 : 10;

    try {
      // Consultas em sequência, na ordem declarada (vídeos, produtos/
      // anúncios, achadinhos no TikTok Shop), para a posição final ser
      // sequencial na ordem juntada.
      const brutos = [];
      const falhas = [];
      for (const { rotulo, tipo, consulta } of consultas) {
        const payload = {
          q: consulta,
          gl: 'br',
          hl: 'pt-br',
          // Conta gratuita da Serper recusa site: com num > 10
          // ("Query pattern not allowed for free accounts").
          num: 10,
          tbs: filtroPeriodo(periodo),
          autocorrect: false,
        };
        try {
          const dados = await buscarSerper(env, payload, tipo);
          const itens = tipo === 'videos'
            ? (Array.isArray(dados.videos) ? dados.videos : [])
            : (Array.isArray(dados.organic) ? dados.organic : []);
          for (const item of itens) brutos.push({ item, rotulo, tipo });
        } catch (e) {
          falhas.push({
            consulta: rotulo,
            erro: e?.message || 'Falha ao consultar a Serper.dev.',
            status: e?.status || 502,
          });
        }
      }

      if (falhas.length === consultas.length) {
        // Todas falharam: erro real, nenhum resultado inventado.
        if (consultas.length === 1) {
          const e = new Error(falhas[0].erro);
          e.status = falhas[0].status;
          throw e;
        }
        const e = new Error(
          `Todas as ${consultas.length} consultas à Serper.dev falharam: ` +
          falhas.map((f) => `${f.consulta} — ${f.erro}`).join('; ') +
          ' Nenhum resultado foi inventado.',
        );
        e.status = 502;
        throw e;
      }

      const vistos = new Set();
      const resultados = [];
      for (const { item, rotulo, tipo } of brutos) {
        const normalizado = normalizarItem(item, resultados.length, rotulo, tipo);
        if (!normalizado || vistos.has(normalizado.link)) continue;
        vistos.add(normalizado.link);
        resultados.push({ ...normalizado, posicao: resultados.length + 1 });
        if (resultados.length >= teto) break;
      }

      const ordenado = ordenarPorObjetivo(resultados, objetivo);
      const resultadosOrdenados = ordenado.resultados;

      let avisoTransparencia = plataforma === 'TikTok Shop'
        ? 'Resultados públicos retornados pela Serper.dev (busca do Google) a partir de 3 consultas separadas no TikTok Shop — ' +
          '1) vídeos da categoria pelo Serper /videos, 2) produtos/anúncios da categoria e 3) achadinhos da categoria pelo Serper /search — ' +
          'juntadas nesta ordem, sem repetir link (teto de 30). Esta pesquisa consome 3 créditos da Serper.dev. ' +
          'A posição final segue o objetivo escolhido e a ordenação declarada abaixo — não é ranking oficial de vendas do TikTok Shop nem de outro marketplace. '
        : 'Resultados públicos retornados pela Serper.dev (busca do Google) a partir de 1 consulta, na ordem da busca pública — ' +
          'não é ranking oficial de vendas do TikTok Shop nem de outro marketplace. Esta pesquisa consome 1 crédito da Serper.dev. ';
      avisoTransparencia += `Objetivo escolhido: ${OBJETIVOS[objetivo].rotulo}. ${ordenado.descricao} `;
      avisoTransparencia +=
        'Visualizações, curtidas, salvamentos, compartilhamentos, comentários e vendas só aparecem quando a API os retorna; ' +
        'quando não retorna, o Radar mostra “não informado”. ' +
        'Vendas privadas de concorrentes não são fornecidas por esta busca.';
      if (falhas.length) {
        avisoTransparencia +=
          ` Atenção — falha parcial real: ${falhas.length} de ${consultas.length} consultas falharam (` +
          falhas.map((f) => `${f.consulta}: ${f.erro}`).join('; ') +
          '). Os resultados abaixo vêm só das consultas que retornaram; nada foi inventado para completar.';
      }

      return json(request, {
        avisoTransparencia,
        consulta: consultas.map((c) => c.consulta).join(' | '),
        consultas: consultas.map((c) => c.consulta),
        consultasSerper: consultas.length,
        falhasParciais: falhas.map(({ consulta, erro: mensagem }) => ({ consulta, erro: mensagem })),
        categoria,
        plataforma,
        periodo,
        objetivo,
        objetivoRotulo: OBJETIVOS[objetivo].rotulo,
        ordenacaoDescricao: ordenado.descricao,
        resultados: resultadosOrdenados,
      });
    } catch (e) {
      return erro(request, e?.message || 'Falha ao consultar a Serper.dev.', e?.status || 502);
    }
  },
};
