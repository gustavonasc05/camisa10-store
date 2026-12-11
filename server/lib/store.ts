// Armazenamento persistente:
// 1. C10_MEMORY_STORE=1 -> memória (testes unitários rápidos)
// 2. DATABASE_URL definido -> PostgreSQL via Prisma (produção na Vercel e Docker local)
// 3. Sem DATABASE_URL -> fallback em /tmp para preview sem banco
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { dbDisponivel, getPrisma } from "./db.ts";

const memoria = new Map<string, Map<string, string>>();

function lojaEmMemoria(nome: string) {
  const m = memoria.get(nome) || memoria.set(nome, new Map()).get(nome)!;
  return {
    async get(chave: string, opts: { type?: string } = {}) {
      if (!m.has(chave)) return null;
      const v = m.get(chave)!;
      return opts.type === "json" ? JSON.parse(v) : v;
    },
    async set(chave: string, valor: string) {
      m.set(chave, String(valor));
    },
    async setJSON(chave: string, valor: unknown) {
      m.set(chave, JSON.stringify(valor));
    },
    async delete(chave: string) {
      m.delete(chave);
    },
    async list({ prefix = "" } = {}) {
      return { blobs: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) };
    },
  };
}

function lojaNoPostgres(nome: string) {
  const prisma = getPrisma();
  return {
    async get(chave: string, opts: { type?: string } = {}) {
      const row = await prisma.appKV.findUnique({ where: { namespace_key: { namespace: nome, key: chave } } });
      if (!row) return null;
      return opts.type === "json" ? JSON.parse(row.value) : row.value;
    },
    async set(chave: string, valor: string) {
      const v = String(valor);
      await prisma.appKV.upsert({
        where: { namespace_key: { namespace: nome, key: chave } },
        update: { value: v },
        create: { namespace: nome, key: chave, value: v },
      });
    },
    async setJSON(chave: string, valor: unknown) {
      const v = JSON.stringify(valor);
      await prisma.appKV.upsert({
        where: { namespace_key: { namespace: nome, key: chave } },
        update: { value: v },
        create: { namespace: nome, key: chave, value: v },
      });
    },
    async delete(chave: string) {
      await prisma.appKV.deleteMany({ where: { namespace: nome, key: chave } });
    },
    async list({ prefix = "" } = {}) {
      const rows = await prisma.appKV.findMany({
        where: { namespace: nome, ...(prefix ? { key: { startsWith: prefix } } : {}) },
        select: { key: true },
      });
      return { blobs: rows.map((r) => ({ key: r.key })) };
    },
  };
}

function lojaEmArquivo(nome: string) {
  const base = path.join(os.tmpdir(), "c10-store", nome.replace(/[^a-z0-9_-]/gi, "_"));
  const arq = (chave: string) => path.join(base, encodeURIComponent(chave) + ".json");
  return {
    async get(chave: string, opts: { type?: string } = {}) {
      try {
        const v = await fs.readFile(arq(chave), "utf8");
        return opts.type === "json" ? JSON.parse(v) : v;
      } catch {
        return null;
      }
    },
    async set(chave: string, valor: string) {
      await fs.mkdir(base, { recursive: true });
      await fs.writeFile(arq(chave), String(valor), "utf8");
    },
    async setJSON(chave: string, valor: unknown) {
      await fs.mkdir(base, { recursive: true });
      await fs.writeFile(arq(chave), JSON.stringify(valor), "utf8");
    },
    async delete(chave: string) {
      try { await fs.unlink(arq(chave)); } catch { /* ignora */ }
    },
    async list({ prefix = "" } = {}) {
      try {
        const files = await fs.readdir(base);
        const keys = files
          .filter((f) => f.endsWith(".json"))
          .map((f) => decodeURIComponent(f.slice(0, -5)))
          .filter((k) => k.startsWith(prefix));
        return { blobs: keys.map((key) => ({ key })) };
      } catch {
        return { blobs: [] };
      }
    },
  };
}

export async function getStoreSafe(nome: string) {
  if (process.env.C10_MEMORY_STORE === "1") return lojaEmMemoria(nome);
  if (dbDisponivel()) return lojaNoPostgres(nome);
  return lojaEmArquivo(nome);
}

export const lerJSON = (store: { get: (k: string, o?: { type?: string }) => Promise<any> }, chave: string) =>
  store.get(chave, { type: "json" });

export function limparMemoria() {
  memoria.clear();
}
