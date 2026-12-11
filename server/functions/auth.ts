// GET /api/auth -> retorna usuário logado pela sessão (cookie HttpOnly ou Bearer)
// POST /api/auth -> acao: "check-doc" | "register" | "login" | "forgot" | "profile" | "logout"
// Persiste em PostgreSQL (Prisma) quando DATABASE_URL está configurado, ou em store.ts nos testes.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { erro, ipHash, json, lerJson, limitar, origem } from "../lib/http.ts";
import { dbDisponivel, getPrisma } from "../lib/db.ts";
import { getStoreSafe, lerJSON } from "../lib/store.ts";
import { assinarToken, hashSenha, headerCookie, lerSessao, verificarSenha } from "../lib/auth.ts";
import { enviarEmail } from "../lib/mail.ts";

interface UsuarioSalvo {
  id: string;
  nome: string;
  sobrenome?: string | null;
  cpfCnpj?: string | null;
  dataNascimento?: string | null;
  genero?: string | null;
  email: string;
  telefone?: string | null;
  cep?: string | null;
  aceitaMarketing?: boolean;
  aceitouTermosEm?: string | null;
  role: string;
  passwordHash: string;
}

const GENEROS_VALIDOS = new Set(["", "masculino", "feminino", "nao_binario", "prefiro_nao_informar"]);
const emailNorm = (e: unknown) => String(e || "").trim().toLowerCase();
const emailValido = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 120;
const soDigitos = (v: unknown) => String(v || "").replace(/\D/g, "");

export function validarCpf(cpf: string): boolean {
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  let soma = 0;
  for (let i = 0; i < 9; i++) soma += Number(cpf[i]) * (10 - i);
  let d1 = (soma * 10) % 11;
  if (d1 === 10) d1 = 0;
  if (d1 !== Number(cpf[9])) return false;
  soma = 0;
  for (let i = 0; i < 10; i++) soma += Number(cpf[i]) * (11 - i);
  let d2 = (soma * 10) % 11;
  if (d2 === 10) d2 = 0;
  return d2 === Number(cpf[10]);
}

export function validarCnpj(cnpj: string): boolean {
  if (!/^\d{14}$/.test(cnpj) || /^(\d)\1{13}$/.test(cnpj)) return false;
  const calc = (base: string, pesos: number[]) => {
    const r = base.split("").reduce((s, d, i) => s + Number(d) * pesos[i], 0) % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const d1 = calc(cnpj.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = calc(cnpj.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return d1 === Number(cnpj[12]) && d2 === Number(cnpj[13]);
}

export function validarCpfCnpj(doc: string): boolean {
  const d = soDigitos(doc);
  return d.length === 11 ? validarCpf(d) : d.length === 14 ? validarCnpj(d) : false;
}

export function validarSenhaForte(senha: string): string | null {
  if (senha.length < 8) return "A senha deve ter no mínimo 8 caracteres.";
  if (senha.length > 100) return "A senha deve ter no máximo 100 caracteres.";
  if (!/[a-z]/.test(senha)) return "A senha deve conter pelo menos uma letra minúscula.";
  if (!/[A-Z]/.test(senha)) return "A senha deve conter pelo menos uma letra maiúscula.";
  if (!/\d/.test(senha)) return "A senha deve conter pelo menos um dígito numérico.";
  if (!/[^A-Za-z0-9]/.test(senha)) return "A senha deve conter pelo menos um caractere especial.";
  return null;
}

function normalizarDataNasc(v: unknown): string | null {
  const s = String(v || "").trim();
  if (!s) return null;
  let ano: number, mes: number, dia: number;
  const br = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (br) { dia = +br[1]; mes = +br[2]; ano = +br[3]; }
  else if (iso) { ano = +iso[1]; mes = +iso[2]; dia = +iso[3]; }
  else return null;
  const dt = new Date(Date.UTC(ano, mes - 1, dia));
  const atual = new Date().getUTCFullYear();
  if (dt.getUTCFullYear() !== ano || dt.getUTCMonth() !== mes - 1 || dt.getUTCDate() !== dia) return null;
  if (ano < 1900 || ano > atual - 12) return null;
  return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

const publico = (u: UsuarioSalvo) => ({
  id: u.id,
  nome: u.nome,
  sobrenome: u.sobrenome || "",
  nomeCompleto: [u.nome, u.sobrenome].filter(Boolean).join(" "),
  cpfCnpj: u.cpfCnpj || "",
  dataNascimento: u.dataNascimento || "",
  genero: u.genero || "",
  email: u.email,
  telefone: u.telefone || "",
  cep: u.cep || "",
  aceitaMarketing: Boolean(u.aceitaMarketing),
  role: u.role,
});

function jsonComCookie(req: Request, dados: unknown, token: string | null, status = 200) {
  const r = json(dados, status);
  r.headers.set("set-cookie", headerCookie(req, token));
  return r;
}

function mapPrismaUser(u: any): UsuarioSalvo {
  return {
    id: u.id,
    nome: u.nome,
    sobrenome: u.sobrenome,
    cpfCnpj: u.cpfCnpj,
    dataNascimento: u.dataNascimento,
    genero: u.genero,
    email: u.email,
    telefone: u.telefone,
    cep: u.addresses?.[0]?.cep || "",
    aceitaMarketing: u.aceitaMarketing,
    aceitouTermosEm: u.aceitouTermosEm ? u.aceitouTermosEm.toISOString() : null,
    role: u.role,
    passwordHash: u.passwordHash,
  };
}

async function buscarPorEmail(email: string): Promise<UsuarioSalvo | null> {
  if (dbDisponivel()) {
    const prisma = getPrisma();
    const u = await prisma.user.findUnique({ where: { email }, include: { addresses: { where: { isDefault: true }, take: 1 } } });
    return u ? mapPrismaUser(u) : null;
  }
  const store = await getStoreSafe("usuarios");
  return lerJSON(store, `email:${email}`);
}

async function buscarPorCpfCnpj(doc: string): Promise<UsuarioSalvo | null> {
  if (!doc) return null;
  if (dbDisponivel()) {
    const prisma = getPrisma();
    const u = await prisma.user.findUnique({ where: { cpfCnpj: doc }, include: { addresses: { where: { isDefault: true }, take: 1 } } });
    return u ? mapPrismaUser(u) : null;
  }
  const store = await getStoreSafe("usuarios");
  const email = await store.get(`doc:${doc}`);
  return email ? lerJSON(store, `email:${email}`) : null;
}

async function salvarUsuario(u: UsuarioSalvo, novo: boolean): Promise<UsuarioSalvo> {
  if (dbDisponivel()) {
    const prisma = getPrisma();
    if (novo) {
      const created = await prisma.user.create({
        data: {
          nome: u.nome,
          sobrenome: u.sobrenome || null,
          cpfCnpj: u.cpfCnpj || null,
          dataNascimento: u.dataNascimento || null,
          genero: u.genero || null,
          email: u.email,
          telefone: u.telefone || null,
          aceitaMarketing: Boolean(u.aceitaMarketing),
          aceitouTermosEm: u.aceitouTermosEm ? new Date(u.aceitouTermosEm) : new Date(),
          passwordHash: u.passwordHash,
          role: "CUSTOMER",
          ...(u.cep ? { addresses: { create: { cep: u.cep, rua: "", numero: "", bairro: "", cidade: "", uf: "", isDefault: true } } } : {}),
        },
      });
      return { ...u, id: created.id };
    }
    await prisma.user.update({
      where: { email: u.email },
      data: {
        nome: u.nome,
        sobrenome: u.sobrenome || null,
        dataNascimento: u.dataNascimento || null,
        genero: u.genero || null,
        telefone: u.telefone || null,
        aceitaMarketing: Boolean(u.aceitaMarketing),
      },
    });
    if (u.cep) {
      const def = await prisma.address.findFirst({ where: { userId: u.id, isDefault: true } });
      if (def) await prisma.address.update({ where: { id: def.id }, data: { cep: u.cep } });
      else await prisma.address.create({ data: { userId: u.id, cep: u.cep, rua: "", numero: "", bairro: "", cidade: "", uf: "", isDefault: true } });
    }
    return u;
  }
  const store = await getStoreSafe("usuarios");
  await store.setJSON(`email:${u.email}`, u);
  if (u.cpfCnpj) await store.set(`doc:${u.cpfCnpj}`, u.email);
  return u;
}

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

async function criarResetToken(u: UsuarioSalvo): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const tokenHash = sha256(token);
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutos
  if (dbDisponivel()) {
    const prisma = getPrisma();
    await prisma.passwordResetToken.create({ data: { userId: u.id, tokenHash, expiresAt } });
  } else {
    const store = await getStoreSafe("reset_tokens");
    await store.setJSON(tokenHash, { userId: u.id, email: u.email, expiresAt: expiresAt.toISOString(), usedAt: null });
  }
  return token;
}

async function consumirResetToken(token: string, novaSenhaHash: string): Promise<UsuarioSalvo | null> {
  const tokenHash = sha256(token);
  const agora = new Date();
  if (dbDisponivel()) {
    const prisma = getPrisma();
    const rec = await prisma.passwordResetToken.findUnique({ where: { tokenHash }, include: { user: { include: { addresses: { where: { isDefault: true }, take: 1 } } } } });
    if (!rec || rec.usedAt || rec.expiresAt < agora) return null;
    await prisma.$transaction([
      prisma.user.update({ where: { id: rec.userId }, data: { passwordHash: novaSenhaHash } }),
      prisma.passwordResetToken.update({ where: { id: rec.id }, data: { usedAt: agora } }),
    ]);
    return mapPrismaUser({ ...rec.user, passwordHash: novaSenhaHash });
  }
  const store = await getStoreSafe("reset_tokens");
  const rec = await lerJSON(store, tokenHash);
  if (!rec || rec.usedAt || new Date(rec.expiresAt) < agora) return null;
  const u = await buscarPorEmail(rec.email);
  if (!u) return null;
  u.passwordHash = novaSenhaHash;
  await salvarUsuario(u, false);
  await store.setJSON(tokenHash, { ...rec, usedAt: agora.toISOString() });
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

  if (acao === "check-doc") {
    const doc = soDigitos(b.cpfCnpj);
    if (!validarCpfCnpj(doc)) return erro("Informe um CPF ou CNPJ válido.");
    const existente = await buscarPorCpfCnpj(doc);
    if (existente) return erro("Já existe uma conta cadastrada com este CPF/CNPJ. Faça login.", 409);
    return json({ ok: true });
  }

  if (acao === "forgot") {
    const rawId = String(b.identificador || b.email || "").trim();
    if (rawId.length < 5) return erro("Informe seu CPF, CNPJ ou e-mail.");
    const u = rawId.includes("@") ? await buscarPorEmail(emailNorm(rawId)) : await buscarPorCpfCnpj(soDigitos(rawId));
    if (u) {
      const token = await criarResetToken(u);
      const link = `${origem(req)}/conta.html?reset=${encodeURIComponent(token)}`;
      await enviarEmail({
        para: u.email,
        assunto: "Redefinição de senha — Camisa 10 Store",
        texto: `Olá, ${u.nome}!\n\nRecebemos um pedido para redefinir a senha da sua conta na Camisa 10 Store.\nAcesse o link abaixo (válido por 30 minutos):\n\n${link}\n\nSe você não pediu esta alteração, ignore este e-mail.`,
      });
    }
    return json({
      ok: true,
      mensagem: "Se encontrarmos uma conta com os dados informados, enviaremos o link de redefinição (válido por 30 minutos) para o e-mail cadastrado.",
    });
  }

  if (acao === "reset") {
    const token = String(b.token || "").trim();
    const senha = String(b.senha || "");
    if (token.length < 20) return erro("Link de redefinição inválido.");
    const erroSenha = validarSenhaForte(senha);
    if (erroSenha) return erro(erroSenha);

    const u = await consumirResetToken(token, hashSenha(senha));
    if (!u) return erro("Este link de redefinição expirou ou já foi utilizado. Solicite um novo.", 400);

    const jwt = assinarToken({ sub: u.id, email: u.email, role: u.role });
    return jsonComCookie(req, { ok: true, usuario: publico(u), token: jwt }, jwt);
  }

  if (acao === "register") {
    const nome = String(b.nome || "").trim();
    const sobrenome = String(b.sobrenome || "").trim();
    const cpfCnpj = soDigitos(b.cpfCnpj);
    const dataNascimento = normalizarDataNasc(b.dataNascimento);
    const genero = String(b.genero || "").trim();
    const email = emailNorm(b.email);
    const senha = String(b.senha || "");
    const telefone = soDigitos(b.telefone).slice(0, 11);
    const cep = soDigitos(b.cep).slice(0, 8);
    const aceitaMarketing = Boolean(b.aceitaMarketing);
    const aceitouTermos = b.aceitouTermos !== false;

    if (!validarCpfCnpj(cpfCnpj)) return erro("Informe um CPF ou CNPJ válido.");
    if (!dataNascimento) return erro("Informe uma data de nascimento válida (DD/MM/AAAA).");
    if (nome.length < 2 || nome.length > 60) return erro("Informe seu nome.");
    if (sobrenome.length < 2 || sobrenome.length > 60) return erro("Informe seu sobrenome.");
    if (!GENEROS_VALIDOS.has(genero)) return erro("Selecione um gênero válido.");
    if (telefone.length < 10 || telefone.length > 11) return erro("Informe um telefone celular válido com DDD.");
    if (!emailValido(email)) return erro("Informe um e-mail válido.");
    const erroSenha = validarSenhaForte(senha);
    if (erroSenha) return erro(erroSenha);
    if (!aceitouTermos) return erro("Você precisa aceitar os Termos de Uso e a Política de Privacidade.");

    if (await buscarPorEmail(email)) return erro("Já existe uma conta com este e-mail. Faça login.", 409);
    if (await buscarPorCpfCnpj(cpfCnpj)) return erro("Já existe uma conta com este CPF/CNPJ. Faça login.", 409);

    const novo = await salvarUsuario(
      {
        id: randomUUID(),
        nome,
        sobrenome,
        cpfCnpj,
        dataNascimento,
        genero: genero || null,
        email,
        telefone,
        cep,
        aceitaMarketing,
        aceitouTermosEm: new Date().toISOString(),
        role: "CUSTOMER",
        passwordHash: hashSenha(senha),
      },
      true
    );
    const token = assinarToken({ sub: novo.id, email: novo.email, role: novo.role });
    return jsonComCookie(req, { usuario: publico(novo), token }, token, 201);
  }

  if (acao === "login") {
    const rawId = String(b.identificador || b.email || "").trim();
    const senha = String(b.senha || "");
    if (!rawId || !senha) return erro("Informe CPF, CNPJ ou e-mail e sua senha.");

    const u = rawId.includes("@")
      ? await buscarPorEmail(emailNorm(rawId))
      : await buscarPorCpfCnpj(soDigitos(rawId));
    if (!u || !verificarSenha(senha, u.passwordHash)) return erro("Dados de acesso incorretos.", 401);

    const token = assinarToken({ sub: u.id, email: u.email, role: u.role });
    return jsonComCookie(req, { usuario: publico(u), token }, token);
  }

  if (acao === "profile") {
    const sessao = lerSessao(req);
    if (!sessao) return erro("Faça login para atualizar seu cadastro.", 401);
    const u = await buscarPorEmail(sessao.email);
    if (!u) return erro("Conta não encontrada.", 404);

    const nome = String(b.nome || u.nome).trim();
    const sobrenome = String(b.sobrenome ?? u.sobrenome ?? "").trim();
    const telefone = soDigitos(b.telefone ?? u.telefone ?? "").slice(0, 11);
    const cep = soDigitos(b.cep ?? u.cep ?? "").slice(0, 8);
    const genero = b.genero !== undefined ? String(b.genero || "").trim() : (u.genero || "");
    const dataNascimento = b.dataNascimento ? normalizarDataNasc(b.dataNascimento) : u.dataNascimento;
    const aceitaMarketing = b.aceitaMarketing !== undefined ? Boolean(b.aceitaMarketing) : Boolean(u.aceitaMarketing);

    if (nome.length < 2 || nome.length > 60) return erro("Informe seu nome.");
    if (!GENEROS_VALIDOS.has(genero)) return erro("Selecione um gênero válido.");

    const atualizado = await salvarUsuario({ ...u, nome, sobrenome, telefone, cep, genero: genero || null, dataNascimento: dataNascimento || null, aceitaMarketing }, false);
    return json({ usuario: publico(atualizado) });
  }

  return erro("Ação inválida.");
};

export const config = { path: "/api/auth" };
