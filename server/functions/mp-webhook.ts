// POST /api/mp-webhook — aviso do Mercado Pago. Não confiamos no conteúdo recebido:
// só usamos o número do pagamento e consultamos o próprio Mercado Pago com o seu token.
import { json } from "../lib/http.ts";
import { getStoreSafe, lerJSON } from "../lib/store.ts";
import { aplicarPagamento, idValido } from "../lib/pedidos.ts";
import { enviarEmail, resumoPedido } from "../lib/mail.ts";

export default async (req) => {
  const token = process.env.MP_ACCESS_TOKEN;
  const url = new URL(req.url);
  let corpo: Record<string, any> = {};
  try {
    corpo = JSON.parse((await req.text()) || "{}");
  } catch {
    /* alguns avisos antigos vêm só pela URL */
  }

  const tipo = corpo.type || url.searchParams.get("type") || url.searchParams.get("topic");
  const pagamentoId =
    corpo?.data?.id || url.searchParams.get("data.id") || url.searchParams.get("data_id") || (tipo === "payment" ? url.searchParams.get("id") : null);
  if (tipo !== "payment" || !pagamentoId || !/^\d{3,20}$/.test(String(pagamentoId))) return json({ ok: true, ignorado: true });
  if (!token) return json({ erro: "sem token" }, 503);

  let pg;
  try {
    const r = await fetch(`https://api.mercadopago.com/v1/payments/${pagamentoId}`, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000), // o Mercado Pago espera a resposta por até 22 s
    });
    if (r.status === 404) return json({ ok: true, ignorado: true }); // aviso de teste do painel
    if (!r.ok) throw new Error(`status ${r.status}`);
    pg = await r.json();
  } catch (e) {
    console.error("Webhook: falha ao consultar pagamento", pagamentoId, e?.message);
    return json({ erro: "tente novamente" }, 500); // o Mercado Pago repete o aviso
  }

  const ref = pg.external_reference;
  if (!idValido(ref)) return json({ ok: true, ignorado: true });

  const store = await getStoreSafe("pedidos");
  const pedido = await lerJSON(store, ref);
  if (!pedido) return json({ ok: true, ignorado: true });

  const virouPago = aplicarPagamento(pedido, pg);
  await store.setJSON(ref, pedido);

  if (virouPago) {
    const resumo = resumoPedido(pedido);
    await Promise.all([
      enviarEmail({ para: process.env.OWNER_EMAIL, assunto: `Novo pedido pago ${pedido.id}`, texto: `${resumo}\n\nPainel: /admin.html` }),
      enviarEmail({
        para: pedido.cliente.email,
        assunto: `Pagamento confirmado — pedido ${pedido.id}`,
        texto: `Olá, ${pedido.cliente.nome.split(" ")[0]}! Recebemos seu pagamento.\n\n${resumo}\n\nVocê pode acompanhar o pedido na página "Rastrear pedido" do site, com o número ${pedido.id} e este e-mail.`,
      }),
    ]);
  }
  return json({ ok: true, status: pedido.status });
};

export const config = { path: "/api/mp-webhook" };
