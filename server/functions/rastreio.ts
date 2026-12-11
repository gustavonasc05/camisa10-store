// GET /api/rastreio?id=C10-...&email=... — situação do pedido para o cliente.
// Exige número do pedido + e-mail da compra; devolve só dados sem endereço/telefone.
import { erro, ipHash, json, limitar } from "../lib/http.ts";
import { getStoreSafe, lerJSON } from "../lib/store.ts";
import { emailConfere, idValido, visaoPublica } from "../lib/pedidos.ts";

export default async (req) => {
  if (req.method !== "GET") return erro("Método não permitido.", 405);
  if (!(await limitar(`rastreio:${ipHash(req)}`, 80))) return erro("Muitas consultas hoje.", 429);
  const u = new URL(req.url);
  const id = String(u.searchParams.get("id") || "").trim().toUpperCase();
  const email = u.searchParams.get("email");
  const naoAchou = () => erro("Não encontramos esse pedido. Confira o número e o e-mail usados na compra.", 404);
  if (!idValido(id)) return naoAchou();
  const pedido = await lerJSON(await getStoreSafe("pedidos"), id);
  if (!pedido || !emailConfere(pedido, email)) return naoAchou();
  return json(visaoPublica(pedido));
};

export const config = { path: "/api/rastreio" };
