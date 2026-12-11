// Helper server-side (SSR) para buscar catálogo e estoque real direto do PostgreSQL com fallback para data/products.json.
import { catalog } from "../../server/lib/catalog.ts";
import { dbDisponivel, getPrisma } from "../../server/lib/db.ts";
import type { CatalogPayload, ProductDTO } from "./format.ts";

export async function getCatalogServer(): Promise<CatalogPayload> {
  if (dbDisponivel()) {
    try {
      const prisma = getPrisma();
      const rows = await prisma.product.findMany({
        where: { ativo: true },
        orderBy: { id: "asc" },
        include: {
          category: true,
          brand: true,
          variants: { include: { inventory: true, supplierProducts: { where: { disponivel: true } } } },
        },
      });
      if (rows.length > 0) {
        const baseById = new Map(catalog.products.map((x) => [x.id, x]));
        return {
          fonte: "postgresql",
          loja: catalog.loja,
          categorias: catalog.categorias,
          kinds: catalog.kinds,
          desc: catalog.desc,
          products: rows.map((p) => {
            const b = baseById.get(p.id);
            return {
              id: p.id,
              n: p.nome,
              clube: p.clube,
              k: p.modelo,
              cat: p.category?.nome || "Clubes brasileiros",
              temporada: p.temporada,
              fabricante: p.brand?.nome || "",
              versao: p.versao,
              p: p.precoCents / 100,
              d: p.descontoPct || undefined,
              t: p.etiqueta || undefined,
              a: b?.a,
              b: b?.b,
              c: (b as any)?.c,
              s: b?.s,
              cor: p.cores,
              img: p.imagemUrl,
              badge: p.escudoUrl,
              origem: p.origem === "SUPPLIER" ? "fornecedor" : "estoque_proprio",
              descricao: p.descricao || undefined,
              variantes: p.variants.map((v) => ({
                sku: v.sku,
                tamanho: v.tamanho,
                origem: v.origem === "SUPPLIER" ? "fornecedor" : "estoque_proprio",
                estoque: v.inventory ? Math.max(0, v.inventory.quantidade - v.inventory.reservado) : null,
                disponivel:
                  v.origem === "OWN_STOCK"
                    ? v.inventory
                      ? v.inventory.quantidade - v.inventory.reservado > 0
                      : false
                    : v.supplierProducts.length > 0,
              })),
            };
          }),
        };
      }
    } catch {
      /* fallback para JSON estático se o banco estiver indisponível no build */
    }
  }
  return { fonte: "json", ...(catalog as unknown as CatalogPayload) };
}

export async function getProductBySlugServer(slug: string): Promise<{ catalog: CatalogPayload; product: ProductDTO | null }> {
  const cat = await getCatalogServer();
  const m = String(slug || "").match(/^(\d+)/);
  const id = m ? Number(m[1]) : 0;
  return { catalog: cat, product: cat.products.find((p) => p.id === id) || null };
}
