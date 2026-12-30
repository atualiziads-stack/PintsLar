'use strict';
/**
 * Registro de fornecedores plugáveis. Ordem de ativação recomendada:
 * 1) Dropi (nacional, prazo curto, sem imposto de importação no caminho)
 * 2) CJdropshipping / DSers-AliExpress só produto a produto, com prazo e
 *    imposto (Remessa Conforme/ICMS) transparentes na página do produto.
 * NENHUM está conectado ou testado — todos aguardam conta/credenciais.
 */
const { criarAdapter } = require('./base');

const fornecedores = {
  dropi: criarAdapter({
    nome: 'Dropi',
    variaveisAmbiente: ['DROPI_API_TOKEN'],
    descricao: 'Fornecedor nacional (primeiro da fila). Plano grátis cobra por pedido; ' +
      'preços/estoque só aparecem com conta logada — validar antes de publicar.'
  }),
  cj: criarAdapter({
    nome: 'CJdropshipping',
    variaveisAmbiente: ['CJ_API_KEY', 'CJ_EMAIL'],
    descricao: 'Internacional com armazéns; usar produto a produto, prazo e imposto explícitos.'
  }),
  dsers: criarAdapter({
    nome: 'DSers / AliExpress',
    variaveisAmbiente: ['DSERS_API_TOKEN'],
    descricao: 'Internacional; prazo longo e risco de taxação — só com margem e transparência.'
  })
};

module.exports = { fornecedores };
