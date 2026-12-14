// Cálculo oficial do pedido (tudo em centavos). O mesmo código serve a cotação do carrinho
// e a criação do pedido, então o valor mostrado é o valor cobrado.
import { LOJA, centavos, validarItens } from "./catalog.ts";
import { CUPONS } from "./config.ts";
import { dbDisponivel, getPrisma } from "./db.ts";
import { cotarFrete, freteConfigurado } from "./shipping.ts";
import { cepValido, normalizarCep } from "./validar.ts";

async function aplicarCupom(codigo: unknown, subtotal: number, agora: Date, cupons: Record<string, any>) {
  const cod = String(codigo ?? "").trim().toUpperCase().slice(0, 30);
  if (!cod) return {};
  let c = cupons[cod];
  if (!c && dbDisponivel()) {
    const row = await getPrisma().coupon.findUnique({ where: { codigo: cod } });
    if (row && row.ativo) {
      c = {
        tipo: row.tipo,
        valor: row.valor,
        minimo: row.minimoCents / 100,
        ate: row.validoAte ? row.validoAte.toISOString().slice(0, 10) : undefined,
      };
    }
  }
  if (!c) return { cupomErro: "Cupom inválido." };
  if (c.ate && agora > new Date(`${c.ate}T23:59:59-03:00`)) return { cupomErro: "Este cupom expirou." };
  if (c.minimo && subtotal < c.minimo * 100)
    return { cupomErro: `Cupom válido para pedidos a partir de R$ ${Number(c.minimo).toFixed(2).replace(".", ",")}.` };
  return { cupom: { codigo: cod, ...c } };
}

export async function calcularCotacao(
  { itens, cupom, cep, freteId }: { itens?: any; cupom?: string; cep?: string; freteId?: string },
  { cotar = cotarFrete, agora = new Date(), cupons = CUPONS }: { cotar?: any; agora?: Date; cupons?: any } = {}
) {
  const v = validarItens(itens);
  if (v.erro || !v.itens) return { erro: v.erro || "Itens inválidos." };

  const subtotal = v.itens.reduce((s, { p, q }) => s + centavos(p) * q, 0);
  const { cupom: cp, cupomErro } = await aplicarCupom(cupom, subtotal, agora, cupons);

  const pct = cp?.tipo === "pct" ? Number(cp.valor) : 0;
  const linhas = v.itens.map(({ p, z, q }) => {
    const original = centavos(p);
    const unit = original - Math.round((original * pct) / 100);
    return { id: p.id, nome: p.n, modelo: p.k, tam: z, q, unitOriginal: original, unit };
  });
  const comDesconto = linhas.reduce((s, l) => s + l.unit * l.q, 0);
  const desconto = subtotal - comDesconto;

  const gratisAPartir = Math.round((LOJA.freteGratis || 0) * 100);
  const frete_gratis = (gratisAPartir > 0 && comDesconto >= gratisAPartir) || cp?.tipo === "frete";
  const freteGratisFaltam = gratisAPartir > 0 && !frete_gratis ? gratisAPartir - comDesconto : 0;

  let fretes: any[] = [];
  let freteErro: string | null = null;
  if (cep !== undefined && cep !== null && String(cep) !== "") {
    if (!cepValido(cep)) freteErro = "CEP inválido.";
    else if (!freteConfigurado()) freteErro = "indisponivel";
    else {
      const brutas = await cotar({ cep: normalizarCep(cep), linhas: v.itens });
      if (!brutas.length) freteErro = "sem_opcoes";
      else {
        const menor = brutas[0].preco;
        // Frete grátis cobre a opção mais barata; quem quer entrega mais rápida paga só a diferença.
        fretes = brutas.map((o) => ({
          ...o,
          precoOriginal: o.preco,
          preco: frete_gratis ? Math.max(0, o.preco - menor) : o.preco,
        }));
      }
    }
  }

  const freteSel = freteId ? fretes.find((f) => f.id === freteId) || null : null;
  const total = comDesconto + (freteSel ? freteSel.preco : 0);

  return {
    itens: linhas,
    subtotal,
    desconto,
    subtotalComDesconto: comDesconto,
    cupom: cp ? { codigo: cp.codigo, descricao: cp.tipo === "frete" ? "Frete grátis" : `${cp.valor}% de desconto` } : null,
    cupomErro: cupomErro || null,
    freteGratis: frete_gratis,
    freteGratisFaltam,
    fretes,
    freteErro,
    freteSel,
    total,
  };
}
