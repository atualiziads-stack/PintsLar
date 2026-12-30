// Regras internas da PintsLar — só o painel carrega este arquivo.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PintsLarPainelCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var CATEGORIAS = ['Cozinha prática', 'Organização', 'Banheiro',
    'Limpeza prática', 'Decoração e conforto'];
  var TAXAS_GATEWAY = { pix: 0.0099, cartao: 0.0498, boletoFixo: 3.99 };
  var RESERVA_DEVOLUCAO = 0.05;
  function arredondar(v) { return Math.round(v * 100) / 100; }
  function taxaGateway(valor, metodo) {
    valor = Number(valor) || 0;
    return metodo === 'boleto' ? TAXAS_GATEWAY.boletoFixo
      : arredondar(valor * (TAXAS_GATEWAY[metodo] || 0));
  }
  function calcularMargem(preco, custo, metodo) {
    preco = Number(preco) || 0; custo = Number(custo) || 0;
    var taxa = taxaGateway(preco, metodo || 'pix');
    var reserva = arredondar(preco * RESERVA_DEVOLUCAO);
    var margem = arredondar(preco - custo - taxa - reserva);
    return { preco: arredondar(preco), custo: arredondar(custo),
      metodo: metodo || 'pix', taxaGateway: taxa, reservaDevolucao: reserva,
      margem: margem,
      margemPct: preco > 0 ? arredondar((margem / preco) * 100) : 0,
      custoPctDoPreco: preco > 0 ? arredondar((custo / preco) * 100) : 0,
      dentroDaRegra45: preco > 0 && custo <= preco * 0.45 };
  }
  function validarProduto(p) {
    var erros = [];
    if (!p.nome || p.nome.trim().length < 3) erros.push('Nome do produto é obrigatório.');
    if (!(Number(p.preco) > 0)) erros.push('Preço de venda precisa ser maior que zero.');
    if (p.categoria && CATEGORIAS.indexOf(p.categoria) === -1)
      erros.push('Categoria fora das 5 da PintsLar: ' + p.categoria);
    if (p.status === 'publicado') {
      if (!(Number(p.custo) > 0))
        erros.push('Para publicar, informe o custo real validado no fornecedor.');
      if (p.estoque != null && Number(p.estoque) <= 0)
        erros.push('Produto sem estoque não pode ficar publicado.');
    }
    return { ok: erros.length === 0, erros: erros };
  }
  // Senha do painel (MVP): guarda só o hash SHA-256 com sal, nunca a senha.
  // Produção exige login de verdade no servidor (Supabase Auth).
  function gerarSal() {
    var a = new Uint8Array(16);
    (typeof crypto !== 'undefined' && crypto.getRandomValues)
      ? crypto.getRandomValues(a)
      : a.forEach(function (_, i) { a[i] = Math.floor(Math.random() * 256); });
    return Array.from(a).map(function (b) {
      return b.toString(16).padStart(2, '0'); }).join('');
  }
  async function hashSenha(senha, sal) {
    var dados = new TextEncoder().encode(sal + ':' + String(senha));
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      var buf = await crypto.subtle.digest('SHA-256', dados);
      return Array.from(new Uint8Array(buf)).map(function (b) {
        return b.toString(16).padStart(2, '0'); }).join('');
    }
    var h = require('crypto').createHash('sha256');
    h.update(Buffer.from(dados)); return h.digest('hex');
  }
  async function definirSenha(senha) {
    if (!senha || String(senha).length < 6)
      throw new Error('A senha precisa de pelo menos 6 caracteres.');
    var sal = gerarSal();
    return { sal: sal, hash: await hashSenha(senha, sal),
             criadoEm: new Date().toISOString() };
  }
  async function conferirSenha(senha, registro) {
    if (!registro || !registro.sal || !registro.hash) return false;
    return (await hashSenha(senha, registro.sal)) === registro.hash;
  }
  return { CATEGORIAS: CATEGORIAS, TAXAS_GATEWAY: TAXAS_GATEWAY,
    RESERVA_DEVOLUCAO: RESERVA_DEVOLUCAO, taxaGateway: taxaGateway,
    calcularMargem: calcularMargem, validarProduto: validarProduto,
    definirSenha: definirSenha, conferirSenha: conferirSenha };
});
