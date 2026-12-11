# Camisa 10 Store

Loja online de camisas de futebol em **Next.js 15 (App Router) + React 19 + TypeScript**, com operação híbrida (estoque próprio + fornecedores), **PostgreSQL + Prisma**, **Mercado Pago**, **Melhor Envio**, **TheSportsDB** e deploy na **Vercel**.

## Estrutura

```text
src/
  app/          Rotas Next.js App Router (/, /produto/[slug] SSR, /conta, /rastreio, /pedido, /admin, /api/[fn])
  components/   Componentes React (Navbar, Footer, CartDrawer, SupportDock, StorefrontHome, ProductDetail)
  context/      Estado global (StoreContext: carrinho, favoritos, sessão e catálogo)
  lib/          Utilitários compartilhados e loader SSR do PostgreSQL
  styles/       Design system (estilo.css, loja.css)
server/
  functions/    Handlers REST (/api/produtos, /api/auth, /api/oauth, /api/cotacao, /api/pedido, /api/mp-webhook, /api/rastreio, /api/avaliacoes, /api/chat, /api/busca, /api/admin, /api/status)
  lib/          Regras de negócio, Prisma (db.ts), auth (scrypt + JWT), frete, pagamento e e-mail
prisma/         Schema PostgreSQL (schema.prisma) e seed (seed.ts)
public/         Mídia estática (camisa.mp4)
data/           Catálogo base (products.json)
scripts/        Sync de camisas HD (sync-kits.ts) e descrições com IA
tests/          Suíte automatizada (run.ts)
```

## Rodando localmente

Requisitos: **Node.js 22+** e **Docker**.

```bash
# 1. Instalar dependências
npm install

# 2. Subir PostgreSQL local e configurar .env
cp .env.example .env
npm run db:up

# 3. Criar tabelas e popular catálogo + variantes + fornecedores
npm run db:push
npm run db:seed

# 4. Rodar em desenvolvimento (http://localhost:8888)
npm run dev
```

## Comandos principais

| Comando | Descrição |
|---|---|
| `npm run dev` | Inicia Next.js dev server em `http://localhost:8888` conectado ao PostgreSQL |
| `npm run build` | Gera Prisma Client e compila o build de produção do Next.js |
| `npm run start` | Inicia o servidor de produção em `http://localhost:8888` |
| `npm run typecheck` | Valida tipos TypeScript (`tsc --noEmit`) |
| `npm test` | Executa os testes automatizados (`tests/run.ts`) |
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
| `ADMIN_TOKEN` | Senha do painel `/admin` (mínimo 12 caracteres) |
| `OWNER_EMAIL` / `RESEND_API_KEY` / `MAIL_FROM` | Envio de e-mails transacionais e redefinição de senha (opcional) |
| `ANTHROPIC_API_KEY` | Assistente e busca inteligente (opcional) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Login com Google em `/api/oauth` (opcional) |
| `SITE_URL` | URL pública do site para callbacks, SEO e e-mails |
