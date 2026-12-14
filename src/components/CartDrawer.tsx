"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useStore } from "../context/StoreContext";
import { apiCall, brl, brlc, zapUrl } from "../lib/format";
import { JerseyImage } from "./JerseyImage";

export function CartDrawer() {
  const { catalog, status, cart, cartOpen, setCartOpen, updateQty, getProduct, user } = useStore();
  const [cepInput, setCepInput] = useState("");
  const [cep, setCep] = useState("");
  const [cupomInput, setCupomInput] = useState("");
  const [cupom, setCupom] = useState("");
  const [cot, setCot] = useState<any>(null);
  const [cotErro, setCotErro] = useState<string | null>(null);
  const [freteId, setFreteId] = useState<string | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  // Campos de checkout
  const [form, setForm] = useState({ nome: "", email: "", telefone: "", rua: "", numero: "", complemento: "", bairro: "", cidade: "", uf: "" });
  const [checkoutMsg, setCheckoutMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user?.cep && !cep) {
      const dg = user.cep.replace(/\D/g, "");
      if (dg.length === 8) {
        setCep(dg);
        setCepInput(`${dg.slice(0, 5)}-${dg.slice(5)}`);
      }
    }
  }, [user, cep]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (checkoutOpen) setCheckoutOpen(false);
      else if (cartOpen) setCartOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [cartOpen, checkoutOpen, setCartOpen]);

  useEffect(() => {
    const temCep = cep.length === 8;
    if (!cart.length || (!temCep && !cupom)) {
      setCot(null);
      setCotErro(null);
      if (!temCep) setFreteId(null);
      return;
    }
    let cancelado = false;
    const t = setTimeout(() => {
      apiCall("/api/cotacao", { itens: cart, cupom: cupom || undefined, cep: temCep ? cep : undefined })
        .then((r) => {
          if (cancelado) return;
          setCot(r);
          setCotErro(null);
          setFreteId((prev) => (r.fretes?.some((f: any) => f.id === prev) ? prev : r.fretes?.[0]?.id || null));
        })
        .catch((e) => {
          if (cancelado) return;
          setCot(null);
          setCotErro(e.message);
        });
    }, 220);
    return () => {
      cancelado = true;
      clearTimeout(t);
    };
  }, [cart, cep, cupom]);

  const subtotalLocal = cart.reduce((s, c) => {
    const p = getProduct(c.id);
    return s + (p ? Math.round(p.p * 100) * c.q : 0);
  }, 0);
  const fretes: any[] = cot?.fretes || [];
  const freteSel = fretes.find((f) => f.id === freteId) || null;
  const sub = cot ? cot.subtotal : subtotalLocal;
  const desc = cot ? cot.desconto : 0;
  const base = cot ? cot.subtotalComDesconto : subtotalLocal;
  const total = base + (freteSel ? freteSel.preco : 0);
  const gratisCents = Math.round((catalog.loja.freteGratis || 0) * 100);
  const faltaGratis = gratisCents - base;
  const pagarOk = status.pagamento && status.frete;

  const waMsg = cart.length
    ? "Olá! Quero fazer um pedido:\n" +
      cart
        .map((c) => {
          const x = getProduct(c.id);
          return x ? `• ${c.q}x ${x.n} (${x.k}), tam. ${c.z} — ${brl(x.p * c.q)}` : "";
        })
        .filter(Boolean)
        .join("\n") +
      (cot?.cupom ? `\nCupom: ${cot.cupom.codigo}` : "") +
      (cep.length === 8 ? `\nCEP: ${cep}` : "") +
      `\n\nTotal: ${brlc(total)}${freteSel ? " (com frete)" : " (sem frete)"}`
    : "";

  const calcularCep = () => {
    const dg = cepInput.replace(/\D/g, "");
    if (dg.length !== 8) {
      setCotErro("Digite um CEP com 8 números.");
      return;
    }
    setCep(dg);
    setCepInput(`${dg.slice(0, 5)}-${dg.slice(5)}`);
    setCotErro(null);
  };

  const abrirCheckout = () => {
    if (!freteSel || !cot) return;
    setCheckoutMsg("");
    setForm((prev) => ({
      ...prev,
      nome: prev.nome || user?.nomeCompleto || [user?.nome, user?.sobrenome].filter(Boolean).join(" ") || "",
      email: prev.email || user?.email || "",
      telefone: prev.telefone || user?.telefone || "",
    }));
    setCheckoutOpen(true);
    fetch(`https://viacep.com.br/ws/${cep}/json/`)
      .then((r) => r.json())
      .then((d) => {
        if (!d || d.erro) return;
        setForm((prev) => ({
          ...prev,
          rua: prev.rua || d.logradouro || "",
          bairro: prev.bairro || d.bairro || "",
          cidade: prev.cidade || d.localidade || "",
          uf: prev.uf || d.uf || "",
        }));
      })
      .catch(() => {});
  };

  const enviarPedido = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutMsg("");
    const nome = form.nome.trim();
    const email = form.email.trim();
    const tel = form.telefone.replace(/\D/g, "");
    if (nome.length < 3 || !nome.includes(" ")) return setCheckoutMsg("Informe seu nome completo.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return setCheckoutMsg("Informe um e-mail válido.");
    if (tel.length < 10 || tel.length > 11) return setCheckoutMsg("Informe o telefone com DDD.");
    if (!form.rua.trim() || !form.numero.trim() || !form.bairro.trim() || !form.cidade.trim()) return setCheckoutMsg("Preencha o endereço completo.");
    if (!/^[A-Za-z]{2}$/.test(form.uf.trim())) return setCheckoutMsg("Informe a UF com 2 letras (ex.: PA).");

    setSubmitting(true);
    try {
      const r = await apiCall<{ url: string }>("/api/pedido", {
        itens: cart,
        cupom: cupom || undefined,
        frete: freteId,
        cliente: { nome, email, telefone: tel },
        endereco: {
          cep,
          rua: form.rua.trim(),
          numero: form.numero.trim(),
          complemento: form.complemento.trim(),
          bairro: form.bairro.trim(),
          cidade: form.cidade.trim(),
          uf: form.uf.trim().toUpperCase(),
        },
      });
      if (!/^https:\/\//.test(r.url || "")) throw new Error("Resposta inesperada do pagamento.");
      window.location.href = r.url;
    } catch (err: any) {
      setCheckoutMsg(err.message + (err.status >= 500 ? " Se preferir, finalize pelo WhatsApp." : ""));
      setSubmitting(false);
    }
  };

  return (
    <>
      <div id="shade" onClick={() => setCartOpen(false)} />
      <aside id="drawer" aria-label="Carrinho" aria-hidden={!cartOpen}>
        <button className="close" type="button" aria-label="Fechar carrinho" onClick={() => setCartOpen(false)}>×</button>
        <h2>Seu carrinho</h2>

        <div id="items">
          {cart.length === 0 ? (
            <p className="empty">Seu carrinho está vazio. Escolha uma camisa e um tamanho.</p>
          ) : (
            cart.map((c, i) => {
              const x = getProduct(c.id);
              if (!x) return null;
              return (
                <div className="row" key={`${c.id}-${c.z}`}>
                  <div className="t"><JerseyImage product={x} uid="c" /></div>
                  <div className="m">
                    <b>{x.n}</b>
                    {x.k} · Tam. {c.z}
                    <br />
                    {brl(x.p)}
                  </div>
                  <div className="qty">
                    <button type="button" aria-label="Diminuir" onClick={() => updateQty(i, -1)}>−</button>
                    <span>{c.q}</span>
                    <button type="button" aria-label="Aumentar" onClick={() => updateQty(i, 1)}>+</button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {gratisCents > 0 && cart.length > 0 && (
          <div id="ship">
            {faltaGratis > 0 ? (
              <>
                <p className="shipmsg">Faltam <b>{brlc(faltaGratis)}</b> para o frete grátis</p>
                <div className="prog"><i style={{ width: `${Math.min(100, (base / gratisCents) * 100)}%` }} /></div>
              </>
            ) : (
              <>
                <p className="shipmsg">Você ganhou <b>frete grátis</b>!</p>
                <div className="prog"><i style={{ width: "100%" }} /></div>
              </>
            )}
          </div>
        )}

        {cart.length > 0 && (
          <div className="caixa">
            {status.frete && (
              <div>
                <label htmlFor="cep">Calcular frete e prazo</label>
                <div className="linha">
                  <input
                    id="cep"
                    type="text"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    placeholder="CEP (00000-000)"
                    maxLength={9}
                    value={cepInput}
                    onChange={(e) => {
                      const v = e.target.value.replace(/\D/g, "").slice(0, 8);
                      setCepInput(v.length > 5 ? `${v.slice(0, 5)}-${v.slice(5)}` : v);
                    }}
                    onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), calcularCep())}
                  />
                  <button className="mini" type="button" onClick={calcularCep}>Calcular</button>
                </div>
                {(cotErro || cot?.freteErro) && (
                  <div className="msg erro" aria-live="polite">
                    {cotErro ||
                      (cot.freteErro === "indisponivel"
                        ? "Cálculo de frete online indisponível agora. Finalize pelo WhatsApp."
                        : cot.freteErro === "sem_opcoes"
                        ? "Não encontramos opções de envio para esse CEP."
                        : cot.freteErro)}
                  </div>
                )}
                <div className="fretes" role="radiogroup" aria-label="Opções de frete">
                  {fretes.map((f) => (
                    <label className="fr" key={f.id}>
                      <input type="radio" name="frete" value={f.id} checked={f.id === freteId} onChange={() => setFreteId(f.id)} />
                      <span>
                        {f.nome}
                        <small>{f.prazo ? `até ${f.prazo} dias úteis` : "prazo a confirmar"}</small>
                      </span>
                      <b>{f.preco ? brlc(f.preco) : "Grátis"}</b>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <label htmlFor="cupom" style={{ marginTop: 10 }}>Cupom de desconto</label>
            <div className="linha">
              <input
                id="cupom"
                type="text"
                placeholder="Código do cupom"
                maxLength={30}
                value={cupomInput}
                onChange={(e) => setCupomInput(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), setCupom(cupomInput.trim().toUpperCase()))}
              />
              <button className="mini" type="button" onClick={() => setCupom(cupomInput.trim().toUpperCase())}>Aplicar</button>
            </div>
            {cot?.cupomErro && <div className="msg erro">{cot.cupomErro}</div>}
            {cot?.cupom && !cot?.cupomErro && <div className="msg ok">Cupom {cot.cupom.codigo} aplicado: {cot.cupom.descricao}.</div>}
          </div>
        )}

        <div className="pagar">
          {cart.length > 0 && (
            <div>
              <div className="sub"><span>Subtotal</span><b>{brlc(sub)}</b></div>
              {desc > 0 && <div className="sub"><span>Cupom {cot?.cupom?.codigo}</span><b>−{brlc(desc)}</b></div>}
              {freteSel ? (
                <div className="sub"><span>Frete ({freteSel.nome})</span><b>{freteSel.preco ? brlc(freteSel.preco) : "Grátis"}</b></div>
              ) : (
                status.frete && <div className="sub"><span>Frete</span><b>informe o CEP</b></div>
              )}
            </div>
          )}
          <div className="total"><span>Total</span><span>{brlc(total)}</span></div>
          {pagarOk ? (
            <button
              className="btn pri"
              type="button"
              disabled={!(cart.length > 0 && cot && freteSel && !cot.cupomErro)}
              onClick={abrirCheckout}
            >
              Pagar com Pix, cartão ou boleto
            </button>
          ) : (
            cart.length > 0 && (
              <div>
                <button className="btn pri" type="button" disabled>
                  Pagar com Pix, cartão ou boleto
                </button>
                <p className="zap-aviso">
                  Para ativar o checkout Mercado Pago aqui, configure{" "}
                  {!status.pagamento && !status.frete
                    ? "MP_ACCESS_TOKEN e o frete (ME_TOKEN/ORIGEM_CEP ou FRETE_FIXO)"
                    : !status.pagamento
                    ? "MP_ACCESS_TOKEN"
                    : "o frete (ME_TOKEN/ORIGEM_CEP ou FRETE_FIXO)"}{" "}
                  no .env / Vercel.
                </p>
              </div>
            )
          )}
          <a
            className="btn sec"
            id="wa"
            href={cart.length ? zapUrl(catalog.loja.whatsapp, waMsg) : "#"}
            target="_blank"
            rel="noopener noreferrer"
            aria-disabled={cart.length === 0}
          >
            Finalizar pelo WhatsApp
          </a>
        </div>
      </aside>

      {checkoutOpen && freteSel && cot && (
        <div id="pedido-modal" role="dialog" aria-modal="true" aria-label="Finalizar pedido" onClick={(e) => e.target === e.currentTarget && setCheckoutOpen(false)}>
          <form className="fbox" onSubmit={enviarPedido} noValidate>
            <button className="close" type="button" aria-label="Fechar" onClick={() => setCheckoutOpen(false)}>×</button>
            <h2>Finalizar pedido</h2>
            <p className="muted" style={{ margin: 0 }}>Informe seus dados para entrega. O pagamento é feito no ambiente seguro do Mercado Pago.</p>

            <h3>Seus dados</h3>
            <div className="fgrid">
              <label className="c6">Nome completo<input type="text" required maxLength={80} value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} /></label>
              <label className="c3">E-mail<input type="email" required maxLength={120} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
              <label className="c3">Telefone com DDD<input type="tel" required maxLength={16} placeholder="(91) 98888-7777" value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} /></label>
            </div>

            <h3>Entrega</h3>
            <div className="fgrid">
              <label className="c2">CEP<input type="text" value={`${cep.slice(0, 5)}-${cep.slice(5)}`} readOnly /></label>
              <label className="c4">Rua<input type="text" required maxLength={120} value={form.rua} onChange={(e) => setForm({ ...form, rua: e.target.value })} /></label>
              <label className="c2">Número<input type="text" required maxLength={12} value={form.numero} onChange={(e) => setForm({ ...form, numero: e.target.value })} /></label>
              <label className="c4">Complemento<input type="text" maxLength={60} value={form.complemento} onChange={(e) => setForm({ ...form, complemento: e.target.value })} /></label>
              <label className="c6">Bairro<input type="text" required maxLength={80} value={form.bairro} onChange={(e) => setForm({ ...form, bairro: e.target.value })} /></label>
              <label className="c4 cidade">Cidade<input type="text" required maxLength={80} value={form.cidade} onChange={(e) => setForm({ ...form, cidade: e.target.value })} /></label>
              <label className="c2 uf">UF<input type="text" required maxLength={2} style={{ textTransform: "uppercase" }} value={form.uf} onChange={(e) => setForm({ ...form, uf: e.target.value })} /></label>
            </div>

            <div className="resumo-box">
              {cot.itens.map((l: any, idx: number) => (
                <div className="sub" key={idx}><span>{l.q}× {l.nome} ({l.modelo}), tam. {l.tam}</span><b>{brlc(l.unit * l.q)}</b></div>
              ))}
              {cot.desconto > 0 && <div className="sub"><span>Cupom {cot.cupom.codigo}</span><b>−{brlc(cot.desconto)}</b></div>}
              <div className="sub"><span>Frete ({freteSel.nome})</span><b>{freteSel.preco ? brlc(freteSel.preco) : "Grátis"}</b></div>
              <div className="t"><span>Total</span><span>{brlc(total)}</span></div>
            </div>

            {checkoutMsg && <div className="msg erro" role="alert">{checkoutMsg}</div>}
            <button className="btn pri" type="submit" disabled={submitting} style={{ marginTop: 12 }}>
              {submitting ? "Criando seu pedido…" : "Ir para o pagamento"}
            </button>
            <p className="seguro">
              Ao continuar, você concorda com os <Link href="/termos" target="_blank">Termos de uso</Link> e a{" "}
              <Link href="/privacidade" target="_blank">Política de Privacidade</Link>.
            </p>
          </form>
        </div>
      )}
    </>
  );
}
