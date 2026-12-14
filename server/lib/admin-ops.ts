// Operações administrativas da Fase 4:
// - Dashboard de vendas e margem de contribuição real (Faturamento, Custo, Taxa MP, Embalagem, Reserva, Lucro)
// - Gestão de produtos, preços e estoque por tamanho (com StockMovement)
// - Gestão de fornecedores (Supplier)
import { catalog } from "./catalog.ts";
import { dbDisponivel, getPrisma } from "./db.ts";
import { listarPedidosAdmin } from "./fulfillment.ts";

const TAXA_MP_PCT = 0.0499; // Taxa média Mercado Pago (Pix/Cartão)
const EMBALAGEM_OWN_CENTS = 300; // R$ 3,00 por item de estoque próprio
const RESERVA_TROCA_CENTS = 500; // R$ 5,00 por item vendido

export interface DashboardResumo {
  totalPedidos: number;
  pedidosPagos: number;
  paraEnviar: number;
  faturamentoBrutoCents: number;
  custoCamisasCents: number;
  taxasGatewayCents: number;
  embalagemCents: number;
  reservaTrocasCents: number;
  margemContribuicaoCents: number;
  margemPct: number;
  ticketMedioCents: number;
  itensProprios: number;
  itensFornecedor: number;
  estoqueBaixo: Array<{ productId: number; nome: string; sku: string; tamanho: string; disponivel: number }>;
  vendasPorDia: Array<{ dia: string; valorCents: number; pedidos: number }>;
}

export async function calcularDashboard(pedidosInput?: any[]): Promise<DashboardResumo> {
  const pedidos = pedidosInput || (await listarPedidosAdmin());
  const pagos = pedidos.filter((p) => ["pago", "em_separacao", "enviado", "entregue"].includes(p.status));
  const paraEnviar = pedidos.filter((p) => ["pago", "em_separacao"].includes(p.status)).length;

  let custosPorVariante = new Map<string, number>();
  const estoqueBaixo: DashboardResumo["estoqueBaixo"] = [];

  if (dbDisponivel()) {
    const prisma = getPrisma();
    const vars = await prisma.productVariant.findMany({
      include: { product: { select: { id: true, nome: true } }, inventory: true },
    });
    for (const v of vars) {
      custosPorVariante.set(`${v.productId}:${v.tamanho}`, v.custoCents);
      if (v.origem === "OWN_STOCK" && v.inventory) {
        const disp = Math.max(0, v.inventory.quantidade - v.inventory.reservado);
        if (disp <= 3) {
          estoqueBaixo.push({ productId: v.productId, nome: v.product.nome, sku: v.sku, tamanho: v.tamanho, disponivel: disp });
        }
      }
    }
  }

  let faturamentoBrutoCents = 0;
  let custoCamisasCents = 0;
  let taxasGatewayCents = 0;
  let embalagemCents = 0;
  let reservaTrocasCents = 0;
  let itensProprios = 0;
  let itensFornecedor = 0;
  const porDia = new Map<string, { valorCents: number; pedidos: number }>();

  for (const p of pagos) {
    const prodBruto = Number(p.subtotal || 0) - Number(p.desconto || 0);
    faturamentoBrutoCents += prodBruto;
    taxasGatewayCents += Math.round(Number(p.total || prodBruto) * TAXA_MP_PCT);

    const dia = String(p.criadoEm || "").slice(0, 10) || "hoje";
    const atualDia = porDia.get(dia) || { valorCents: 0, pedidos: 0 };
    atualDia.valorCents += prodBruto;
    atualDia.pedidos += 1;
    porDia.set(dia, atualDia);

    for (const it of p.itens || []) {
      const q = Number(it.q || 1);
      const custoUnit = custosPorVariante.get(`${it.id}:${it.tam}`) ?? Math.round(Number(it.unit || 0) * 0.44);
      custoCamisasCents += custoUnit * q;
      reservaTrocasCents += RESERVA_TROCA_CENTS * q;
      if (it.origem === "fornecedor") {
        itensFornecedor += q;
      } else {
        itensProprios += q;
        embalagemCents += EMBALAGEM_OWN_CENTS * q;
      }
    }
  }

  const margemContribuicaoCents =
    faturamentoBrutoCents - custoCamisasCents - taxasGatewayCents - embalagemCents - reservaTrocasCents;
  const margemPct = faturamentoBrutoCents > 0 ? Math.round((margemContribuicaoCents / faturamentoBrutoCents) * 1000) / 10 : 0;
  const ticketMedioCents = pagos.length > 0 ? Math.round(faturamentoBrutoCents / pagos.length) : 0;

  const vendasPorDia = [...porDia.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-7)
    .map(([dia, d]) => ({ dia, ...d }));

  return {
    totalPedidos: pedidos.length,
    pedidosPagos: pagos.length,
    paraEnviar,
    faturamentoBrutoCents,
    custoCamisasCents,
    taxasGatewayCents,
    embalagemCents,
    reservaTrocasCents,
    margemContribuicaoCents,
    margemPct,
    ticketMedioCents,
    itensProprios,
    itensFornecedor,
    estoqueBaixo: estoqueBaixo.slice(0, 12),
    vendasPorDia,
  };
}

export async function listarCatalogoAdmin() {
  if (!dbDisponivel()) {
    return catalog.products.map((p: any) => ({
      id: p.id,
      nome: p.n,
      modelo: p.k,
      categoria: p.cat || "Clubes brasileiros",
      precoCents: Math.round(p.p * 100),
      descontoPct: p.d || 0,
      origem: p.origem === "fornecedor" ? "SUPPLIER" : "OWN_STOCK",
      ativo: true,
      variantes: (p.k === "Infantil" ? ["4", "6", "8", "10"] : ["P", "M", "G", "GG"]).map((t) => ({
        id: `${p.id}-${t}`,
        sku: `C10-${String(p.id).padStart(3, "0")}-${t}`,
        tamanho: t,
        custoCents: Math.round(p.p * 44),
        origem: p.origem === "fornecedor" ? "SUPPLIER" : "OWN_STOCK",
        quantidade: p.origem === "fornecedor" ? 0 : 10,
        reservado: 0,
      })),
    }));
  }

  const rows = await getPrisma().product.findMany({
    orderBy: { id: "asc" },
    include: {
      category: true,
      variants: { orderBy: { sku: "asc" }, include: { inventory: true } },
    },
  });
  return rows.map((p) => ({
    id: p.id,
    nome: p.nome,
    modelo: p.modelo,
    categoria: p.category?.nome || "",
    precoCents: p.precoCents,
    descontoPct: p.descontoPct,
    origem: p.origem,
    ativo: p.ativo,
    variantes: p.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      tamanho: v.tamanho,
      custoCents: v.custoCents,
      origem: v.origem,
      quantidade: v.inventory?.quantidade ?? 0,
      reservado: v.inventory?.reservado ?? 0,
    })),
  }));
}

export async function atualizarProdutoAdmin({
  productId,
  precoCents,
  descontoPct,
  origem,
  ativo,
}: {
  productId: number;
  precoCents?: number;
  descontoPct?: number;
  origem?: "OWN_STOCK" | "SUPPLIER";
  ativo?: boolean;
}) {
  if (!dbDisponivel()) return { ok: true };
  const prisma = getPrisma();
  const data: Record<string, any> = {};
  if (typeof precoCents === "number" && Number.isInteger(precoCents) && precoCents >= 100) data.precoCents = precoCents;
  if (typeof descontoPct === "number" && Number.isInteger(descontoPct) && descontoPct >= 0 && descontoPct <= 90) data.descontoPct = descontoPct;
  if (origem === "OWN_STOCK" || origem === "SUPPLIER") data.origem = origem;
  if (typeof ativo === "boolean") data.ativo = ativo;

  const updated = await prisma.product.update({ where: { id: productId }, data });
  if (origem === "OWN_STOCK" || origem === "SUPPLIER") {
    await prisma.productVariant.updateMany({ where: { productId }, data: { origem } });
  }
  return updated;
}

export async function ajustarEstoqueVariante({
  variantId,
  quantidade,
  custoCents,
  motivo = "Ajuste manual no painel",
}: {
  variantId: string;
  quantidade?: number;
  custoCents?: number;
  motivo?: string;
}) {
  if (!dbDisponivel()) return { ok: true };
  const prisma = getPrisma();
  return prisma.$transaction(async (tx) => {
    const v = await tx.productVariant.findUnique({ where: { id: variantId }, include: { inventory: true } });
    if (!v) return null;

    if (typeof custoCents === "number" && Number.isInteger(custoCents) && custoCents >= 0) {
      await tx.productVariant.update({ where: { id: variantId }, data: { custoCents } });
    }

    if (typeof quantidade === "number" && Number.isInteger(quantidade) && quantidade >= 0) {
      const anterior = v.inventory?.quantidade ?? 0;
      const delta = quantidade - anterior;
      await tx.inventory.upsert({
        where: { variantId },
        update: { quantidade },
        create: { variantId, local: "estoque_principal", quantidade },
      });
      if (delta !== 0) {
        await tx.stockMovement.create({
          data: { variantId, tipo: "ADJUSTMENT", delta, motivo: motivo.slice(0, 120) },
        });
      }
    }
    return { ok: true };
  });
}

export async function listarFornecedoresAdmin() {
  if (!dbDisponivel()) {
    return [
      { id: "sup-1", nome: "Dutra Imports", cnpj: "", modelo: "hibrido", prazoDias: 3, ativo: true, totalVariantes: 20 },
      { id: "sup-2", nome: "Guigol Sports", cnpj: "", modelo: "dropshipping", prazoDias: 4, ativo: true, totalVariantes: 20 },
      { id: "sup-3", nome: "FG Atacado", cnpj: "", modelo: "atacado", prazoDias: 3, ativo: true, totalVariantes: 20 },
    ];
  }
  const rows = await getPrisma().supplier.findMany({
    orderBy: { nome: "asc" },
    include: { _count: { select: { products: true } } },
  });
  return rows.map((s) => ({
    id: s.id,
    nome: s.nome,
    cnpj: s.cnpj || "",
    modelo: s.modelo,
    prazoDias: s.prazoDias,
    ativo: s.ativo,
    totalVariantes: s._count.products,
  }));
}

export async function salvarFornecedorAdmin(input: {
  id?: string;
  nome: string;
  cnpj?: string;
  modelo?: string;
  prazoDias?: number;
  ativo?: boolean;
}) {
  if (!dbDisponivel()) return { id: input.id || "sup-local", ...input };
  const prisma = getPrisma();
  const data = {
    nome: input.nome.trim().slice(0, 80),
    cnpj: input.cnpj ? input.cnpj.replace(/\D/g, "").slice(0, 14) : null,
    modelo: ["atacado", "dropshipping", "hibrido"].includes(String(input.modelo)) ? String(input.modelo) : "dropshipping",
    prazoDias: Math.max(1, Math.min(30, Number(input.prazoDias) || 3)),
    ativo: input.ativo !== false,
  };
  if (input.id) {
    return prisma.supplier.update({ where: { id: input.id }, data });
  }
  return prisma.supplier.upsert({ where: { nome: data.nome }, update: data, create: data });
}

export async function listarCuponsAdmin() {
  if (!dbDisponivel()) return [];
  const rows = await getPrisma().coupon.findMany({ orderBy: { createdAt: "desc" } });
  return rows.map((c) => ({
    id: c.id,
    codigo: c.codigo,
    tipo: c.tipo,
    valor: c.valor,
    minimoCents: c.minimoCents,
    validoAte: c.validoAte ? c.validoAte.toISOString().slice(0, 10) : "",
    ativo: c.ativo,
  }));
}

export async function salvarCupomAdmin(input: {
  id?: string;
  codigo?: string;
  tipo?: string;
  valor?: number;
  minimoCents?: number;
  validoAte?: string;
  ativo?: boolean;
}) {
  if (!dbDisponivel()) return { id: input.id || "cupom-local", ...input };
  const prisma = getPrisma();
  if (input.id && input.codigo === undefined && typeof input.ativo === "boolean") {
    return prisma.coupon.update({ where: { id: input.id }, data: { ativo: input.ativo } });
  }
  const codigo = String(input.codigo || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 30);
  if (codigo.length < 3) throw new Error("Código do cupom deve ter ao menos 3 caracteres.");
  const tipo = input.tipo === "frete" ? "frete" : "pct";
  const valor = tipo === "pct" ? Math.max(1, Math.min(90, Math.round(Number(input.valor) || 0))) : 0;
  const minimoCents = Math.max(0, Math.round(Number(input.minimoCents) || 0));
  const validoAte = input.validoAte && /^\d{4}-\d{2}-\d{2}$/.test(input.validoAte) ? new Date(`${input.validoAte}T23:59:59-03:00`) : null;

  return prisma.coupon.upsert({
    where: { codigo },
    update: { tipo, valor, minimoCents, validoAte, ativo: input.ativo !== false },
    create: { codigo, tipo, valor, minimoCents, validoAte, ativo: input.ativo !== false },
  });
}

export async function excluirCupomAdmin(id: string) {
  if (!dbDisponivel()) return;
  await getPrisma().coupon.delete({ where: { id } }).catch(() => {});
}
