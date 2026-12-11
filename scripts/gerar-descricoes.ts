// Gera descrições curtas para as camisas usando a Claude API e grava em public/products.json (campo "descricao").
//
// Uso:
//   ANTHROPIC_API_KEY=sua-chave node scripts/gerar-descricoes.mjs            (só camisas sem descrição)
//   ANTHROPIC_API_KEY=sua-chave node scripts/gerar-descricoes.mjs --todas    (refaz todas)
//   ANTHROPIC_API_KEY=sua-chave node scripts/gerar-descricoes.mjs --teste    (mostra, mas não grava)
//
// Para a descrição ficar boa SEM inventar nada, escreva no products.json, em cada camisa, o campo "ficha"
// com o que você sabe de verdade. Exemplo:  "ficha": "temporada 2026, modelo torcedor, tecido dry-fit, gola V"
// A IA só usa o que estiver na ficha, no nome, no modelo e nas cores. Sem ficha, o texto fica mais simples.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { perguntarClaude } from "../server/lib/claude.ts";

const SISTEMA = `Você escreve descrições curtas de camisas de time para uma loja online brasileira. Escreva em português do Brasil, em 1 ou 2 frases (máximo 220 caracteres), tom simpático e direto.
REGRAS: use SOMENTE as informações fornecidas (nome, modelo, cores e ficha). Nunca invente temporada, tecido, tecnologia, material, licenciamento, autenticidade, escudo, patrocinador, jogador ou qualquer detalhe que não esteja na ficha. Não prometa qualidade ou benefícios que não foram informados. Não use emojis, aspas, hashtags nem a palavra "oficial". Responda apenas com o texto da descrição.`;

export function pedido(p) {
  return `Nome: ${p.n}\nModelo: ${p.k}\nCores: ${(p.cor || []).join(", ")}\nFicha (dados reais informados pelo dono da loja): ${p.ficha || "nenhuma"}`;
}

export function limparTexto(t) {
  return String(t || "")
    .replace(/^["“”'\s]+|["“”'\s]+$/g, "")
    .replace(/\s+/g, " ")
    .slice(0, 260);
}

export async function gerar(
  catalogo: any,
  { todas = false, perguntar = perguntarClaude, aoGerar = (_p?: any, _t?: string) => {} }: { todas?: boolean; perguntar?: any; aoGerar?: (p?: any, t?: string) => void } = {}
) {
  const alvo = catalogo.products.filter((p) => todas || !p.descricao);
  let feitos = 0;
  for (const p of alvo) {
    const texto = limparTexto(await perguntar({ system: SISTEMA, messages: [{ role: "user", content: pedido(p) }], maxTokens: 200 }));
    if (texto.length >= 20) {
      p.descricao = texto;
      feitos++;
      aoGerar(p, texto);
    }
  }
  return { total: alvo.length, feitos };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arquivo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public/products.json");
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("Defina a variável ANTHROPIC_API_KEY (veja o README).");
    process.exit(1);
  }
  const teste = process.argv.includes("--teste");
  const catalogo = JSON.parse(fs.readFileSync(arquivo, "utf8"));
  const r = await gerar(catalogo, {
    todas: process.argv.includes("--todas"),
    aoGerar: (p, t) => console.log(`#${p.id} ${p.n} (${p.k}): ${t}`),
  });
  if (!teste) fs.writeFileSync(arquivo, JSON.stringify(catalogo, null, 1));
  console.log(`\n${r.feitos} de ${r.total} descrições geradas${teste ? " (modo teste: nada foi gravado)" : " e gravadas em public/products.json"}.`);
}
