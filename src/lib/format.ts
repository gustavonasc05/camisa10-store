// Tipos e utilitários compartilhados do frontend Next.js.

export interface ProductVariantDTO {
  sku: string;
  tamanho: string;
  origem: "estoque_proprio" | "fornecedor";
  estoque: number | null;
  disponivel: boolean;
}

export interface ProductDTO {
  id: number;
  n: string;
  clube?: string;
  k: string;
  cat?: string;
  temporada?: string;
  fabricante?: string;
  versao?: string;
  p: number;
  d?: number;
  t?: string;
  a?: string;
  b?: string;
  c?: string;
  s?: string;
  cor: string[];
  img?: string | null;
  badge?: string | null;
  origem?: "estoque_proprio" | "fornecedor";
  descricao?: string;
  variantes?: ProductVariantDTO[];
}

export interface LojaInfo {
  nome: string;
  whatsapp: string;
  freteGratis: number;
  parcelas: number;
  trocaDias: number;
  envioDiasUteis: number;
  razaoSocial?: string;
  cnpj?: string;
  enderecoEmpresa?: string;
  emailContato?: string;
  analytics?: { ga4?: string; metaPixel?: string };
}

export interface CatalogPayload {
  fonte?: string;
  loja: LojaInfo;
  categorias: string[];
  kinds: string[];
  desc: Record<string, string>;
  products: ProductDTO[];
}

export interface CartItem {
  id: number;
  z: string;
  q: number;
}

export interface CustomerProfile {
  id: string;
  nome: string;
  sobrenome?: string;
  nomeCompleto?: string;
  cpfCnpj?: string;
  dataNascimento?: string;
  genero?: string;
  email: string;
  telefone?: string;
  cep?: string;
  aceitaMarketing?: boolean;
  role?: string;
}

export interface StoreStatus {
  pagamento: boolean;
  frete: boolean;
  assistente: boolean;
  banco: boolean;
  oauth?: { google: boolean; apple: boolean };
}

export const MEDIDAS: Record<string, string> = {
  P: "52 × 72",
  M: "54 × 74",
  G: "56 × 76",
  GG: "58 × 78",
  "4": "36 × 46",
  "6": "38 × 50",
  "8": "41 × 54",
  "10": "44 × 58",
};

export const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const brlc = (centavos: number) => brl(centavos / 100);
export const norm = (s: string) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export const tamanhosDe = (p: ProductDTO) => (p.k === "Infantil" ? ["4", "6", "8", "10"] : ["P", "M", "G", "GG"]);

export function varianteDe(p: ProductDTO, tam: string): ProductVariantDTO | null {
  if (!Array.isArray(p.variantes)) return null;
  return p.variantes.find((v) => v.tamanho === String(tam)) || null;
}

export function tamDisponivel(p: ProductDTO, tam: string): boolean {
  const v = varianteDe(p, tam);
  return v ? Boolean(v.disponivel) : true;
}

export function defaultSize(p: ProductDTO): string {
  const pref = p.k === "Infantil" ? "6" : "M";
  if (tamDisponivel(p, pref)) return pref;
  return tamanhosDe(p).find((z) => tamDisponivel(p, z)) || pref;
}

export function slugProduto(p: { id: number; n: string; k: string }): string {
  const base = norm(`${p.n} ${p.k}`).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${p.id}${base ? "-" + base : ""}`;
}

export const urlProduto = (p: { id: number; n: string; k: string }) => `/produto/${slugProduto(p)}`;

export function zapUrl(whatsapp: string, texto?: string): string {
  return `https://wa.me/${whatsapp}${texto ? "?text=" + encodeURIComponent(texto) : ""}`;
}

export function zapFormatado(whatsapp: string): string {
  const n = String(whatsapp || "").replace(/\D/g, "");
  return n.length === 13 ? `(${n.slice(2, 4)}) ${n.slice(4, 9)}-${n.slice(9)}` : n;
}

export async function apiCall<T = any>(caminho: string, corpo?: unknown, opcoes?: { headers?: Record<string, string> }): Promise<T> {
  const init: RequestInit = {
    method: corpo !== undefined ? "POST" : "GET",
    headers: { Accept: "application/json", ...(opcoes?.headers || {}) },
  };
  if (corpo !== undefined) {
    (init.headers as Record<string, string>)["Content-Type"] = "application/json";
    init.body = JSON.stringify(corpo);
  }
  const r = await fetch(caminho, init).catch(() => {
    throw new Error("Sem conexão. Verifique a internet e tente de novo.");
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e: any = new Error(j.erro || "Algo deu errado. Tente novamente.");
    e.status = r.status;
    throw e;
  }
  return j as T;
}
