// Utilitários de autenticação segura (scrypt + JWT HS256 + cookie HttpOnly) usando apenas node:crypto.
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const COOKIE_NOME = "c10_session";
const TTL_SEGUNDOS = 60 * 60 * 24 * 30; // 30 dias

function segredo(): string {
  return process.env.JWT_SECRET || process.env.ADMIN_TOKEN || "camisa10-dev-fallback-secret-change-me";
}

export function hashSenha(senha: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(senha, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verificarSenha(senha: string, salvo: string): boolean {
  const partes = String(salvo || "").split(":");
  if (partes.length !== 2) return false;
  const [salt, esperado] = partes;
  const atual = scryptSync(senha, salt, 64);
  const alvo = Buffer.from(esperado, "hex");
  return atual.length === alvo.length && timingSafeEqual(atual, alvo);
}

const b64u = (v: string | Buffer) => Buffer.from(v).toString("base64url");

export function assinarToken(payload: { sub: string; email: string; role: string }): string {
  const header = b64u(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const exp = Math.floor(Date.now() / 1000) + TTL_SEGUNDOS;
  const body = b64u(JSON.stringify({ ...payload, exp }));
  const sig = createHmac("sha256", segredo()).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${sig}`;
}

export function verificarToken(token: string): { sub: string; email: string; role: string; exp: number } | null {
  const partes = String(token || "").split(".");
  if (partes.length !== 3) return null;
  const [header, body, sig] = partes;
  const esperado = createHmac("sha256", segredo()).update(`${header}.${body}`).digest();
  const recebido = Buffer.from(sig, "base64url");
  if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) return null;
  try {
    const dados = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!dados?.sub || typeof dados.exp !== "number" || dados.exp < Math.floor(Date.now() / 1000)) return null;
    return dados;
  } catch {
    return null;
  }
}

export function extrairToken(req: Request): string | null {
  const auth = req.headers.get("authorization") || "";
  if (auth.startsWith("Bearer ")) return auth.slice(7).trim();
  const cookie = req.headers.get("cookie") || "";
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${COOKIE_NOME}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}

export function lerSessao(req: Request) {
  const tok = extrairToken(req);
  return tok ? verificarToken(tok) : null;
}

export function headerCookie(req: Request, token: string | null): string {
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  if (!token) return `${COOKIE_NOME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`;
  return `${COOKIE_NOME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${TTL_SEGUNDOS}${secure}`;
}
