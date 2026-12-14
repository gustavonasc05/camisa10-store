// POST /api/pedido — recalcula tudo no servidor, reserva estoque, cria remessas híbridas (Fulfillment)
// e gera a preferência do Checkout Pro (Mercado Pago). O navegador recebe só o link de pagamento.
import { erro, ipHash, json, lerJson, limitar, origem } from "../lib/http.ts";
import { LIMITES } from "../lib/config.ts";
import { LOJA } from "../lib/catalog.ts";
import { calcularCotacao } from "../lib/quote.ts";
import { validarCliente } from "../lib/validar.ts";
import { novoId } from "../lib/pedidos.ts";
import { lerSessao } from "../lib/auth.ts";
import { cancelarEReleaseReserva, criarPedidoComReserva, salvarPreferenciaPedido } from "../lib/fulfillment.ts";

export default async (req: Request) => {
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
  const sessao = lerSessao(req);

  const criado = await criarPedidoComReserva({
    id,
    userId: sessao?.sub || null,
    cot,
    cliente: dados.cliente,
    endereco: dados.endereco,
  });
  if (criado.ok === false) return erro(criado.erro, criado.status);

  const [primeiro, ...resto] = dados.cliente.nome.split(" ");
  const tel = dados.cliente.telefone;
  const itensMP = cot.itens.map((l: any) => ({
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
      success: `${site}/pedido?id=${id}&r=ok`,
      pending: `${site}/pedido?id=${id}&r=pendente`,
      failure: `${site}/pedido?id=${id}&r=falha`,
    },
  };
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
    await salvarPreferenciaPedido(id, dado.id);
    return json({ id, url: dado.init_point, total: cot.total });
  } catch (e: any) {
    console.error("Falha ao criar preferência:", e?.message);
    await cancelarEReleaseReserva(id).catch(() => {});
    return erro("Não conseguimos iniciar o pagamento agora. Tente de novo ou finalize pelo WhatsApp.", 502);
  }
};

export const config = { path: "/api/pedido" };
