'use strict';
/**
 * Interface comum de fornecedor (adapter pattern).
 * STATUS GERAL: nenhum fornecedor está conectado/testado. Cada adapter exige
 * conta e credenciais da PintsLar e validação em ambiente real antes
 * de qualquer produto ser publicado ou pedido enviado.
 *
 * Contrato que todo adapter deve cumprir:
 *   status()                       -> { conectado: bool, detalhe }
 *   importarProduto(idExterno)     -> produto normalizado (rascunho, nunca publicado direto)
 *   sincronizarEstoquePreco(ids)   -> [{ idExterno, estoque, precoCusto, disponivel }]
 *   enviarPedido(pedido)           -> { idExterno, status } (só após pagamento confirmado)
 *   rastreio(idExterno)            -> { codigo, transportadora, eventos }
 *   bloquearIndisponiveis()        -> despublica produto sem estoque (regra da casa)
 */
class FornecedorNaoConectado extends Error {
  constructor(nome) {
    super(nome + ' não conectado: aguardando conta/credenciais. Nenhuma chamada foi feita.');
    this.codigo = 'NAO_CONECTADO';
  }
}
function criarAdapter({ nome, variaveisAmbiente, descricao }) {
  const conectado = () => variaveisAmbiente.every(v => Boolean(process.env[v]));
  const exigir = () => { if (!conectado()) throw new FornecedorNaoConectado(nome); };
  const pendente = metodo => async () => {
    exigir();
    throw new Error(nome + '.' + metodo + ': credenciais presentes, mas a integração ' +
      'ainda não foi implementada/testada contra a API real. Não usar em produção.');
  };
  return {
    nome, descricao, variaveisAmbiente,
    status: () => ({
      conectado: conectado(),
      detalhe: conectado() ? 'credenciais presentes; integração não testada'
                           : 'aguardando credenciais (' + variaveisAmbiente.join(', ') + ')'
    }),
    importarProduto: pendente('importarProduto'),
    sincronizarEstoquePreco: pendente('sincronizarEstoquePreco'),
    enviarPedido: pendente('enviarPedido'),
    rastreio: pendente('rastreio'),
    bloquearIndisponiveis: pendente('bloquearIndisponiveis')
  };
}
module.exports = { criarAdapter, FornecedorNaoConectado };
