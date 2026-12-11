// GET /api/oauth?provider=google|apple — inicia login social e processa o callback OAuth 2.0.
// Persiste ou vincula o usuário no PostgreSQL (Prisma) e emite cookie HttpOnly JWT (c10_session).
import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { erro, origem } from "../lib/http.ts";
import { dbDisponivel, getPrisma } from "../lib/db.ts";
import { getStoreSafe, lerJSON } from "../lib/store.ts";
import { assinarToken, hashSenha, headerCookie } from "../lib/auth.ts";

const STATE_COOKIE = "c10_oauth_state";

export const oauthStatus = () => ({
  google: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  apple: Boolean(process.env.APPLE_CLIENT_ID),
});

function lerCookie(req: Request, nome: string): string | null {
  const c = req.headers.get("cookie") || "";
  const m = c.match(new RegExp(`(?:^|;\\s*)${nome}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}

function redirect(destino: string, cookies: string[] = []): Response {
  const headers = new Headers({ location: destino, "cache-control": "no-store" });
  for (const ck of cookies) headers.append("set-cookie", ck);
  return new Response(null, { status: 302, headers });
}

function stateIgual(a: string | null, b: string | null): boolean {
  if (!a || !b) return false;
  const ba = Buffer.from(a), bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

async function upsertUsuarioSocial({
  provider,
  oauthId,
  email,
  nome,
  sobrenome,
}: {
  provider: string;
  oauthId: string;
  email: string;
  nome: string;
  sobrenome?: string;
}) {
  const emailNorm = email.trim().toLowerCase();
  if (dbDisponivel()) {
    const prisma = getPrisma();
    const existente = await prisma.user.findUnique({ where: { email: emailNorm } });
    if (existente) {
      const updated = await prisma.user.update({
        where: { id: existente.id },
        data: { oauthProvider: provider, oauthId },
      });
      return { id: updated.id, email: updated.email, role: updated.role };
    }
    const created = await prisma.user.create({
      data: {
        nome: nome || emailNorm.split("@")[0],
        sobrenome: sobrenome || null,
        email: emailNorm,
        oauthProvider: provider,
        oauthId,
        aceitouTermosEm: new Date(),
        passwordHash: hashSenha(randomBytes(24).toString("hex")),
        role: "CUSTOMER",
      },
    });
    return { id: created.id, email: created.email, role: created.role };
  }
  const store = await getStoreSafe("usuarios");
  const existente = await lerJSON(store, `email:${emailNorm}`);
  const u = existente
    ? { ...existente, oauthProvider: provider, oauthId }
    : {
        id: randomUUID(),
        nome: nome || emailNorm.split("@")[0],
        sobrenome: sobrenome || "",
        email: emailNorm,
        oauthProvider: provider,
        oauthId,
        role: "CUSTOMER",
        passwordHash: hashSenha(randomBytes(24).toString("hex")),
      };
  await store.setJSON(`email:${emailNorm}`, u);
  return { id: u.id, email: u.email, role: u.role };
}

export default async (req: Request) => {
  if (req.method !== "GET") return erro("Método não permitido.", 405);
  const url = new URL(req.url);
  const provider = String(url.searchParams.get("provider") || "").toLowerCase();
  const site = origem(req);
  const secure = url.protocol === "https:" ? "; Secure" : "";

  if (provider !== "google" && provider !== "apple") {
    return erro("Provedor OAuth inválido.", 400);
  }

  const st = oauthStatus();
  if ((provider === "google" && !st.google) || (provider === "apple" && !st.apple)) {
    if (url.searchParams.get("format") === "json") return erro(`Login com ${provider} não configurado.`, 503);
    return redirect(`${site}/conta.html?oauth=indisponivel&provider=${provider}`);
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const callbackUrl = `${site}/api/oauth?provider=${provider}`;

  // Etapa 1: inicia redirecionamento OAuth com proteção CSRF (state)
  if (!code) {
    const novoState = randomBytes(20).toString("hex");
    const cookieState = `${STATE_COOKIE}=${novoState}; HttpOnly; Path=/; SameSite=Lax; Max-Age=600${secure}`;
    if (provider === "google") {
      const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      authUrl.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID!);
      authUrl.searchParams.set("redirect_uri", callbackUrl);
      authUrl.searchParams.set("response_type", "code");
      authUrl.searchParams.set("scope", "openid email profile");
      authUrl.searchParams.set("state", novoState);
      return redirect(authUrl.toString(), [cookieState]);
    }
    const appleUrl = new URL("https://appleid.apple.com/auth/authorize");
    appleUrl.searchParams.set("client_id", process.env.APPLE_CLIENT_ID!);
    appleUrl.searchParams.set("redirect_uri", callbackUrl);
    appleUrl.searchParams.set("response_type", "code");
    appleUrl.searchParams.set("scope", "name email");
    appleUrl.searchParams.set("state", novoState);
    return redirect(appleUrl.toString(), [cookieState]);
  }

  // Etapa 2: callback OAuth — valida state contra o cookie
  const limparState = `${STATE_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`;
  if (!stateIgual(state, lerCookie(req, STATE_COOKIE))) {
    return redirect(`${site}/conta.html?oauth=erro&provider=${provider}`, [limparState]);
  }

  if (provider === "google") {
    try {
      const tkResp = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: process.env.GOOGLE_CLIENT_ID!,
          client_secret: process.env.GOOGLE_CLIENT_SECRET!,
          redirect_uri: callbackUrl,
          grant_type: "authorization_code",
        }).toString(),
        signal: AbortSignal.timeout(8000),
      });
      if (!tkResp.ok) throw new Error("token_exchange_failed");
      const tk = await tkResp.json();
      const userResp = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
        headers: { authorization: `Bearer ${tk.access_token}` },
        signal: AbortSignal.timeout(8000),
      });
      if (!userResp.ok) throw new Error("userinfo_failed");
      const profile = await userResp.json();
      if (!profile?.email || !profile?.sub) throw new Error("incomplete_profile");

      const u = await upsertUsuarioSocial({
        provider: "google",
        oauthId: String(profile.sub),
        email: String(profile.email),
        nome: String(profile.given_name || profile.name || ""),
        sobrenome: String(profile.family_name || ""),
      });
      const jwt = assinarToken({ sub: u.id, email: u.email, role: u.role });
      return redirect(`${site}/`, [limparState, headerCookie(req, jwt)]);
    } catch {
      return redirect(`${site}/conta.html?oauth=erro&provider=google`, [limparState]);
    }
  }

  return redirect(`${site}/conta.html?oauth=indisponivel&provider=apple`, [limparState]);
};

export const config = { path: "/api/oauth" };
