import { randomBytes } from "node:crypto";
import { iguais } from "./http.ts";

export const novoId = () => `C10-${randomBytes(6).toString("hex").toUpperCase()}`;
export const idValido = (id) => /^C10-[0-9A-F]{12}$/.test(String(id ?? ""));

const agora = () => new Date().toISOString();

export function registrar(o, status, nota = "") {
  o.historico = o.historico || [];
  o.historico.push({ em: agora(), status, nota });
}

// Aplica ao pedido a informação de um pagamento vindo do Mercado Pago.
// Retorna true quando o pedido acabou de virar "pago".
export function aplicarPagamento(o, pg) {
  const reg = {
    id: String(pg.id),
    status: pg.status,
    detalhe: pg.status_detail || null,
    metodo: pg.payment_method_id || null,
    tipo: pg.payment_type_id || null,
    valor: pg.transaction_amount,
    em: agora(),
  };
  o.pagamentos = o.pagamentos || [];
  const i = o.pagamentos.findIndex((x) => x.id === reg.id);
  if (i >= 0) o.pagamentos[i] = reg;
  else o.pagamentos.push(reg);

  let virouPago = false;
  const valorOk = Math.round(Number(pg.transaction_amount) * 100) >= o.total - 1;

  if (pg.status === "approved") {
    if (!valorOk) {
      o.alerta = "Pagamento aprovado com valor diferente do pedido. Confira no Mercado Pago antes de enviar.";
    } else if (o.status === "aguardando_pagamento") {
      o.status = "pago";
      o.alerta = null;
      registrar(o, "pago", "Pagamento aprovado");
      virouPago = true;
    }
  } else if (["refunded", "charged_back"].includes(pg.status)) {
    o.alerta = pg.status === "refunded" ? "Pagamento estornado." : "Pagamento contestado (chargeback).";
    if (o.status === "pago") {
      o.status = "cancelado";
      registrar(o, "cancelado", o.alerta);
    }
  }
  return virouPago;
}

// Só o que o cliente pode ver (sem endereço nem telefone).
export function visaoPublica(o) {
  return {
    id: o.id,
    status: o.status,
    criadoEm: o.criadoEm,
    itens: o.itens.map((i) => ({ id: i.id, nome: i.nome, modelo: i.modelo, tam: i.tam, q: i.q })),
    total: o.total,
    frete: { nome: o.frete.nome, prazo: o.frete.prazo },
    rastreio: o.rastreio || null,
    remessas: Array.isArray(o.remessas)
      ? o.remessas.map((r: any) => ({
          origem: r.origem,
          transportadora: r.transportadora,
          prazoDias: r.prazoDias ?? null,
          rastreio: r.rastreio || null,
          status: r.status,
        }))
      : [],
    historico: (o.historico || []).map((h) => ({ em: h.em, status: h.status })),
  };
}

export const emailConfere = (o, email) =>
  iguais(String(o?.cliente?.email || "").toLowerCase(), String(email ?? "").trim().toLowerCase());
