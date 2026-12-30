// Rastreamento anônimo de uso da PintsLar (LGPD: sem dado pessoal).
// Conta acessos, cliques, buscas e o caminho até o checkout usando só um
// id anônimo guardado neste aparelho. Nada sai daqui: os eventos ficam no
// localStorage e a função enviarEvento é o único ponto de saída — quando
// houver servidor, basta apontar ENDPOINT_EVENTOS para ele.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PintsLarRastreio = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var CHAVE_EVENTOS = 'pintslar_eventos_v1';
  var CHAVE_VISITANTE = 'pintslar_visitante_v1';
  var CHAVE_SESSAO = 'pintslar_sessao_v1';
  var MAX_EVENTOS = 5000;
  var ENDPOINT_EVENTOS = null; // futuro servidor de métricas (ainda não existe)

  function novoId(prefixo) {
    return prefixo + '-' + Date.now().toString(36) + '-' +
      Math.random().toString(36).slice(2, 10);
  }
  function criarEvento(tipo, campos) {
    campos = campos || {};
    return {
      id: novoId('ev'), tipo: tipo,
      ts: campos.ts || new Date().toISOString(),
      visitante: campos.visitante || null,
      sessao: campos.sessao || null,
      pagina: campos.pagina || '',
      alvo: campos.alvo || '',
      area: campos.area || '',
      pos: campos.pos || null, // {x, y} em % da página, só em clique
      dados: campos.dados || {}
    };
  }
  function limitar(eventos) {
    return eventos.length > MAX_EVENTOS
      ? eventos.slice(eventos.length - MAX_EVENTOS) : eventos;
  }

  // ---------- Resumo para as métricas (função pura, testável) ----------
  function resumir(eventos, agora) {
    eventos = (eventos || []).slice().sort(function (a, b) {
      return String(a.ts).localeCompare(String(b.ts));
    });
    agora = agora || new Date();
    var hoje = agora.toISOString().slice(0, 10);
    var visitantes = {}, sessoes = {}, porTipo = {};
    var acessos = 0, acessosHoje = 0, cliques = 0;
    var produto = {}, categoria = {}, busca = {}, area = {};
    var etapas = { visita: {}, produto: {}, carrinho: {}, checkout: {},
                   pedido: {} };
    var grade = []; // mapa de calor 10 x 10 (linhas = altura da página)
    for (var l = 0; l < 10; l++) grade.push([0,0,0,0,0,0,0,0,0,0]);
    var maiorCelula = 0;
    var jornadaPorSessao = {};

    eventos.forEach(function (e) {
      if (e.visitante) visitantes[e.visitante] = 1;
      if (e.sessao) sessoes[e.sessao] = 1;
      porTipo[e.tipo] = (porTipo[e.tipo] || 0) + 1;
      var d = e.dados || {};
      if (e.tipo === 'visita') {
        acessos++; if (String(e.ts).slice(0, 10) === hoje) acessosHoje++;
        if (e.sessao) etapas.visita[e.sessao] = 1;
      }
      if (e.tipo === 'clique') {
        cliques++;
        if (e.area) area[e.area] = (area[e.area] || 0) + 1;
        if (e.pos) {
          var col = Math.min(9, Math.max(0, Math.floor(e.pos.x / 10)));
          var lin = Math.min(9, Math.max(0, Math.floor(e.pos.y / 10)));
          grade[lin][col]++;
          if (grade[lin][col] > maiorCelula) maiorCelula = grade[lin][col];
        }
      }
      if (e.tipo === 'produto_visto') {
        var nome = d.nome || e.alvo;
        if (nome) produto[nome] = (produto[nome] || 0) + 1;
        if (e.sessao) etapas.produto[e.sessao] = 1;
      }
      if (e.tipo === 'categoria' && e.alvo)
        categoria[e.alvo] = (categoria[e.alvo] || 0) + 1;
      if (e.tipo === 'busca' && d.termo)
        busca[d.termo] = (busca[d.termo] || 0) + 1;
      if (e.tipo === 'carrinho_adicionado') {
        if (d.nome) produto[d.nome] = produto[d.nome] || 0;
        if (e.sessao) etapas.carrinho[e.sessao] = 1;
      }
      if (e.tipo === 'checkout_inicio' && e.sessao)
        etapas.checkout[e.sessao] = 1;
      if (e.tipo === 'pedido_registrado' && e.sessao)
        etapas.pedido[e.sessao] = 1;
      if (e.sessao) {
        if (!jornadaPorSessao[e.sessao])
          jornadaPorSessao[e.sessao] = { sessao: e.sessao, inicio: e.ts,
            visitante: e.visitante, passos: [] };
        var j = jornadaPorSessao[e.sessao];
        var rotulo = e.tipo + (e.alvo ? ': ' + e.alvo : '');
        if (j.passos[j.passos.length - 1] !== rotulo) j.passos.push(rotulo);
      }
    });

    function ranking(mapa) {
      return Object.keys(mapa).map(function (k) {
        return { nome: k, total: mapa[k] };
      }).sort(function (a, b) { return b.total - a.total; });
    }
    function qtd(mapa) { return Object.keys(mapa).length; }
    var funilBase = qtd(etapas.visita);
    function etapa(rotulo, mapa) {
      var n = qtd(mapa);
      return { rotulo: rotulo, sessoes: n,
        pct: funilBase ? Math.round((n / funilBase) * 100) : 0 };
    }
    var jornadas = Object.keys(jornadaPorSessao).map(function (k) {
      return jornadaPorSessao[k];
    }).sort(function (a, b) {
      return String(b.inicio).localeCompare(String(a.inicio));
    }).slice(0, 10);

    return {
      totalEventos: eventos.length, acessos: acessos,
      acessosHoje: acessosHoje, visitantesUnicos: qtd(visitantes),
      sessoes: qtd(sessoes), cliques: cliques, porTipo: porTipo,
      funil: [etapa('Visita', etapas.visita),
              etapa('Viu produto', etapas.produto),
              etapa('Adicionou ao carrinho', etapas.carrinho),
              etapa('Iniciou checkout', etapas.checkout),
              etapa('Registrou pedido', etapas.pedido)],
      cliquesPorProduto: ranking(produto),
      cliquesPorCategoria: ranking(categoria),
      buscas: ranking(busca), cliquesPorArea: ranking(area),
      mapaCalor: grade, maiorCelula: maiorCelula, jornadas: jornadas
    };
  }

  // ---------- Parte do navegador (só roda com window/localStorage) ----------
  function armazenamento(tipo) {
    try { return tipo === 'sessao' ? sessionStorage : localStorage; }
    catch (e) { return null; }
  }
  function idGuardado(chave, prefixo, tipo) {
    var store = armazenamento(tipo);
    if (!store) return novoId(prefixo);
    var id = null;
    try { id = store.getItem(chave); } catch (e) {}
    if (!id) {
      id = novoId(prefixo);
      try { store.setItem(chave, id); } catch (e) {}
    }
    return id;
  }
  function lerEventos() {
    var store = armazenamento('local');
    if (!store) return [];
    try {
      var bruto = store.getItem(CHAVE_EVENTOS);
      var lista = bruto ? JSON.parse(bruto) : [];
      return Array.isArray(lista) ? lista : [];
    } catch (e) { return []; }
  }
  // Único ponto de saída dos eventos. Hoje grava local; com servidor,
  // o mesmo evento vai por sendBeacon/fetch sem mudar quem chama.
  function enviarEvento(evento) {
    var store = armazenamento('local');
    if (store) {
      try {
        store.setItem(CHAVE_EVENTOS,
          JSON.stringify(limitar(lerEventos().concat([evento]))));
      } catch (e) { /* aparelho sem espaço: métrica não trava a loja */ }
    }
    if (ENDPOINT_EVENTOS && typeof navigator !== 'undefined' &&
        navigator.sendBeacon) {
      try {
        navigator.sendBeacon(ENDPOINT_EVENTOS,
          JSON.stringify(evento));
      } catch (e) {}
    }
    return evento;
  }
  function registrar(tipo, campos) {
    campos = campos || {};
    if (!campos.visitante)
      campos.visitante = idGuardado(CHAVE_VISITANTE, 'visitante', 'local');
    if (!campos.sessao)
      campos.sessao = idGuardado(CHAVE_SESSAO, 'sessao', 'sessao');
    if (!campos.pagina && typeof location !== 'undefined')
      campos.pagina = location.hash || '#/';
    return enviarEvento(criarEvento(tipo, campos));
  }
  function limparEventos() {
    var store = armazenamento('local');
    if (store) { try { store.removeItem(CHAVE_EVENTOS); } catch (e) {} }
  }

  return { CHAVE_EVENTOS: CHAVE_EVENTOS, MAX_EVENTOS: MAX_EVENTOS,
    criarEvento: criarEvento, limitar: limitar, resumir: resumir,
    lerEventos: lerEventos, enviarEvento: enviarEvento,
    registrar: registrar, limparEventos: limparEventos };
});
