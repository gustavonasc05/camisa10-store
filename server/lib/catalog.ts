// Catálogo único (public/products.json): preços e regras são sempre os do servidor.
import catalog from "../../public/products.json" with { type: "json" };
import { LIMITES } from "./config.ts";

export { catalog };
export const LOJA = catalog.loja;

const porId = new Map(catalog.products.map((p) => [p.id, p]));

export const produto = (id) => porId.get(Number(id)) || null;
export const tamanhosDe = (p) => (p.k === "Infantil" ? ["4", "6", "8", "10"] : ["P", "M", "G", "GG"]);
export const centavos = (p) => Math.round(p.p * 100);

// Valida o carrinho enviado pelo navegador. Preço NUNCA vem do navegador.
export function validarItens(itens) {
  if (!Array.isArray(itens) || itens.length === 0) return { erro: "Carrinho vazio." };
  if (itens.length > LIMITES.linhasPorPedido) return { erro: "Carrinho grande demais." };
  const linhas = new Map();
  for (const it of itens) {
    const p = produto(it?.id);
    if (!p) return { erro: "Produto inexistente no carrinho." };
    const z = String(it?.z ?? "");
    if (!tamanhosDe(p).includes(z)) return { erro: `Tamanho inválido para ${p.n} (${p.k}).` };
    const q = Number(it?.q);
    if (!Number.isInteger(q) || q < 1 || q > LIMITES.qtdPorLinha) return { erro: "Quantidade inválida." };
    const chave = `${p.id}-${z}`;
    const atual = linhas.get(chave);
    if (atual) atual.q = Math.min(LIMITES.qtdPorLinha, atual.q + q);
    else linhas.set(chave, { p, z, q });
  }
  return { itens: [...linhas.values()] };
}
