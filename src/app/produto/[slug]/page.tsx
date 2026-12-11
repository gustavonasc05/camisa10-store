import type { Metadata } from "next";
import Link from "next/link";
import { getProductBySlugServer } from "../../../lib/catalog-server";
import { brl } from "../../../lib/format";
import { ProductDetail } from "../../../components/ProductDetail";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { catalog, product } = await getProductBySlugServer(slug);
  if (!product) return { title: "Produto não encontrado — Camisa 10 Store" };
  return {
    title: `${product.n} (${product.k}) — ${catalog.loja.nome}`,
    description: `${product.n} ${product.k} por ${brl(product.p)}. ${product.descricao || catalog.desc[product.k] || ""}`,
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { catalog, product } = await getProductBySlugServer(slug);

  if (!product) {
    return (
      <main className="pdp-main">
        <div className="cartao">
          <h1>Camisa não encontrada</h1>
          <p className="muted">Este modelo pode ter sido removido do catálogo.</p>
          <p><Link className="btn pri" href="/" style={{ display: "inline-block", width: "auto", padding: "12px 22px" }}>Voltar ao catálogo</Link></p>
        </div>
      </main>
    );
  }

  const related = catalog.products
    .filter((p) => p.id !== product.id)
    .map((p) => ({
      p,
      s: (p.clube === product.clube ? 4 : 0) + (p.cat === product.cat ? 2 : 0) + (p.k === product.k ? 1 : 0),
    }))
    .sort((a, b) => b.s - a.s || a.p.id - b.p.id)
    .slice(0, 4)
    .map((o) => o.p);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${product.n} — ${product.k}`,
    image: product.img || undefined,
    brand: product.fabricante ? { "@type": "Brand", name: product.fabricante } : undefined,
    description: product.descricao || catalog.desc[product.k] || "",
    offers: {
      "@type": "Offer",
      priceCurrency: "BRL",
      price: product.p.toFixed(2),
      availability: "https://schema.org/InStock",
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <ProductDetail product={product} related={related} />
    </>
  );
}
