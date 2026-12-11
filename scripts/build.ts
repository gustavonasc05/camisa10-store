// Compila o frontend TypeScript (src/client/*.ts) e monta dist/ para publicação na Vercel e preview local.
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(raiz, "dist");

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

execSync("npx tsc -p tsconfig.client.json", { cwd: raiz, stdio: "inherit" });

for (const pasta of ["src/pages", "src/styles", "public"]) {
  const dir = path.join(raiz, pasta);
  if (!fs.existsSync(dir)) continue;
  for (const arq of fs.readdirSync(dir)) {
    const src = path.join(dir, arq);
    if (fs.statSync(src).isFile()) fs.copyFileSync(src, path.join(dist, arq));
  }
}

fs.copyFileSync(path.join(raiz, "data/products.json"), path.join(dist, "products.json"));
console.log("Build concluído em dist/");
