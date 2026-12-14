// /api/admin — painel completo da Fase 4 (Dashboard de Margem, Pedidos & Remessas, Estoque/Preços e Fornecedores).
// Protegido pela variável ADMIN_TOKEN (senha mínima de 12 caracteres).
import { contagem, erro, iguais, ipHash, json, lerJson, limitar, limpar } from "../lib/http.ts";
import { LIMITES, STATUS_PEDIDO } from "../lib/config.ts";
import { idValido } from "../lib/pedidos.ts";
import { atualizarPedidoAdmin, listarPedidosAdmin } from "../lib/fulfillment.ts";
import {
  ajustarEstoqueVariante,
  atualizarProdutoAdmin,
  calcularDashboard,
  excluirCupomAdmin,
  listarCatalogoAdmin,
  listarCuponsAdmin,
  listarFornecedoresAdmin,
  salvarCupomAdmin,
  salvarFornecedorAdmin,
} from "../lib/admin-ops.ts";
import { enviarEmail } from "../lib/mail.ts";

export default async (req: Request) => {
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
    const url = new URL(req.url);
    const tab = url.searchParams.get("tab");
    const pedidos = await listarPedidosAdmin();
    if (tab === "full") {
      const [metricas, produtos, fornecedores, cupons] = await Promise.all([
        calcularDashboard(pedidos),
        listarCatalogoAdmin(),
        listarFornecedoresAdmin(),
        listarCuponsAdmin(),
      ]);
      return json({ pedidos, metricas, produtos, fornecedores, cupons });
    }
    return json({ pedidos });
  }

  if (req.method !== "POST") return erro("Método não permitido.", 405);
  const b = await lerJson(req);
  if (!b) return erro("Requisição inválida.");

  const acao = String(b.acao || "pedido");

  if (acao === "produto") {
    const productId = Number(b.productId);
    if (!Number.isInteger(productId) || productId <= 0) return erro("Produto inválido.");
    const atualizado = await atualizarProdutoAdmin({
      productId,
      precoCents: b.precoCents !== undefined ? Number(b.precoCents) : undefined,
      descontoPct: b.descontoPct !== undefined ? Number(b.descontoPct) : undefined,
      origem: b.origem,
      ativo: b.ativo,
    });
    return json({ ok: true, produto: atualizado });
  }

  if (acao === "estoque") {
    const variantId = String(b.variantId || "").trim();
    if (!variantId) return erro("Variante inválida.");
    const r = await ajustarEstoqueVariante({
      variantId,
      quantidade: b.quantidade !== undefined ? Number(b.quantidade) : undefined,
      custoCents: b.custoCents !== undefined ? Number(b.custoCents) : undefined,
      motivo: b.motivo ? String(b.motivo) : undefined,
    });
    if (!r) return erro("Variante não encontrada.", 404);
    return json({ ok: true });
  }

  if (acao === "fornecedor") {
    const nome = String(b.nome || "").trim();
    if (nome.length < 2) return erro("Informe o nome do fornecedor.");
    const fornecedor = await salvarFornecedorAdmin({
      id: b.id ? String(b.id) : undefined,
      nome,
      cnpj: b.cnpj ? String(b.cnpj) : undefined,
      modelo: b.modelo ? String(b.modelo) : undefined,
      prazoDias: b.prazoDias !== undefined ? Number(b.prazoDias) : undefined,
      ativo: b.ativo,
    });
    return json({ ok: true, fornecedor });
  }

  if (acao === "cupom") {
    if (b.excluir && b.id) {
      await excluirCupomAdmin(String(b.id));
      return json({ ok: true });
    }
    try {
      const cupom = await salvarCupomAdmin({
        id: b.id ? String(b.id) : undefined,
        codigo: b.codigo !== undefined ? String(b.codigo) : undefined,
        tipo: b.tipo ? String(b.tipo) : undefined,
        valor: b.valor !== undefined ? Number(b.valor) : undefined,
        minimoCents: b.minimoCents !== undefined ? Number(b.minimoCents) : undefined,
        validoAte: b.validoAte ? String(b.validoAte) : undefined,
        ativo: b.ativo,
      });
      return json({ ok: true, cupom });
    } catch (e: any) {
      return erro(e?.message || "Erro ao salvar cupom.");
    }
  }

  // Ação padrão: atualizar pedido / remessa
  const id = String(b.id ?? "").toUpperCase();
  if (!idValido(id)) return erro("Pedido inválido.");
  if (b.status !== undefined && !STATUS_PEDIDO.includes(b.status)) return erro("Status inválido.");

  const res = await atualizarPedidoAdmin({
    id,
    status: b.status,
    rastreio: b.rastreio !== undefined ? (limpar(b.rastreio, 40).toUpperCase() || null) : undefined,
    shipmentId: b.shipmentId ? String(b.shipmentId) : undefined,
    shipmentStatus: b.shipmentStatus ? String(b.shipmentStatus) : undefined,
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
