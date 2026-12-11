// GET /api/status — diz ao site quais recursos já estão configurados (sem revelar nenhuma chave).
// Assim a loja funciona em cada etapa da configuração: o que ainda não está pronto fica escondido.
import { json } from "../lib/http.ts";
import { claudeConfigurado } from "../lib/claude.ts";
import { freteConfigurado } from "../lib/shipping.ts";
import { dbDisponivel } from "../lib/db.ts";
import { oauthStatus } from "./oauth.ts";

export default async (_req?: Request) =>
  json({
    pagamento: Boolean(process.env.MP_ACCESS_TOKEN),
    frete: freteConfigurado(),
    assistente: claudeConfigurado(),
    banco: dbDisponivel(),
    oauth: oauthStatus(),
  });

export const config = { path: "/api/status" };
