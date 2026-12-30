'use strict';
/**
 * Registro de gateways plugáveis da PintsLar. A loja escolhe um gateway;
 * sem split e sem comissão de plataforma em nenhum deles.
 * Ordem de ativação recomendada: Mercado Pago ou Asaas primeiro.
 * NENHUM está conectado ou testado com conta real — todos aguardam credenciais.
 *
 * Resumo de cada um (conferir condições na contratação, mudam com o tempo):
 * - Mercado Pago: Checkout Pro/Transparente, cobrança direta na conta da
 *   loja. Implementação inicial em ../mercadopago.js.
 *   Pix ~0,99%, cartão ~4,98% (receber na hora) — referência.
 * - Asaas: cobrança por API sem mensalidade; Pix/cartão/boleto na conta da
 *   loja. Avaliar taxas e prazo de recebimento.
 * - Efí (Gerencianet): forte em Pix via API (exige certificado);
 *   cartão/boleto têm fluxo próprio — avaliar cobertura completa.
 * - PagBank: checkout PagSeguro/PagBank; avaliar taxas e prazos.
 * - Pagar.me / iugu: gateways maduros, historicamente com custo de
 *   plano/subconta — só se o volume justificar.
 */
const { criarGateway } = require('./base');
const mercadoPago = require('../mercadopago');

const gateways = {
  mercado_pago: {
    ...criarGateway({
      nome: 'Mercado Pago',
      variaveisAmbiente: ['MP_ACCESS_TOKEN'],
      descricao: 'Cobrança direta na conta da PintsLar (Checkout Pro).',
      metodos: ['pix', 'cartao', 'boleto']
    }),
    // Implementação inicial real (aguardando credenciais/teste):
    criarCobranca: p => mercadoPago.criarPreferencia(p),
    tratarWebhook: mercadoPago.tratarWebhook
  },
  asaas: criarGateway({
    nome: 'Asaas',
    variaveisAmbiente: ['ASAAS_API_KEY'],
    descricao: 'Cobrança por API sem mensalidade, direto na conta da loja.',
    metodos: ['pix', 'cartao', 'boleto']
  }),
  efi: criarGateway({
    nome: 'Efí',
    variaveisAmbiente: ['EFI_CLIENT_ID', 'EFI_CLIENT_SECRET', 'EFI_CERTIFICADO'],
    descricao: 'API Pix (exige certificado); avaliar cartão/boleto.',
    metodos: ['pix', 'boleto', 'cartao']
  }),
  pagbank: criarGateway({
    nome: 'PagBank',
    variaveisAmbiente: ['PAGBANK_TOKEN'],
    descricao: 'Conector futuro: avaliar taxas e prazos antes de ativar.',
    metodos: ['pix', 'cartao', 'boleto']
  }),
  pagarme_iugu: criarGateway({
    nome: 'Pagar.me / iugu',
    variaveisAmbiente: ['PAGARME_API_KEY'],
    descricao: 'Conector futuro: possível custo de plano/subconta.',
    metodos: ['pix', 'cartao', 'boleto']
  })
};

module.exports = { gateways };
