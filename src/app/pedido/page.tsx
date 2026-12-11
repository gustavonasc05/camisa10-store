"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

function PedidoInner() {
  const q = useSearchParams();
  const id = (q.get("id") || "").toUpperCase();
  const r = q.get("r") || "pendente";

  const textos: Record<string, [string, string]> = {
    ok: ["Pagamento aprovado!", "Recebemos o seu pedido. Pode levar alguns instantes até a confirmação aparecer no rastreio."],
    pendente: ["Pagamento pendente", "Se você escolheu Pix ou boleto, o pedido é confirmado assim que o pagamento for identificado pelo Mercado Pago."],
    falha: ["Pagamento não concluído", "O pagamento não foi aprovado ou foi cancelado. Você pode tentar novamente pelo carrinho ou chamar no WhatsApp."],
  };
  const [titulo, desc] = textos[r] || textos.pendente;

  return (
    <main className="pagina">
      <h1>{titulo}</h1>
      <div className="cartao">
        <p>{desc}</p>
        {id && <p>Número do pedido: <b>{id}</b></p>}
        <p className="muted">Guarde este número. Com ele e o e-mail usado na compra você acompanha o pedido em “Rastrear pedido”.</p>
        <p>
          <Link className="btn pri" href={id ? `/rastreio?id=${encodeURIComponent(id)}` : "/rastreio"} style={{ display: "inline-block", width: "auto", padding: "12px 22px" }}>
            Rastrear pedido
          </Link>
        </p>
      </div>
    </main>
  );
}

export default function PedidoPage() {
  return (
    <Suspense fallback={<main className="pagina"><p className="muted">Carregando…</p></main>}>
      <PedidoInner />
    </Suspense>
  );
}
