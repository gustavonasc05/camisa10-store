"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useStore } from "../context/StoreContext";
import {
  apiCall,
  brl,
  defaultSize,
  norm,
  tamDisponivel,
  tamanhosDe,
  urlProduto,
  type ProductDTO,
} from "../lib/format";
import { JerseyImage } from "./JerseyImage";

export function StorefrontHome() {
  const {
    catalog,
    status,
    addToCart,
    favs,
    toggleFav,
    onlyFavs,
    setOnlyFavs,
    catFilter,
    setCatFilter,
    getProduct,
  } = useStore();

  const [modelFilter, setModelFilter] = useState("Todos");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("");
  const [selectedSizes, setSelectedSizes] = useState<Record<number, string>>({});
  const [iaResult, setIaResult] = useState<{ ids: number[]; resumo: string } | null>(null);
  const [iaBusy, setIaBusy] = useState(false);

  const cats = catalog.categorias?.length
    ? catalog.categorias
    : ["Todas", "Clubes brasileiros", "Clubes internacionais", "Seleções", "Retrô"];

  const products = useMemo(() => {
    let list: ProductDTO[];
    if (iaResult) {
      list = iaResult.ids.map((id) => getProduct(id)).filter(Boolean) as ProductDTO[];
    } else if (onlyFavs) {
      list = favs.map((id) => getProduct(id)).filter(Boolean) as ProductDTO[];
    } else {
      const q = norm(query).trim();
      list = catalog.products.filter((x) => {
        const okCat = catFilter === "Todas" || x.cat === catFilter || (catFilter === "Retrô" && x.k === "Retrô");
        const okKind = modelFilter === "Todos" || x.k === modelFilter;
        const hay = norm(`${x.n} ${x.k} ${x.cat || ""} ${x.fabricante || ""} ${x.temporada || ""} ${x.cor.join(" ")}`);
        return okCat && okKind && hay.includes(q);
      });
    }
    if (sort === "a") return [...list].sort((a, b) => a.p - b.p);
    if (sort === "d") return [...list].sort((a, b) => b.p - a.p);
    if (sort === "n") return [...list].sort((a, b) => a.n.localeCompare(b.n, "pt-BR"));
    return list;
  }, [catalog.products, catFilter, modelFilter, query, sort, iaResult, onlyFavs, favs, getProduct]);

  const buscarIA = async () => {
    const q = query.trim();
    if (q.length < 3) return;
    setIaBusy(true);
    try {
      const r = await apiCall<{ ids: number[]; resumo?: string }>("/api/busca", { q });
      setOnlyFavs(false);
      setIaResult({ ids: r.ids || [], resumo: r.resumo || "resultados para o seu pedido" });
    } catch {
      /* ignora erro e mantém busca local */
    } finally {
      setIaBusy(false);
    }
  };

  const handleArtMove = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
    e.currentTarget.style.setProperty("--my", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
  };

  const L = catalog.loja;

  return (
    <>
      <section className="hero" aria-label="Destaques da coleção">
        <video className="hero-video" autoPlay muted loop playsInline preload="auto" aria-hidden="true">
          <source src="/camisa.mp4" type="video/mp4" />
        </video>
        <div className="hero-scrim" aria-hidden="true" />
        <div className="hero-inner">
          <div className="hero-copy">
            <h1>Vista o jogo.</h1>
            <p>
              Camisas de clubes brasileiros, gigantes europeus, seleções e clássicas retrô. Estoque próprio e envio para todo o Brasil via Mercado Pago.
            </p>
            <div className="hero-cta-row">
              <a className="cta" href="#catalogo">Explorar coleção <span aria-hidden="true">→</span></a>
            </div>
            <div className="hero-note">
              {L.freteGratis ? `Frete grátis acima de ${brl(L.freteGratis)}. ` : ""}
              Parcele em até {L.parcelas}x. Pague pelo site ou peça pelo WhatsApp.
            </div>
          </div>
        </div>
      </section>

      <main id="catalogo">
        <div className="catalog-head">
          <h2>Kits icônicos. Visual novo.</h2>
          <div className="cat-tabs" role="group" aria-label="Filtrar por categoria">
            {cats.map((c) => (
              <button
                key={c}
                className="cat-tab"
                type="button"
                aria-pressed={!onlyFavs && catFilter === c}
                onClick={() => {
                  setOnlyFavs(false);
                  setIaResult(null);
                  setCatFilter(c);
                }}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="tools">
          <input
            id="q"
            type="search"
            placeholder="Buscar clube, seleção, cor ou temporada..."
            aria-label="Buscar camisa"
            autoComplete="off"
            maxLength={200}
            value={query}
            onChange={(e) => {
              setIaResult(null);
              setQuery(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && status.assistente && query.trim().split(/\s+/).length >= 4) {
                e.preventDefault();
                buscarIA();
              }
            }}
          />
          <select
            aria-label="Filtrar por modelo"
            value={modelFilter}
            onChange={(e) => {
              setIaResult(null);
              setModelFilter(e.target.value);
            }}
          >
            {catalog.kinds.map((k) => (
              <option key={k} value={k}>
                {k === "Todos" ? "Todos os modelos" : k}
              </option>
            ))}
          </select>
          {status.assistente && (
            <button className="ia" type="button" disabled={iaBusy} onClick={buscarIA}>
              {iaBusy ? "Buscando…" : "Busca inteligente"}
            </button>
          )}
          <select aria-label="Ordenar" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="">Ordenar</option>
            <option value="a">Menor preço</option>
            <option value="d">Maior preço</option>
            <option value="n">Nome (A–Z)</option>
          </select>
          <span id="found" aria-live="polite">
            {products.length
              ? `${products.length} ${products.length === 1 ? "camisa" : "camisas"}`
              : onlyFavs
              ? "Você ainda não favoritou nenhuma camisa."
              : "Nenhuma camisa encontrada."}
          </span>
        </div>

        {(iaResult || onlyFavs) && (
          <div id="iaresumo" aria-live="polite">
            <span>{onlyFavs ? `Meus favoritos (${favs.length})` : `Busca inteligente: ${iaResult?.resumo}`}</span>
            <button
              className="mini"
              type="button"
              style={{ padding: "6px 12px" }}
              onClick={() => {
                setOnlyFavs(false);
                setIaResult(null);
                setQuery("");
              }}
            >
              Ver todas
            </button>
          </div>
        )}

        <div className="grid">
          {products.map((x) => {
            const s = selectedSizes[x.id] || defaultSize(x);
            const zs = tamanhosDe(x);
            const temAlgum = zs.some((z) => tamDisponivel(x, z));
            const selDisp = tamDisponivel(x, s);
            const isFav = favs.includes(x.id);
            const meta = [x.k, x.temporada, x.fabricante].filter(Boolean).join(" · ");
            const href = urlProduto(x);

            return (
              <article className="card" key={x.id}>
                <button
                  className="fav-card"
                  type="button"
                  aria-pressed={isFav}
                  aria-label={isFav ? "Remover dos favoritos" : "Adicionar aos favoritos"}
                  onClick={() => toggleFav(x.id)}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                  </svg>
                </button>

                <Link className="art" href={href} aria-label={`Ver ${x.n} ${x.k}`} onMouseMove={handleArtMove}>
                  {(x.t || x.d) && (
                    <span className="tags">
                      {x.t && <span className="tag">{x.t}</span>}
                      {x.d && <span className="tag off">−{x.d}%</span>}
                    </span>
                  )}
                  <JerseyImage product={x} uid="g" />
                  {x.badge && <img className="club-wm" src={x.badge} alt="" loading="lazy" aria-hidden="true" />}
                </Link>

                <div className="info">
                  <div>
                    <h3><Link className="card-title-link" href={href}>{x.n}</Link></h3>
                    <div className="kind">{meta}</div>
                  </div>
                  <div className="sizes" role="group" aria-label="Tamanho">
                    {zs.map((z) => {
                      const ok = tamDisponivel(x, z);
                      return (
                        <button
                          key={z}
                          className="sz"
                          type="button"
                          aria-pressed={z === s && ok}
                          disabled={!ok}
                          title={ok ? undefined : "Tamanho esgotado"}
                          onClick={() => setSelectedSizes((prev) => ({ ...prev, [x.id]: z }))}
                        >
                          {z}
                        </button>
                      );
                    })}
                  </div>
                  <div className="card-foot">
                    <div className="price">
                      {x.d && <s className="old">{brl(x.p / (1 - x.d / 100))}</s>}
                      {brl(x.p)}
                      <span className="parc">ou {L.parcelas}x de {brl(x.p / L.parcelas)}</span>
                    </div>
                    <button
                      className="add"
                      type="button"
                      disabled={!(temAlgum && selDisp)}
                      onClick={() => addToCart(x, s, true)}
                    >
                      {temAlgum ? "+ Carrinho" : "Esgotado"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <section className="trust-strip" aria-label="Diferenciais da loja">
          <div className="trust-item">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /><path d="m3.3 7 8.7 5 8.7-5" /><path d="M12 22V12" /></svg>
            <div><h3>Estoque próprio + Curadoria</h3><p>Pronta entrega nos mais pedidos e catálogo via fornecedores homologados.</p></div>
          </div>
          <div className="trust-item">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" /><path d="M15 18H9" /><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14" /><circle cx="17" cy="18" r="2" /><circle cx="7" cy="18" r="2" /></svg>
            <div><h3>Envio nacional</h3><p>Frete por CEP na hora e postagem em até 2 dias úteis.</p></div>
          </div>
          <div className="trust-item">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m3 11 4-4-4-4" /><path d="M7 7h10a4 4 0 0 1 0 8h-1" /><path d="m21 13-4 4 4 4" /><path d="M17 17H7a4 4 0 0 1 0-8h1" /></svg>
            <div><h3>Troca facilitada</h3><p>Troca de tamanho em até 7 dias após o recebimento.</p></div>
          </div>
          <div className="trust-item">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect width="20" height="14" x="2" y="5" rx="2" /><line x1="2" x2="22" y1="10" y2="10" /></svg>
            <div><h3>Mercado Pago</h3><p>Pix, cartão em até 6x ou boleto em ambiente protegido.</p></div>
          </div>
        </section>

        <section className="help-grid" id="ajuda" aria-label="Como comprar e dúvidas">
          <div>
            <h2>Como funciona</h2>
            <ol className="help-steps">
              <li><b>Escolha</b> o clube, a versão e o tamanho — toque na camisa para ver detalhes e medidas.</li>
              <li><b>Calcule o frete</b> informando o CEP no carrinho e aplique cupom, se tiver.</li>
              <li><b>Finalize</b> pelo Mercado Pago (Pix, cartão ou boleto) ou pelo WhatsApp.</li>
              <li><b>Acompanhe</b> seu pedido em tempo real na página Rastrear pedido.</li>
            </ol>
          </div>
          <div id="faq">
            <h2>Dúvidas frequentes</h2>
            <details><summary>Como funciona o prazo de entrega?</summary><p>Itens de estoque próprio saem em até 2 dias úteis; itens sob encomenda têm o prazo informado no envio. O prazo estimado aparece no carrinho ao informar seu CEP.</p></details>
            <details><summary>Como escolho o tamanho ideal?</summary><p>Toque em qualquer camisa para abrir a tabela de medidas em centímetros. Na dúvida entre dois tamanhos, escolha o maior.</p></details>
            <details><summary>Posso trocar se não servir?</summary><p>Sim, troca de tamanho em até 7 dias após o recebimento. Veja os detalhes em <Link href="/trocas">Trocas e devoluções</Link>.</p></details>
            <details><summary>Quais são as formas de pagamento?</summary><p>Pix, cartão de crédito em até 6x ou boleto processados pelo Mercado Pago.</p></details>
          </div>
        </section>
      </main>
    </>
  );
}
