# PintsLar — loja própria em código (MVP)

Loja única do Gustavo, construída em código próprio. Decisão de 29/12/2026:
"Tive uma visão. E vamos construir só pra PintsLar" — **não é plataforma
multi-loja**: sem landing de venda de serviço, sem cadastro de lojista, sem
comissão de plataforma e sem painel admin. A única taxa por venda é a do
gateway de pagamento.

Identidade: terracota `#C4532E`, fundo branco, grade estilo Pinterest
(masonry), logo pin com casinha. Categorias: **Cozinha prática, Organização,
Banheiro, Limpeza prática, Decoração e conforto**.

## O que existe de verdade neste MVP

- **Duas experiências separadas** (pedido do Gustavo, 29/12/2026:
  "Separar: loja do cliente e painel só meu"):
  - **Loja do cliente (pública)** — `plataforma/cliente.html` +
    `js/cliente.js` + `js/core.js` (núcleo só com regras públicas).
    Bundle único: **`pintslar-cliente.html`**. Sem link/rota para o painel
    e sem custo, margem, fila do Dropi ou integrações em nenhum arquivo
    público (teste automatizado confere por grep).
  - **Painel do Gustavo (privado)** — `plataforma/painel.html` +
    `js/painel.js` + `js/core-painel.js` + `css/painel.css`.
    Bundle único: **`pintslar-painel.html`** (`noindex`, sem link a partir
    da loja). **Com senha**: no primeiro acesso ele define a senha, guardada
    só como hash SHA-256 com sal no `localStorage` deste aparelho; sessão
    desbloqueada dura a aba, com botão Sair. ⚠️ Isso é proteção de MVP
    local — **produção exige login de verdade no servidor (Supabase Auth)**,
    porque arquivo estático não esconde dado de quem tem o arquivo.
  - Gerar os bundles: `cd plataforma && node build.js`
  - Publicar: a loja vai para o endereço público; o painel vai para um
    endereço separado e não divulgado (nunca linkado da loja). Se os dois
    ficarem no mesmo domínio, compartilham o `localStorage` do MVP e o
    produto cadastrado no painel aparece na vitrine.
  - Design pela skill `pintslar_design_sites` (frontend-design +
    ui-ux-pro-max escolhidas pelo Gustavo): hero com pin terracota,
    ousadia concentrada no `#C4532E`, títulos com tracking apertado, uma
    animação de entrada, contraste ≥ 4,5:1, toque ≥ 44px (botões
    principais ≥ 52px), foco visível, mobile primeiro com CTA fixo.
- `plataforma/index.html` (= loja do cliente) + `css/` + `js/` + `assets/`:
  - **Home = vitrine da PintsLar**: hero com CTAs ("Ver achados da casa",
    "Organizar minha casa"), busca em pílula, **rotação de produtos em
    destaque** logo abaixo do hero (pedido do Gustavo, 30/12/2026:
    "Coloque uma rotação de produtos no início da loja") — carrossel com
    até 10 produtos publicados reais, troca automática a cada 4s, pausa
    ao passar o mouse/tocar/focar, setas e indicadores clicáveis,
    arrastar no celular, respeita `prefers-reduced-motion`, acessível
    (aria de carrossel/slide, foco visível, toque ≥ 44px); com 1 produto
    não gira e sem produto publicado mostra estado vazio honesto. Clique
    abre o produto e entra no rastreio como área "rotação de produtos".
    Depois: chips das 5 categorias, barra de confiança, grade masonry,
    "Como funciona" e FAQ
  - **Rodapé estilo marketplace brasileiro** (pedido do Gustavo,
    30/12/2026), na identidade terracota: selos de confiança honestos
    (direitos do CDC/troca em 7 dias, prazo e origem claros com rastreio
    após o envio, Pix/cartão/boleto), colunas Institucional (Sobre,
    Trocas e devoluções, Privacidade, Termos), Ajuda (Como comprar,
    Prazos e entregas, Formas de pagamento, Fale conosco) e Categorias
    (filtram a vitrine) — cada link abre página real na loja —,
    newsletter (e-mail guardado neste aparelho, sem envio fingido),
    Pinterest @pintslar com link real, selos de pagamento desenhados em
    código (sem logo de terceiros, com aviso de pagamento em ativação),
    barra final com nome/direitos, espaço reservado para razão
    social/CNPJ/endereço reais (nada inventado) e o aviso de
    rastreamento anônimo/LGPD
  - Busca + filtro por categoria (só produto publicado aparece)
  - Página de produto com prazo/origem/medidas quando validados
  - Carrinho e checkout Pix/cartão/boleto **sem processar pagamento**:
    pedido fica "aguardando pagamento — integração pendente", com aviso
    honesto na tela. Nenhuma venda é fingida.
  - **Painel da PintsLar** (arquivo separado, com senha): produtos (CRUD, publicar exige custo real
    validado e estoque), pedidos, vendas pagas, taxas de gateway estimadas,
    **calculadora de margem** (preço − custo − taxa do gateway − reserva de
    devolução de 5%, com a regra custo+frete ≤ 45% do preço), fila de
    validação do Dropi como referência interna e tela de integrações com
    status honesto
  - **Zero produto fictício**: vitrine em estado vazio honesto, aguardando
    validação no Dropi
  - Dados em `localStorage` (só MVP local)
- **Rastreamento e métricas (30/12/2026, pedido do Gustavo: "site todo
  rastreado por conta cliques, mapa do uso de usuário, contagem de
  acessos")** — `plataforma/js/rastreio.js`, carregado pela loja e pelo
  painel:
  - A loja registra, de forma **anônima** (id aleatório neste aparelho,
    sem nome/e-mail/telefone — aviso discreto no rodapé, LGPD): visita
    por página, clique em qualquer botão/link (rótulo, área da página e
    posição relativa), categoria clicada, produto visto, busca feita
    (termo + nº de resultados), adicionar/remover do carrinho, início de
    checkout e pedido registrado (só método e valor).
  - Eventos ficam no `localStorage` (`pintslar_eventos_v1`, teto de
    5.000, mais antigos saem) com timestamp, visitante, sessão, página,
    alvo e dados. `enviarEvento()` é o único ponto de saída: hoje grava
    local; com servidor, basta apontar `ENDPOINT_EVENTOS` para ele
    (sendBeacon) — **nenhuma integração externa está ativa**.
  - Painel ganhou a área **"Acessos e uso do site"**: acessos total/hoje,
    visitantes únicos, sessões, cliques, funil visita → produto →
    carrinho → checkout → pedido (por sessão, com %), **mapa de calor**
    de cliques em grade 10×10 por posição na página, produtos mais
    vistos, categorias e áreas mais clicadas, buscas feitas e jornada
    das últimas 10 sessões. Sem dado, estado vazio honesto; botões
    Atualizar dados e Limpar dados de uso.
  - Limite honesto do MVP: loja e painel no mesmo domínio/aparelho
    compartilham os dados; visitante em outro aparelho só entra na
    contagem quando houver servidor recebendo os eventos.
- **Integração loja ↔ painel corrigida**: salvar na loja mescla com o
  cadastro guardado (não apaga mais campos internos do produto) e salvar
  no painel preserva carrinho/pedidos vindos da loja; produto publicado
  no painel aparece na vitrine e pedido do checkout aparece no painel,
  inclusive com as duas abas abertas (evento `storage`).
- `plataforma/integracoes/` — adapters plugáveis, **nenhum conectado/testado**:
  - Fornecedores: Dropi (nacional, primeiro), CJdropshipping, DSers/AliExpress
  - Pagamentos: Mercado Pago (cobrança direta implementada aguardando
    credenciais, sem split), Asaas, Efí, PagBank, Pagar.me/iugu
- `schema.sql` — PostgreSQL de loja única pronto para Supabase, com RLS anotado
- `plataforma/server.js` — servidor local sem dependências
- `plataforma/tests/test.js` — testes automatizados

Rodar local: `cd plataforma && node server.js` → http://localhost:8080
Testar: `node plataforma/tests/test.js`

## Gateways (a loja escolhe um)

| Gateway | Observação | Status |
|---|---|---|
| Mercado Pago | Pix ~0,99%, cartão ~4,98% (referência) | código pronto, aguardando credenciais |
| Asaas | cobrança por API sem mensalidade | adapter aguardando credencial |
| Efí | forte em Pix via API (exige certificado) | adapter aguardando credencial |
| PagBank | avaliar taxas/prazos | conector futuro |
| Pagar.me / iugu | possível custo de plano/subconta | conector futuro |

## Fornecedores

| Fornecedor | Papel | Status |
|---|---|---|
| Dropi | nacional, primeiro da fila | aguardando conta/credencial |
| CJdropshipping | internacional, produto a produto | aguardando conta/credencial |
| DSers / AliExpress | internacional, prazo/imposto transparentes | aguardando conta/credencial |

Interface comum: importar produto (rascunho), sincronizar estoque/preço,
enviar pedido (só após pagamento confirmado), rastreio e bloquear
indisponível automaticamente.

## Fila de validação (não está à venda)

Os 8 itens da fila do Dropi (organizador de geladeira, colmeia, escorredor,
potes herméticos, organizador de banheiro, escova elétrica, cesto de fibra,
luminária/difusor) aparecem só no painel, como referência. Só viram produto
depois de validar estoque, custo+frete, prazo, margem, foto autorizada e
nota fiscal. Detalhe: `produtos-validacao.md` na pasta da loja Shopify.

## Ordem de ativação recomendada

1. **Conta Dropi** → validar os produtos da fila e cadastrar os aprovados
   como rascunho no painel.
2. **Gateway** (Mercado Pago ou Asaas): credenciais no servidor, webhook
   HTTPS, pagamento de teste pequeno conferido de verdade.
3. Supabase (banco + Auth + RLS) substituindo o `localStorage`.
4. Páginas legais (privacidade/LGPD, troca/devolução CDC 7 dias, frete e
   prazos reais, contato) com os dados fiscais do Gustavo.
5. Publicar a vitrine (hospedagem estática gratuita) e divulgar no Pinterest.

Detalhes, custos, riscos e o que falta para produção: `plano-lancamento.md`.
