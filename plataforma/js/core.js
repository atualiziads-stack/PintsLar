// Núcleo público da PintsLar: só regras que o cliente pode ver.
// (Categorias, busca, carrinho e formatação. Nada interno aqui.)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PintsLarCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var CATEGORIAS = ['Cozinha prática', 'Organização', 'Banheiro',
    'Limpeza prática', 'Decoração e conforto'];
  function arredondar(v) { return Math.round(v * 100) / 100; }
  function normalizar(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().trim();
  }
  function filtrarProdutos(produtos, busca, categoria) {
    var termo = normalizar(busca);
    return (produtos || []).filter(function (p) {
      if (p.status !== 'publicado') return false;
      if (categoria && p.categoria !== categoria) return false;
      if (!termo) return true;
      return normalizar(p.nome + ' ' + (p.descricao || '') + ' ' +
        (p.categoria || '')).indexOf(termo) !== -1;
    });
  }
  function totalCarrinho(itens) {
    var qtd = 0, total = 0;
    (itens || []).forEach(function (i) {
      qtd += Number(i.quantidade) || 0;
      total += (Number(i.preco) || 0) * (Number(i.quantidade) || 0);
    });
    return { quantidade: qtd, total: arredondar(total) };
  }
  function formatarBRL(v) {
    return 'R$ ' + (Number(v) || 0).toFixed(2).replace('.', ',')
      .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
  // Visão pública de um produto: só campos que o cliente pode ver.
  function produtoPublico(p) {
    return { id: p.id, nome: p.nome, categoria: p.categoria, preco: p.preco,
      descricao: p.descricao || '', foto: p.foto || '',
      prazoDias: p.prazoDias || null, origem: p.origem || '',
      medidas: p.medidas || '', status: p.status };
  }
  // Índice da rotação de destaques: gira em círculo; 0 ou 1 item não gira.
  function proximoIndice(atual, total, direcao) {
    total = Number(total) || 0;
    if (total <= 1) return 0;
    var passo = direcao < 0 ? -1 : 1;
    return ((Number(atual) || 0) + passo + total) % total;
  }
  return { CATEGORIAS: CATEGORIAS, filtrarProdutos: filtrarProdutos,
    totalCarrinho: totalCarrinho, formatarBRL: formatarBRL,
    produtoPublico: produtoPublico, proximoIndice: proximoIndice };
});
