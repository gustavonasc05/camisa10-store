// Roteador de funções serverless da Vercel (Web Standard Request/Response).
// Mapeia /api/<fn> para server/functions/<fn>.mjs.
import admin from "../server/functions/admin.mjs";
import avaliacoes from "../server/functions/avaliacoes.mjs";
import busca from "../server/functions/busca.mjs";
import chat from "../server/functions/chat.mjs";
import cotacao from "../server/functions/cotacao.mjs";
import mpWebhook from "../server/functions/mp-webhook.mjs";
import pedido from "../server/functions/pedido.mjs";
import rastreio from "../server/functions/rastreio.mjs";
import seo from "../server/functions/seo.mjs";
import status from "../server/functions/status.mjs";

const ROTAS = {
  admin,
  avaliacoes,
  busca,
  chat,
  cotacao,
  "mp-webhook": mpWebhook,
  pedido,
  rastreio,
  seo,
  status,
};

async function handle(request) {
  const url = new URL(request.url);
  const fn = url.pathname.replace(/^\/api\//, "").split("/")[0];
  const handler = ROTAS[fn];
  if (!handler) {
    return new Response(JSON.stringify({ erro: "Rota não encontrada." }), {
      status: 404,
      headers: { "content-type": "application/json; charset=utf-8" },
    });
  }
  return handler(request);
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
