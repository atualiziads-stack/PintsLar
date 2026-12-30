'use strict';
// Testes da loja PintsLar: margem, busca/filtro, validação de produto,
// adapters sem credencial e servidor HTTP. Uso: node tests/test.js
const assert = require('assert');
const http = require('http');
const core = require('../js/core');
const corePainel = require('../js/core-painel');
const rastreio = require('../js/rastreio');
const fs = require('fs');
const path = require('path');
const { fornecedores } = require('../integracoes/fornecedores');
const { gateways } = require('../integracoes/pagamentos');
const servidor = require('../server');

async function main() {
  // Sem comissão de plataforma: margem = preço − custo − gateway − reserva 5%
  // R$ 99,90, custo 45, Pix: gateway 0,99; reserva 5,00 (4,995 arredonda);
  // margem = 99,90 − 45 − 0,99 − 5,00 = 48,91
  const m = corePainel.calcularMargem(99.90, 45, 'pix');
  assert.strictEqual(m.taxaGateway, 0.99);
  assert.strictEqual(m.reservaDevolucao, 5.00);
  assert.strictEqual(m.margem, 48.91);
  assert.strictEqual(m.dentroDaRegra45, false); // 45/99,90 = 45,05% > 45%
  assert.strictEqual(corePainel.calcularMargem(100, 45, 'pix').dentroDaRegra45, true);
  assert.strictEqual(corePainel.calcularMargem(100, 46, 'pix').dentroDaRegra45, false);
  assert.strictEqual(corePainel.taxaGateway(99.90, 'boleto'), 3.99);
  assert.strictEqual(core.formatarBRL(1234.5), 'R$ 1.234,50');
  assert.strictEqual(corePainel.COMISSAO_PADRAO, undefined); // comissão não existe
  assert.strictEqual(core.calcularMargem, undefined); // núcleo público sem margem

  // As 5 categorias da PintsLar
  assert.deepStrictEqual(core.CATEGORIAS, ['Cozinha prática', 'Organização',
    'Banheiro', 'Limpeza prática', 'Decoração e conforto']);

  // Busca + filtro: só publicado, sem acento, por categoria
  const produtos = [
    { nome: 'Organizador de geladeira', categoria: 'Cozinha prática', status: 'publicado', descricao: '' },
    { nome: 'Colmeia de roupas', categoria: 'Organização', status: 'publicado', descricao: 'gaveta' },
    { nome: 'Rascunho secreto', categoria: 'Banheiro', status: 'rascunho', descricao: '' }
  ];
  assert.strictEqual(core.filtrarProdutos(produtos, '', '').length, 2);
  assert.strictEqual(core.filtrarProdutos(produtos, 'organizacao', '').length, 1);
  assert.strictEqual(core.filtrarProdutos(produtos, '', 'Cozinha prática').length, 1);
  assert.strictEqual(core.filtrarProdutos(produtos, 'secreto', '').length, 0);

  // Validação: publicar exige custo real; sem estoque não publica
  assert.strictEqual(corePainel.validarProduto(
    { nome: 'Teste', preco: 10, status: 'rascunho' }).ok, true);
  assert.strictEqual(corePainel.validarProduto(
    { nome: 'Teste', preco: 10, status: 'publicado' }).ok, false);
  assert.strictEqual(corePainel.validarProduto(
    { nome: 'Teste', preco: 10, custo: 4, estoque: 0, status: 'publicado' }).ok, false);
  assert.strictEqual(corePainel.validarProduto(
    { nome: 'Teste', preco: 10, custo: 4, estoque: 5, categoria: 'Cozinha prática', status: 'publicado' }).ok, true);
  assert.strictEqual(corePainel.validarProduto(
    { nome: 'Teste', preco: 10, categoria: 'Moda', status: 'rascunho' }).ok, false);

  // Rotação de destaques: gira em círculo; 0 ou 1 produto não gira
  assert.strictEqual(core.proximoIndice(0, 3, 1), 1);
  assert.strictEqual(core.proximoIndice(2, 3, 1), 0);
  assert.strictEqual(core.proximoIndice(0, 3, -1), 2);
  assert.strictEqual(core.proximoIndice(0, 1, 1), 0);
  assert.strictEqual(core.proximoIndice(0, 0, 1), 0);

  // Carrinho
  assert.deepStrictEqual(
    core.totalCarrinho([{ preco: 10, quantidade: 2 }, { preco: 5.5, quantidade: 1 }]),
    { quantidade: 3, total: 25.5 });

  // Adapters sem credencial: status honesto e erro claro, sem fingir integração
  for (const [chave, f] of Object.entries(fornecedores)) {
    assert.strictEqual(f.status().conectado, false, chave);
    await assert.rejects(() => f.enviarPedido({}), /não conectado/);
  }
  for (const [chave, g] of Object.entries(gateways)) {
    assert.strictEqual(g.status().conectado, false, chave);
    assert.strictEqual(typeof g.criarCobranca, 'function', chave);
    await assert.rejects(() => g.criarCobranca({}), /não conectado|não configurado/);
  }

  // Senha do painel: hash com sal, confere certa e recusa errada/curta
  const reg = await corePainel.definirSenha('senha-do-gustavo');
  assert.ok(reg.sal && reg.hash && !JSON.stringify(reg).includes('senha-do-gustavo'));
  assert.strictEqual(await corePainel.conferirSenha('senha-do-gustavo', reg), true);
  assert.strictEqual(await corePainel.conferirSenha('errada', reg), false);
  await assert.rejects(() => corePainel.definirSenha('123'), /pelo menos 6/);

  // Rastreamento anônimo: resumo de acessos, funil, mapa e jornada
  const hoje = new Date().toISOString();
  const ev = (tipo, extra) => rastreio.criarEvento(tipo,
    Object.assign({ visitante: 'v1', sessao: 's1', ts: hoje }, extra));
  const resumo = rastreio.resumir([
    ev('visita', { alvo: 'vitrine' }),
    ev('clique', { alvo: 'Organização', area: 'categorias', pos: { x: 55, y: 5 } }),
    ev('categoria', { alvo: 'Organização' }),
    ev('produto_visto', { alvo: 'Box', dados: { nome: 'Box' } }),
    ev('busca', { alvo: 'box', dados: { termo: 'box', resultados: 1 } }),
    ev('carrinho_adicionado', { alvo: 'Box', dados: { nome: 'Box' } }),
    ev('checkout_inicio', { alvo: 'checkout' }),
    ev('pedido_registrado', { alvo: 'pix', dados: { total: 69.9 } }),
    ev('visita', { visitante: 'v2', sessao: 's2', alvo: 'vitrine' })
  ]);
  assert.strictEqual(resumo.acessos, 2);
  assert.strictEqual(resumo.acessosHoje, 2);
  assert.strictEqual(resumo.visitantesUnicos, 2);
  assert.strictEqual(resumo.sessoes, 2);
  assert.strictEqual(resumo.cliques, 1);
  assert.deepStrictEqual(resumo.funil.map(e => e.sessoes), [2, 1, 1, 1, 1]);
  assert.strictEqual(resumo.funil[4].pct, 50);
  assert.strictEqual(resumo.mapaCalor[0][5], 1); // x 55% y 5%
  assert.strictEqual(resumo.cliquesPorCategoria[0].nome, 'Organização');
  assert.strictEqual(resumo.buscas[0].nome, 'box');
  assert.strictEqual(resumo.jornadas.length, 2);
  assert.ok(!JSON.stringify(resumo).includes('@')); // sem dado pessoal
  const vazio = rastreio.resumir([]);
  assert.strictEqual(vazio.acessos, 0);
  assert.strictEqual(vazio.maiorCelula, 0);
  assert.strictEqual(rastreio.limitar(new Array(6000).fill(1)).length,
    rastreio.MAX_EVENTOS);

  // Separação cliente/painel nos bundles gerados (node build.js)
  const bundleCliente = fs.readFileSync(path.join(__dirname, '../../pintslar-cliente.html'), 'utf8');
  const bundlePainel = fs.readFileSync(path.join(__dirname, '../../pintslar-painel.html'), 'utf8');
  for (const termo of ['painel', 'custo', 'margem', 'dropi', 'integraç',
                       'fornecedor', 'gateway', 'fila de validação']) {
    assert.ok(!bundleCliente.toLowerCase().includes(termo),
      'cliente vazou termo interno: ' + termo);
  }
  assert.ok(bundleCliente.includes('Ver achados da casa'));
  assert.ok(bundleCliente.includes('Pagamento ainda não ativo'));
  assert.ok(bundleCliente.includes('Contamos acessos e cliques de forma anônima'));
  assert.ok(bundleCliente.includes('pintslar_eventos_v1'));
  // Rotação de produtos + rodapé marketplace no bundle do cliente
  assert.ok(bundleCliente.includes('Produtos em destaque'));
  assert.ok(bundleCliente.includes('aria-roledescription="carrossel"'));
  assert.ok(bundleCliente.includes('prefers-reduced-motion'));
  assert.ok(bundleCliente.includes('rotação de produtos'));
  for (const trecho of ['Institucional', 'Trocas e devoluções',
    'Privacidade', 'Termos de uso', 'Como comprar', 'Prazos e entregas',
    'Formas de pagamento', 'Fale conosco', 'Receba os achados',
    'https://br.pinterest.com/pintslar/', 'Pinterest @pintslar',
    'Todos os', 'direitos reservados',
    'Razão social, CNPJ e endereço serão exibidos']) {
    assert.ok(bundleCliente.includes(trecho), 'rodapé sem: ' + trecho);
  }
  assert.ok(!/CNPJ[: ]+\d/.test(bundleCliente)); // sem CNPJ inventado
  assert.ok(bundlePainel.includes('Acessos e uso do site'));
  assert.ok(bundlePainel.includes('Mapa de uso (onde clicam)'));
  assert.ok(bundlePainel.includes('Jornada das últimas sessões'));
  assert.ok(bundlePainel.includes('Crie a senha do painel'));
  assert.ok(bundlePainel.includes('Fila de validação no Dropi'));
  assert.ok(bundlePainel.includes('noindex'));
  assert.ok(!bundleCliente.includes('pintslar-painel'));

  // Servidor HTTP: home é a vitrine da PintsLar, sem resíduo da plataforma
  await new Promise(r => servidor.listen(0, r));
  const porta = servidor.address().port;
  const buscar = caminho => new Promise((resolve, reject) => {
    http.get({ port: porta, path: caminho }, res => {
      let corpo = '';
      res.on('data', d => { corpo += d; });
      res.on('end', () => resolve({ status: res.statusCode, corpo }));
    }).on('error', reject);
  });
  const home = await buscar('/');
  assert.strictEqual(home.status, 200);
  assert.ok(home.corpo.includes('PintsLar'));
  assert.ok(!home.corpo.includes('LojaLivre'));
  assert.ok(!home.corpo.includes('sem mensalidade'));
  for (const caminho of ['/cliente.html', '/painel.html', '/css/style.css', '/css/painel.css', '/js/core.js', '/js/cliente.js', '/js/painel.js', '/js/core-painel.js', '/js/rastreio.js',
                         '/assets/pintslar-logo.svg']) {
    assert.strictEqual((await buscar(caminho)).status, 200, caminho);
  }
  const clienteJs = (await buscar('/js/cliente.js')).corpo;
  assert.ok(!clienteJs.toLowerCase().includes('painel'));
  const painelHtml = (await buscar('/painel.html')).corpo;
  assert.ok(painelHtml.includes('Painel'));
  assert.strictEqual((await buscar('/nao-existe')).status, 404);
  servidor.close();

  console.log('OK: margem sem comissão, categorias, busca/filtro, validação, ' +
    'carrinho, senha do painel, rastreamento/métricas, separação ' +
    'cliente/painel, adapters e HTTP.');
}
main().catch(e => { console.error('FALHOU:', e.message); process.exit(1); });
