// GET /api/auth -> retorna usuário logado pela sessão (cookie HttpOnly ou Bearer)
// POST /api/auth -> acao: "register" | "login" | "profile" | "logout"
// Persiste em PostgreSQL (Prisma) quando DATABASE_URL está configurado, ou em store.ts nos testes.
import { randomUUID } from "node:crypto";
import { erro, ipHash, json, lerJson, limitar } from "../lib/http.ts";
import { dbDisponivel, getPrisma } from "../lib/db.ts";
import { getStoreSafe, lerJSON } from "../lib/store.ts";
import { assinarToken, hashSenha, headerCookie, lerSessao, verificarSenha } from "../lib/auth.ts";

interface UsuarioSalvo {
  id: string;
  nome: string;
  email: string;
  telefone?: string | null;
  cep?: string | null;
  role: string;
  passwordHash: string;
}

const emailNorm = (e: unknown) => String(e || "").trim().toLowerCase();
const emailValido = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 120;
const publico = (u: UsuarioSalvo) => ({
  id: u.id,
  nome: u.nome,
  email: u.email,
  telefone: u.telefone || "",
  cep: u.cep || "",
  role: u.role,
});

function jsonComCookie(req: Request, dados: unknown, token: string | null, status = 200) {
  const r = json(dados, status);
  r.headers.set("set-cookie", headerCookie(req, token));
  return r;
}

async function buscarPorEmail(email: string): Promise<UsuarioSalvo | null> {
  if (dbDisponivel()) {
    const prisma = getPrisma();
    const u = await prisma.user.findUnique({ where: { email }, include: { addresses: { where: { isDefault: true }, take: 1 } } });
    if (!u) return null;
    return { id: u.id, nome: u.nome, email: u.email, telefone: u.telefone, cep: u.addresses[0]?.cep || "", role: u.role, passwordHash: u.passwordHash };
  }
  const store = await getStoreSafe("usuarios");
  return lerJSON(store, email);
}

async function salvarUsuario(u: UsuarioSalvo, novo: boolean): Promise<UsuarioSalvo> {
  if (dbDisponivel()) {
    const prisma = getPrisma();
    if (novo) {
      const created = await prisma.user.create({
        data: {
          nome: u.nome,
          email: u.email,
          telefone: u.telefone || null,
          passwordHash: u.passwordHash,
          role: "CUSTOMER",
          ...(u.cep ? { addresses: { create: { cep: u.cep, rua: "", numero: "", bairro: "", cidade: "", uf: "", isDefault: true } } } : {}),
        },
      });
      return { ...u, id: created.id };
    }
    await prisma.user.update({
      where: { email: u.email },
      data: { nome: u.nome, telefone: u.telefone || null },
    });
    if (u.cep) {
      const def = await prisma.address.findFirst({ where: { userId: u.id, isDefault: true } });
      if (def) await prisma.address.update({ where: { id: def.id }, data: { cep: u.cep } });
      else await prisma.address.create({ data: { userId: u.id, cep: u.cep, rua: "", numero: "", bairro: "", cidade: "", uf: "", isDefault: true } });
    }
    return u;
  }
  const store = await getStoreSafe("usuarios");
  await store.setJSON(u.email, u);
  return u;
}

export default async (req: Request) => {
  if (req.method === "GET") {
    const sessao = lerSessao(req);
    if (!sessao) return json({ usuario: null });
    const u = await buscarPorEmail(sessao.email);
    return json({ usuario: u ? publico(u) : null });
  }

  if (req.method !== "POST") return erro("Método não permitido.", 405);

  if (!(await limitar(`auth:${ipHash(req)}`, 40)))
    return erro("Muitas tentativas hoje. Tente novamente mais tarde.", 429);

  const b = await lerJson(req);
  if (!b) return erro("Requisição inválida.");
  const acao = String(b.acao || "");

  if (acao === "logout") {
    return jsonComCookie(req, { ok: true }, null);
  }

  if (acao === "register") {
    const nome = String(b.nome || "").trim();
    const email = emailNorm(b.email);
    const senha = String(b.senha || "");
    const telefone = String(b.telefone || "").replace(/\D/g, "").slice(0, 11);
    const cep = String(b.cep || "").replace(/\D/g, "").slice(0, 8);
    if (nome.length < 2 || nome.length > 80) return erro("Informe seu nome completo.");
    if (!emailValido(email)) return erro("Informe um e-mail válido.");
    if (senha.length < 6 || senha.length > 100) return erro("A senha deve ter pelo menos 6 caracteres.");

    const existente = await buscarPorEmail(email);
    if (existente) return erro("Já existe uma conta com este e-mail. Faça login.", 409);

    const novo = await salvarUsuario(
      { id: randomUUID(), nome, email, telefone, cep, role: "CUSTOMER", passwordHash: hashSenha(senha) },
      true
    );
    const token = assinarToken({ sub: novo.id, email: novo.email, role: novo.role });
    return jsonComCookie(req, { usuario: publico(novo), token }, token, 201);
  }

  if (acao === "login") {
    const email = emailNorm(b.email);
    const senha = String(b.senha || "");
    if (!emailValido(email) || !senha) return erro("Informe e-mail e senha.");

    const u = await buscarPorEmail(email);
    if (!u || !verificarSenha(senha, u.passwordHash)) return erro("E-mail ou senha incorretos.", 401);

    const token = assinarToken({ sub: u.id, email: u.email, role: u.role });
    return jsonComCookie(req, { usuario: publico(u), token }, token);
  }

  if (acao === "profile") {
    const sessao = lerSessao(req);
    if (!sessao) return erro("Faça login para atualizar seu cadastro.", 401);
    const u = await buscarPorEmail(sessao.email);
    if (!u) return erro("Conta não encontrada.", 404);

    const nome = String(b.nome || u.nome).trim();
    const telefone = String(b.telefone ?? u.telefone ?? "").replace(/\D/g, "").slice(0, 11);
    const cep = String(b.cep ?? u.cep ?? "").replace(/\D/g, "").slice(0, 8);
    if (nome.length < 2 || nome.length > 80) return erro("Informe seu nome completo.");

    const atualizado = await salvarUsuario({ ...u, nome, telefone, cep }, false);
    return json({ usuario: publico(atualizado) });
  }

  return erro("Ação inválida.");
};

export const config = { path: "/api/auth" };
