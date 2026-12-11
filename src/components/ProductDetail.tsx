"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useStore } from "../context/StoreContext";
import {
  apiCall,
  brl,
  defaultSize,
  MEDIDAS,
  tamDisponivel,
  tamanhosDe,
  urlProduto,
  varianteDe,
  type ProductDTO,
} from "../lib/format";
import { JerseyImage } from "./JerseyImage";

export function ProductDetail({ product, related }: { product: ProductDTO; related: ProductDTO[] }) {
  const { catalog, addToCart, favs, toggleFav } = useStore();
  const [tam, setTam] = useState(() => defaultSize(product));
  const [msg, setMsg] = useState("");
  const [avals, setAvals] = useState<any>(null);

  useEffect(() => {
    apiCall(`/api/avaliacoes?produto=${product.id}`).then(setAvals).catch(() => setAvals({ total: 0, itens: [] }));
  }, [product.id]);

  const zs = tamanhosDe(product);
  const v = varianteDe(product, tam);
  const disponivel = tamDisponivel(product, tam);
  const isFav = favs.includes(product.id);
  const origemTxt = product.origem === "estoque_proprio" ? "Pronta entrega (estoque próprio)" : "Sob encomenda (fornecedor homologado)";
  const estoqueTxt = v
    ? v.disponivel
      ? v.estoque !== null
        ? `${v.estoque} un. disponíveis · SKU ${v.sku}`
        : `Disponível via fornecedor · SKU ${v.sku}`
      : "Tamanho esgotado"
    : origemTxt;

  const pills = [product.cat, product.temporada ? `Temp. ${product.temporada}` : "", product.fabricante, product.versao ? `Versão ${product.versao}` : "", origemTxt].filter(Boolean);
  const estrelas = (m: number) => "★★★★★".slice(0, Math.round(m)) + "☆☆☆☆☆".slice(0, 5 - Math.round(m));

  return (
    <main className="pdp-main">
      <nav className="pdp-crumb" aria-label="Navegação">
        <Link href="/">Início</Link>
        <span>/</span>
        <span>{product.cat || "Catálogo"}</span>
        <span>/</span>
        <strong>{product.n}</strong>
      </nav>

      <section className="pdp-grid">
        <div className="pdp-stage">
          {(product.t || product.d) && (
            <span className="tags">
              {product.t && <span className="tag">{product.t}</span>}
              {product.d && <span className="tag off">−{product.d}%</span>}
            </span>
          )}
          <JerseyImage product={product} uid="pdp" />
          {product.badge && <img className="pdp-badge" src={product.badge} alt="" aria-hidden="true" />}
        </div>

        <div className="pdp-info">
          <h1>{product.n}</h1>
          <div className="kind" style={{ fontSize: 15 }}>{product.k}</div>
          <div className="meta-pills">
            {pills.map((t, i) => <span className="meta-pill" key={i}>{t}</span>)}
          </div>
          <div className="pdp-price">
            {product.d && <s className="old">{brl(product.p / (1 - product.d / 100))}</s>}
            {brl(product.p)}
            <span className="parc">ou {catalog.loja.parcelas}x de {brl(product.p / catalog.loja.parcelas)} no Mercado Pago</span>
          </div>
          <p>{product.descricao || catalog.desc[product.k] || ""}</p>
          <div className={`pdp-stock ${disponivel ? "ok" : "off"}`}>{estoqueTxt}</div>

          <div className="sizes" role="group" aria-label="Escolha o tamanho">
            {zs.map((z) => {
              const ok = tamDisponivel(product, z);
              return (
                <button
                  key={z}
                  className="sz"
                  type="button"
                  aria-pressed={z === tam && ok}
                  disabled={!ok}
                  title={ok ? undefined : "Esgotado"}
                  onClick={() => setTam(z)}
                >
                  {z}
                </button>
              );
            })}
          </div>

          <div className="pdp-actions">
            <button
              className="btn pri"
              type="button"
              disabled={!disponivel}
              onClick={() => {
                addToCart(product, tam, true);
                setMsg(`Adicionada ao carrinho (tam. ${tam}).`);
              }}
            >
              {disponivel ? "Adicionar ao carrinho" : "Tamanho esgotado"}
            </button>
            <button className="btn sec" type="button" aria-pressed={isFav} onClick={() => toggleFav(product.id)}>
              {isFav ? "♥ Favorito" : "♡ Favoritar"}
            </button>
            <button
              className="btn sec"
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(window.location.href).catch(() => {});
                setMsg("Link copiado para a área de transferência.");
              }}
            >
              Copiar link
            </button>
          </div>

          {msg && <div className="msg ok" aria-live="polite">{msg}</div>}

          <table>
            <thead>
              <tr><th>Tamanho</th><th>Largura × altura (cm)</th></tr>
            </thead>
            <tbody>
              {zs.map((z) => (
                <tr key={z} className={z === tam ? "on" : undefined}>
                  <td>{z}</td>
                  <td>{MEDIDAS[z]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="pdp-extra">
        <h2>Avaliações verificadas</h2>
        {!avals ? (
          <p className="muted">Carregando avaliações…</p>
        ) : !avals.total ? (
          <p className="muted">Ainda não há avaliações desta camisa. Quem comprou pode avaliar em “Rastrear pedido” após a entrega.</p>
        ) : (
          <div>
            <p>
              <span className="estrelas" aria-hidden="true">{estrelas(avals.media)}</span>{" "}
              <b>{String(avals.media).replace(".", ",")}</b> de 5 · {avals.total} {avals.total === 1 ? "avaliação" : "avaliações"}
            </p>
            {avals.itens.map((a: any, i: number) => (
              <div className="aval" key={i}>
                <span className="estrelas">{estrelas(a.nota)}</span> <b>{a.nome}</b>{" "}
                <small>{new Date(a.em).toLocaleDateString("pt-BR")}</small>
                {a.texto && <p>{a.texto}</p>}
              </div>
            ))}
          </div>
        )}

        <h2 style={{ marginTop: 40 }}>Você também pode gostar</h2>
        <div className="grid" style={{ marginTop: 16 }}>
          {related.map((p) => (
            <article className="card" key={p.id}>
              <Link className="art" href={urlProduto(p)}>
                <JerseyImage product={p} uid="rel" />
              </Link>
              <div className="info">
                <div>
                  <h3><Link className="card-title-link" href={urlProduto(p)}>{p.n}</Link></h3>
                  <div className="kind">{p.k}</div>
                </div>
                <div className="card-foot">
                  <div className="price">{brl(p.p)}</div>
                  <Link className="add" href={urlProduto(p)} style={{ textDecoration: "none" }}>Ver</Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
