// POST /api/cotacao — total do carrinho, cupom e opções de frete (valores oficiais do servidor).
import { erro, ipHash, json, lerJson, limitar } from "../lib/http.js";
import { LIMITES } from "../lib/config.js";
import { calcularCotacao } from "../lib/quote.js";

export default async (req) => {
  if (req.method !== "POST") return erro("Método não permitido.", 405);
  if (!(await limitar(`cotacao:${ipHash(req)}`, LIMITES.cotacoesPorDiaPorIp)))
    return erro("Muitas consultas hoje. Fale com a gente no WhatsApp.", 429);
  const b = await lerJson(req);
  if (!b) return erro("Requisição inválida.");
  const cot = await calcularCotacao({ itens: b.itens, cupom: b.cupom, cep: b.cep, freteId: b.frete });
  if (cot.erro) return erro(cot.erro);
  return json(cot);
};

export const config = { path: "/api/cotacao" };
