// Sincroniza imagens de camisas e escudos em alta definição via TheSportsDB API
// e enriquece public/products.json com os metadados do modelo híbrido (estoque próprio + fornecedor).
// Uso: npm run sync:kits  (opcional: SPORTSDB_API_KEY=123)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arqCatalogo = path.join(raiz, "public/products.json");
const API_KEY = process.env.SPORTSDB_API_KEY || "123";
const BASE = `https://www.thesportsdb.com/api/v1/json/${API_KEY}`;

const TIMES = [
  { busca: "Flamengo", nome: "Flamengo", cat: "Clubes brasileiros", fab: "Adidas", origem: "estoque_proprio" },
  { busca: "Palmeiras", nome: "Palmeiras", cat: "Clubes brasileiros", fab: "Puma", origem: "estoque_proprio" },
  { busca: "Corinthians", nome: "Corinthians", cat: "Clubes brasileiros", fab: "Nike", origem: "estoque_proprio" },
  { busca: "Sao Paulo", nome: "São Paulo", cat: "Clubes brasileiros", fab: "New Balance", origem: "estoque_proprio" },
  { busca: "Botafogo", nome: "Botafogo", cat: "Clubes brasileiros", fab: "Reebok", origem: "fornecedor" },
  { busca: "Atletico Mineiro", nome: "Atlético-MG", cat: "Clubes brasileiros", fab: "Adidas", origem: "fornecedor" },
  { busca: "Gremio", nome: "Grêmio", cat: "Clubes brasileiros", fab: "Umbro", origem: "fornecedor" },
  { busca: "Internacional", nome: "Internacional", cat: "Clubes brasileiros", fab: "Adidas", origem: "fornecedor" },
  { busca: "Real Madrid", nome: "Real Madrid", cat: "Clubes internacionais", fab: "Adidas", origem: "estoque_proprio" },
  { busca: "Barcelona", nome: "Barcelona", cat: "Clubes internacionais", fab: "Nike", origem: "estoque_proprio" },
  { busca: "Liverpool", nome: "Liverpool", cat: "Clubes internacionais", fab: "Nike", origem: "estoque_proprio" },
  { busca: "Manchester City", nome: "Manchester City", cat: "Clubes internacionais", fab: "Puma", origem: "estoque_proprio" },
  { busca: "Arsenal", nome: "Arsenal", cat: "Clubes internacionais", fab: "Adidas", origem: "fornecedor" },
  { busca: "Paris SG", nome: "PSG", cat: "Clubes internacionais", fab: "Nike", origem: "fornecedor" },
  { busca: "Bayern Munich", nome: "Bayern de Munique", cat: "Clubes internacionais", fab: "Adidas", origem: "fornecedor" },
  { busca: "AC Milan", nome: "AC Milan", cat: "Clubes internacionais", fab: "Puma", origem: "fornecedor" },
  { busca: "Brazil", nome: "Brasil", cat: "Seleções", fab: "Nike", origem: "estoque_proprio" },
  { busca: "Argentina", nome: "Argentina", cat: "Seleções", fab: "Adidas", origem: "estoque_proprio" },
  { busca: "France", nome: "França", cat: "Seleções", fab: "Nike", origem: "fornecedor" },
  { busca: "Germany", nome: "Alemanha", cat: "Seleções", fab: "Adidas", origem: "fornecedor" },
  { busca: "Portugal", nome: "Portugal", cat: "Seleções", fab: "Puma", origem: "fornecedor" },
  { busca: "England", nome: "Inglaterra", cat: "Seleções", fab: "Nike", origem: "fornecedor" },
];

async function buscarTime(t) {
  const r = await fetch(`${BASE}/searchteams.php?t=${encodeURIComponent(t.busca)}`);
  if (!r.ok) return null;
  const d = await r.json();
  const team = (d.teams || []).find((x) => /soccer/i.test(x.strSport || "Soccer")) || (d.teams || [])[0];
  if (!team) return null;

  let extras = [];
  try {
    const eq = await fetch(`${BASE}/lookupequipment.php?id=${team.idTeam}`);
    if (eq.ok) {
      const ed = await eq.json();
      extras = (ed.equipment || []).map((k) => k.strEquipment).filter(Boolean);
    }
  } catch { /* ignora fallback */ }

  const imgs = [team.strEquipment, ...extras].filter(Boolean);
  return { ...t, badge: team.strBadge || null, imgs };
}

const catalogo = JSON.parse(fs.readFileSync(arqCatalogo, "utf8"));
const resultados = await Promise.all(TIMES.map(buscarTime));
const validos = resultados.filter((x) => x && x.imgs.length > 0);

if (!validos.length) {
  console.error("Nenhuma imagem retornada pela TheSportsDB API.");
  process.exit(1);
}

catalogo.categorias = ["Todas", "Clubes brasileiros", "Clubes internacionais", "Seleções", "Retrô"];

catalogo.products = catalogo.products.map((p, idx) => {
  const time = validos[idx % validos.length];
  const imgIdx = Math.floor(idx / validos.length) % time.imgs.length;
  const ehRetro = p.k === "Retrô";
  return {
    ...p,
    n: `${time.nome}${ehRetro ? " Clássica" : ""}`,
    clube: time.nome,
    cat: ehRetro ? "Retrô" : time.cat,
    temporada: ehRetro ? "Retrô" : "24/25",
    fabricante: time.fab,
    versao: ehRetro ? "Retrô" : p.p >= 270 ? "Jogador" : "Torcedor",
    origem: time.origem,
    img: time.imgs[imgIdx],
    badge: time.badge,
  };
});

fs.writeFileSync(arqCatalogo, JSON.stringify(catalogo, null, 1) + "\n", "utf8");
console.log(`Sincronizadas ${catalogo.products.length} camisas com ${validos.length} clubes/seleções da TheSportsDB.`);
