// Popula o PostgreSQL com categorias, marcas, fornecedores, 60 camisas, variantes (SKU por tamanho) e estoque inicial.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalogo = JSON.parse(fs.readFileSync(path.join(raiz, "data/products.json"), "utf8"));

const slugify = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function main() {
  const fornecedoresBase = [
    { nome: "Dutra Imports", modelo: "hibrido", prazoDias: 3 },
    { nome: "Guigol Sports", modelo: "dropshipping", prazoDias: 4 },
    { nome: "FG Atacado", modelo: "atacado", prazoDias: 3 },
  ];
  const suppliers = [];
  for (const f of fornecedoresBase) {
    suppliers.push(
      await prisma.supplier.upsert({
        where: { nome: f.nome },
        update: { modelo: f.modelo, prazoDias: f.prazoDias },
        create: f,
      })
    );
  }

  for (const p of catalogo.products) {
    const catNome = p.cat || "Clubes brasileiros";
    const category = await prisma.category.upsert({
      where: { nome: catNome },
      update: {},
      create: { nome: catNome, slug: slugify(catNome) },
    });

    const fabNome = p.fabricante || "Oficial";
    const brand = await prisma.brand.upsert({
      where: { nome: fabNome },
      update: {},
      create: { nome: fabNome },
    });

    const origem = p.origem === "fornecedor" ? "SUPPLIER" : "OWN_STOCK";
    const precoCents = Math.round(p.p * 100);
    const custoCents = Math.round(precoCents * 0.44);

    await prisma.product.upsert({
      where: { id: p.id },
      update: {
        nome: p.n,
        clube: p.clube || p.n,
        modelo: p.k,
        temporada: p.temporada || "24/25",
        versao: p.versao || "Torcedor",
        descricao: p.descricao || null,
        precoCents,
        descontoPct: p.d || 0,
        etiqueta: p.t || null,
        cores: p.cor || [],
        imagemUrl: p.img || null,
        escudoUrl: p.badge || null,
        origem,
        categoryId: category.id,
        brandId: brand.id,
      },
      create: {
        id: p.id,
        nome: p.n,
        clube: p.clube || p.n,
        modelo: p.k,
        temporada: p.temporada || "24/25",
        versao: p.versao || "Torcedor",
        descricao: p.descricao || null,
        precoCents,
        descontoPct: p.d || 0,
        etiqueta: p.t || null,
        cores: p.cor || [],
        imagemUrl: p.img || null,
        escudoUrl: p.badge || null,
        origem,
        categoryId: category.id,
        brandId: brand.id,
      },
    });

    const tamanhos = p.k === "Infantil" ? ["4", "6", "8", "10"] : ["P", "M", "G", "GG"];
    for (const tam of tamanhos) {
      const sku = `C10-${String(p.id).padStart(3, "0")}-${tam}`;
      const variant = await prisma.productVariant.upsert({
        where: { sku },
        update: { custoCents, origem },
        create: { sku, productId: p.id, tamanho: tam, custoCents, origem },
      });

      if (origem === "OWN_STOCK") {
        await prisma.inventory.upsert({
          where: { variantId: variant.id },
          update: {},
          create: { variantId: variant.id, local: "estoque_principal", quantidade: 10 },
        });
      } else {
        const sup = suppliers[p.id % suppliers.length];
        await prisma.supplierProduct.upsert({
          where: { supplierId_variantId: { supplierId: sup.id, variantId: variant.id } },
          update: { custoCents, disponivel: true },
          create: { supplierId: sup.id, variantId: variant.id, custoCents, disponivel: true },
        });
      }
    }
  }

  console.log(`Seed concluído: ${catalogo.products.length} produtos, variantes, estoque e ${suppliers.length} fornecedores gravados no PostgreSQL.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
