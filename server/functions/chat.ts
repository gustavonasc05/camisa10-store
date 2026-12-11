// POST /api/chat — assistente de atendimento (Claude API). A chave nunca vai ao navegador.
import { erro, ipHash, json, lerJson, limitar } from "../lib/http.ts";
import { CLAUDE, LIMITES } from "../lib/config.ts";
import { produto } from "../lib/catalog.ts";
import { claudeConfigurado, perguntarClaude } from "../lib/claude.ts";
import { SYSTEM_CHAT } from "../lib/prompts.ts";

// Mantém só as últimas mensagens, com limite de tamanho, começando pelo cliente e alternando papéis.
export function prepararMensagens(entrada) {
  if (!Array.isArray(entrada)) return [];
  const saida: Array<{ role: string; content: string }> = [];
  for (const m of entrada.slice(-12)) {
    const role = m?.role === "assistant" ? "assistant" : m?.role === "user" ? "user" : null;
    const texto = String(m?.content ?? "").replace(/\u0000/g, "").trim().slice(0, role === "user" ? 600 : 1500);
    if (!role || !texto) continue;
    const ultima = saida[saida.length - 1];
    if (ultima && ultima.role === role) ultima.content += `\n${texto}`;
    else saida.push({ role, content: texto });
  }
  while (saida.length && saida[0].role !== "user") saida.shift();
  if (saida.length && saida[saida.length - 1].role !== "user") saida.pop();
  return saida;
}

// Remove códigos {{p:ID}} que não existam no catálogo.
export const limparResposta = (t) =>
  t.replace(/\{\{p:(\d+)\}\}/g, (m, id) => (produto(id) ? `{{p:${Number(id)}}}` : ""));

export default async (req) => {
  if (req.method !== "POST") return erro("Método não permitido.", 405);
  if (!claudeConfigurado()) return erro("Assistente indisponível no momento.", 503);

  const b = await lerJson(req);
  const mensagens = prepararMensagens(b?.mensagens);
  if (!mensagens.length) return erro("Mensagem vazia.");

  if (!(await limitar(`chat:${ipHash(req)}`, LIMITES.chatPorDiaPorIp)))
    return erro("Você atingiu o limite de mensagens de hoje. Continue pelo WhatsApp.", 429);
  if (!(await limitar("chat:total", LIMITES.chatPorDiaTotal)))
    return erro("O assistente está muito requisitado agora. Fale com a gente pelo WhatsApp.", 429);

  try {
    const texto = await perguntarClaude({ system: SYSTEM_CHAT, messages: mensagens, maxTokens: CLAUDE.maxTokensChat });
    return json({ resposta: limparResposta(texto) || "Desculpe, não consegui responder agora. Fale com a gente pelo WhatsApp." });
  } catch (e) {
    console.error("Chat falhou:", e?.message);
    return erro("O assistente não respondeu. Tente de novo ou fale pelo WhatsApp.", 502);
  }
};

export const config = { path: "/api/chat" };
