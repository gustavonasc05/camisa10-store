// Servidor de desenvolvimento local (`npm run dev`):
// 1. Faz o build inicial para dist/
// 2. Observa alterações em src/, data/ e public/ e recompila automaticamente
// 3. Sobe o servidor local em http://localhost:8888 conectado ao PostgreSQL (.env)
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { servidor } from "../tests/e2e-server.ts";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const porta = Number(process.env.PORT || 8888);

let timer: ReturnType<typeof setTimeout> | null = null;
function rebuild(motivo?: string) {
  try {
    if (motivo) console.log(`[dev] alteração detectada (${motivo}) — recompilando...`);
    execSync("node scripts/build.ts", { cwd: raiz, stdio: "inherit" });
  } catch (e: any) {
    console.error("[dev] erro no build:", e?.message || e);
  }
}

rebuild();

for (const pasta of ["src/pages", "src/styles", "src/client", "data", "public"]) {
  const dir = path.join(raiz, pasta);
  if (!fs.existsSync(dir)) continue;
  fs.watch(dir, { persistent: false }, (_ev, arq) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => rebuild(`${pasta}/${arq || ""}`), 150);
  });
}

servidor.listen(porta, () => {
  console.log(`[dev] Camisa 10 Store rodando em http://localhost:${porta} (PostgreSQL: ${process.env.DATABASE_URL ? "conectado" : "memória"})`);
});
