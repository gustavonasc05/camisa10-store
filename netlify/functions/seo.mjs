// /robots.txt e /sitemap.xml gerados com o endereço real do site.
import { origem } from "../lib/http.js";

const PAGINAS = ["/", "/rastreio.html", "/trocas.html", "/privacidade.html", "/termos.html"];

export default async (req) => {
  const site = origem(req);
  const { pathname } = new URL(req.url);
  if (pathname === "/robots.txt") {
    return new Response(`User-agent: *\nAllow: /\nDisallow: /admin.html\nDisallow: /api/\nDisallow: /pedido.html\n\nSitemap: ${site}/sitemap.xml\n`, {
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
    });
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGINAS.map((p) => `  <url><loc>${site}${p}</loc></url>`).join("\n")}\n</urlset>\n`;
  return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
};

export const config = { path: ["/robots.txt", "/sitemap.xml"] };
