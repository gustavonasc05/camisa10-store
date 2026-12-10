// POST /api/busca — busca em linguagem natural ("camisa vermelha para presente até 250").
import { erro, ipHash, json, limpar, lerJson, limitar } from "../lib/http.js";
import { CLAUDE, LIMITES } from "../lib/config.js";
import { produto } from "../lib/catalog.js";
import { claudeConfigurado, perguntarClaude } from "../lib/claude.js";
import { SYSTEM_BUSCA } from "../lib/prompts.js";

export function lerResultado(texto) {
  const ini = texto.indexOf("{");
  const fim = texto.lastIndexOf("}");
  if (ini < 0 || fim <= ini) return null;
  try {
    const o = JSON.parse(texto.slice(ini, fim + 1));
    const ids = [...new Set((Array.isArray(o.ids) ? o.ids : []).map(Number))].filter((id) => produto(id)).slice(0, 12);
    return { ids, resumo: limpar(o.resumo, 200) };
  } catch {
    return null;
  }
}

export default async (req) => {
  if (req.method !== "POST") return erro("Método não permitido.", 405);
  if (!claudeConfigurado()) return erro("Busca inteligente indisponível.", 503);

  const b = await lerJson(req);
  const q = limpar(b?.q, 200);
  if (q.length < 3) return erro("Descreva o que procura.");

  if (!(await limitar(`busca:${ipHash(req)}`, LIMITES.buscaPorDiaPorIp))) return erro("Limite de buscas de hoje atingido.", 429);
  if (!(await limitar("busca:total", LIMITES.buscaPorDiaTotal))) return erro("Busca muito requisitada agora.", 429);

  try {
    const texto = await perguntarClaude({
      system: SYSTEM_BUSCA,
      messages: [{ role: "user", content: `Pedido do cliente: ${q}` }],
      maxTokens: CLAUDE.maxTokensBusca,
    });
    const r = lerResultado(texto);
    if (!r) return erro("Não entendi a busca. Tente de outro jeito.", 502);
    return json(r);
  } catch (e) {
    console.error("Busca falhou:", e?.message);
    return erro("Busca indisponível agora.", 502);
  }
};

export const config = { path: "/api/busca" };
