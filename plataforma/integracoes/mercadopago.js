'use strict';
/**
 * Integração Mercado Pago — cobrança direta da PintsLar (loja única).
 * ================================================================
 * Sem split e sem comissão de plataforma: a loja é do Gustavo, o dinheiro
 * cai na conta dele e só sai a taxa do gateway.
 *
 * STATUS: AGUARDANDO CREDENCIAIS. Este módulo NÃO foi testado com conta real,
 * NÃO está integrado e NÃO processa pagamento algum até que:
 *   1. exista uma aplicação/conta Mercado Pago do Gustavo com credenciais
 *      (MP_ACCESS_TOKEN) em variável de ambiente do servidor — nunca no
 *      navegador, nunca commitada;
 *   2. o webhook esteja publicado em URL pública HTTPS e validado;
 *   3. um pagamento de teste pequeno seja feito e conferido de verdade.
 *
 * Uso futuro (servidor Node, nunca no front):
 *   const mp = require('./mercadopago');
 *   const pref = await mp.criarPreferencia({ ... });
 */

const API = 'https://api.mercadopago.com';

function exigirCredenciais() {
  if (!process.env.MP_ACCESS_TOKEN) {
    throw new Error(
      'Mercado Pago não configurado: falta MP_ACCESS_TOKEN. ' +
      'Integração aguardando credenciais — nenhum pagamento foi criado.'
    );
  }
}

/**
 * Cria preferência do Checkout Pro para um pedido da PintsLar.
 * @param {object} p
 * @param {Array}  p.itens [{title, quantity, unit_price}]
 * @param {string} p.pedidoId referência externa (id do pedido no nosso banco)
 * @param {string} p.webhookUrl URL pública do webhook
 * @param {object} p.urlsRetorno {success, failure, pending}
 */
async function criarPreferencia(p) {
  exigirCredenciais();
  const resp = await fetch(API + '/checkout/preferences', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + process.env.MP_ACCESS_TOKEN
    },
    body: JSON.stringify({
      items: p.itens.map(i => ({
        title: i.title, quantity: i.quantity, unit_price: i.unit_price, currency_id: 'BRL'
      })),
      external_reference: p.pedidoId,
      notification_url: p.webhookUrl,
      back_urls: p.urlsRetorno,
      auto_return: 'approved'
    })
  });
  if (!resp.ok) throw new Error('Falha ao criar preferência: HTTP ' + resp.status);
  const pref = await resp.json();
  return { id: pref.id, initPoint: pref.init_point };
}

/**
 * Handler de webhook (adaptar ao framework do servidor).
 * Regras: validar assinatura (x-signature) com o segredo da aplicação, buscar
 * o pagamento na API e SÓ ENTÃO marcar o pedido como pago. Nunca confiar
 * apenas no corpo da notificação. Pedido pago é o gatilho para enviar ao
 * fornecedor — nunca antes.
 */
async function tratarWebhook(notificacao, buscarPagamento, atualizarPedido) {
  exigirCredenciais();
  if (!notificacao || notificacao.type !== 'payment' || !notificacao.data?.id) {
    return { ignorado: true };
  }
  const pagamento = await buscarPagamento(notificacao.data.id);
  const status = pagamento.status; // approved | pending | rejected | refunded | charged_back
  await atualizarPedido(pagamento.external_reference, {
    statusPagamento: status,
    pago: status === 'approved'
  });
  return { processado: true, status };
}

module.exports = { criarPreferencia, tratarWebhook };
