// POST /api/pedido — recalcula tudo no servidor, grava o pedido e cria a preferência do
// Checkout Pro (Mercado Pago). O navegador recebe só o link de pagamento.
import { erro, ipHash, json, lerJson, limitar, origem } from "../lib/http.ts";
import { LIMITES } from "../lib/config.ts";
import { LOJA } from "../lib/catalog.ts";
import { calcularCotacao } from "../lib/quote.ts";
import { validarCliente } from "../lib/validar.ts";
import { getStoreSafe } from "../lib/store.ts";
import { novoId, registrar } from "../lib/pedidos.ts";

export default async (req) => {
  if (req.method !== "POST") return erro("Método não permitido.", 405);
  const tokenMP = process.env.MP_ACCESS_TOKEN;
  if (!tokenMP) return erro("O pagamento online ainda não foi ativado. Finalize pelo WhatsApp.", 503);

  if (!(await limitar(`pedido:${ipHash(req)}`, LIMITES.pedidosPorDiaPorIp)))
    return erro("Muitas tentativas hoje. Fale com a gente no WhatsApp.", 429);

  const b = await lerJson(req);
  if (!b) return erro("Pedido inválido.");

  const dados = validarCliente(b.cliente, b.endereco);
  if (dados.erro || !dados.cliente || !dados.endereco) return erro(dados.erro || "Dados inválidos.");

  const cot: any = await calcularCotacao({ itens: b.itens, cupom: b.cupom, cep: dados.endereco.cep, freteId: b.frete });
  if (cot.erro) return erro(cot.erro);
  if (cot.cupomErro) return erro(cot.cupomErro);
  if (!cot.freteSel) return erro("Escolha uma opção de frete e tente de novo.");

  const id = novoId();
  const site = origem(req);
  const pedido: Record<string, any> = {
    id,
    criadoEm: new Date().toISOString(),
    status: "aguardando_pagamento",
    itens: cot.itens,
    cupom: cot.cupom?.codigo || null,
    subtotal: cot.subtotal,
    desconto: cot.desconto,
    frete: { id: cot.freteSel.id, nome: cot.freteSel.nome, preco: cot.freteSel.preco, prazo: cot.freteSel.prazo },
    total: cot.total,
    cliente: dados.cliente,
    endereco: dados.endereco,
    rastreio: null,
    historico: [],
  };
  registrar(pedido, "aguardando_pagamento", "Pedido criado");

  const store = await getStoreSafe("pedidos");
  await store.setJSON(id, pedido);

  const [primeiro, ...resto] = dados.cliente.nome.split(" ");
  const tel = dados.cliente.telefone;
  const itensMP = cot.itens.map((l) => ({
    id: `${l.id}-${l.tam}`,
    title: `${l.nome} — ${l.modelo} (tam. ${l.tam})`,
    quantity: l.q,
    unit_price: l.unit / 100,
    currency_id: "BRL",
  }));
  if (cot.freteSel.preco > 0) {
    itensMP.push({ id: "frete", title: `Frete — ${cot.freteSel.nome}`, quantity: 1, unit_price: cot.freteSel.preco / 100, currency_id: "BRL" });
  }

  const https = site.startsWith("https://");
  const preferencia: Record<string, any> = {
    items: itensMP,
    payer: {
      name: primeiro,
      surname: resto.join(" "),
      email: dados.cliente.email,
      phone: { area_code: tel.slice(0, 2), number: tel.slice(2) },
    },
    external_reference: id,
    statement_descriptor: "CAMISA10STORE",
    payment_methods: { installments: LOJA.parcelas },
    back_urls: {
      success: `${site}/pedido.html?id=${id}&r=ok`,
      pending: `${site}/pedido.html?id=${id}&r=pendente`,
      failure: `${site}/pedido.html?id=${id}&r=falha`,
    },
  };
  // O Mercado Pago só aceita retorno automático e webhook em endereços https públicos.
  if (https) {
    preferencia.auto_return = "approved";
    preferencia.notification_url = `${site}/api/mp-webhook`;
  }

  try {
    const r = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${tokenMP}` },
      body: JSON.stringify(preferencia),
      signal: AbortSignal.timeout(9000),
    });
    const dado = await r.json().catch(() => ({}));
    if (!r.ok || !dado.init_point) throw new Error(`Mercado Pago ${r.status}: ${JSON.stringify(dado).slice(0, 400)}`);
    pedido.preferenciaId = dado.id;
    await store.setJSON(id, pedido);
    return json({ id, url: dado.init_point, total: cot.total });
  } catch (e) {
    console.error("Falha ao criar preferência:", e?.message);
    await store.delete(id).catch(() => {});
    return erro("Não conseguimos iniciar o pagamento agora. Tente de novo ou finalize pelo WhatsApp.", 502);
  }
};

export const config = { path: "/api/pedido" };
