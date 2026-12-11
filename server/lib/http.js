import { createHash, timingSafeEqual } from "node:crypto";
import { getStoreSafe } from "./store.js";

const CABECALHOS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};

export const json = (dados, status = 200) =>
  new Response(JSON.stringify(dados), { status, headers: CABECALHOS });

export const erro = (mensagem, status = 400, extra = {}) => json({ erro: mensagem, ...extra }, status);

// Lê o corpo JSON com limite de tamanho (evita abuso).
export async function lerJson(req, limite = 20_000) {
  try {
    const texto = await req.text();
    if (texto.length > limite) return null;
    const dado = JSON.parse(texto);
    return dado && typeof dado === "object" ? dado : null;
  } catch {
    return null;
  }
}

export function ipDe(req) {
  const h = req.headers;
  return (
    h.get("x-vercel-forwarded-for")?.split(",")[0].trim() ||
    h.get("x-real-ip") ||
    h.get("x-nf-client-connection-ip") ||
    (h.get("x-forwarded-for") || "").split(",")[0].trim() ||
    "desconhecido"
  );
}

// Guardamos só um hash do IP (privacidade / LGPD).
export const ipHash = (req) => createHash("sha256").update(ipDe(req)).digest("hex").slice(0, 16);

const hoje = () => new Date().toISOString().slice(0, 10);

// Contador diário simples. Retorna false quando o limite foi atingido.
export async function limitar(chave, max) {
  try {
    const store = await getStoreSafe("limites");
    const k = `${hoje()}/${chave}`;
    const n = Number((await store.get(k)) || 0);
    if (n >= max) return false;
    await store.set(k, String(n + 1));
    return true;
  } catch (e) {
    console.error("limitar falhou (liberando):", e?.message);
    return true;
  }
}

export async function contagem(chave) {
  try {
    const store = await getStoreSafe("limites");
    return Number((await store.get(`${hoje()}/${chave}`)) || 0);
  } catch {
    return 0;
  }
}

export function iguais(a, b) {
  const x = Buffer.from(String(a ?? ""));
  const y = Buffer.from(String(b ?? ""));
  return x.length === y.length && timingSafeEqual(x, y);
}

export function origem(req) {
  return (process.env.SITE_URL || new URL(req.url).origin).replace(/\/$/, "");
}

export const limpar = (v, max = 200) =>
  String(v ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .trim()
    .slice(0, max);
