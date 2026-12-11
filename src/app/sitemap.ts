import type { MetadataRoute } from "next";
import { catalog } from "../../server/lib/catalog.ts";

const slugDe = (p: { id: number; n: string; k: string }) =>
  `${p.id}-${`${p.n} ${p.k}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}`;

export default function sitemap(): MetadataRoute.Sitemap {
  const site = (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const estaticas = ["/", "/rastreio", "/trocas", "/privacidade", "/termos"];
  return [
    ...estaticas.map((p) => ({ url: `${site}${p}` })),
    ...catalog.products.map((p) => ({ url: `${site}/produto/${slugDe(p)}` })),
  ];
}
