"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { apiCall, brlc } from "../../lib/format";

const ROTULO: Record<string, string> = {
  aguardando_pagamento: "Aguardando pagamento",
  pago: "Pagamento confirmado",
  em_separacao: "Em separação",
  enviado: "Enviado",
  entregue: "Entregue",
  cancelado: "Cancelado",
};

function RastreioInner() {
  const params = useSearchParams();
  const [id, setId] = useState("");
  const [email, setEmail] = useState("");
  const [erro, setErro] = useState("");
  const [dados, setDados] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  // Avaliação
  const [nota, setNota] = useState<Record<number, number>>({});
  const [texto, setTexto] = useState<Record<number, string>>({});
  const [avalMsg, setAvalMsg] = useState<Record<number, string>>({});

  useEffect(() => {
    const pre = params.get("id");
    if (pre) setId(pre.toUpperCase());
  }, [params]);

  const consultar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro("");
    setDados(null);
    const num = id.trim().toUpperCase();
    const em = email.trim();
    if (!/^C10-[0-9A-F]{12}$/.test(num)) return setErro("Informe um número de pedido válido (ex.: C10-XXXXXXXXXXXX).");
    if (!em.includes("@")) return setErro("Informe o e-mail usado na compra.");
    setBusy(true);
    try {
      const r = await apiCall(`/api/rastreio?id=${encodeURIComponent(num)}&email=${encodeURIComponent(em)}`);
      setDados(r);
    } catch (err: any) {
      setErro(err.message);
    } finally {
      setBusy(false);
    }
  };

  const enviarAvaliacao = async (prodId: number) => {
    try {
      await apiCall("/api/avaliacoes", {
        pedido: dados.id,
        email: email.trim(),
        produto: prodId,
        nota: nota[prodId] || 5,
        texto: texto[prodId] || "",
      });
      setAvalMsg((p) => ({ ...p, [prodId]: "Avaliação enviada! Obrigado." }));
    } catch (err: any) {
      setAvalMsg((p) => ({ ...p, [prodId]: err.message }));
    }
  };

  return (
    <main className="pagina">
      <h1>Rastrear pedido</h1>
      <form className="cartao" onSubmit={consultar} noValidate>
        <div className="field">
          <label htmlFor="r-id">Número do pedido</label>
          <input id="r-id" type="text" placeholder="C10-XXXXXXXXXXXX" maxLength={16} style={{ textTransform: "uppercase" }} value={id} onChange={(e) => setId(e.target.value.toUpperCase())} />
        </div>
        <div className="field">
          <label htmlFor="r-em">E-mail usado na compra</label>
          <input id="r-em" type="email" maxLength={120} value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <button className="btn pri" type="submit" disabled={busy}>{busy ? "Consultando…" : "Consultar"}</button>
        {erro && <div className="msg erro" role="alert">{erro}</div>}
      </form>

      {dados && (
        <div className="cartao">
          <p><span className={`badge ${dados.status}`}>{ROTULO[dados.status] || dados.status}</span></p>
          <h2>Pedido {dados.id}</h2>
          {dados.rastreio && <p>Código de rastreio: <b>{dados.rastreio}</b></p>}
          {Array.isArray(dados.remessas) && dados.remessas.length > 0 && (
            <div style={{ margin: "12px 0 16px", display: "grid", gap: 8 }}>
              {dados.remessas.map((rm: any, idx: number) => (
                <div key={idx} className="resumo-box" style={{ marginTop: 0 }}>
                  <div className="sub">
                    <span>
                      Remessa {idx + 1} · {rm.origem === "fornecedor" ? "Envio via fornecedor" : "Estoque próprio"} ({rm.transportadora})
                    </span>
                    <b>{rm.rastreio || rm.status}</b>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div>
            {dados.itens.map((it: any, i: number) => (
              <div className="sub" key={i}>
                <span>{it.q}× {it.nome} ({it.modelo}) · Tam. {it.tam}</span>
                <b>{brlc(it.unit * it.q)}</b>
              </div>
            ))}
          </div>
          <div className="total"><span>Total</span><span>{brlc(dados.total)}</span></div>

          {dados.status === "entregue" && (
            <div style={{ marginTop: 20, borderTop: "1px solid var(--line)", paddingTop: 16 }}>
              <h3>Avalie suas camisas</h3>
              {dados.itens.map((it: any) => (
                <div key={it.id} style={{ marginTop: 12 }}>
                  <b>{it.nome} ({it.modelo})</b>
                  <div className="linha" style={{ marginTop: 6 }}>
                    <select style={{ width: "auto" }} value={nota[it.id] || 5} onChange={(e) => setNota({ ...nota, [it.id]: Number(e.target.value) })}>
                      {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} estrelas</option>)}
                    </select>
                    <input type="text" placeholder="Comentário opcional" maxLength={400} value={texto[it.id] || ""} onChange={(e) => setTexto({ ...texto, [it.id]: e.target.value })} />
                    <button type="button" className="mini" onClick={() => enviarAvaliacao(it.id)}>Avaliar</button>
                  </div>
                  {avalMsg[it.id] && <div className="msg ok">{avalMsg[it.id]}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  );
}

export default function RastreioPage() {
  return (
    <Suspense fallback={<main className="pagina"><p className="muted">Carregando…</p></main>}>
      <RastreioInner />
    </Suspense>
  );
}
