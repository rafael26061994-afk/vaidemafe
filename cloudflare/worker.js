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
 * TikTok Shop (v8.6.4): objetivo configurável (todos os objetivos —
 * melhores chances de venda, vendas por sinais, salvamentos, curtidas,
 * compartilhamentos, comentários ou melhores no geral) e 3 consultas
 * Serper.dev separadas, cada uma com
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
 *
 * Proteção de uso (v8.7.2): sem ela, qualquer pessoa que soubesse o
 * endereço poderia gastar os créditos da Serper.dev, porque o CORS
 * antigo só controlava o navegador, não quem chama o servidor.
 * Agora o Worker confere no servidor:
 *  1. a origem de quem chama (só o Radar publicado, o cartão/Space,
 *     o arquivo local e localhost; origem ausente ou estranha é
 *     recusada com erro claro);
 *  2. um limite de buscas por dia por rede (IP) e um limite total
 *     por dia, para proteger os créditos mesmo se alguém imitar a
 *     origem permitida (cabeçalho de origem pode ser imitado fora do
 *     navegador — quem segura o gasto é o limite diário).
 * A contagem usa o KV do Cloudflare quando o binding RADAR_LIMITE
 * está configurado (contagem exata); sem binding, usa o cache do
 * próprio Cloudflare por região (contagem aproximada, já ativa sem
 * configurar nada). Nenhuma senha ou chave vai para o Radar/HTML:
 * a chave da Serper.dev continua só como segredo aqui.
 * Limites ajustáveis nas variáveis do Worker (opcionais):
 *   LIMITE_BUSCAS_DIA_POR_IP (padrão 20 buscas/dia por rede)
 *   LIMITE_BUSCAS_DIA_TOTAL  (padrão 60 buscas/dia no total)
 *   ORIGENS_EXTRAS (origens separadas por vírgula, se um dia o
 *   cartão mudar de endereço)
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
  todos: {
    rotulo: '🎯 Todos os objetivos — melhores chances de venda',
    termos: 'achadinhos TikTok Shop comprar carrinho preço link salvamentos comentários compartilhar viral',
    metrica: null,
  },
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
  'https://rafael26061994-afk.github.io', // Radar publicado (Pages)
  'https://muse.ai', // cartão/Space do Muse
  'https://www.muse.ai',
  'http://localhost',
  'http://127.0.0.1',
  'null', // arquivo local (file://) ou cartão em quadro isolado
]);

function origemPermitida(request, env) {
  const origem = request.headers.get('Origin') || '';
  if (!origem) return '';
  if (ORIGENS_PERMITIDAS.has(origem)) return origem;
  const extras = String(env?.ORIGENS_EXTRAS || '')
    .split(',').map((o) => o.trim()).filter(Boolean);
  if (extras.includes(origem)) return origem;
  try {
    const url = new URL(origem);
    if (
      (url.hostname === 'localhost' || url.hostname === '127.0.0.1') &&
      (url.protocol === 'http:' || url.protocol === 'https:')
    ) return origem;
  } catch (_) {
    // Origem inválida: recusada.
  }
  return '';
}

function corsHeaders(request, env) {
  const permitida = origemPermitida(request, env);
  return permitida
    ? {
        'Access-Control-Allow-Origin': permitida,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Expose-Headers':
          'X-Buscas-Restantes-Hoje, Retry-After',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
      }
    : { Vary: 'Origin' };
}

/* ---- limite de buscas por dia (proteção dos créditos) ---- */
const LIMITE_PADRAO_POR_IP = 20;
const LIMITE_PADRAO_TOTAL = 60;
const memoriaLocal = new Map(); // último recurso, por instância

function limiteConfigurado(valor, padrao) {
  const n = Number(valor);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : padrao;
}

function diaSaoPaulo(agora = new Date()) {
  // O dia vira à meia-noite de São Paulo, como o Rafa percebe.
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(agora);
  const get = (t) => partes.find((p) => p.type === t).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

async function lerContagem(env, chave) {
  if (env?.RADAR_LIMITE?.get) {
    const v = await env.RADAR_LIMITE.get(chave);
    return Number(v) || 0;
  }
  if (typeof caches !== 'undefined' && caches.default) {
    const resp = await caches.default.match(
      `https://limite.radar-mafe.invalid/${encodeURIComponent(chave)}`);
    return resp ? Number(await resp.text()) || 0 : 0;
  }
  return memoriaLocal.get(chave) || 0;
}

async function gravarContagem(env, chave, valor) {
  if (env?.RADAR_LIMITE?.put) {
    await env.RADAR_LIMITE.put(chave, String(valor),
      { expirationTtl: 172800 }); // some sozinho em 2 dias
    return;
  }
  if (typeof caches !== 'undefined' && caches.default) {
    await caches.default.put(
      `https://limite.radar-mafe.invalid/${encodeURIComponent(chave)}`,
      new Response(String(valor), {
        headers: { 'Cache-Control': 'max-age=172800' },
      }));
    return;
  }
  memoriaLocal.set(chave, valor);
}

/* Conta 1 busca para esta rede e para o total do dia. Se passar do
   limite, devolve o motivo sem contar (e sem gastar crédito).
   Se a contagem falhar por erro do armazenamento, a busca é
   liberada para não travar o uso do Rafa — o limite volta a valer
   na próxima chamada que conseguir contar. */
async function contarBuscaDoDia(request, env) {
  const limiteIp = limiteConfigurado(
    env?.LIMITE_BUSCAS_DIA_POR_IP, LIMITE_PADRAO_POR_IP);
  const limiteTotal = limiteConfigurado(
    env?.LIMITE_BUSCAS_DIA_TOTAL, LIMITE_PADRAO_TOTAL);
  const ip = request.headers.get('CF-Connecting-IP') || 'sem-ip';
  const dia = diaSaoPaulo();
  const chaveIp = `buscas:${dia}:ip:${ip}`;
  const chaveTotal = `buscas:${dia}:total`;
  try {
    const [usadasIp, usadasTotal] = await Promise.all([
      lerContagem(env, chaveIp), lerContagem(env, chaveTotal)]);
    if (usadasIp >= limiteIp) {
      return { ok: false, limiteIp, limiteTotal,
        usadasIp, usadasTotal, motivo: 'ip' };
    }
    if (usadasTotal >= limiteTotal) {
      return { ok: false, limiteIp, limiteTotal,
        usadasIp, usadasTotal, motivo: 'total' };
    }
    await Promise.all([
      gravarContagem(env, chaveIp, usadasIp + 1),
      gravarContagem(env, chaveTotal, usadasTotal + 1)]);
    return { ok: true, limiteIp, limiteTotal,
      usadasIp: usadasIp + 1, usadasTotal: usadasTotal + 1,
      restantesIp: limiteIp - usadasIp - 1,
      restantesTotal: limiteTotal - usadasTotal - 1,
      contagemExata: !!env?.RADAR_LIMITE?.get };
  } catch (_) {
    return { ok: true, limiteIp, limiteTotal, semContagem: true };
  }
}

function json(request, body, status = 200, env = null, extras = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders(request, env),
      ...extras,
    },
  });
}

function erro(request, mensagem, status = 400, env = null, extras = {}) {
  return json(request, { erro: mensagem, resultados: [] },
    status, env, extras);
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
    if (objetivo === 'todos') {
      // Termos combinados de todos os objetivos, um foco por consulta:
      // vídeos (intenção + salvamentos/comentários), produtos/anúncios
      // (preço/link/carrinho/cupom) e achadinhos (review/compartilhar).
      return [
        {
          rotulo: 'vídeos da categoria',
          tipo: 'videos',
          consulta: `${cat} vídeo achadinhos TikTok Shop comprar carrinho preço link salvamentos comentários viral Brasil site:tiktok.com`,
        },
        {
          rotulo: 'produtos/anúncios da categoria',
          tipo: 'search',
          consulta: `${cat} produto anúncio TikTok Shop preço promoção oferta cupom link carrinho loja Brasil site:tiktok.com`,
        },
        {
          rotulo: 'achadinhos da categoria',
          tipo: 'search',
          consulta: `${cat} achadinhos TikTok Shop vale a pena review unboxing salvar dica compartilhar manda para amiga Brasil site:tiktok.com`,
        },
      ];
    }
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

function textoNormalizado(valor) {
  return String(valor || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function sinaisDeVenda(item) {
  const textoBusca = textoNormalizado(`${item.titulo} ${item.trecho}`);
  const sinais = [];
  if (/carrinho|comprar|compra|link na bio|link do produto|garanta|loja/.test(textoBusca)) sinais.push('chamada/loja no texto público');
  if (/preco|r\$|promocao|oferta|desconto|cupom/.test(textoBusca)) sinais.push('preço/oferta no texto público');
  if (/achadinho|tiktok shop/.test(textoBusca)) sinais.push('contexto TikTok Shop/achadinhos');
  if (/review|unboxing|testei|vale a pena|cabe tudo|organizacao|dica/.test(textoBusca)) sinais.push('demonstração/review no texto público');
  if (/salvar|salva |salvamento/.test(textoBusca)) sinais.push('convite a salvar no texto público');
  if (/compartilh|manda para|envia para|marca a amiga/.test(textoBusca)) sinais.push('convite a compartilhar no texto público');
  if (/comentario|comenta|opiniao|duvida|o que acharam/.test(textoBusca)) sinais.push('convite a comentar/opinião no texto público');
  if (/viral|tendencia|bombando|popular/.test(textoBusca)) sinais.push('sinal de viral/tendência no texto público');
  return sinais;
}

// Tamanho só quando o título/trecho público declara; sem declaração,
// "não declarado" — nunca deduzido da categoria escolhida.
function tamanhoDetectado(item) {
  const padroes = [
    ['pequena', /\b(pequena|pequeno|mini|compacta|compacto|clutch)\b/],
    ['média', /\b(media|medio|tamanho medio|tamanho media)\b/],
    ['grande', /\b(grande|espacosa|espacoso|cabe tudo|oversized|maxi)\b/],
  ];
  for (const fonte of [item.titulo, item.trecho]) {
    const t = textoNormalizado(fonte);
    let melhor = null;
    for (const [rotulo, re] of padroes) {
      const m = t.match(re);
      if (m && (melhor === null || m.index < melhor.indice)) melhor = { rotulo, indice: m.index };
    }
    if (melhor) return melhor.rotulo;
  }
  return 'não declarado';
}

// Preço só quando exibido como R$ no título/trecho público.
function precoTextoPublico(item) {
  const m = `${item.titulo || ''} ${item.trecho || ''}`.match(/R\$\s*([0-9]{1,3}(?:\.[0-9]{3})*,[0-9]{2}|[0-9]+,[0-9]{2}|[0-9]+)/);
  if (!m) return null;
  const n = Number(m[1].replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

// "Chances de venda" (objetivo todos): combinação transparente de
// sinais disponíveis. Salvamentos e comentários pesam mais, depois
// compartilhamentos, curtidas e visualizações; vendas retornadas
// entram como estimativa rotulada; cada sinal textual público soma
// um pouco. Métrica ausente não entra na soma e continua
// "não informado", nunca zero de desempenho. É sinal, não venda
// confirmada — a pontuação interna não é exibida como métrica.
const PESOS_CHANCES = {
  vendas: 4, salvamentos: 3.5, comentarios: 3,
  compartilhamentos: 2, curtidas: 1.5, visualizacoes: 1,
};
function pontuacaoChances(item) {
  let total = 0;
  for (const [campo, peso] of Object.entries(PESOS_CHANCES)) {
    const v = item.metricas?.[campo];
    if (v != null && Number.isFinite(v)) total += peso * Math.log10(Math.max(v, 0) + 1);
  }
  total += (item.sinaisObjetivo?.length || 0) * 0.75;
  if (item.precoTextoPublico != null) total += 0.5;
  return total;
}

function explicacaoChances(item) {
  const rotulos = {
    vendas: 'vendas estimadas (estimativa, não venda confirmada)',
    salvamentos: 'salvamentos', comentarios: 'comentários',
    compartilhamentos: 'compartilhamentos', curtidas: 'curtidas',
    visualizacoes: 'visualizações',
  };
  const informadas = Object.keys(PESOS_CHANCES)
    .filter((c) => item.metricas?.[c] != null)
    .map((c) => `${rotulos[c]}: ${item.metricas[c]} (busca pública)`);
  const ausentes = Object.keys(PESOS_CHANCES)
    .filter((c) => item.metricas?.[c] == null)
    .map((c) => rotulos[c].split(' (')[0]);
  const partes = [];
  partes.push(item.sinaisObjetivo?.length
    ? `sinais no texto público: ${item.sinaisObjetivo.join('; ')}`
    : 'nenhum sinal textual de intenção encontrado no título/trecho público');
  partes.push(informadas.length
    ? `métricas informadas: ${informadas.join('; ')}`
    : 'nenhum número retornado pela busca pública');
  if (item.precoTextoPublico != null) {
    partes.push(`preço exibido no texto público: R$ ${item.precoTextoPublico.toFixed(2).replace('.', ',')}`);
  }
  if (ausentes.length) partes.push(`não informado: ${ausentes.join(', ')} (nunca zero)`);
  return `Entrou nesta posição pelos sinais disponíveis — ${partes.join(' · ')}. ` +
    'Critério: salvamentos e comentários pesam mais, depois compartilhamentos, curtidas e visualizações, somados aos sinais textuais públicos. Sinal, não venda confirmada.';
}

function ordenarPorObjetivo(resultados, objetivo) {
  const config = OBJETIVOS[objetivo];
  const comIndice = resultados.map((item, indice) => {
    const sinaisObjetivo = (objetivo === 'vendas' || objetivo === 'todos')
      ? sinaisDeVenda(item) : [];
    const base = {
      ...item,
      posicaoBusca: indice + 1,
      sinaisObjetivo,
      tamanhoDetectado: tamanhoDetectado(item),
      precoTextoPublico: precoTextoPublico(item),
      _indice: indice,
    };
    if (objetivo === 'todos') base.explicacaoPosicao = explicacaoChances(base);
    return base;
  });
  const valor = (item) => config.metrica ? item.metricas?.[config.metrica] : null;
  const temMetrica = comIndice.some((item) => valor(item) !== null);
  let descricao;
  if (objetivo === 'todos') {
    comIndice.sort((a, b) =>
      (pontuacaoChances(b) - pontuacaoChances(a)) || (a._indice - b._indice));
    const temMetricaAlguma = comIndice.some((item) =>
      Object.keys(PESOS_CHANCES).some((c) => item.metricas?.[c] != null));
    descricao = temMetricaAlguma
      ? 'Ordenado por “chances de venda” a partir dos sinais disponíveis: números retornados pela busca pública (salvamentos e comentários pesam mais, depois compartilhamentos, curtidas e visualizações; vendas retornadas são estimativa rotulada) somadas aos sinais textuais públicos (preço, link, carrinho, TikTok Shop, achadinhos, cupom, salvar, compartilhar, comentar, review). Métrica ausente é “não informado”, nunca zero. Sinal, não venda confirmada; não é ranking oficial.'
      : 'Sem números retornados pela busca pública: ordenado por “chances de venda” só pelos sinais textuais públicos (preço, link, carrinho, TikTok Shop, achadinhos, cupom, salvar, compartilhar, comentar, review) e depois pela ordem da busca pública. Métrica ausente é “não informado”, nunca zero. Sinal, não venda confirmada; não é ranking oficial.';
  } else if (objetivo === 'vendas') {
    comIndice.sort((a, b) =>
      ((valor(b) ?? -1) - (valor(a) ?? -1)) ||
      (b.sinaisObjetivo.length - a.sinaisObjetivo.length) ||
      (a._indice - b._indice));
    descricao = temMetrica
      ? 'Ordenado primeiro pela número de vendas retornado pela busca pública e depois por sinais textuais públicos de intenção de compra. Sinal não é venda nem conversão confirmada.'
      : 'Sem número de vendas retornado pela busca pública: ordenado por sinais textuais públicos de intenção de compra (carrinho/loja, preço/oferta, TikTok Shop/achadinhos, review) e depois pela ordem da busca. Sinal não é venda nem conversão confirmada.';
  } else if (objetivo === 'melhores') {
    const pontuar = (item) => ['visualizacoes','curtidas','salvamentos','compartilhamentos','comentarios']
      .reduce((total, campo) => total + (item.metricas?.[campo] == null ? 0 : Math.log10(item.metricas[campo] + 1)), 0);
    const temAlguma = comIndice.some((item) => pontuar(item) > 0);
    if (temAlguma) comIndice.sort((a, b) => pontuar(b) - pontuar(a) || a._indice - b._indice);
    descricao = temAlguma
      ? 'Ordenado por combinação transparente das números públicos retornados pela busca; métrica ausente não vira zero de desempenho, apenas não entra na soma.'
      : 'Sem números retornados pela busca pública: mantida a ordem juntada da busca pública. “Melhores no geral” aqui é seleção da busca, não ranking comprovado de desempenho.';
  } else if (temMetrica) {
    comIndice.sort((a, b) => ((valor(b) ?? -1) - (valor(a) ?? -1)) || a._indice - b._indice);
    descricao = `Ordenado por ${config.rotulo.toLowerCase()} retornados pela busca pública; resultado sem esse número fica depois e continua “não informado”, nunca zero.`;
  } else {
    descricao = `A busca pública não retornou ${config.rotulo.toLowerCase()} organizados: mantida a ordem da busca pública, sem inventar métrica nem ranking.`;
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
      if (!origemPermitida(request, env)) {
        return erro(request,
          'Esta busca só funciona dentro do Radar Criativo Mafê.', 403, env);
      }
      return new Response(null,
        { status: 204, headers: corsHeaders(request, env) });
    }
    if (request.method !== 'POST') {
      return erro(request, 'Use POST com categoria, plataforma, customUrl, periodo e objetivo.', 405, env);
    }
    if (!origemPermitida(request, env)) {
      // Conferência no servidor, não só no navegador: chamada de
      // outro site/programa não gasta crédito nenhum.
      return erro(request,
        'Esta busca só funciona dentro do Radar Criativo Mafê ' +
        '(página publicada, cartão ou arquivo local). ' +
        'Nenhuma busca foi feita e nenhum crédito foi gasto.',
        403, env);
    }
    const tamanhoCorpo = Number(request.headers.get('Content-Length'));
    if (Number.isFinite(tamanhoCorpo) && tamanhoCorpo > 10000) {
      return erro(request, 'Pedido grande demais para esta busca.', 413, env);
    }
    if (!env || !texto(env.SERPER_API_KEY, 500)) {
      return erro(
        request,
        'A chave da busca ainda não foi configurada no Cloudflare (segredo SERPER_API_KEY). Configure e tente de novo; nenhum crédito foi gasto.',
        500, env,
      );
    }

    let entrada;
    try {
      entrada = await request.json();
    } catch (_) {
      return erro(request, 'O pedido da busca veio incompleto. Feche e abra a Pesquisa avançada e tente de novo.', 400, env);
    }

    const categoria = texto(entrada?.categoria, 100);
    const plataforma = texto(entrada?.plataforma, 100);
    const customUrl = texto(entrada?.customUrl, 2000);
    const periodo = Number(entrada?.periodo);
    const objetivo = texto(entrada?.objetivo, 50) || 'melhores';

    if (!CATEGORIAS.has(categoria)) return erro(request, 'Categoria inválida.', 400, env);
    if (!PLATAFORMAS.has(plataforma)) return erro(request, 'Plataforma inválida.', 400, env);
    if (!PERIODOS.has(periodo)) return erro(request, 'Período inválido. Use 3, 5, 7, 15, 30, 45, 60 ou 90 dias.', 400, env);
    if (!OBJETIVOS[objetivo]) return erro(request, 'Objetivo inválido. Use todos, vendas, salvamentos, curtidas, compartilhamentos, comentarios ou melhores.', 400, env);
    if (plataforma === 'Outro' && !dominioPersonalizado(customUrl)) {
      return erro(request, 'Informe uma URL válida do site/plataforma para a opção Outro.', 400, env);
    }

    // Limite do dia antes de gastar qualquer crédito.
    const limite = await contarBuscaDoDia(request, env);
    if (!limite.ok) {
      const mensagem = limite.motivo === 'ip'
        ? `Você já fez ${limite.limiteIp} buscas novas hoje nesta rede, ` +
          'que é o limite do dia para proteger os créditos da busca. ' +
          'Repetir uma pesquisa já feita usa o resultado guardado por ' +
          '24 horas, sem gastar crédito. Amanhã o limite renova.'
        : `A busca já atingiu o limite total de ${limite.limiteTotal} ` +
          'buscas novas hoje, para proteger os créditos. Repetir uma ' +
          'pesquisa já feita usa o resultado guardado por 24 horas, ' +
          'sem gastar crédito. Amanhã o limite renova.';
      return erro(request, mensagem, 429, env,
        { 'Retry-After': '3600', 'X-Buscas-Restantes-Hoje': '0' });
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
      if (objetivo === 'todos' && plataforma === 'TikTok Shop') {
        avisoTransparencia += 'Em “Todos os objetivos”, as 3 consultas combinam os termos de todos os objetivos ' +
          '(vídeos com intenção de compra, salvamentos e comentários; produtos/anúncios com preço, link, carrinho e cupom; ' +
          'achadinhos com review, salvar e compartilhar), cada uma com num=10, sem repetir link e teto de 30. ' +
          'A ordem é a da busca pública reorganizada pelos sinais declarados — não é ranking oficial de vendas. ';
      }
      if (!limite.semContagem) {
        avisoTransparencia +=
          `Buscas novas de hoje nesta rede: ${limite.usadasIp} de ` +
          `${limite.limiteIp} (restam ${limite.restantesIp}); ` +
          `total do dia: ${limite.usadasTotal} de ${limite.limiteTotal}. ` +
          'Repetir a mesma pesquisa em até 24 horas usa o resultado ' +
          'guardado e não conta neste limite. ';
      }
      avisoTransparencia +=
        'Visualizações, curtidas, salvamentos, compartilhamentos, comentários e vendas só aparecem quando a busca pública os retorna; ' +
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
        limiteBuscasHoje: limite.semContagem ? null : {
          usadasNestaRede: limite.usadasIp,
          limiteNestaRede: limite.limiteIp,
          restantesNestaRede: limite.restantesIp,
          usadasTotal: limite.usadasTotal,
          limiteTotal: limite.limiteTotal,
          restantesTotal: limite.restantesTotal,
        },
        resultados: resultadosOrdenados,
      }, 200, env, limite.semContagem ? {} : {
        'X-Buscas-Restantes-Hoje': String(limite.restantesIp),
      });
    } catch (e) {
      return erro(request, e?.message || 'Falha ao consultar a busca pública (Serper.dev).', e?.status || 502, env);
    }
  },
};
