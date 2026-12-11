// Configurações da loja que NÃO são secretas.
// Segredos (chaves de API) ficam em variáveis de ambiente do Netlify — veja o README.
//
// Número do WhatsApp, frete grátis, parcelas e prazos ficam em public/products.json
// (chave "loja"), para o site e o servidor usarem sempre os mesmos valores.

// Cupons de desconto. Começa vazio de propósito: cada cupom é uma decisão sua.
// Exemplos (descomente e ajuste):
//   "BEMVINDO10": { tipo: "pct", valor: 10, minimo: 0, ate: "2026-12-31" },
//   "FRETE":      { tipo: "frete", minimo: 200 },
// tipo "pct"   = percentual de desconto nas camisas (valor = %)
// tipo "frete" = frete grátis (na opção mais barata)
// minimo       = valor mínimo do pedido em reais (0 = sem mínimo)
// ate          = último dia de validade (AAAA-MM-DD), opcional
export const CUPONS = {};

// Medidas de embalagem por camisa, usadas no cálculo do frete (cm e kg).
// Ajuste para as medidas reais do seu pacote depois de pesar uma camisa embalada.
const BASE = { largura: 28, altura: 4, comprimento: 32, peso: 0.3 };
export const EMBALAGEM = {
  Mandante: BASE,
  Visitante: BASE,
  Retrô: BASE,
  Goleiro: BASE,
  Treino: { ...BASE, peso: 0.25 },
  Infantil: { ...BASE, peso: 0.22 },
  "Manga longa": { ...BASE, peso: 0.34 },
  Conjunto: { ...BASE, altura: 6, peso: 0.55 },
};

// Limites de segurança (protegem seu bolso e o site contra abuso).
export const LIMITES = {
  linhasPorPedido: 20,
  qtdPorLinha: 10,
  chatPorDiaPorIp: 40,
  chatPorDiaTotal: 1500,
  buscaPorDiaPorIp: 30,
  buscaPorDiaTotal: 1500,
  pedidosPorDiaPorIp: 30,
  cotacoesPorDiaPorIp: 300,
  avaliacoesPorDiaPorIp: 10,
  adminTentativasPorDiaPorIp: 30,
};

export const CLAUDE = {
  // Modelo mais barato e rápido, suficiente para atendimento e busca.
  modelo: "claude-haiku-5-5",
  versaoApi: "2026-10-21",
  maxTokensChat: 500,
  maxTokensBusca: 400,
  timeoutMs: 9000,
};

export const STATUS_PEDIDO = [
  "aguardando_pagamento",
  "pago",
  "em_separacao",
  "enviado",
  "entregue",
  "cancelado",
];
