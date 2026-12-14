// /api/avaliacoes — só quem comprou (número do pedido + e-mail) e já recebeu pode avaliar.
//   GET  ?produto=12                          → média e últimas avaliações
//   POST {pedido, email, produto, nota, texto} → publica a avaliação
import { erro, ipHash, json, lerJson, limitar, limpar } from "../lib/http.ts";
import { LIMITES } from "../lib/config.ts";
import { produto } from "../lib/catalog.ts";
import { getStoreSafe, lerJSON } from "../lib/store.ts";
import { buscarPedido } from "../lib/fulfillment.ts";
import { emailConfere, idValido } from "../lib/pedidos.ts";

const resumir = (lista) => {
  const total = lista.length;
  const media = total ? Math.round((lista.reduce((s, a) => s + a.nota, 0) / total) * 10) / 10 : 0;
  return {
    media,
    total,
    itens: lista
      .slice(-20)
      .reverse()
      .map(({ nome, nota, texto, em }) => ({ nome, nota, texto, em })),
  };
};

export default async (req) => {
  const avaliacoes = await getStoreSafe("avaliacoes");
  const url = new URL(req.url);

  if (req.method === "GET") {
    const p = produto(url.searchParams.get("produto"));
    if (!p) return erro("Produto inexistente.", 404);
    return json(resumir((await lerJSON(avaliacoes, `p${p.id}`)) || []));
  }

  if (req.method !== "POST") return erro("Método não permitido.", 405);
  if (!(await limitar(`avaliar:${ipHash(req)}`, LIMITES.avaliacoesPorDiaPorIp))) return erro("Limite de hoje atingido.", 429);

  const b = await lerJson(req);
  const p = produto(b?.produto);
  const nota = Number(b?.nota);
  const texto = limpar(b?.texto, 600);
  const pedidoId = String(b?.pedido ?? "").trim().toUpperCase();
  if (!p || !Number.isInteger(nota) || nota < 1 || nota > 5) return erro("Avaliação inválida.");

  const pedido = idValido(pedidoId) ? await buscarPedido(pedidoId) : null;
  if (!pedido || !emailConfere(pedido, b?.email)) return erro("Não encontramos esse pedido. Confira o número e o e-mail da compra.", 404);
  if (pedido.status !== "entregue") return erro("Você poderá avaliar assim que o pedido for entregue.", 403);
  if (!pedido.itens.some((i) => i.id === p.id)) return erro("Essa camisa não está nesse pedido.", 403);

  const lista = (await lerJSON(avaliacoes, `p${p.id}`)) || [];
  if (lista.some((a) => a.pedido === pedidoId)) return erro("Você já avaliou esta camisa neste pedido.", 409);

  lista.push({ pedido: pedidoId, nome: pedido.cliente.nome.split(" ")[0], nota, texto, em: new Date().toISOString() });
  await avaliacoes.setJSON(`p${p.id}`, lista);
  return json({ ok: true }, 201);
};

export const config = { path: "/api/avaliacoes" };
