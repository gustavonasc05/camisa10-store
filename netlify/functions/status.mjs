// GET /api/status — diz ao site quais recursos já estão configurados (sem revelar nenhuma chave).
// Assim a loja funciona em cada etapa da configuração: o que ainda não está pronto fica escondido.
import { json } from "../lib/http.js";
import { claudeConfigurado } from "../lib/claude.js";
import { freteConfigurado } from "../lib/shipping.js";

export default async () =>
  json({
    pagamento: Boolean(process.env.MP_ACCESS_TOKEN),
    frete: freteConfigurado(),
    assistente: claudeConfigurado(),
  });

export const config = { path: "/api/status" };
