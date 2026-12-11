// Armazenamento: memória nos testes (C10_MEMORY_STORE=1) ou arquivo JSON em /tmp (Vercel/local).
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const memoria = new Map();

function lojaEmMemoria(nome) {
  const m = memoria.get(nome) || memoria.set(nome, new Map()).get(nome);
  return {
    async get(chave: string, opts: { type?: string } = {}) {
      if (!m.has(chave)) return null;
      const v = m.get(chave);
      return opts.type === "json" ? JSON.parse(v) : v;
    },
    async set(chave, valor) {
      m.set(chave, String(valor));
    },
    async setJSON(chave, valor) {
      m.set(chave, JSON.stringify(valor));
    },
    async delete(chave) {
      m.delete(chave);
    },
    async list({ prefix = "" } = {}) {
      return { blobs: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) };
    },
  };
}

function lojaEmArquivo(nome) {
  const base = path.join(os.tmpdir(), "c10-store", nome.replace(/[^a-z0-9_-]/gi, "_"));
  const arq = (chave) => path.join(base, encodeURIComponent(chave) + ".json");
  return {
    async get(chave: string, opts: { type?: string } = {}) {
      try {
        const v = await fs.readFile(arq(chave), "utf8");
        return opts.type === "json" ? JSON.parse(v) : v;
      } catch {
        return null;
      }
    },
    async set(chave, valor) {
      await fs.mkdir(base, { recursive: true });
      await fs.writeFile(arq(chave), String(valor), "utf8");
    },
    async setJSON(chave, valor) {
      await fs.mkdir(base, { recursive: true });
      await fs.writeFile(arq(chave), JSON.stringify(valor), "utf8");
    },
    async delete(chave) {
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

export async function getStoreSafe(nome) {
  if (process.env.C10_MEMORY_STORE === "1") return lojaEmMemoria(nome);
  return lojaEmArquivo(nome);
}

export const lerJSON = (store, chave) => store.get(chave, { type: "json" });

export function limparMemoria() {
  memoria.clear();
}
