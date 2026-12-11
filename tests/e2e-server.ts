// Servidor local para testar o site no navegador, SEM internet e SEM chaves reais:
// serve dist/, roteia /api/* para as funções em server/ e simula Mercado Pago, Melhor Envio, Resend e Claude.
// Uso:  node tests/e2e-server.mjs [porta]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const porta = Number(process.argv[2] || 8899);

Object.assign(process.env, {
  C10_MEMORY_STORE: process.env.DATABASE_URL ? "0" : "1", MP_ACCESS_TOKEN: "APP_USR-teste", ANTHROPIC_API_KEY: "sk-teste", ME_TOKEN: "me-teste",
  ORIGEM_CEP: "68625000", ADMIN_TOKEN: "senha-super-segura-123", OWNER_EMAIL: "dono@loja.test",
});

export const registro = { preferencias: [], emails: [], claude: [], pagamentos: {} };
const realFetch = globalThis.fetch;
globalThis.fetch = async (url: any, opts: any = {}) => {
  url = String(url);
  const corpo = opts.body ? JSON.parse(opts.body) : null;
  const ok = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json" } });
  if (url.includes("/api/v2/me/shipment/calculate"))
    return ok([
      { id: 1, name: "PAC", price: "22.00", delivery_time: 9, delivery_range: { min: 7, max: 9 }, company: { name: "Correios" } },
      { id: 2, name: ".Package", price: "35.50", delivery_time: 5, company: { name: "Jadlog" } },
    ]);
  if (url === "https://api.mercadopago.com/checkout/preferences") {
    registro.preferencias.push(corpo);
    return ok({ id: "pref-1", init_point: "https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=pref-1" }, 201);
  }
  const m = url.match(/api\.mercadopago\.com\/v1\/payments\/(\d+)/);
  if (m) return registro.pagamentos[m[1]] ? ok(registro.pagamentos[m[1]]) : ok({}, 404);
  if (url === "https://api.resend.com/emails") { registro.emails.push(corpo); return ok({ id: "e" }); }
  if (url === "https://api.anthropic.com/v1/messages") {
    registro.claude.push(corpo);
    const sistema = corpo.system || "";
    if (sistema.includes("mecanismo de busca")) return ok({ content: [{ type: "text", text: '{"ids":[6,7,16],"resumo":"Retrôs amarelas e azuis para presente"}' }] });
    return ok({ content: [{ type: "text", text: "Para 1,75 m, o tamanho M costuma servir bem. Veja esta opção: {{p:3}}\n- Confira a tabela de medidas" }] });
  }
  return realFetch(url, opts);
};

const handlers = new Map();
for (const f of fs.readdirSync(path.join(raiz, "server/functions"))) {
  const mod = await import(pathToFileURL(path.join(raiz, "server/functions", f)).href);
  for (const p of [].concat(mod.config?.path || [])) handlers.set(p, mod.default);
}

const tipos: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

export const servidor = http.createServer(async (rq, rs) => {
  const url = new URL(rq.url, `http://localhost:${porta}`);
  const h = handlers.get(url.pathname);
  if (h) {
    const chunks = [];
    for await (const c of rq) chunks.push(c);
    const body = ["GET", "HEAD"].includes(rq.method) ? undefined : Buffer.concat(chunks);
    const resp = await h(new Request(url, { method: rq.method, headers: { ...(rq.headers as Record<string, string>), "x-nf-client-connection-ip": "127.0.0.1" }, body }));
    rs.writeHead(resp.status, Object.fromEntries(resp.headers));
    return rs.end(Buffer.from(await resp.arrayBuffer()));
  }
  const rota = url.pathname === "/" ? "index.html" : /^\/produto\/.+/.test(url.pathname) ? "produto.html" : url.pathname;
  let arquivo = path.join(raiz, "dist", rota);
  if (!arquivo.startsWith(path.join(raiz, "dist")) || !fs.existsSync(arquivo) || fs.statSync(arquivo).isDirectory()) { rs.writeHead(404); return rs.end("404"); }
  const mime = tipos[path.extname(arquivo)] || "application/octet-stream";
  const stat = fs.statSync(arquivo);
  const range = rq.headers.range;
  if (range && mime.startsWith("video/")) {
    const m = range.match(/bytes=(\d+)-(\d*)/);
    const start = m ? Number(m[1]) : 0;
    const end = m && m[2] ? Math.min(Number(m[2]), stat.size - 1) : stat.size - 1;
    rs.writeHead(206, {
      "content-type": mime,
      "content-range": `bytes ${start}-${end}/${stat.size}`,
      "accept-ranges": "bytes",
      "content-length": String(end - start + 1),
      "cache-control": "no-store",
    });
    return fs.createReadStream(arquivo, { start, end }).pipe(rs);
  }
  rs.writeHead(200, { "content-type": mime, "content-length": String(stat.size), "accept-ranges": "bytes", "cache-control": "no-store" });
  fs.createReadStream(arquivo).pipe(rs);
});

if (process.argv[1] === fileURLToPath(import.meta.url)) servidor.listen(porta, () => console.log(`http://localhost:${porta}`));
