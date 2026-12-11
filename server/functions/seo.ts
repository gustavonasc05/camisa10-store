// /robots.txt e /sitemap.xml gerados com o endereço real do site (inclui páginas dedicadas de produtos).
import { origem } from "../lib/http.ts";
import { catalog } from "../lib/catalog.ts";

const PAGINAS = ["/", "/rastreio.html", "/trocas.html", "/privacidade.html", "/termos.html"];
const slugDe = (p: { id: number; n: string; k: string }) =>
  `${p.id}-${`${p.n} ${p.k}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;

export default async (req: Request) => {
  const site = origem(req);
  const { pathname } = new URL(req.url);
  if (pathname === "/robots.txt") {
    return new Response(`User-agent: *\nAllow: /\nDisallow: /admin.html\nDisallow: /api/\nDisallow: /pedido.html\nDisallow: /conta.html\n\nSitemap: ${site}/sitemap.xml\n`, {
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
    });
  }
  const urls = [...PAGINAS, ...catalog.products.map((p) => `/produto/${slugDe(p)}`)];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((p) => `  <url><loc>${site}${p}</loc></url>`).join("\n")}\n</urlset>\n`;
  return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
};

export const config = { path: ["/robots.txt", "/sitemap.xml"] };
