// Módulo de Fulfillment Híbrido, Pedidos Relacionais e Controle de Estoque (PostgreSQL via Prisma).
// Quando DATABASE_URL não está ativo (ex.: testes unitários com C10_MEMORY_STORE=1), mantém compatibilidade via store.ts.
import { dbDisponivel, getPrisma } from "./db.ts";
import { getStoreSafe, lerJSON } from "./store.ts";
import { aplicarPagamento, registrar } from "./pedidos.ts";
import { produto as produtoCatalogo } from "./catalog.ts";

const STATUS_PARA_DB: Record<string, any> = {
  aguardando_pagamento: "AGUARDANDO_PAGAMENTO",
  pago: "PAGO",
  em_separacao: "EM_SEPARACAO",
  enviado: "ENVIADO",
  entregue: "ENTREGUE",
  cancelado: "CANCELADO",
};

const DB_PARA_STATUS: Record<string, string> = Object.fromEntries(
  Object.entries(STATUS_PARA_DB).map(([k, v]) => [v, k])
);

const PG_STATUS_PARA_DB = (s: string) => {
  if (s === "approved") return "APPROVED";
  if (s === "refunded") return "REFUNDED";
  if (s === "rejected" || s === "cancelled" || s === "charged_back") return "REJECTED";
  return "PENDING";
};

const SHIPMENT_STATUS_PARA_DB: Record<string, any> = {
  pendente: "PENDING",
  etiqueta_gerada: "LABEL_CREATED",
  enviado_fornecedor: "SENT_TO_SUPPLIER",
  enviado: "SHIPPED",
  entregue: "DELIVERED",
};

const DB_PARA_SHIPMENT_STATUS: Record<string, string> = Object.fromEntries(
  Object.entries(SHIPMENT_STATUS_PARA_DB).map(([k, v]) => [v, k])
);

// Planeja a separação híbrida de remessas (estoque próprio vs fornecedores) a partir dos itens do pedido.
export function planejarRemessas(
  itens: Array<{ id: number; nome: string; tam: string; q: number; origem?: string; supplierId?: string | null; supplierNome?: string | null; supplierPrazo?: number | null }>,
  frete: { nome: string; prazo: number | null; preco: number }
) {
  const proprios = itens.filter((i) => i.origem !== "fornecedor");
  const fornecedores = itens.filter((i) => i.origem === "fornecedor");
  const remessas: Array<{
    origem: "OWN_STOCK" | "SUPPLIER";
    supplierId: string | null;
    transportadora: string;
    prazoDias: number | null;
    precoCents: number;
    itensCount: number;
  }> = [];

  if (proprios.length) {
    remessas.push({
      origem: "OWN_STOCK",
      supplierId: null,
      transportadora: frete.nome,
      prazoDias: frete.prazo ?? null,
      precoCents: frete.preco || 0,
      itensCount: proprios.reduce((s, i) => s + i.q, 0),
    });
  }

  const porFornecedor = new Map<string, typeof fornecedores>();
  for (const item of fornecedores) {
    const key = item.supplierId || "fornecedor-padrao";
    const arr = porFornecedor.get(key) || [];
    arr.push(item);
    porFornecedor.set(key, arr);
  }

  for (const [, grupo] of porFornecedor) {
    const ref = grupo[0];
    remessas.push({
      origem: "SUPPLIER",
      supplierId: ref.supplierId || null,
      transportadora: ref.supplierNome ? `Fornecedor (${ref.supplierNome})` : "Fornecedor homologado",
      prazoDias: ref.supplierPrazo ?? (frete.prazo ? frete.prazo + 2 : 7),
      precoCents: proprios.length ? 0 : frete.preco || 0,
      itensCount: grupo.reduce((s, i) => s + i.q, 0),
    });
  }

  return remessas;
}

function mapearPedidoDoBanco(o: any) {
  const endereco = (o.enderecoJson || {}) as Record<string, any>;
  const historico = Array.isArray(o.historicoJson) ? o.historicoJson : [];
  return {
    id: o.id,
    userId: o.userId || null,
    criadoEm: o.createdAt instanceof Date ? o.createdAt.toISOString() : String(o.createdAt),
    status: DB_PARA_STATUS[o.status] || "aguardando_pagamento",
    itens: (o.items || []).map((it: any) => ({
      id: it.productId,
      variantId: it.variantId || null,
      nome: it.nome,
      modelo: it.modelo,
      tam: it.tamanho,
      q: it.quantidade,
      unit: it.unitCents,
      origem: it.origem === "SUPPLIER" ? "fornecedor" : "estoque_proprio",
    })),
    cupom: o.cupomCodigo || null,
    subtotal: o.subtotalCents,
    desconto: o.descontoCents,
    frete: {
      id: "banco",
      nome: o.shipments?.[0]?.transportadora || "Frete",
      preco: o.freteCents,
      prazo: o.shipments?.[0]?.prazoDias ?? null,
    },
    total: o.totalCents,
    cliente: { nome: o.clienteNome, email: o.clienteEmail, telefone: o.clienteTel },
    endereco,
    rastreio: o.rastreio || null,
    preferenciaId: o.preferenciaId || null,
    historico,
    pagamentos: (o.payments || []).map((p: any) => ({
      id: p.externalId || p.id,
      status: p.status.toLowerCase(),
      metodo: p.method || null,
      valor: p.amountCents / 100,
      em: p.updatedAt instanceof Date ? p.updatedAt.toISOString() : String(p.updatedAt),
    })),
    remessas: (o.shipments || []).map((s: any) => ({
      id: s.id,
      origem: s.origem === "SUPPLIER" ? "fornecedor" : "estoque_proprio",
      fornecedor: s.supplier?.nome || null,
      transportadora: s.transportadora,
      prazoDias: s.prazoDias ?? null,
      rastreio: s.rastreio || null,
      status: DB_PARA_SHIPMENT_STATUS[s.status] || "pendente",
    })),
  };
}

// Cria pedido + reserva estoque próprio + gera remessas híbridas em transação atômica.
export async function criarPedidoComReserva({
  id,
  userId,
  cot,
  cliente,
  endereco,
}: {
  id: string;
  userId?: string | null;
  cot: any;
  cliente: { nome: string; email: string; telefone: string };
  endereco: Record<string, any>;
}): Promise<{ ok: true; pedido: any } | { ok: false; erro: string; status: number }> {
  const itensEnriquecidos = cot.itens.map((l: any) => {
    const p = produtoCatalogo(l.id) as any;
    return { ...l, origem: p?.origem || "estoque_proprio" };
  });

  if (!dbDisponivel()) {
    const remessas = planejarRemessas(itensEnriquecidos, cot.freteSel);
    const pedido: any = {
      id,
      userId: userId || null,
      criadoEm: new Date().toISOString(),
      status: "aguardando_pagamento",
      itens: itensEnriquecidos,
      cupom: cot.cupom?.codigo || null,
      subtotal: cot.subtotal,
      desconto: cot.desconto,
      frete: { id: cot.freteSel.id, nome: cot.freteSel.nome, preco: cot.freteSel.preco, prazo: cot.freteSel.prazo },
      total: cot.total,
      cliente,
      endereco,
      rastreio: null,
      historico: [],
      remessas: remessas.map((r, idx) => ({
        id: `${id}-S${idx + 1}`,
        origem: r.origem === "SUPPLIER" ? "fornecedor" : "estoque_proprio",
        transportadora: r.transportadora,
        prazoDias: r.prazoDias,
        rastreio: null,
        status: "pendente",
      })),
    };
    registrar(pedido, "aguardando_pagamento", "Pedido criado");
    const store = await getStoreSafe("pedidos");
    await store.setJSON(id, pedido);
    return { ok: true, pedido };
  }

  const prisma = getPrisma();
  try {
    const criado = await prisma.$transaction(async (tx) => {
      const itensResolvidos: Array<any> = [];
      for (const l of itensEnriquecidos) {
        const variant = await tx.productVariant.findUnique({
          where: { productId_tamanho: { productId: l.id, tamanho: String(l.tam) } },
          include: {
            inventory: true,
            supplierProducts: { where: { disponivel: true }, include: { supplier: true }, take: 1 },
          },
        });

        if (variant) {
          if (variant.origem === "OWN_STOCK") {
            const inv = variant.inventory;
            const disponivel = inv ? inv.quantidade - inv.reservado : 0;
            if (!inv || disponivel < l.q) {
              throw new Error(`SEM_ESTOQUE:Estoque insuficiente para ${l.nome} (tam. ${l.tam}).`);
            }
            await tx.inventory.update({
              where: { id: inv.id },
              data: { reservado: { increment: l.q } },
            });
            await tx.stockMovement.create({
              data: { variantId: variant.id, tipo: "RESERVE", delta: -l.q, motivo: "Reserva no checkout", orderId: id },
            });
          } else if (!variant.supplierProducts.length) {
            throw new Error(`SEM_ESTOQUE:${l.nome} (tam. ${l.tam}) indisponível no fornecedor no momento.`);
          }
          const sup = variant.supplierProducts[0]?.supplier;
          itensResolvidos.push({
            ...l,
            variantId: variant.id,
            origem: variant.origem === "SUPPLIER" ? "fornecedor" : "estoque_proprio",
            supplierId: sup?.id || null,
            supplierNome: sup?.nome || null,
            supplierPrazo: sup?.prazoDias ?? null,
          });
        } else {
          itensResolvidos.push({ ...l, variantId: null });
        }
      }

      const remessas = planejarRemessas(itensResolvidos, cot.freteSel);
      const historico = [{ em: new Date().toISOString(), status: "aguardando_pagamento", nota: "Pedido criado" }];

      return tx.order.create({
        data: {
          id,
          userId: userId || null,
          status: "AGUARDANDO_PAGAMENTO",
          subtotalCents: cot.subtotal,
          descontoCents: cot.desconto,
          freteCents: cot.freteSel.preco,
          totalCents: cot.total,
          cupomCodigo: cot.cupom?.codigo || null,
          clienteNome: cliente.nome,
          clienteEmail: cliente.email,
          clienteTel: cliente.telefone,
          enderecoJson: endereco,
          historicoJson: historico,
          items: {
            create: itensResolvidos.map((it) => ({
              productId: it.id,
              variantId: it.variantId || null,
              nome: it.nome,
              modelo: it.modelo,
              tamanho: String(it.tam),
              quantidade: it.q,
              unitCents: it.unit,
              origem: it.origem === "fornecedor" ? "SUPPLIER" : "OWN_STOCK",
            })),
          },
          shipments: {
            create: remessas.map((r) => ({
              origem: r.origem,
              supplierId: r.supplierId,
              transportadora: r.transportadora,
              prazoDias: r.prazoDias,
              precoCents: r.precoCents,
              status: "PENDING",
            })),
          },
        },
        include: { items: true, shipments: { include: { supplier: true } }, payments: true },
      });
    });

    return { ok: true, pedido: mapearPedidoDoBanco(criado) };
  } catch (e: any) {
    const msg = String(e?.message || "");
    if (msg.startsWith("SEM_ESTOQUE:")) {
      return { ok: false, erro: msg.replace("SEM_ESTOQUE:", ""), status: 409 };
    }
    throw e;
  }
}

export async function salvarPreferenciaPedido(id: string, preferenciaId: string) {
  if (!dbDisponivel()) {
    const store = await getStoreSafe("pedidos");
    const p = await lerJSON(store, id);
    if (p) {
      p.preferenciaId = preferenciaId;
      await store.setJSON(id, p);
    }
    return;
  }
  await getPrisma().order.update({ where: { id }, data: { preferenciaId } });
}

export async function cancelarEReleaseReserva(id: string) {
  if (!dbDisponivel()) {
    await (await getStoreSafe("pedidos")).delete(id).catch(() => {});
    return;
  }
  const prisma = getPrisma();
  await prisma.$transaction(async (tx) => {
    const items = await tx.orderItem.findMany({ where: { orderId: id } });
    for (const it of items) {
      if (it.variantId && it.origem === "OWN_STOCK") {
        await tx.inventory.updateMany({
          where: { variantId: it.variantId, reservado: { gte: it.quantidade } },
          data: { reservado: { decrement: it.quantidade } },
        });
        await tx.stockMovement.create({
          data: { variantId: it.variantId, tipo: "RELEASE", delta: it.quantidade, motivo: "Falha ao criar preferência MP", orderId: id },
        });
      }
    }
    await tx.order.delete({ where: { id } }).catch(() => {});
  });
}

export async function buscarPedido(id: string) {
  if (!dbDisponivel()) {
    return lerJSON(await getStoreSafe("pedidos"), id);
  }
  const o = await getPrisma().order.findUnique({
    where: { id },
    include: { items: true, shipments: { include: { supplier: true } }, payments: true },
  });
  return o ? mapearPedidoDoBanco(o) : null;
}

export async function listarPedidosAdmin() {
  if (!dbDisponivel()) {
    const store = await getStoreSafe("pedidos");
    const { blobs } = await store.list();
    const pedidos = (await Promise.all(blobs.slice(0, 400).map((b) => lerJSON(store, b.key)))).filter(Boolean);
    pedidos.sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm)));
    return pedidos;
  }
  const rows = await getPrisma().order.findMany({
    orderBy: { createdAt: "desc" },
    take: 400,
    include: { items: true, shipments: { include: { supplier: true } }, payments: true },
  });
  return rows.map(mapearPedidoDoBanco);
}

export async function processarPagamentoPedido(ref: string, pg: any): Promise<{ pedido: any; virouPago: boolean } | null> {
  if (!dbDisponivel()) {
    const store = await getStoreSafe("pedidos");
    const pedido = await lerJSON(store, ref);
    if (!pedido) return null;
    const virouPago = aplicarPagamento(pedido, pg);
    await store.setJSON(ref, pedido);
    return { pedido, virouPago };
  }

  const prisma = getPrisma();
  return prisma.$transaction(async (tx) => {
    const o = await tx.order.findUnique({
      where: { id: ref },
      include: { items: true, shipments: { include: { supplier: true } }, payments: true },
    });
    if (!o) return null;

    const extId = String(pg.id);
    const amountCents = Math.round(Number(pg.transaction_amount || 0) * 100);
    await tx.payment.upsert({
      where: { externalId: extId },
      update: {
        status: PG_STATUS_PARA_DB(pg.status),
        method: pg.payment_method_id || null,
        amountCents,
        rawPayload: pg,
      },
      create: {
        orderId: ref,
        gateway: "mercadopago",
        externalId: extId,
        method: pg.payment_method_id || null,
        status: PG_STATUS_PARA_DB(pg.status),
        amountCents,
        rawPayload: pg,
      },
    });

    const hist = Array.isArray(o.historicoJson) ? [...(o.historicoJson as any[])] : [];
    const valorOk = amountCents >= o.totalCents - 1;
    let novoStatus = o.status;
    let virouPago = false;

    if (pg.status === "approved" && valorOk && o.status === "AGUARDANDO_PAGAMENTO") {
      novoStatus = "PAGO";
      virouPago = true;
      hist.push({ em: new Date().toISOString(), status: "pago", nota: "Pagamento aprovado" });

      // Baixa definitiva de estoque próprio + envio de remessas de fornecedor para despacho
      for (const it of o.items) {
        if (it.variantId && it.origem === "OWN_STOCK") {
          const inv = await tx.inventory.findUnique({ where: { variantId: it.variantId } });
          if (inv) {
            await tx.inventory.update({
              where: { id: inv.id },
              data: {
                quantidade: Math.max(0, inv.quantidade - it.quantidade),
                reservado: Math.max(0, inv.reservado - it.quantidade),
              },
            });
            await tx.stockMovement.create({
              data: { variantId: it.variantId, tipo: "OUT", delta: -it.quantidade, motivo: "Baixa por pagamento aprovado", orderId: ref },
            });
          }
        }
      }
      await tx.shipment.updateMany({
        where: { orderId: ref, origem: "SUPPLIER", status: "PENDING" },
        data: { status: "SENT_TO_SUPPLIER" },
      });
    } else if (["refunded", "charged_back"].includes(pg.status) && o.status === "PAGO") {
      novoStatus = "CANCELADO";
      hist.push({ em: new Date().toISOString(), status: "cancelado", nota: `Pagamento ${pg.status}` });
      for (const it of o.items) {
        if (it.variantId && it.origem === "OWN_STOCK") {
          await tx.inventory.updateMany({
            where: { variantId: it.variantId },
            data: { quantidade: { increment: it.quantidade } },
          });
          await tx.stockMovement.create({
            data: { variantId: it.variantId, tipo: "IN", delta: it.quantidade, motivo: `Estorno (${pg.status})`, orderId: ref },
          });
        }
      }
    }

    const updated = await tx.order.update({
      where: { id: ref },
      data: { status: novoStatus, historicoJson: hist },
      include: { items: true, shipments: { include: { supplier: true } }, payments: true },
    });
    return { pedido: mapearPedidoDoBanco(updated), virouPago };
  });
}

export async function atualizarPedidoAdmin({
  id,
  status,
  rastreio,
  shipmentId,
  shipmentStatus,
}: {
  id: string;
  status?: string;
  rastreio?: string | null;
  shipmentId?: string;
  shipmentStatus?: string;
}) {
  if (!dbDisponivel()) {
    const store = await getStoreSafe("pedidos");
    const pedido = await lerJSON(store, id);
    if (!pedido) return null;
    let aviso: string | null = null;
    if (shipmentId && Array.isArray(pedido.remessas)) {
      const rem = pedido.remessas.find((r: any) => r.id === shipmentId);
      if (rem) {
        if (rastreio !== undefined) rem.rastreio = rastreio;
        if (shipmentStatus) rem.status = shipmentStatus;
      }
    }
    if (rastreio !== undefined) pedido.rastreio = rastreio;
    if (status && status !== pedido.status) {
      pedido.status = status;
      registrar(pedido, status, "Atualizado pelo painel");
      if (status === "enviado") aviso = "enviado";
    }
    await store.setJSON(id, pedido);
    return { pedido, aviso };
  }

  const prisma = getPrisma();
  const atual = await prisma.order.findUnique({ where: { id } });
  if (!atual) return null;

  let aviso: string | null = null;
  const hist = Array.isArray(atual.historicoJson) ? [...(atual.historicoJson as any[])] : [];
  const data: Record<string, any> = {};

  if (rastreio !== undefined) {
    data.rastreio = rastreio;
    if (shipmentId) {
      await prisma.shipment.updateMany({
        where: { id: shipmentId, orderId: id },
        data: {
          rastreio,
          ...(shipmentStatus && SHIPMENT_STATUS_PARA_DB[shipmentStatus] ? { status: SHIPMENT_STATUS_PARA_DB[shipmentStatus] } : {}),
        },
      });
    } else if (rastreio) {
      await prisma.shipment.updateMany({ where: { orderId: id, rastreio: null }, data: { rastreio } });
    }
  } else if (shipmentId && shipmentStatus && SHIPMENT_STATUS_PARA_DB[shipmentStatus]) {
    await prisma.shipment.updateMany({
      where: { id: shipmentId, orderId: id },
      data: { status: SHIPMENT_STATUS_PARA_DB[shipmentStatus] },
    });
  }

  if (status && STATUS_PARA_DB[status] && STATUS_PARA_DB[status] !== atual.status) {
    data.status = STATUS_PARA_DB[status];
    hist.push({ em: new Date().toISOString(), status, nota: "Atualizado pelo painel" });
    data.historicoJson = hist;
    if (status === "enviado") {
      aviso = "enviado";
      await prisma.shipment.updateMany({ where: { orderId: id, status: { in: ["PENDING", "LABEL_CREATED", "SENT_TO_SUPPLIER"] } }, data: { status: "SHIPPED" } });
    } else if (status === "entregue") {
      await prisma.shipment.updateMany({ where: { orderId: id }, data: { status: "DELIVERED" } });
    }
  }

  const updated = await prisma.order.update({
    where: { id },
    data,
    include: { items: true, shipments: { include: { supplier: true } }, payments: true },
  });
  return { pedido: mapearPedidoDoBanco(updated), aviso };
}
