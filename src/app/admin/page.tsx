"use client";

import React, { useEffect, useState } from "react";
import { apiCall, brlc } from "../../lib/format";

const ROTULO: Record<string, string> = {
  aguardando_pagamento: "Aguardando pagamento",
  pago: "Pago",
  em_separacao: "Em separação",
  enviado: "Enviado",
  entregue: "Entregue",
  cancelado: "Cancelado",
};

export default function AdminPage() {
  const [senha, setSenha] = useState("");
  const [logado, setLogado] = useState(false);
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [filtro, setFiltro] = useState("para_enviar");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [edicoes, setEdicoes] = useState<Record<string, { status: string; rastreio: string }>>({});

  const carregar = async (tok: string) => {
    setErro("");
    try {
      const r = await apiCall<{ pedidos: any[] }>("/api/admin", undefined, { headers: { Authorization: `Bearer ${tok}` } });
      setPedidos(r.pedidos || []);
      setLogado(true);
      try { sessionStorage.setItem("c10admin", tok); } catch { /* ignora */ }
    } catch (e: any) {
      setErro(e.message);
      setLogado(false);
    }
  };

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("c10admin");
      if (saved) {
        setSenha(saved);
        carregar(saved);
      }
    } catch { /* ignora */ }
  }, []);

  const salvarPedido = async (id: string) => {
    setAviso("");
    const ed = edicoes[id];
    if (!ed) return;
    try {
      await apiCall("/api/admin", { id, status: ed.status, rastreio: ed.rastreio }, { headers: { Authorization: `Bearer ${senha}` } });
      setAviso(`Pedido ${id} atualizado.`);
      await carregar(senha);
    } catch (e: any) {
      setErro(e.message);
    }
  };

  const visiveis = pedidos.filter((p) => {
    if (filtro === "todos") return true;
    if (filtro === "para_enviar") return p.status === "pago" || p.status === "em_separacao";
    return p.status === filtro;
  });

  return (
    <main className="pagina" style={{ maxWidth: 960 }}>
      <h1>Painel de pedidos</h1>
      {!logado ? (
        <form className="cartao" onSubmit={(e) => { e.preventDefault(); carregar(senha); }} noValidate>
          <label htmlFor="adm-s" style={{ display: "block", fontWeight: 600, fontSize: 14, marginBottom: 6 }}>Senha do painel (ADMIN_TOKEN)</label>
          <div className="linha">
            <input id="adm-s" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
            <button className="mini" type="submit">Entrar</button>
          </div>
          {erro && <div className="msg erro" role="alert">{erro}</div>}
        </form>
      ) : (
        <div>
          <div className="linha" style={{ alignItems: "center", flexWrap: "wrap", marginBottom: 14 }}>
            <select style={{ width: "auto" }} value={filtro} onChange={(e) => setFiltro(e.target.value)}>
              <option value="para_enviar">Para enviar (pagos / separação)</option>
              <option value="todos">Todos os pedidos</option>
              {Object.entries(ROTULO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <button className="mini" type="button" style={{ padding: "9px 14px" }} onClick={() => carregar(senha)}>Atualizar</button>
            <button className="mini" type="button" style={{ padding: "9px 14px" }} onClick={() => { sessionStorage.removeItem("c10admin"); setLogado(false); setSenha(""); }}>Sair</button>
            <span className="muted" style={{ marginLeft: "auto" }}>{visiveis.length} pedido(s)</span>
          </div>
          {aviso && <div className="msg ok" style={{ marginBottom: 12 }}>{aviso}</div>}
          {erro && <div className="msg erro" style={{ marginBottom: 12 }}>{erro}</div>}

          {visiveis.length === 0 ? (
            <div className="cartao"><p className="muted" style={{ margin: 0 }}>Nenhum pedido neste filtro.</p></div>
          ) : (
            visiveis.map((p) => {
              const ed = edicoes[p.id] || { status: p.status, rastreio: p.rastreio || "" };
              return (
                <div className="cartao" key={p.id}>
                  <div className="linha" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <b>{p.id} · {p.cliente?.nome}</b>
                    <span className={`badge ${p.status}`}>{ROTULO[p.status] || p.status}</span>
                  </div>
                  <p className="muted" style={{ margin: "0 0 8px" }}>
                    {p.cliente?.email} · {p.cliente?.telefone} · Total: <b>{brlc(p.total)}</b>
                  </p>
                  <div className="linha" style={{ flexWrap: "wrap", marginTop: 10 }}>
                    <select style={{ width: "auto" }} value={ed.status} onChange={(e) => setEdicoes({ ...edicoes, [p.id]: { ...ed, status: e.target.value } })}>
                      {Object.entries(ROTULO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                    <input type="text" placeholder="Código de rastreio" style={{ flex: 1, minWidth: 160 }} value={ed.rastreio} onChange={(e) => setEdicoes({ ...edicoes, [p.id]: { ...ed, rastreio: e.target.value.toUpperCase() } })} />
                    <button className="mini" type="button" style={{ padding: "9px 16px" }} onClick={() => salvarPedido(p.id)}>Salvar</button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </main>
  );
}
