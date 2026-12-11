// E-mails (opcional) via Resend. Sem RESEND_API_KEY, nada é enviado e o pedido
// continua aparecendo no painel /admin.html.
export const emailConfigurado = () => Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);

export async function enviarEmail({ para, assunto, texto }, fetchImpl = fetch) {
  if (!emailConfigurado() || !para) return false;
  try {
    const r = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${process.env.RESEND_API_KEY}` },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: Array.isArray(para) ? para : [para], subject: assunto, text: texto }),
      signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) console.error("E-mail falhou:", r.status, (await r.text()).slice(0, 200));
    return r.ok;
  } catch (e) {
    console.error("E-mail falhou:", e?.message);
    return false;
  }
}

export const reais = (centavos) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function resumoPedido(o) {
  const linhas = o.itens.map((i) => `• ${i.q}x ${i.nome} (${i.modelo}), tam. ${i.tam} — ${reais(i.unit * i.q)}`);
  const e = o.endereco;
  return [
    `Pedido ${o.id}`,
    ...linhas,
    o.desconto ? `Desconto${o.cupom ? ` (${o.cupom})` : ""}: -${reais(o.desconto)}` : null,
    `Frete (${o.frete.nome}): ${reais(o.frete.preco)}`,
    `Total: ${reais(o.total)}`,
    "",
    `Cliente: ${o.cliente.nome} — ${o.cliente.email} — ${o.cliente.telefone}`,
    `Entrega: ${e.rua}, ${e.numero}${e.complemento ? ` (${e.complemento})` : ""} — ${e.bairro}, ${e.cidade}/${e.uf} — CEP ${e.cep}`,
  ]
    .filter((l) => l !== null)
    .join("\n");
}
