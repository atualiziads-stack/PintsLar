'use strict';
/**
 * Interface comum de gateway de pagamento da PintsLar (adapter pattern).
 * Loja única, sem split e sem comissão de plataforma: o dinheiro cai na
 * conta do Gustavo e só sai a taxa do gateway escolhido.
 *
 * STATUS GERAL: nenhum gateway está conectado/testado com conta real.
 * Contrato de cada adapter:
 *   status()                       -> { conectado, detalhe }
 *   criarCobranca(pedido)          -> { id, linkOuQrCode }
 *   tratarWebhook(notificacao,...) -> marca pago só após confirmar na API
 */
class GatewayNaoConectado extends Error {
  constructor(nome) {
    super(nome + ' não conectado: aguardando credenciais. Nenhuma cobrança foi criada.');
    this.codigo = 'NAO_CONECTADO';
  }
}
function criarGateway({ nome, variaveisAmbiente, descricao, metodos }) {
  const conectado = () => variaveisAmbiente.every(v => Boolean(process.env[v]));
  const exigir = () => { if (!conectado()) throw new GatewayNaoConectado(nome); };
  const pendente = metodo => async () => {
    exigir();
    throw new Error(nome + '.' + metodo + ': credenciais presentes, mas a integração ' +
      'ainda não foi implementada/testada contra a API real. Não usar em produção.');
  };
  return {
    nome, descricao, metodos, variaveisAmbiente,
    status: () => ({
      conectado: conectado(),
      detalhe: conectado() ? 'credenciais presentes; integração não testada'
                           : 'aguardando credenciais (' + variaveisAmbiente.join(', ') + ')'
    }),
    criarCobranca: pendente('criarCobranca'),
    tratarWebhook: pendente('tratarWebhook')
  };
}
module.exports = { criarGateway, GatewayNaoConectado };
