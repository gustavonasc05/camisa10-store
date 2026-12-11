// Roteador de funções serverless da Vercel (Web Standard Request/Response).
// Mapeia /api/<fn> para server/functions/<fn>.mjs.
import admin from "../server/functions/admin.ts";
import auth from "../server/functions/auth.ts";
import avaliacoes from "../server/functions/avaliacoes.ts";
import busca from "../server/functions/busca.ts";
import chat from "../server/functions/chat.ts";
import cotacao from "../server/functions/cotacao.ts";
import mpWebhook from "../server/functions/mp-webhook.ts";
import oauth from "../server/functions/oauth.ts";
import pedido from "../server/functions/pedido.ts";
import produtos from "../server/functions/produtos.ts";
import rastreio from "../server/functions/rastreio.ts";
import seo from "../server/functions/seo.ts";
import status from "../server/functions/status.ts";

const ROTAS = {
  admin,
  auth,
  avaliacoes,
  busca,
  chat,
  cotacao,
  "mp-webhook": mpWebhook,
  oauth,
  pedido,
  produtos,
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
