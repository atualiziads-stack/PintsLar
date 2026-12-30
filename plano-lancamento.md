# Plano de lançamento — PintsLar (loja própria em código)

Decisão do Gustavo em 29/12/2026: "Tive uma visão. E vamos construir só pra
PintsLar". Sai o modelo de plataforma multi-loja por comissão; fica a loja
própria, com checkout próprio e integrações dela. Sem comissão de
plataforma — por venda, só a taxa do gateway e o custo do fornecedor.

## Modelo

- **PintsLar**: casa prática e organização, dropshipping com fornecedor
  nacional primeiro (Dropi), divulgação no Pinterest/TikTok.
- Margem por produto: preço − custo (produto+frete) − taxa do gateway −
  reserva de devolução de 5% − anúncio futuro. Regra da fila: custo+frete
  até 45% do preço de venda.
- Exemplo (calculadora do painel): R$ 99,90 no Pix, custo R$ 45 →
  gateway R$ 0,99, reserva R$ 5,00, margem R$ 48,91 antes de
  anúncio/impostos (e custo a 45,05% do preço: um fio fora da regra dos 45%).

## Arquitetura

- **MVP (agora):** HTML/CSS/JS puro + `localStorage`, servidor Node local.
  Vitrine masonry estilo Pinterest, busca/filtro, produto, carrinho,
  checkout sem cobrança, painel da loja.
- **Produção alvo, custo zero no início:**
  - Front: GitHub Pages (grátis) ou hospedagem estática equivalente
  - Banco/Auth: Supabase free tier (PostgreSQL + RLS — ver `schema.sql`)
  - Backend/webhooks: função serverless gratuita (webhook de gateway e
    chamadas com segredo nunca rodam no navegador)
  - Segredos: cofre/variáveis de ambiente do servidor, nunca no código/front
- Adapters plugáveis de fornecedor (Dropi → CJ → DSers) e de gateway
  (Mercado Pago/Asaas → Efí → PagBank/Pagar.me/iugu).

## Custos no início

- Loja: R$ 0/mês na fase inicial (tiers gratuitos).
- Por venda: taxa do gateway (ex.: Pix ~0,99% no Mercado Pago, referência)
  + custo do fornecedor (ex.: Dropi grátis cobra por pedido).
  Conferir todas as taxas na contratação.
- Domínio próprio quando decidir (custo anual pequeno, decisão do Gustavo).
- Shopify segue guardada no trial, sem assinar nem apagar.

## Riscos e regras

- **Produto:** só publica com estoque, custo, prazo, origem e foto
  autorizada validados; indisponível é bloqueado. Sem avaliação inventada,
  sem produto fictício, sem promessa que não dá para cumprir.
- **Chargeback/devolução:** reserva de 5% na margem; troca/devolução em até
  7 dias (CDC) com processo claro na página do produto.
- **LGPD:** coletar o mínimo do cliente, política de privacidade e canal
  de exclusão.
- **Fiscal:** nota fiscal da venda e enquadramento (GHJ ou pessoa física)
  são decisão do Gustavo com contador — nada inventado no site.
- **Pagamento:** pedido só vira "pago" após confirmação na API do gateway
  via webhook; só então o pedido vai ao fornecedor.

## O que falta para produção (nesta ordem)

1. Conta **Dropi** e validação dos 8 produtos da fila (estoque, custo+frete
   até Esmeraldas/MG, prazo, margem, foto, nota fiscal).
2. Conta **Mercado Pago** (ou Asaas) com credenciais no servidor; webhook
   público HTTPS com validação de assinatura; pagamento de teste pequeno.
3. Supabase: aplicar `schema.sql`, Auth, RLS e migrar o front do
   `localStorage` para a API.
4. Páginas legais e dados fiscais reais; frete configurado.
5. Publicar a vitrine e começar o conteúdo no Pinterest (Pins verticais
   com link do produto); TikTok depois.

## Estado honesto em 29/12/2026

MVP local funcional e testado (ver testes), já refeito só pra PintsLar.
**Nenhuma integração está conectada**: sem conta de gateway, sem
fornecedor, sem pagamento real, sem publicação externa, sem produto à
venda. Nada foi gasto nem conta criada.
