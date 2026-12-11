// GET /api/produtos — catálogo com variantes, estoque próprio e disponibilidade de fornecedores (PostgreSQL + fallback JSON).
import { erro, json } from "../lib/http.ts";
import { catalog } from "../lib/catalog.ts";
import { dbDisponivel, getPrisma } from "../lib/db.ts";

export default async (req: Request) => {
  if (req.method !== "GET") return erro("Método não permitido.", 405);

  if (dbDisponivel()) {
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
      return json({
        fonte: "postgresql",
        loja: catalog.loja,
        categorias: catalog.categorias,
        kinds: catalog.kinds,
        desc: catalog.desc,
        products: rows.map((p) => ({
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
            disponivel: v.origem === "OWN_STOCK" ? (v.inventory ? v.inventory.quantidade - v.inventory.reservado > 0 : false) : v.supplierProducts.length > 0,
          })),
        })),
      });
    }
  }

  return json({ fonte: "json", ...catalog });
};

export const config = { path: "/api/produtos" };
