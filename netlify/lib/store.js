// Armazenamento: Netlify Blobs em produção; memória nos testes (C10_MEMORY_STORE=1).
const memoria = new Map();

function lojaEmMemoria(nome) {
  const m = memoria.get(nome) || memoria.set(nome, new Map()).get(nome);
  return {
    async get(chave, opts = {}) {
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

export async function getStoreSafe(nome) {
  if (process.env.C10_MEMORY_STORE === "1") return lojaEmMemoria(nome);
  const { getStore } = await import("@netlify/blobs");
  return getStore({ name: nome, consistency: "strong" });
}

export const lerJSON = (store, chave) => store.get(chave, { type: "json" });

export function limparMemoria() {
  memoria.clear();
}
