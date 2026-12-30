// PintsLar — loja do cliente (pública). Só vitrine, produto, carrinho e
// checkout. Nenhuma área interna existe neste arquivo.
(function () {
  'use strict';
  var C = window.PintsLarCore;
  var R = window.PintsLarRastreio;
  var CHAVE = 'pintslar_mvp_v1';


  function semente() {
    return {
      produtos: [], // vitrine começa vazia: só entra produto validado
      pedidos: [], carrinho: []
    };
  }
  function carregar() {
    try {
      var bruto = localStorage.getItem(CHAVE);
      if (bruto) return JSON.parse(bruto);
    } catch (e) { /* localStorage indisponível: usa memória */ }
    return semente();
  }
  var db = carregar();
  db.produtos = (db.produtos || []).map(C.produtoPublico);
  // Salvar mescla com o que já está guardado: a loja só mexe em carrinho e
  // pedidos, sem apagar o restante do cadastro feito na área privada.
  function salvar() {
    try {
      var atual = carregar();
      atual.carrinho = db.carrinho; atual.pedidos = db.pedidos;
      localStorage.setItem(CHAVE, JSON.stringify(atual));
    } catch (e) {}
  }
  // Catálogo atualizado em outra aba aparece aqui sem recarregar a página.
  window.addEventListener('storage', function (ev) {
    if (ev.key !== CHAVE) return;
    var novo = carregar();
    db.produtos = (novo.produtos || []).map(C.produtoPublico);
    db.pedidos = novo.pedidos || [];
    atualizarCarrinhoTopo(); rotear();
  });

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var app = document.getElementById('app');
  var filtro = { busca: '', categoria: '' };

  function atualizarCarrinhoTopo() {
    var t = C.totalCarrinho(db.carrinho);
    document.getElementById('link-carrinho').textContent = 'Carrinho (' + t.quantidade + ')';
    document.getElementById('btn-flutuante').textContent =
      t.quantidade ? 'Ver carrinho (' + t.quantidade + ') — ' + C.formatarBRL(t.total)
                   : 'Ver carrinho';
  }

  function adicionarAoCarrinho(id) {
    var p = db.produtos.find(function (x) { return x.id === id; });
    if (!p || p.status !== 'publicado') return;
    var item = db.carrinho.find(function (i) { return i.produtoId === p.id; });
    if (item) item.quantidade += 1;
    else db.carrinho.push({ produtoId: p.id, nome: p.nome, preco: p.preco, quantidade: 1 });
    salvar(); atualizarCarrinhoTopo();
    R.registrar('carrinho_adicionado', { alvo: p.nome,
      dados: { produtoId: p.id, nome: p.nome, categoria: p.categoria || '',
               preco: p.preco } });
    location.hash = '#/carrinho';
  }

  // ---------- Rotação de produtos em destaque (início da home) ----------
  var rotacao = { timer: null, indice: 0, total: 0, pausada: false };
  function pararRotacao() {
    if (rotacao.timer) clearInterval(rotacao.timer);
    rotacao.timer = null; rotacao.total = 0; rotacao.indice = 0;
    rotacao.pausada = false;
  }
  function htmlRotacao() {
    // Só produto publicado real entra; no máximo 10 destaques.
    var destaques = C.filtrarProdutos(db.produtos, '', '').slice(0, 10);
    if (!destaques.length) {
      return '<section class="rotacao rotacao-vazia" ' +
        'aria-label="Produtos em destaque"><h2>Produtos em destaque</h2>' +
        '<p>Os destaques aparecem aqui assim que os primeiros produtos ' +
        'forem publicados. Nada de produto inventado.</p></section>';
    }
    var varios = destaques.length > 1;
    var slides = destaques.map(function (p, i) {
      return '<article class="rotacao-slide" role="group" ' +
        'aria-roledescription="slide" aria-label="' + (i + 1) + ' de ' +
        destaques.length + '"' + (i ? ' aria-hidden="true"' : '') + '>' +
        (p.foto ? '<img src="' + esc(p.foto) + '" alt="' + esc(p.nome) +
          '" loading="' + (i ? 'lazy' : 'eager') + '" draggable="false">'
          : '<div class="rotacao-sem-foto" aria-hidden="true"></div>') +
        '<div class="rotacao-corpo"><span class="cat">' +
        esc(p.categoria || 'Achado da casa') + '</span><h3>' + esc(p.nome) +
        '</h3><p class="preco">' + C.formatarBRL(p.preco) + '</p>' +
        (p.prazoDias ? '<p>Envio em até ' + esc(p.prazoDias) +
          ' dias úteis' + (p.origem ? ' · ' + esc(p.origem) : '') +
          '</p>' : '') +
        '<a class="btn" href="#/produto/' + esc(p.id) +
        '" data-produto-id="' + esc(p.id) + '"' +
        (i ? ' tabindex="-1"' : '') + '>Ver produto</a></div></article>';
    }).join('');
    var controles = '';
    if (varios) {
      controles = '<button type="button" class="rotacao-seta anterior" ' +
        'data-rotacao="-1" aria-label="Produto anterior">‹</button>' +
        '<button type="button" class="rotacao-seta proxima" ' +
        'data-rotacao="1" aria-label="Próximo produto">›</button>' +
        '<div class="rotacao-indicadores" role="tablist" ' +
        'aria-label="Escolher produto em destaque">' +
        destaques.map(function (p, i) {
          return '<button type="button" class="rotacao-ponto' +
            (i ? '' : ' ativo') + '" data-rotacao-ir="' + i +
            '" aria-label="Mostrar ' + esc(p.nome) + '"' +
            (i ? '' : ' aria-current="true"') + '></button>';
        }).join('') + '</div>';
    }
    return '<section class="rotacao" aria-roledescription="carrossel" ' +
      'aria-label="Produtos em destaque"><h2 class="sr">Produtos em ' +
      'destaque</h2><div class="rotacao-janela"><div class="rotacao-trilho">' +
      slides + '</div></div>' + controles + '</section>';
  }
  function montarRotacao() {
    var secao = app.querySelector('.rotacao');
    if (!secao || secao.classList.contains('rotacao-vazia')) return;
    var trilho = secao.querySelector('.rotacao-trilho');
    var slides = secao.querySelectorAll('.rotacao-slide');
    var pontos = secao.querySelectorAll('.rotacao-ponto');
    rotacao.total = slides.length; rotacao.indice = 0;
    if (rotacao.total <= 1) return; // 1 produto: sem rotação
    var reduzMovimento = window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function mostrar(indice) {
      rotacao.indice = ((indice % rotacao.total) + rotacao.total) %
        rotacao.total;
      trilho.style.transform =
        'translateX(-' + (rotacao.indice * 100) + '%)';
      slides.forEach(function (s, i) {
        var ativo = i === rotacao.indice;
        s.setAttribute('aria-hidden', ativo ? 'false' : 'true');
        var link = s.querySelector('a');
        if (link) link.tabIndex = ativo ? 0 : -1;
      });
      pontos.forEach(function (pt, i) {
        pt.classList.toggle('ativo', i === rotacao.indice);
        if (i === rotacao.indice) pt.setAttribute('aria-current', 'true');
        else pt.removeAttribute('aria-current');
      });
    }
    function avancar(direcao) {
      mostrar(C.proximoIndice(rotacao.indice, rotacao.total, direcao));
    }
    function agendar() {
      if (rotacao.timer) clearInterval(rotacao.timer);
      rotacao.timer = null;
      if (reduzMovimento || rotacao.pausada || document.hidden ||
          !secao.isConnected) return;
      rotacao.timer = setInterval(function () { avancar(1); }, 4000);
    }
    function pausar(sim) { rotacao.pausada = sim; agendar(); }
    secao.querySelectorAll('[data-rotacao]').forEach(function (b) {
      b.addEventListener('click', function () {
        avancar(Number(b.dataset.rotacao)); agendar();
      });
    });
    pontos.forEach(function (pt) {
      pt.addEventListener('click', function () {
        mostrar(Number(pt.dataset.rotacaoIr)); agendar();
      });
    });
    secao.addEventListener('mouseenter', function () { pausar(true); });
    secao.addEventListener('mouseleave', function () { pausar(false); });
    secao.addEventListener('focusin', function () { pausar(true); });
    secao.addEventListener('focusout', function (ev) {
      if (!secao.contains(ev.relatedTarget)) pausar(false);
    });
    secao.addEventListener('touchstart', function () { pausar(true); },
      { passive: true });
    secao.addEventListener('touchend', function () {
      setTimeout(function () { pausar(false); }, 6000);
    }, { passive: true });
    document.addEventListener('visibilitychange', agendar);
    // Arrastar no celular (e com o mouse): deslize troca o produto.
    var inicioX = null, arrastou = false;
    secao.addEventListener('pointerdown', function (ev) {
      inicioX = ev.clientX; arrastou = false; pausar(true);
    });
    secao.addEventListener('pointerup', function (ev) {
      if (inicioX === null) return;
      var dx = ev.clientX - inicioX; inicioX = null;
      if (Math.abs(dx) >= 40) { arrastou = true; avancar(dx < 0 ? 1 : -1); }
      setTimeout(function () { pausar(false); }, 6000);
    });
    secao.addEventListener('click', function (ev) {
      if (!arrastou) return;
      ev.preventDefault(); ev.stopPropagation(); arrastou = false;
    }, true);
    mostrar(0); agendar();
  }

  // ---------- Vitrine (home) ----------
  function telaVitrine() {
    pararRotacao();
    var chips = [''].concat(C.CATEGORIAS).map(function (cat) {
      var ativo = filtro.categoria === cat ? ' ativo' : '';
      return '<button class="chip' + ativo + '" data-cat="' + esc(cat) + '">' +
        esc(cat || 'Todos') + '</button>';
    }).join('');
    app.innerHTML =
      '<section class="hero"><div class="hero-pin" aria-hidden="true"></div><p class="hero-selo">Casa prática, sem complicação</p><h1>Ideias que deixam sua casa <span class="destaque">prática e bonita</span></h1>' +
      '<p>Achados de organização e casa prática, escolhidos um a um pra sua casa funcionar melhor todo dia.</p>' +
      '<div class="ctas"><a class="btn" href="#grade">Ver achados da casa</a>' +
      '<button class="btn secundario" data-cat="Organização">Organizar minha casa</button></div>' +
      '<div class="busca"><label class="sr" for="busca">Buscar na PintsLar</label>' +
      '<input id="busca" type="search" placeholder="Buscar organizador, cozinha, banheiro..." value="' +
      esc(filtro.busca) + '"></div></section>' +
      htmlRotacao() +
      '<div class="chips">' + chips + '</div>' +
      '<div class="confianca"><span>Pix, cartão e boleto</span>' +
      '<span>Prazo e origem na página do produto</span>' +
      '<span>Troca em até 7 dias (CDC)</span></div>' +
      '<section id="grade" aria-live="polite"></section>' +
      '<section><h2>Como funciona</h2><ol>' +
      '<li>Você escolhe o achado e paga no Pix, cartão ou boleto.</li>' +
      '<li>A PintsLar confirma o pedido, separa e envia pra você.</li>' +
      '<li>Você acompanha pelo rastreio e recebe em casa.</li></ol>' +
      '<h2>Perguntas frequentes</h2>' +
      '<details><summary>Qual é o prazo de entrega?</summary><p>O prazo real de cada ' +
      'produto fica na página dele. Nada de ' +
      'prazo inventado.</p></details>' +
      '<details><summary>Posso trocar ou devolver?</summary><p>Sim: até 7 dias após o ' +
      'recebimento, conforme o Código de Defesa do Consumidor.</p></details>' +
      '<details><summary>Quais formas de pagamento?</summary><p>Pix, cartão de crédito ' +
      'e boleto.</p></details></section>';
    montarRotacao();
    desenharGrade();
    var timerBusca = null;
    document.getElementById('busca').addEventListener('input', function (ev) {
      filtro.busca = ev.target.value; desenharGrade();
      clearTimeout(timerBusca);
      timerBusca = setTimeout(function () {
        var termo = filtro.busca.trim().toLowerCase();
        if (termo.length < 2) return;
        R.registrar('busca', { alvo: termo, dados: { termo: termo,
          resultados: C.filtrarProdutos(db.produtos, filtro.busca,
            filtro.categoria).length } });
      }, 800);
    });
    app.querySelectorAll('[data-cat]').forEach(function (b) {
      b.addEventListener('click', function () {
        filtro.categoria = b.dataset.cat || '';
        R.registrar('categoria', { alvo: filtro.categoria || 'Todos' });
        telaVitrine();
      });
    });
  }

  function desenharGrade() {
    var grade = document.getElementById('grade');
    if (!grade) return;
    var produtos = C.filtrarProdutos(db.produtos, filtro.busca, filtro.categoria);
    if (!produtos.length) {
      grade.innerHTML = '<div class="vazio"><h2>Produtos em seleção</h2>' +
        '<p>A PintsLar ainda não publicou produtos. Cada item só entra depois de ' +
        'conferir estoque, prazo e preço — sem promessa que não dá para cumprir.</p></div>';
      return;
    }
    grade.innerHTML = '<div class="masonry">' + produtos.map(function (p) {
      return '<article class="pin-card">' +
        (p.foto ? '<img src="' + esc(p.foto) + '" alt="' + esc(p.nome) + '" loading="lazy">' : '') +
        '<div class="corpo"><span class="cat">' + esc(p.categoria || '') + '</span>' +
        '<h3>' + esc(p.nome) + '</h3>' +
        '<p class="preco">' + C.formatarBRL(p.preco) + '</p>' +
        (p.prazoDias ? '<p>Envio em até ' + esc(p.prazoDias) + ' dias úteis' +
          (p.origem ? ' · ' + esc(p.origem) : '') + '</p>' : '') +
        '<div class="acoes"><a class="btn secundario" href="#/produto/' + esc(p.id) +
        '">Ver produto</a><button data-add="' + esc(p.id) + '">Comprar</button></div>' +
        '</div></article>';
    }).join('') + '</div>';
    grade.querySelectorAll('[data-add]').forEach(function (b) {
      b.addEventListener('click', function () { adicionarAoCarrinho(b.dataset.add); });
    });
  }

  // ---------- Página de produto ----------
  function telaProduto(id) {
    var p = db.produtos.find(function (x) { return x.id === id && x.status === 'publicado'; });
    if (!p) {
      R.registrar('produto_nao_encontrado', { alvo: String(id || '') });
      app.innerHTML = '<h1>Produto não encontrado</h1><p>Ele pode ter saído da vitrine. <a href="#/">Voltar para a vitrine</a></p>';
      return;
    }
    R.registrar('produto_visto', { alvo: p.nome,
      dados: { produtoId: p.id, nome: p.nome, categoria: p.categoria || '',
               preco: p.preco } });
    app.innerHTML = '<p><a href="#/">← Vitrine</a> · ' + esc(p.categoria || '') + '</p>' +
      '<div class="produto-topo"><div>' +
      (p.foto ? '<img src="' + esc(p.foto) + '" alt="' + esc(p.nome) + '">'
              : '<div class="vazio">Foto do produto em breve.</div>') +
      '</div><div><h1>' + esc(p.nome) + '</h1>' +
      '<p class="preco-grande">' + C.formatarBRL(p.preco) + '</p>' +
      '<p>' + esc(p.descricao || '') + '</p>' +
      '<table>' +
      (p.prazoDias ? '<tr><th>Prazo de envio</th><td>até ' + esc(p.prazoDias) + ' dias úteis</td></tr>' : '') +
      (p.origem ? '<tr><th>Origem</th><td>' + esc(p.origem) + '</td></tr>' : '') +
      (p.medidas ? '<tr><th>Medidas</th><td>' + esc(p.medidas) + '</td></tr>' : '') +
      '<tr><th>Pagamento</th><td>Pix, cartão ou boleto</td></tr>' +
      '<tr><th>Troca</th><td>até 7 dias após o recebimento (CDC)</td></tr></table>' +
      '<button data-add="' + esc(p.id) + '">Adicionar ao carrinho</button>' +
      '</div></div>';
    app.querySelector('[data-add]').addEventListener('click', function () {
      adicionarAoCarrinho(p.id);
    });
  }

  // ---------- Carrinho e checkout ----------
  function telaCarrinho() {
    var t = C.totalCarrinho(db.carrinho);
    if (!db.carrinho.length) {
      app.innerHTML = '<h1>Carrinho</h1><div class="vazio">Seu carrinho está vazio. ' +
        '<a href="#/">Ver a vitrine</a></div>';
      return;
    }
    app.innerHTML = '<h1>Carrinho</h1><table><tr><th>Produto</th><th>Qtd.</th><th>Preço</th><th></th></tr>' +
      db.carrinho.map(function (i, idx) {
        return '<tr><td>' + esc(i.nome) + '</td><td>' + i.quantidade + '</td><td>' +
          C.formatarBRL(i.preco * i.quantidade) + '</td>' +
          '<td><button class="secundario" data-remover="' + idx + '">Remover</button></td></tr>';
      }).join('') + '</table><p><strong>Total: ' + C.formatarBRL(t.total) + '</strong> ' +
      '(frete calculado no checkout quando a loja tiver frete configurado)</p>' +
      '<a class="btn" href="#/checkout">Ir para o checkout</a>';
    app.querySelectorAll('[data-remover]').forEach(function (b) {
      b.addEventListener('click', function () {
        var removido = db.carrinho[Number(b.dataset.remover)];
        R.registrar('carrinho_removido',
          { alvo: removido ? removido.nome : '' });
        db.carrinho.splice(Number(b.dataset.remover), 1);
        salvar(); atualizarCarrinhoTopo(); telaCarrinho();
      });
    });
  }

  function telaCheckout() {
    var t = C.totalCarrinho(db.carrinho);
    if (!db.carrinho.length) { location.hash = '#/carrinho'; return; }
    R.registrar('checkout_inicio', { alvo: 'checkout',
      dados: { itens: t.quantidade, total: t.total } });
    app.innerHTML = '<h1>Checkout</h1><p>Total: <strong>' + C.formatarBRL(t.total) + '</strong></p>' +
      '<div class="aviso"><strong>Pagamento ainda não ativo.</strong> A loja está em fase de abertura. Ao confirmar, o pedido fica registrado como <em>aguardando pagamento</em> — nenhum valor é cobrado agora.</div>' +
      '<form id="form-checkout"><label>Nome <input name="nome" required></label>' +
      '<label>E-mail <input name="email" type="email" required></label>' +
      '<label>WhatsApp <input name="whatsapp" required placeholder="(31) 90000-0000"></label>' +
      '<label>Endereço de entrega <textarea name="endereco" required rows="2"></textarea></label>' +
      '<fieldset><legend>Forma de pagamento</legend>' +
      ['pix|Pix', 'cartao|Cartão de crédito', 'boleto|Boleto'].map(function (m, i) {
        var p = m.split('|');
        return '<label><input type="radio" name="metodo" value="' + p[0] + '"' +
          (i === 0 ? ' checked' : '') + '> ' + p[1] + '</label>';
      }).join('') + '</fieldset>' +
      '<button type="submit">Registrar pedido (sem cobrança)</button></form>';
    document.getElementById('form-checkout').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = new FormData(ev.target);
      var pedido = {
        id: 'ped-' + Date.now(),
        cliente: { nome: f.get('nome'), email: f.get('email'),
                   whatsapp: f.get('whatsapp'), endereco: f.get('endereco') },
        itens: db.carrinho.slice(), total: t.total, metodo: f.get('metodo'),
        status: 'aguardando_pagamento',
        criadoEm: new Date().toISOString()
      };
      db.pedidos.push(pedido); db.carrinho = []; salvar(); atualizarCarrinhoTopo();
      // Sem nome/e-mail/telefone no evento: só o fato e o valor (LGPD).
      R.registrar('pedido_registrado', { alvo: pedido.metodo,
        dados: { total: pedido.total, metodo: pedido.metodo,
                 itens: pedido.itens.length } });
      app.innerHTML = '<h1>Pedido registrado</h1><p>Número: <strong>' + esc(pedido.id) + '</strong></p>' +
        '<p>Status: aguardando pagamento. Assim que o pagamento for ativado, ' +
        'você recebe o link/QR Code para pagar. Nenhum valor foi cobrado agora.</p>' +
        '<a class="btn secundario" href="#/">Voltar para a vitrine</a>';
    });
  }

  // ---------- Páginas do rodapé (institucional e ajuda) ----------
  var PAGINAS = {
    'sobre': ['Sobre a PintsLar',
      '<p>A PintsLar é uma loja de casa prática e organização: achados ' +
      'para cozinha, organização, banheiro, limpeza prática e decoração, ' +
      'escolhidos um a um.</p><p>Cada produto só entra na vitrine depois ' +
      'de conferir estoque, prazo e preço. Sem promessa que não dá para ' +
      'cumprir.</p>'],
    'trocas': ['Trocas e devoluções',
      '<p>Você pode trocar ou devolver em até <strong>7 dias após o ' +
      'recebimento</strong>, conforme o Código de Defesa do Consumidor ' +
      '(art. 49), com reembolso do valor pago.</p><p>Produto com defeito ' +
      'segue a garantia legal do CDC. Para começar uma troca, fale com a ' +
      'loja pelo canal de atendimento.</p>'],
    'privacidade': ['Privacidade',
      '<p>Contamos acessos e cliques de forma <strong>anônima</strong>, ' +
      'sem nome, e-mail ou telefone, só para melhorar a loja (LGPD).</p>' +
      '<p>Os dados que você informa no pedido são usados apenas para ' +
      'processar a compra e a entrega. O e-mail da newsletter é usado ' +
      'só para enviar os achados, e você pode pedir a remoção quando ' +
      'quiser.</p>'],
    'termos': ['Termos de uso',
      '<p>Ao comprar na PintsLar, você concorda com o preço, o prazo e a ' +
      'origem mostrados na página de cada produto no momento do ' +
      'pedido.</p><p>Os direitos do Código de Defesa do Consumidor ' +
      'valem integralmente, inclusive troca e devolução em até 7 dias ' +
      'após o recebimento.</p>'],
    'como-comprar': ['Como comprar',
      '<ol><li>Escolha o achado na vitrine e abra a página do produto ' +
      'para conferir preço, prazo e origem.</li><li>Adicione ao ' +
      'carrinho e vá para o checkout.</li><li>Pague no Pix, cartão de ' +
      'crédito ou boleto.</li><li>Acompanhe o envio pelo rastreio e ' +
      'receba em casa.</li></ol>'],
    'prazos': ['Prazos e entregas',
      '<p>O prazo real de cada produto fica na página dele — nada de ' +
      'prazo inventado. O frete é calculado para o seu endereço no ' +
      'checkout.</p><p>Depois do envio, você acompanha a entrega pelo ' +
      'código de rastreio.</p>'],
    'pagamento': ['Formas de pagamento',
      '<p>A PintsLar aceita <strong>Pix, cartão de crédito e ' +
      'boleto</strong>.</p><p>O pagamento está em ativação: nenhum ' +
      'valor é cobrado antes de a loja abrir oficialmente para ' +
      'vendas.</p>'],
    'contato': ['Fale conosco',
      '<p>Para dúvidas sobre produto, pedido, troca ou devolução, fale ' +
      'com a PintsLar pelo nosso Pinterest: ' +
      '<a href="https://br.pinterest.com/pintslar/" target="_blank" ' +
      'rel="noopener">@pintslar</a>.</p><p>O canal oficial de ' +
      'atendimento será exibido aqui na abertura da loja.</p>']
  };
  function telaPagina(chave) {
    var pagina = PAGINAS[chave];
    if (!pagina) { telaVitrine(); return; }
    app.innerHTML = '<p><a href="#/">← Vitrine</a></p><h1>' + pagina[0] +
      '</h1><div class="pagina-texto">' + pagina[1] + '</div>';
  }

  // Rodapé: categorias filtram a vitrine; newsletter guarda o e-mail
  // neste aparelho (sem enviar a ninguém) e confirma na tela.
  document.querySelectorAll('[data-cat-rodape]').forEach(function (a) {
    a.addEventListener('click', function () {
      filtro.categoria = a.dataset.catRodape || '';
      filtro.busca = '';
      R.registrar('categoria', { alvo: filtro.categoria });
      if ((location.hash || '#/') === '#/') telaVitrine();
    });
  });
  var formNews = document.getElementById('form-newsletter');
  if (formNews) formNews.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var email = document.getElementById('newsletter-email').value.trim();
    try {
      var lista = JSON.parse(
        localStorage.getItem('pintslar_newsletter') || '[]');
      if (lista.indexOf(email) === -1) lista.push(email);
      localStorage.setItem('pintslar_newsletter', JSON.stringify(lista));
    } catch (e) { /* sem armazenamento: só confirma na tela */ }
    R.registrar('newsletter', { alvo: 'newsletter' }); // sem o e-mail
    formNews.hidden = true;
    document.getElementById('newsletter-ok').hidden = false;
  });
  var ano = document.getElementById('ano-atual');
  if (ano) ano.textContent = new Date().getFullYear();

  // ---------- Rastreamento de cliques (anônimo) ----------
  function areaDoClique(el) {
    if (el.closest('.topo')) return 'topo';
    if (el.closest('.hero')) return 'hero';
    if (el.closest('.rotacao')) return 'rotação de produtos';
    if (el.closest('.chips')) return 'categorias';
    if (el.closest('#grade')) return 'grade de produtos';
    if (el.closest('.produto-topo')) return 'página do produto';
    if (el.closest('.rodape')) return 'rodapé';
    if (el.id === 'btn-flutuante') return 'botão flutuante';
    return 'conteúdo';
  }
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('a, button, summary, [data-cat], [data-add]');
    if (!el) return;
    var rotulo = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60);
    var altura = Math.max(document.documentElement.scrollHeight, 1);
    R.registrar('clique', {
      alvo: rotulo || el.getAttribute('href') || el.tagName,
      area: areaDoClique(el),
      pos: { x: Math.round((ev.clientX / Math.max(window.innerWidth, 1)) * 100),
             y: Math.round(((ev.clientY + window.scrollY) / altura) * 100) },
      dados: { destino: el.getAttribute('href') || '',
               categoria: el.dataset ? (el.dataset.cat || '') : '',
               produtoId: el.dataset ?
                 (el.dataset.add || el.dataset.produtoId || '') : '' }
    });
  }, true);

  // ---------- Roteador da loja ----------
  function rotear() {
    pararRotacao();
    var hash = location.hash || '#/';
    var partes = hash.replace(/^#\//, '').split('/');
    atualizarCarrinhoTopo();
    R.registrar('visita', { pagina: hash,
      alvo: partes[0] || 'vitrine' });
    if (partes[0] === '') telaVitrine();
    else if (partes[0] === 'produto') telaProduto(partes[1]);
    else if (partes[0] === 'carrinho') telaCarrinho();
    else if (partes[0] === 'checkout') telaCheckout();
    else if (PAGINAS[partes[0]]) telaPagina(partes[0]);
    else telaVitrine();
    app.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', rotear);
  rotear();
})();
