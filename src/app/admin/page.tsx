"use client";

import React, { useEffect, useMemo, useState } from "react";
import { apiCall, brlc } from "../../lib/format";

const ROTULO: Record<string, string> = {
  aguardando_pagamento: "Aguardando pagamento",
  pago: "Pago",
  em_separacao: "Em separação",
  enviado: "Enviado",
  entregue: "Entregue",
  cancelado: "Cancelado",
};

const SHIPMENT_ROTULO: Record<string, string> = {
  pendente: "Pendente",
  etiqueta_gerada: "Etiqueta gerada",
  enviado_fornecedor: "Enviado ao fornecedor",
  enviado: "Despachado",
  entregue: "Entregue",
};

type AdminTab = "overview" | "pedidos" | "estoque" | "fornecedores" | "cupons";

export default function AdminPage() {
  const [senha, setSenha] = useState("");
  const [logado, setLogado] = useState(false);
  const [tab, setTab] = useState<AdminTab>("overview");
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  const [metricas, setMetricas] = useState<any>(null);
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [produtos, setProdutos] = useState<any[]>([]);
  const [fornecedores, setFornecedores] = useState<any[]>([]);
  const [cupons, setCupons] = useState<any[]>([]);

  // Filtros e edições locais
  const [filtroPedido, setFiltroPedido] = useState("para_enviar");
  const [edPedidos, setEdPedidos] = useState<Record<string, { status: string; rastreio: string }>>({});
  const [edRemessas, setEdRemessas] = useState<Record<string, { status: string; rastreio: string }>>({});

  const [buscaProd, setBuscaProd] = useState("");
  const [prodAberto, setProdAberto] = useState<number | null>(null);
  const [edProds, setEdProds] = useState<Record<number, { preco: string; desconto: string; origem: string }>>({});
  const [edVars, setEdVars] = useState<Record<string, string>>({});

  const [novoSup, setNovoSup] = useState({ nome: "", cnpj: "", modelo: "dropshipping", prazoDias: "3" });
  const [novoCupom, setNovoCupom] = useState({ codigo: "", tipo: "pct", valor: "10", minimo: "0", validoAte: "" });

  const carregar = async (tok: string) => {
    setErro("");
    setLoading(true);
    try {
      const r = await apiCall<any>("/api/admin?tab=full", undefined, { headers: { Authorization: `Bearer ${tok}` } });
      setPedidos(r.pedidos || []);
      setMetricas(r.metricas || null);
      setProdutos(r.produtos || []);
      setFornecedores(r.fornecedores || []);
      setCupons(r.cupons || []);
      setLogado(true);
      try { sessionStorage.setItem("c10admin", tok); } catch { /* ignora */ }
    } catch (e: any) {
      setErro(e.message);
      setLogado(false);
    } finally {
      setLoading(false);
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

  const postAdmin = async (body: Record<string, any>, msgOk: string) => {
    setAviso("");
    setErro("");
    try {
      await apiCall("/api/admin", body, { headers: { Authorization: `Bearer ${senha}` } });
      setAviso(msgOk);
      await carregar(senha);
    } catch (e: any) {
      setErro(e.message);
    }
  };

  const pedidosVisiveis = useMemo(
    () =>
      pedidos.filter((p) => {
        if (filtroPedido === "todos") return true;
        if (filtroPedido === "para_enviar") return p.status === "pago" || p.status === "em_separacao";
        return p.status === filtroPedido;
      }),
    [pedidos, filtroPedido]
  );

  const produtosVisiveis = useMemo(() => {
    const q = buscaProd.trim().toLowerCase();
    if (!q) return produtos;
    return produtos.filter((p) => `${p.id} ${p.nome} ${p.modelo} ${p.categoria}`.toLowerCase().includes(q));
  }, [produtos, buscaProd]);

  if (!logado) {
    return (
      <main className="adm-shell" style={{ maxWidth: 520, margin: "48px auto" }}>
        <h1>Painel operacional</h1>
        <p className="muted" style={{ margin: "6px 0 18px" }}>
          Acesse a gestão de margem financeira, pedidos, remessas híbridas, estoque e fornecedores.
        </p>
        <form className="cartao" onSubmit={(e) => { e.preventDefault(); carregar(senha); }} noValidate>
          <label htmlFor="adm-s" style={{ display: "block", fontWeight: 600, fontSize: 13.5, marginBottom: 6 }}>
            Senha do painel (ADMIN_TOKEN)
          </label>
          <div className="linha">
            <input id="adm-s" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} />
            <button className="btn pri" style={{ width: "auto", padding: "10px 18px" }} type="submit" disabled={loading}>
              {loading ? "Entrando…" : "Entrar"}
            </button>
          </div>
          {erro && <div className="msg erro" role="alert">{erro}</div>}
        </form>
      </main>
    );
  }

  const m = metricas || {
    totalPedidos: 0,
    pedidosPagos: 0,
    paraEnviar: 0,
    faturamentoBrutoCents: 0,
    custoCamisasCents: 0,
    taxasGatewayCents: 0,
    embalagemCents: 0,
    reservaTrocasCents: 0,
    margemContribuicaoCents: 0,
    margemPct: 0,
    ticketMedioCents: 0,
    itensProprios: 0,
    itensFornecedor: 0,
    estoqueBaixo: [],
  };

  const totalItensVendidos = m.itensProprios + m.itensFornecedor;
  const pctProprio = totalItensVendidos > 0 ? Math.round((m.itensProprios / totalItensVendidos) * 100) : 0;
  const baseCascata = Math.max(1, m.faturamentoBrutoCents);

  return (
    <main className="adm-shell">
      <div className="adm-topbar">
        <div>
          <h1>Painel de Operações</h1>
          <p className="muted" style={{ margin: "4px 0 0" }}>Modelo híbrido · Estoque próprio + Fornecedores homologados</p>
        </div>
        <div className="adm-top-actions">
          <button className="mini" type="button" onClick={() => carregar(senha)} disabled={loading}>
            {loading ? "Atualizando…" : "Atualizar dados"}
          </button>
          <button
            className="mini"
            type="button"
            onClick={() => {
              sessionStorage.removeItem("c10admin");
              setLogado(false);
              setSenha("");
            }}
          >
            Sair
          </button>
        </div>
      </div>

      <nav className="adm-tabs" aria-label="Seções do painel">
        {[
          ["overview", "Visão Geral"],
          ["pedidos", `Pedidos & Remessas (${pedidos.length})`],
          ["estoque", `Estoque & Preços (${produtos.length})`],
          ["fornecedores", `Fornecedores (${fornecedores.length})`],
          ["cupons", `Cupons (${cupons.length})`],
        ].map(([k, label]) => (
          <button key={k} type="button" className="adm-tab" aria-pressed={tab === k} onClick={() => setTab(k as AdminTab)}>
            {label}
          </button>
        ))}
      </nav>

      {aviso && <div className="msg ok" style={{ marginBottom: 14 }} role="status">{aviso}</div>}
      {erro && <div className="msg erro" style={{ marginBottom: 14 }} role="alert">{erro}</div>}

      {/* ---------- ABA 1: VISÃO GERAL & MARGEM ---------- */}
      {tab === "overview" && (
        <div className="adm-stack">
          <section className="adm-kpis" aria-label="Indicadores principais">
            <div className="adm-kpi">
              <span>Faturamento bruto</span>
              <strong>{brlc(m.faturamentoBrutoCents)}</strong>
              <small>{m.pedidosPagos} pedido(s) confirmado(s)</small>
            </div>
            <div className="adm-kpi">
              <span>Margem de contribuição</span>
              <strong style={{ color: "var(--accent)" }}>{brlc(m.margemContribuicaoCents)}</strong>
              <small>{m.margemPct.toFixed(1).replace(".", ",")}% sobre vendas</small>
            </div>
            <div className="adm-kpi">
              <span>Para separar / enviar</span>
              <strong style={{ color: m.paraEnviar > 0 ? "#f59e0b" : "var(--text)" }}>{m.paraEnviar}</strong>
              <small>de {m.totalPedidos} pedido(s) totais</small>
            </div>
            <div className="adm-kpi">
              <span>Ticket médio</span>
              <strong>{brlc(m.ticketMedioCents)}</strong>
              <small>{totalItensVendidos} camisa(s) vendida(s)</small>
            </div>
          </section>

          <div className="adm-two">
            <section className="cartao" style={{ marginBottom: 0 }}>
              <h2 style={{ fontSize: 18, marginBottom: 6 }}>Cascata de Margem Real</h2>
              <p className="muted" style={{ margin: "0 0 16px" }}>
                Composição do lucro líquido antes dos impostos (custo das camisas, taxa Mercado Pago ~4,99%, embalagem R$ 3 e reserva de trocas R$ 5).
              </p>

              <div className="waterfall">
                {[
                  { label: "Faturamento bruto", val: m.faturamentoBrutoCents, cls: "wf-gross" },
                  { label: "(-) Custo das camisas", val: -m.custoCamisasCents, cls: "wf-cost" },
                  { label: "(-) Taxa Mercado Pago", val: -m.taxasGatewayCents, cls: "wf-cost" },
                  { label: "(-) Embalagem (estoque próprio)", val: -m.embalagemCents, cls: "wf-cost" },
                  { label: "(-) Reserva trocas/perdas", val: -m.reservaTrocasCents, cls: "wf-cost" },
                  { label: "(=) Margem de contribuição", val: m.margemContribuicaoCents, cls: "wf-net" },
                ].map((row, idx) => {
                  const pct = Math.min(100, Math.round((Math.abs(row.val) / baseCascata) * 100));
                  return (
                    <div className="wf-row" key={idx}>
                      <div className="wf-head">
                        <span>{row.label}</span>
                        <b>{row.val < 0 ? `−${brlc(Math.abs(row.val))}` : brlc(row.val)}</b>
                      </div>
                      <div className="wf-track">
                        <div className={`wf-bar ${row.cls}`} style={{ width: `${m.faturamentoBrutoCents > 0 ? pct : 0}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="cartao" style={{ marginBottom: 0 }}>
              <h2 style={{ fontSize: 18, marginBottom: 6 }}>Mix Híbrido & Alertas de Estoque</h2>
              <p className="muted" style={{ margin: "0 0 14px" }}>Proporção de itens enviados do seu estoque vs fornecedores.</p>

              <div className="mix-box">
                <div className="wf-head">
                  <span>Estoque próprio ({m.itensProprios} un.)</span>
                  <span>Fornecedores ({m.itensFornecedor} un.)</span>
                </div>
                <div className="wf-track" style={{ height: 10 }}>
                  <div className="wf-bar wf-net" style={{ width: `${pctProprio}%` }} />
                </div>
              </div>

              <h3 style={{ fontSize: 14, margin: "20px 0 10px" }}>Estoque baixo (≤ 3 un.)</h3>
              {m.estoqueBaixo.length === 0 ? (
                <p className="muted" style={{ margin: 0 }}>Nenhuma variante crítica em estoque próprio.</p>
              ) : (
                <div className="low-list">
                  {m.estoqueBaixo.map((item: any) => (
                    <div className="low-row" key={item.sku}>
                      <span>{item.nome} · Tam. {item.tamanho} <small className="muted">({item.sku})</small></span>
                      <button
                        type="button"
                        className="mini"
                        onClick={() => {
                          setBuscaProd(item.nome);
                          setProdAberto(item.productId);
                          setTab("estoque");
                        }}
                      >
                        {item.disponivel} un. · Repor
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ---------- ABA 2: PEDIDOS & REMESSAS HÍBRIDAS ---------- */}
      {tab === "pedidos" && (
        <div className="adm-stack">
          <div className="linha" style={{ alignItems: "center", flexWrap: "wrap" }}>
            <select style={{ width: "auto" }} value={filtroPedido} onChange={(e) => setFiltroPedido(e.target.value)}>
              <option value="para_enviar">Para enviar (pagos / separação)</option>
              <option value="todos">Todos os pedidos</option>
              {Object.entries(ROTULO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <span className="muted" style={{ marginLeft: "auto" }}>{pedidosVisiveis.length} pedido(s)</span>
          </div>

          {pedidosVisiveis.length === 0 ? (
            <div className="cartao"><p className="muted" style={{ margin: 0 }}>Nenhum pedido neste filtro.</p></div>
          ) : (
            pedidosVisiveis.map((p) => {
              const ed = edPedidos[p.id] || { status: p.status, rastreio: p.rastreio || "" };
              return (
                <div className="cartao" key={p.id} style={{ marginBottom: 0 }}>
                  <div className="linha" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <b>{p.id} · {p.cliente?.nome}</b>
                    <span className={`badge ${p.status}`}>{ROTULO[p.status] || p.status}</span>
                  </div>
                  <p className="muted" style={{ margin: "0 0 10px" }}>
                    {p.cliente?.email} · {p.cliente?.telefone} · Total: <b>{brlc(p.total)}</b> ·{" "}
                    {(p.itens || []).map((i: any) => `${i.q}× ${i.nome} (${i.tam})`).join(", ")}
                  </p>

                  {Array.isArray(p.remessas) && p.remessas.length > 0 && (
                    <div className="adm-shipments">
                      {p.remessas.map((rm: any, idx: number) => {
                        const edR = edRemessas[rm.id] || { status: rm.status, rastreio: rm.rastreio || "" };
                        return (
                          <div className="adm-ship-row" key={rm.id || idx}>
                            <span>
                              <b>Remessa {idx + 1}</b> · {rm.origem === "fornecedor" ? `Fornecedor (${rm.fornecedor || rm.transportadora})` : `Estoque próprio (${rm.transportadora})`}
                            </span>
                            <div className="linha" style={{ flexWrap: "wrap" }}>
                              <select
                                style={{ width: "auto" }}
                                value={edR.status}
                                onChange={(e) => setEdRemessas({ ...edRemessas, [rm.id]: { ...edR, status: e.target.value } })}
                              >
                                {Object.entries(SHIPMENT_ROTULO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                              </select>
                              <input
                                type="text"
                                placeholder="Rastreio da remessa"
                                style={{ width: 170 }}
                                value={edR.rastreio}
                                onChange={(e) => setEdRemessas({ ...edRemessas, [rm.id]: { ...edR, rastreio: e.target.value.toUpperCase() } })}
                              />
                              <button
                                className="mini"
                                type="button"
                                onClick={() => postAdmin({ acao: "pedido", id: p.id, shipmentId: rm.id, shipmentStatus: edR.status, rastreio: edR.rastreio }, `Remessa ${idx + 1} atualizada.`)}
                              >
                                Salvar remessa
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="linha" style={{ flexWrap: "wrap", marginTop: 12 }}>
                    <select style={{ width: "auto" }} value={ed.status} onChange={(e) => setEdPedidos({ ...edPedidos, [p.id]: { ...ed, status: e.target.value } })}>
                      {Object.entries(ROTULO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                    <input
                      type="text"
                      placeholder="Código de rastreio geral"
                      style={{ flex: 1, minWidth: 160 }}
                      value={ed.rastreio}
                      onChange={(e) => setEdPedidos({ ...edPedidos, [p.id]: { ...ed, rastreio: e.target.value.toUpperCase() } })}
                    />
                    <button className="btn pri" style={{ width: "auto", padding: "9px 18px" }} type="button" onClick={() => postAdmin({ acao: "pedido", id: p.id, status: ed.status, rastreio: ed.rastreio }, `Pedido ${p.id} atualizado.`)}>
                      Salvar pedido
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ---------- ABA 3: ESTOQUE & PREÇOS ---------- */}
      {tab === "estoque" && (
        <div className="adm-stack">
          <div className="linha" style={{ alignItems: "center" }}>
            <input type="search" placeholder="Filtrar camisa por ID, clube, modelo ou categoria..." value={buscaProd} onChange={(e) => setBuscaProd(e.target.value)} />
            <span className="muted" style={{ whiteSpace: "nowrap" }}>{produtosVisiveis.length} produto(s)</span>
          </div>

          <div className="cartao" style={{ padding: 0, overflowX: "auto" }}>
            <table className="adm-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Camisa</th>
                  <th>Origem</th>
                  <th>Preço (R$)</th>
                  <th>Desc. (%)</th>
                  <th>Estoque total</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {produtosVisiveis.map((p) => {
                  const ed = edProds[p.id] || { preco: (p.precoCents / 100).toFixed(2), desconto: String(p.descontoPct || 0), origem: p.origem };
                  const estoqueTotal = (p.variantes || []).reduce((s: number, v: any) => s + Math.max(0, v.quantidade - v.reservado), 0);
                  const aberto = prodAberto === p.id;
                  return (
                    <React.Fragment key={p.id}>
                      <tr>
                        <td className="num">#{p.id}</td>
                        <td>
                          <b>{p.nome}</b>
                          <div className="muted" style={{ fontSize: 12 }}>{p.modelo} · {p.categoria}</div>
                        </td>
                        <td>
                          <select value={ed.origem} onChange={(e) => setEdProds({ ...edProds, [p.id]: { ...ed, origem: e.target.value } })}>
                            <option value="OWN_STOCK">Estoque próprio</option>
                            <option value="SUPPLIER">Fornecedor</option>
                          </select>
                        </td>
                        <td>
                          <input type="number" step="0.01" min="1" style={{ width: 92 }} value={ed.preco} onChange={(e) => setEdProds({ ...edProds, [p.id]: { ...ed, preco: e.target.value } })} />
                        </td>
                        <td>
                          <input type="number" min="0" max="90" style={{ width: 68 }} value={ed.desconto} onChange={(e) => setEdProds({ ...edProds, [p.id]: { ...ed, desconto: e.target.value } })} />
                        </td>
                        <td className="num">{p.origem === "SUPPLIER" ? "Fornecedor" : `${estoqueTotal} un.`}</td>
                        <td>
                          <div className="linha" style={{ gap: 6 }}>
                            <button
                              className="mini"
                              type="button"
                              onClick={() =>
                                postAdmin(
                                  {
                                    acao: "produto",
                                    productId: p.id,
                                    precoCents: Math.round(Number(ed.preco) * 100),
                                    descontoPct: Math.round(Number(ed.desconto) || 0),
                                    origem: ed.origem,
                                  },
                                  `Camisa #${p.id} atualizada.`
                                )
                              }
                            >
                              Salvar
                            </button>
                            <button className="mini" type="button" onClick={() => setProdAberto(aberto ? null : p.id)}>
                              {aberto ? "Fechar" : "Tamanhos"}
                            </button>
                          </div>
                        </td>
                      </tr>
                      {aberto && (
                        <tr>
                          <td colSpan={7} style={{ background: "var(--surface-2)", padding: "14px 16px" }}>
                            <div className="adm-vars">
                              {(p.variantes || []).map((v: any) => {
                                const qVal = edVars[v.id] ?? String(v.quantidade);
                                return (
                                  <div className="adm-var-box" key={v.id}>
                                    <b>Tam. {v.tamanho} <small className="muted">({v.sku})</small></b>
                                    <span className="muted" style={{ fontSize: 12 }}>Reservado: {v.reservado} un.</span>
                                    <div className="linha">
                                      <input type="number" min="0" value={qVal} onChange={(e) => setEdVars({ ...edVars, [v.id]: e.target.value })} />
                                      <button
                                        className="mini"
                                        type="button"
                                        onClick={() => postAdmin({ acao: "estoque", variantId: v.id, quantidade: Number(qVal) }, `Estoque ${v.sku} ajustado para ${qVal} un.`)}
                                      >
                                        Ajustar
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ---------- ABA 4: FORNECEDORES ---------- */}
      {tab === "fornecedores" && (
        <div className="adm-two">
          <section className="cartao" style={{ marginBottom: 0 }}>
            <h2 style={{ fontSize: 18, marginBottom: 14 }}>Fornecedores homologados</h2>
            <div className="adm-stack">
              {fornecedores.map((f) => (
                <div className="adm-ship-row" key={f.id}>
                  <div>
                    <b>{f.nome}</b>
                    <div className="muted" style={{ fontSize: 12.5 }}>
                      Modelo: {f.modelo} · Prazo: {f.prazoDias} dias · {f.totalVariantes} variante(s) vinculada(s)
                      {f.cnpj ? ` · CNPJ ${f.cnpj}` : ""}
                    </div>
                  </div>
                  <button
                    className="mini"
                    type="button"
                    onClick={() => postAdmin({ acao: "fornecedor", id: f.id, nome: f.nome, cnpj: f.cnpj, modelo: f.modelo, prazoDias: f.prazoDias, ativo: !f.ativo }, `Fornecedor ${f.nome} ${f.ativo ? "pausado" : "ativado"}.`)}
                  >
                    {f.ativo ? "Ativo" : "Inativo"}
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="cartao" style={{ marginBottom: 0 }}>
            <h2 style={{ fontSize: 18, marginBottom: 14 }}>Cadastrar fornecedor</h2>
            <form
              className="adm-stack"
              onSubmit={(e) => {
                e.preventDefault();
                postAdmin({ acao: "fornecedor", ...novoSup, prazoDias: Number(novoSup.prazoDias) }, `Fornecedor ${novoSup.nome} salvo.`);
                setNovoSup({ nome: "", cnpj: "", modelo: "dropshipping", prazoDias: "3" });
              }}
            >
              <div className="field"><label htmlFor="s-nome">Nome / Razão social</label><input id="s-nome" required value={novoSup.nome} onChange={(e) => setNovoSup({ ...novoSup, nome: e.target.value })} /></div>
              <div className="field"><label htmlFor="s-cnpj">CNPJ (opcional)</label><input id="s-cnpj" value={novoSup.cnpj} onChange={(e) => setNovoSup({ ...novoSup, cnpj: e.target.value })} /></div>
              <div className="auth-grid">
                <div className="field">
                  <label htmlFor="s-mod">Modelo</label>
                  <select id="s-mod" value={novoSup.modelo} onChange={(e) => setNovoSup({ ...novoSup, modelo: e.target.value })}>
                    <option value="dropshipping">Dropshipping</option>
                    <option value="atacado">Atacado</option>
                    <option value="hibrido">Híbrido</option>
                  </select>
                </div>
                <div className="field"><label htmlFor="s-pz">Prazo postagem (dias)</label><input id="s-pz" type="number" min="1" max="30" value={novoSup.prazoDias} onChange={(e) => setNovoSup({ ...novoSup, prazoDias: e.target.value })} /></div>
              </div>
              <button className="btn pri" type="submit">Salvar fornecedor</button>
            </form>
          </section>
        </div>
      )}

      {/* ---------- ABA 5: CUPONS ---------- */}
      {tab === "cupons" && (
        <div className="adm-two">
          <section className="cartao" style={{ marginBottom: 0 }}>
            <h2 style={{ fontSize: 18, marginBottom: 14 }}>Cupons cadastrados</h2>
            {cupons.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>Nenhum cupom cadastrado no PostgreSQL ainda. Crie o primeiro ao lado.</p>
            ) : (
              <div className="adm-stack">
                {cupons.map((c) => (
                  <div className="adm-ship-row" key={c.id}>
                    <div>
                      <b>{c.codigo}</b>
                      <div className="muted" style={{ fontSize: 12.5 }}>
                        {c.tipo === "frete" ? "Frete grátis" : `${c.valor}% de desconto`}
                        {c.minimoCents > 0 ? ` · Mínimo ${brlc(c.minimoCents)}` : ""}
                        {c.validoAte ? ` · Até ${c.validoAte}` : ""}
                      </div>
                    </div>
                    <div className="linha" style={{ gap: 6 }}>
                      <button
                        className="mini"
                        type="button"
                        onClick={() => postAdmin({ acao: "cupom", id: c.id, ativo: !c.ativo }, `Cupom ${c.codigo} ${c.ativo ? "pausado" : "ativado"}.`)}
                      >
                        {c.ativo ? "Ativo" : "Pausado"}
                      </button>
                      <button
                        className="mini"
                        type="button"
                        style={{ color: "var(--danger)", borderColor: "rgba(248,113,113,0.4)" }}
                        onClick={() => postAdmin({ acao: "cupom", id: c.id, excluir: true }, `Cupom ${c.codigo} excluído.`)}
                      >
                        Excluir
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="cartao" style={{ marginBottom: 0 }}>
            <h2 style={{ fontSize: 18, marginBottom: 14 }}>Cadastrar cupom</h2>
            <form
              className="adm-stack"
              onSubmit={(e) => {
                e.preventDefault();
                postAdmin(
                  {
                    acao: "cupom",
                    codigo: novoCupom.codigo.trim().toUpperCase(),
                    tipo: novoCupom.tipo,
                    valor: Number(novoCupom.valor) || 0,
                    minimoCents: Math.round((Number(novoCupom.minimo) || 0) * 100),
                    validoAte: novoCupom.validoAte || undefined,
                  },
                  `Cupom ${novoCupom.codigo.trim().toUpperCase()} salvo.`
                );
                setNovoCupom({ codigo: "", tipo: "pct", valor: "10", minimo: "0", validoAte: "" });
              }}
            >
              <div className="field">
                <label htmlFor="c-cod">Código do cupom</label>
                <input id="c-cod" required placeholder="Ex.: BEMVINDO10" style={{ textTransform: "uppercase" }} value={novoCupom.codigo} onChange={(e) => setNovoCupom({ ...novoCupom, codigo: e.target.value.toUpperCase() })} />
              </div>
              <div className="auth-grid">
                <div className="field">
                  <label htmlFor="c-tipo">Tipo</label>
                  <select id="c-tipo" value={novoCupom.tipo} onChange={(e) => setNovoCupom({ ...novoCupom, tipo: e.target.value })}>
                    <option value="pct">Desconto (%)</option>
                    <option value="frete">Frete grátis</option>
                  </select>
                </div>
                {novoCupom.tipo === "pct" && (
                  <div className="field">
                    <label htmlFor="c-val">Desconto (%)</label>
                    <input id="c-val" type="number" min="1" max="90" required value={novoCupom.valor} onChange={(e) => setNovoCupom({ ...novoCupom, valor: e.target.value })} />
                  </div>
                )}
                <div className="field">
                  <label htmlFor="c-min">Pedido mínimo (R$)</label>
                  <input id="c-min" type="number" min="0" step="1" value={novoCupom.minimo} onChange={(e) => setNovoCupom({ ...novoCupom, minimo: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="c-ate">Válido até (opcional)</label>
                  <input id="c-ate" type="date" value={novoCupom.validoAte} onChange={(e) => setNovoCupom({ ...novoCupom, validoAte: e.target.value })} />
                </div>
              </div>
              <button className="btn pri" type="submit">Salvar cupom</button>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
