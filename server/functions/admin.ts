// /api/admin — painel simples do dono. Protegido pela variável ADMIN_TOKEN (senha).
//   GET            → lista os pedidos
//   POST {id, status?, rastreio?} → atualiza status/código de rastreio (avisa o cliente por e-mail)
import { contagem, erro, iguais, ipHash, json, lerJson, limitar, limpar } from "../lib/http.ts";
import { LIMITES, STATUS_PEDIDO } from "../lib/config.ts";
import { idValido } from "../lib/pedidos.ts";
import { atualizarPedidoAdmin, listarPedidosAdmin } from "../lib/fulfillment.ts";
import { enviarEmail } from "../lib/mail.ts";

export default async (req) => {
  const senha = process.env.ADMIN_TOKEN;
  if (!senha || senha.length < 12) return erro("Defina ADMIN_TOKEN (mínimo 12 caracteres) nas variáveis de ambiente.", 503);

  const chave = `admin:${ipHash(req)}`;
  if ((await contagem(chave)) >= LIMITES.adminTentativasPorDiaPorIp) return erro("Muitas tentativas. Volte amanhã.", 429);
  const enviada = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!iguais(enviada, senha)) {
    await limitar(chave, LIMITES.adminTentativasPorDiaPorIp);
    return erro("Senha incorreta.", 401);
  }

  if (req.method === "GET") {
    return json({ pedidos: await listarPedidosAdmin() });
  }

  if (req.method !== "POST") return erro("Método não permitido.", 405);
  const b = await lerJson(req);
  const id = String(b?.id ?? "").toUpperCase();
  if (!idValido(id)) return erro("Pedido inválido.");
  if (b?.status !== undefined && !STATUS_PEDIDO.includes(b.status)) return erro("Status inválido.");

  const res = await atualizarPedidoAdmin({
    id,
    status: b?.status,
    rastreio: b?.rastreio !== undefined ? (limpar(b.rastreio, 40).toUpperCase() || null) : undefined,
    shipmentId: b?.shipmentId ? String(b.shipmentId) : undefined,
    shipmentStatus: b?.shipmentStatus ? String(b.shipmentStatus) : undefined,
  });
  if (!res) return erro("Pedido não encontrado.", 404);
  const { pedido, aviso } = res;

  if (aviso === "enviado") {
    await enviarEmail({
      para: pedido.cliente.email,
      assunto: `Seu pedido ${pedido.id} foi enviado`,
      texto: `Olá, ${pedido.cliente.nome.split(" ")[0]}! Seu pedido ${pedido.id} foi enviado.${pedido.rastreio ? `\nCódigo de rastreio: ${pedido.rastreio}` : ""}\n\nAcompanhe pela página "Rastrear pedido" do site.`,
    });
  }
  return json({ ok: true, pedido });
};

export const config = { path: "/api/admin" };
