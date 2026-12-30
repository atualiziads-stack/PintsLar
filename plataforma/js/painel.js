// PintsLar — painel do Gustavo (privado, com senha).
// Sem link a partir da loja do cliente. Senha guardada só como hash
// (MVP local); produção exige login de verdade no servidor/Supabase Auth.
(function () {
  'use strict';
  var C = Object.assign({}, window.PintsLarCore, window.PintsLarPainelCore);
  var CHAVE = 'pintslar_mvp_v1';
  var CHAVE_SENHA = 'pintslar_painel_senha_v1';
  var CHAVE_SESSAO = 'pintslar_painel_sessao';
  var R = window.PintsLarRastreio;

  // Fila de validação no Dropi (referência interna do painel — NÃO é produto
  // à venda). Fonte: produtos-validacao.md da pasta da loja.
  var FILA_VALIDACAO = [
    ['Kit organizador de geladeira / porta-ovos rolante', 'Cozinha prática', 'R$ 79,90–119,90'],
    ['Organizador de gaveta modular / colmeia de roupas', 'Organização', 'R$ 69,90–99,90'],
    ['Escorredor de louça 2 andares / organizador de pia', 'Cozinha prática', 'R$ 99,90–149,90'],
    ['Potes herméticos (kit) / organizador de despensa', 'Cozinha prática', 'R$ 89,90–139,90'],
    ['Organizador de banheiro sem furo / prateleira adesiva', 'Banheiro', 'R$ 59,90–89,90'],
    ['Escova elétrica de limpeza (só com garantia clara)', 'Limpeza prática', 'R$ 99,90–149,90'],
    ['Cesto de fibra natural / rattan', 'Decoração e conforto', 'R$ 79,90–129,90'],
    ['Luminária de cerâmica / difusor de aromas', 'Decoração e conforto', 'R$ 89,90–149,90']
  ];

  function semente() {
    return { produtos: [], pedidos: [], carrinho: [],
      preferencias: { fornecedor: 'dropi', gateway: 'mercado_pago' } };
  }
  function carregar() {
    try { var b = localStorage.getItem(CHAVE); if (b) return JSON.parse(b); }
    catch (e) {}
    return semente();
  }
  var db = carregar();
  if (!db.preferencias) db.preferencias = { fornecedor: 'dropi', gateway: 'mercado_pago' };
  function salvar() {
    try {
      var atual = carregar();
      atual.produtos = db.produtos; atual.preferencias = db.preferencias;
      db.pedidos = atual.pedidos || db.pedidos;
      db.carrinho = atual.carrinho || db.carrinho;
      localStorage.setItem(CHAVE, JSON.stringify(atual));
    } catch (e) {}
  }
  // Pedido/evento novo em outra aba atualiza o painel (sem atrapalhar
  // quem está digitando num formulário).
  window.addEventListener('storage', function (ev) {
    if (ev.key !== CHAVE && ev.key !== R.CHAVE_EVENTOS) return;
    if (!desbloqueado()) return;
    var foco = document.activeElement;
    if (foco && /INPUT|TEXTAREA|SELECT/.test(foco.tagName)) return;
    db = carregar();
    if (!db.preferencias) db.preferencias = { fornecedor: 'dropi', gateway: 'mercado_pago' };
    telaPainel();
  });
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var app = document.getElementById('app');

  function registroSenha() {
    try { var b = localStorage.getItem(CHAVE_SENHA); return b ? JSON.parse(b) : null; }
    catch (e) { return null; }
  }
  function desbloqueado() {
    try { return sessionStorage.getItem(CHAVE_SESSAO) === '1'; } catch (e) { return false; }
  }
  function telaSenha() {
    var primeiro = !registroSenha();
    app.innerHTML = '<section class="login"><div class="login-card">' +
      '<p class="hero-selo">Área do Gustavo</p>' +
      '<h1>' + (primeiro ? 'Crie a senha do painel' : 'Painel da PintsLar') + '</h1>' +
      '<p>' + (primeiro
        ? 'Primeiro acesso: defina a senha que protege produtos, pedidos e margem. Ela fica guardada só como código embaralhado (hash) neste aparelho.'
        : 'Digite sua senha para entrar. Produtos, pedidos e margem ficam só aqui.') + '</p>' +
      '<form id="form-senha"><label>Senha <input name="senha" type="password" required minlength="6" autocomplete="' +
      (primeiro ? 'new-password' : 'current-password') + '"></label>' +
      (primeiro ? '<label>Repita a senha <input name="confirma" type="password" required minlength="6" autocomplete="new-password"></label>' : '') +
      '<div id="erro-senha" role="alert"></div>' +
      '<button type="submit">' + (primeiro ? 'Criar senha e entrar' : 'Entrar no painel') + '</button></form>' +
      '<p class="nota">Esqueceu a senha? No MVP ela mora neste navegador: limpar os dados do site apaga a senha (e os dados locais da loja).</p>' +
      '</div></section>';
    document.getElementById('form-senha').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      var f = new FormData(ev.target);
      var erro = document.getElementById('erro-senha');
      try {
        if (primeiro) {
          if (f.get('senha') !== f.get('confirma'))
            throw new Error('As senhas não conferem. Tente de novo.');
          var reg = await C.definirSenha(f.get('senha'));
          localStorage.setItem(CHAVE_SENHA, JSON.stringify(reg));
        } else if (!(await C.conferirSenha(f.get('senha'), registroSenha()))) {
          throw new Error('Senha incorreta.');
        }
        sessionStorage.setItem(CHAVE_SESSAO, '1');
        telaPainel();
      } catch (e) {
        erro.innerHTML = '<div class="aviso">' + esc(e.message) + '</div>';
      }
    });
  }
  function sair() {
    try { sessionStorage.removeItem(CHAVE_SESSAO); } catch (e) {}
    telaSenha();
  }


  // ---------- Acessos e uso do site (dados reais do rastreamento) ----------
  function tabelaRanking(titulo, linhas, vazio) {
    return '<h3>' + titulo + '</h3>' + (linhas.length
      ? '<table><tr><th>Item</th><th>Total</th></tr>' + linhas.slice(0, 10)
          .map(function (l) {
            return '<tr><td>' + esc(l.nome) + '</td><td>' + l.total + '</td></tr>';
          }).join('') + '</table>'
      : '<div class="vazio">' + vazio + '</div>');
  }
  function htmlMetricas() {
    var r = R.resumir(R.lerEventos());
    var cabeca = '<h2>Acessos e uso do site</h2>' +
      '<p>Contagem real do que aconteceu na loja neste aparelho/domínio ' +
      '(rastreamento anônimo, sem dado pessoal). Em produção, com servidor, ' +
      'estes mesmos eventos chegam de todos os visitantes.</p>' +
      '<p><button class="secundario" id="btn-atualizar-metricas">Atualizar dados</button> ' +
      '<button class="secundario" id="btn-limpar-metricas">Limpar dados de uso</button></p>';
    if (!r.totalEventos)
      return cabeca + '<div class="vazio">Nenhum acesso registrado ainda. ' +
        'Abra a loja, navegue e volte aqui: visitas, cliques e o mapa de ' +
        'uso aparecem com números reais, nada inventado.</div>';
    var mapa = '<h3>Mapa de uso (onde clicam)</h3>' +
      '<p>Cada quadradinho é uma área da página (esquerda→direita, ' +
      'topo→rodapé). Quanto mais forte o terracota, mais cliques ali.</p>' +
      '<div class="mapa-calor" role="img" aria-label="Mapa de calor de cliques">' +
      r.mapaCalor.map(function (linha) {
        return linha.map(function (n) {
          var forca = r.maiorCelula ? (n / r.maiorCelula) : 0;
          return '<span title="' + n + ' clique(s)" style="background:rgba(196,83,46,' +
            (n ? (0.15 + forca * 0.85).toFixed(2) : 0) + ')">' +
            (n || '') + '</span>';
        }).join('');
      }).join('') + '</div>';
    var jornadas = '<h3>Jornada das últimas sessões</h3>' + (r.jornadas.length
      ? '<table><tr><th>Quando</th><th>Caminho na loja</th></tr>' +
        r.jornadas.map(function (j) {
          return '<tr><td>' + esc(String(j.inicio).slice(0, 16).replace('T', ' ')) +
            '</td><td>' + esc(j.passos.slice(0, 12).join(' → ')) + '</td></tr>';
        }).join('') + '</table>'
      : '<div class="vazio">Nenhuma sessão registrada ainda.</div>');
    return cabeca +
      '<div class="kpis">' +
      '<div class="kpi">Acessos (total)<b>' + r.acessos + '</b></div>' +
      '<div class="kpi">Acessos hoje<b>' + r.acessosHoje + '</b></div>' +
      '<div class="kpi">Visitantes únicos<b>' + r.visitantesUnicos + '</b></div>' +
      '<div class="kpi">Sessões<b>' + r.sessoes + '</b></div>' +
      '<div class="kpi">Cliques<b>' + r.cliques + '</b></div></div>' +
      '<h3>Funil: visita → pedido</h3>' +
      '<table><tr><th>Etapa</th><th>Sessões</th><th>% das visitas</th></tr>' +
      r.funil.map(function (e) {
        return '<tr><td>' + esc(e.rotulo) + '</td><td>' + e.sessoes +
          '</td><td>' + e.pct + '%</td></tr>';
      }).join('') + '</table>' +
      mapa +
      tabelaRanking('Produtos mais vistos', r.cliquesPorProduto,
        'Nenhum produto visto ainda.') +
      tabelaRanking('Categorias mais clicadas', r.cliquesPorCategoria,
        'Nenhuma categoria clicada ainda.') +
      tabelaRanking('Áreas mais clicadas', r.cliquesPorArea,
        'Nenhum clique registrado ainda.') +
      tabelaRanking('Buscas feitas na loja', r.buscas,
        'Nenhuma busca registrada ainda.') +
      jornadas;
  }

  // ---------- Painel ----------
  function telaPainel() {
    var pagos = db.pedidos.filter(function (p) { return p.status === 'pago'; });
    var vendas = pagos.reduce(function (s, p) { return s + p.total; }, 0);
    var taxas = pagos.reduce(function (s, p) { return s + (p.taxaGatewayEstimada || 0); }, 0);
    app.innerHTML = '<div class="painel-topo"><h1>Painel da PintsLar</h1>' +
      '<button class="secundario" id="btn-sair">Sair</button></div>' +
      '<div class="kpis"><div class="kpi">Vendas pagas<b>' + C.formatarBRL(vendas) + '</b></div>' +
      '<div class="kpi">Taxas de gateway (est.)<b>' + C.formatarBRL(taxas) + '</b></div>' +
      '<div class="kpi">Pedidos<b>' + db.pedidos.length + '</b></div>' +
      '<div class="kpi">Produtos<b>' + db.produtos.length + '</b></div></div>' +
      htmlMetricas() +
      '<h2>Produtos</h2>' + (db.produtos.length
        ? '<table><tr><th>Nome</th><th>Categoria</th><th>Preço</th><th>Custo</th>' +
          '<th>Margem (Pix)</th><th>Status</th><th>Ações</th></tr>' +
          db.produtos.map(function (p) {
            var m = C.calcularMargem(p.preco, p.custo, 'pix');
            return '<tr><td>' + esc(p.nome) + '</td><td>' + esc(p.categoria || '-') + '</td><td>' +
              C.formatarBRL(p.preco) + '</td><td>' + (p.custo ? C.formatarBRL(p.custo) : '-') +
              '</td><td>' + C.formatarBRL(m.margem) + ' (' + m.margemPct + '%)</td><td>' +
              esc(p.status) + '</td><td>' +
              '<button class="secundario" data-alternar="' + esc(p.id) + '">' +
              (p.status === 'publicado' ? 'Despublicar' : 'Publicar') + '</button> ' +
              '<button class="secundario" data-excluir="' + esc(p.id) + '">Excluir</button></td></tr>';
          }).join('') + '</table>'
        : '<div class="vazio">Nenhum produto cadastrado ainda — aguardando validação no Dropi.</div>') +
      '<h3>Cadastrar produto</h3><form id="form-produto">' +
      '<label>Nome <input name="nome" required maxlength="90"></label>' +
      '<label>Categoria <select name="categoria">' +
      C.CATEGORIAS.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') +
      '</select></label>' +
      '<label>Preço de venda (R$) <input name="preco" type="number" min="0.01" step="0.01" required></label>' +
      '<label>Custo validado produto+frete (R$) <input name="custo" type="number" min="0" step="0.01"></label>' +
      '<label>Estoque no fornecedor <input name="estoque" type="number" min="0" step="1"></label>' +
      '<label>Prazo de envio (dias úteis) <input name="prazoDias" type="number" min="1" step="1"></label>' +
      '<label>Origem <input name="origem" placeholder="Ex.: nacional"></label>' +
      '<label>URL da foto autorizada <input name="foto" type="url" placeholder="https://..."></label>' +
      '<label>Descrição <textarea name="descricao" rows="3" maxlength="500"></textarea></label>' +
      '<label>Status <select name="status"><option value="rascunho">Rascunho</option>' +
      '<option value="publicado">Publicado</option></select></label>' +
      '<div id="erros-produto" role="alert"></div>' +
      '<button type="submit">Salvar produto</button></form>' +
      '<h2>Calculadora de margem</h2><p>Preço − custo − taxa do gateway − reserva de ' +
      'devolução (5%). Regra da fila: custo+frete até 45% do preço. Taxas de referência ' +
      'do Mercado Pago (Pix 0,99%, cartão 4,98%, boleto R$ 3,99) — confira na contratação.</p>' +
      '<form id="form-margem"><label>Preço de venda (R$) <input id="mg-preco" type="number" min="0" step="0.01" value="99.90"></label>' +
      '<label>Custo produto+frete (R$) <input id="mg-custo" type="number" min="0" step="0.01" value="45"></label>' +
      '<label>Método <select id="mg-metodo"><option value="pix">Pix</option>' +
      '<option value="cartao">Cartão</option><option value="boleto">Boleto</option></select></label></form>' +
      '<div id="mg-resultado" aria-live="polite"></div>' +
      '<h2>Fila de validação no Dropi</h2><p>Referência interna — estes itens ' +
      '<strong>não estão à venda</strong>. Só viram produto depois de validar estoque, ' +
      'custo+frete, prazo, margem, foto autorizada e nota fiscal.</p>' +
      '<table><tr><th>#</th><th>Buscar no Dropi</th><th>Categoria</th><th>Preço alvo</th></tr>' +
      FILA_VALIDACAO.map(function (linha, i) {
        return '<tr><td>' + (i + 1) + '</td><td>' + esc(linha[0]) + '</td><td>' +
          esc(linha[1]) + '</td><td>' + esc(linha[2]) + '</td></tr>';
      }).join('') + '</table>' +
      '<h2>Integrações</h2><p>Status honesto: nada está conectado ainda. ' +
      'Escolher aqui só registra a preferência da loja; a ativação exige conta, ' +
      'credenciais e teste real de cada integração.</p>' +
      '<table><tr><th>Tipo</th><th>Serviço</th><th>Status</th><th>Preferência</th></tr>' +
      [['Fornecedor', 'Dropi (nacional, primeiro)', 'não conectado — aguardando conta/credencial', 'dropi'],
       ['Fornecedor', 'CJdropshipping', 'não conectado — aguardando conta/credencial', 'cj'],
       ['Fornecedor', 'DSers / AliExpress', 'não conectado — aguardando conta/credencial', 'dsers'],
       ['Pagamento', 'Mercado Pago', 'não conectado — aguardando credenciais', 'mercado_pago'],
       ['Pagamento', 'Asaas', 'não conectado — aguardando credencial', 'asaas'],
       ['Pagamento', 'Efí (Pix)', 'não conectado — aguardando credencial', 'efi'],
       ['Pagamento', 'PagBank', 'conector futuro', 'pagbank'],
       ['Pagamento', 'Pagar.me / iugu', 'conector futuro', 'pagarme_iugu']]
        .map(function (linha) {
          var grupo = linha[0] === 'Fornecedor' ? 'fornecedor' : 'gateway';
          var marcado = db.preferencias[grupo] === linha[3] ? ' checked' : '';
          return '<tr><td>' + linha[0] + '</td><td>' + linha[1] + '</td><td>' + linha[2] +
            '</td><td><label><input type="radio" name="' + grupo + '" value="' + linha[3] + '"' +
            marcado + '> usar este</label></td></tr>';
        }).join('') + '</table>' +
      '<h2>Pedidos</h2>' + (db.pedidos.length
        ? '<table><tr><th>Pedido</th><th>Cliente</th><th>Total</th><th>Método</th><th>Status</th></tr>' +
          db.pedidos.map(function (p) {
            return '<tr><td>' + esc(p.id) + '</td><td>' + esc(p.cliente.nome) + '</td><td>' +
              C.formatarBRL(p.total) + '</td><td>' + esc(p.metodo) + '</td><td>' + esc(p.status) + '</td></tr>';
          }).join('') + '</table>'
        : '<div class="vazio">Nenhum pedido ainda.</div>');

    function recalcularMargem() {
      var r = C.calcularMargem(document.getElementById('mg-preco').value,
        document.getElementById('mg-custo').value,
        document.getElementById('mg-metodo').value);
      document.getElementById('mg-resultado').innerHTML =
        '<table><tr><th>Preço de venda</th><td>' + C.formatarBRL(r.preco) + '</td></tr>' +
        '<tr><th>Custo produto+frete</th><td>− ' + C.formatarBRL(r.custo) +
        ' (' + r.custoPctDoPreco + '% do preço' +
        (r.dentroDaRegra45 ? ' — dentro da regra dos 45%' : ' — FORA da regra dos 45%') + ')</td></tr>' +
        '<tr><th>Taxa do gateway</th><td>− ' + C.formatarBRL(r.taxaGateway) + '</td></tr>' +
        '<tr><th>Reserva de devolução (5%)</th><td>− ' + C.formatarBRL(r.reservaDevolucao) + '</td></tr>' +
        '<tr><th><strong>Margem antes de anúncio/impostos</strong></th><td><strong>' +
        C.formatarBRL(r.margem) + ' (' + r.margemPct + '%)</strong></td></tr></table>';
    }
    document.getElementById('form-margem').addEventListener('input', recalcularMargem);
    recalcularMargem();

    app.querySelectorAll('input[name="fornecedor"], input[name="gateway"]')
      .forEach(function (radio) {
        radio.addEventListener('change', function () {
          db.preferencias[radio.name] = radio.value; salvar();
        });
      });
    document.getElementById('form-produto').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = new FormData(ev.target);
      var produto = {
        id: 'prod-' + Date.now(), nome: String(f.get('nome')).trim(),
        categoria: f.get('categoria'), preco: Number(f.get('preco')),
        custo: f.get('custo') ? Number(f.get('custo')) : null,
        estoque: f.get('estoque') === '' ? null : Number(f.get('estoque')),
        prazoDias: f.get('prazoDias') ? Number(f.get('prazoDias')) : null,
        origem: String(f.get('origem') || '').trim(),
        foto: String(f.get('foto') || '').trim(),
        descricao: String(f.get('descricao') || ''),
        status: f.get('status'), criadoEm: new Date().toISOString()
      };
      var v = C.validarProduto(produto);
      if (!v.ok) {
        document.getElementById('erros-produto').innerHTML =
          '<div class="aviso">' + v.erros.map(esc).join('<br>') + '</div>';
        return;
      }
      db.produtos.push(produto); salvar(); telaPainel();
    });
    app.querySelectorAll('[data-alternar]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = db.produtos.find(function (x) { return x.id === b.dataset.alternar; });
        var novo = p.status === 'publicado' ? 'rascunho' : 'publicado';
        var v = C.validarProduto(Object.assign({}, p, { status: novo }));
        if (!v.ok) { alert(v.erros.join('\n')); return; }
        p.status = novo; salvar(); telaPainel();
      });
    });
    app.querySelectorAll('[data-excluir]').forEach(function (b) {
      b.addEventListener('click', function () {
        db.produtos = db.produtos.filter(function (x) { return x.id !== b.dataset.excluir; });
        salvar(); telaPainel();
      });
    });
      document.getElementById('btn-sair').addEventListener('click', sair);
    var btnAtualizar = document.getElementById('btn-atualizar-metricas');
    if (btnAtualizar) btnAtualizar.addEventListener('click', function () {
      db = carregar(); telaPainel();
    });
    var btnLimpar = document.getElementById('btn-limpar-metricas');
    if (btnLimpar) btnLimpar.addEventListener('click', function () {
      if (confirm('Apagar todos os dados de uso registrados neste aparelho?')) {
        R.limparEventos(); telaPainel();
      }
    });
  }

  if (desbloqueado() && registroSenha()) telaPainel(); else telaSenha();
})();
