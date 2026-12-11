# Camisa 10 Store

Loja online de camisas de futebol em **TypeScript**, com operação híbrida (estoque próprio + fornecedores), **PostgreSQL + Prisma**, **Mercado Pago**, **Melhor Envio**, **TheSportsDB** e deploy na **Vercel**.

## Estrutura

```text
src/
  pages/      Páginas HTML (loja, /produto/:slug, /conta.html, rastreio, admin e políticas)
  styles/     Design system (estilo.css, loja.css)
  client/     Frontend em TypeScript (comum.ts, loja.ts, produto.ts, conta.ts)
api/          Roteador serverless da Vercel (/api/[fn].ts)
server/
  functions/  Endpoints (produtos, auth, oauth, cotacao, pedido, mp-webhook, rastreio, avaliacoes, chat, busca, admin, seo, status)
  lib/        Regras de negócio, Prisma (db.ts), auth (scrypt + JWT), frete, pagamento e e-mail
prisma/       Schema PostgreSQL (schema.prisma) e seed (seed.ts)
data/         Catálogo base (products.json)
scripts/      Build (build.ts), sync de camisas HD (sync-kits.ts) e descrições com IA
tests/        Suite automatizada (run.ts) e servidor local com mocks (e2e-server.ts)
```

## Rodando localmente

Requisitos: **Node.js 24+** e **Docker**.

```bash
# 1. Instalar dependências
npm install

# 2. Subir PostgreSQL local e configurar .env
cp .env.example .env
npm run db:up

# 3. Criar tabelas e popular catálogo + variantes + fornecedores
npm run db:push
npm run db:seed

# 4. Iniciar servidor de desenvolvimento com watch (http://localhost:8888)
npm run dev
```

## Comandos principais

| Comando | Descrição |
|---|---|
| `npm run dev` | Compila, observa alterações em `src/` e roda localmente em `http://localhost:8888` |
| `npm run build` | Gera Prisma Client e compila o frontend para `dist/` |
| `npm run typecheck` | Valida tipos TypeScript (servidor e cliente) |
| `npm test` | Executa a suíte de testes automatizados (`tests/run.ts`) |
| `npm run preview` | Compila e sobe o servidor local na porta `8888` |
| `npm run sync:kits` | Atualiza fotos HD e escudos em `data/products.json` via TheSportsDB |
| `npm run db:up` / `db:down` | Sobe / derruba o container PostgreSQL local |
| `npm run db:push` / `db:seed` | Sincroniza o schema Prisma e popula o banco |
| `npm run db:studio` | Abre o Prisma Studio para visualizar os dados |

## Variáveis de ambiente

Veja [.env.example](.env.example). Em produção, cadastre no painel da **Vercel** (nunca commite `.env`):

| Variável | Uso |
|---|---|
| `DATABASE_URL` | Conexão PostgreSQL (Docker local, Neon ou Supabase em produção) |
| `JWT_SECRET` | Segredo para assinar sessões JWT (`HttpOnly`) |
| `MP_ACCESS_TOKEN` | Token do Mercado Pago (Checkout Pro + webhook) |
| `ME_TOKEN` / `ORIGEM_CEP` | Cotação de frete no Melhor Envio (ou `FRETE_FIXO`) |
| `ADMIN_TOKEN` | Senha do painel `/admin.html` (mínimo 12 caracteres) |
| `OWNER_EMAIL` / `RESEND_API_KEY` / `MAIL_FROM` | Envio de e-mails transacionais e redefinição de senha (opcional) |
| `ANTHROPIC_API_KEY` | Assistente e busca inteligente (opcional) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Login com Google em `/api/oauth` (opcional) |
| `SITE_URL` | URL pública do site para callbacks, SEO e e-mails |

## Deploy na Vercel

1. Conecte o repositório na Vercel (o `vercel.json` já define `buildCommand: "npm run build"`, `outputDirectory: "dist"` e os rewrites de `/produto/:slug*`, `/api/*`, `robots.txt` e `sitemap.xml`).
2. Crie um banco PostgreSQL (ex.: Neon ou Supabase), configure as variáveis de ambiente na Vercel e rode `npm run db:push && npm run db:seed` apontando para o banco de produção.
