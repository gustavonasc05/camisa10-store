// Chamada simples à Claude API (Messages API). A chave fica só no servidor.
import { CLAUDE } from "./config.ts";

export const claudeConfigurado = () => Boolean(process.env.ANTHROPIC_API_KEY);

export async function perguntarClaude({ system, messages, maxTokens }, fetchImpl = fetch) {
  const chave = process.env.ANTHROPIC_API_KEY;
  if (!chave) throw new Error("ANTHROPIC_API_KEY não configurada");

  const headers = {
    "content-type": "application/json",
    "anthropic-version": CLAUDE.versaoApi,
    authorization: `Bearer ${chave}`,
  };
  // Só necessário se a sua chave for restrita a um workspace específico do Console.
  if (process.env.ANTHROPIC_WORKSPACE_ID) headers["anthropic-workspace-id"] = process.env.ANTHROPIC_WORKSPACE_ID;

  const r = await fetchImpl("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: process.env.CLAUDE_MODEL || CLAUDE.modelo,
      max_tokens: maxTokens,
      system,
      messages,
    }),
    signal: AbortSignal.timeout(CLAUDE.timeoutMs),
  });
  if (!r.ok) throw new Error(`Claude API ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const dado = await r.json();
  return (dado.content || [])
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}
