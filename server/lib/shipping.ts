// Cálculo de frete.
//  1) Melhor Envio (cotação real, vários serviços) quando ME_TOKEN e ORIGEM_CEP estão configurados;
//  2) FRETE_FIXO (valor único em reais) como alternativa/reserva, se você definir essa variável.
// Sem nenhum dos dois, o site não vende com frete e orienta o cliente a falar no WhatsApp.
import { EMBALAGEM } from "./config.ts";

const baseMelhorEnvio = () =>
  process.env.ME_SANDBOX === "1" ? "https://sandbox.melhorenvio.com.br" : "https://melhorenvio.com.br";

export const freteConfigurado = () =>
  Boolean(process.env.ME_TOKEN && process.env.ORIGEM_CEP) || Boolean(process.env.FRETE_FIXO);

export async function cotarFrete({ cep, linhas }, fetchImpl = fetch) {
  const opcoes: Array<{ id: string; nome: string; preco: number; prazo: number | null }> = [];

  if (process.env.ME_TOKEN && process.env.ORIGEM_CEP) {
    try {
      const produtos = linhas.map(({ p, z, q }) => {
        const e = EMBALAGEM[p.k] || EMBALAGEM.Mandante;
        return {
          id: `${p.id}-${z}`,
          width: e.largura,
          height: e.altura,
          length: e.comprimento,
          weight: e.peso,
          insurance_value: Number(p.p.toFixed(2)),
          quantity: q,
        };
      });
      const r = await fetchImpl(`${baseMelhorEnvio()}/api/v2/me/shipment/calculate`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.ME_TOKEN}`,
          "User-Agent": `Camisa 10 Store (${process.env.OWNER_EMAIL || "contato@exemplo.com"})`,
        },
        body: JSON.stringify({
          from: { postal_code: String(process.env.ORIGEM_CEP).replace(/\D/g, "") },
          to: { postal_code: cep },
          products: produtos,
          options: { receipt: false, own_hand: false },
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!r.ok) throw new Error(`Melhor Envio ${r.status}: ${(await r.text()).slice(0, 200)}`);
      const servicos = await r.json();
      for (const s of Array.isArray(servicos) ? servicos : []) {
        if (s.error) continue;
        const preco = Number(s.custom_price ?? s.price);
        if (!Number.isFinite(preco) || preco <= 0) continue;
        const prazo = Number(s.custom_delivery_range?.max ?? s.delivery_range?.max ?? s.custom_delivery_time ?? s.delivery_time);
        opcoes.push({
          id: `me-${s.id}`,
          nome: [s.company?.name, s.name].filter(Boolean).join(" "),
          preco: Math.round(preco * 100),
          prazo: Number.isFinite(prazo) ? prazo : null,
        });
      }
    } catch (e) {
      console.error("Frete Melhor Envio falhou:", e?.message);
    }
  }

  if (!opcoes.length && process.env.FRETE_FIXO) {
    const valor = Number(String(process.env.FRETE_FIXO).replace(",", "."));
    if (Number.isFinite(valor) && valor >= 0) {
      opcoes.push({
        id: "fixo",
        nome: "Envio padrão",
        preco: Math.round(valor * 100),
        prazo: Number(process.env.FRETE_FIXO_PRAZO) || 10,
      });
    }
  }

  return opcoes.sort((a, b) => a.preco - b.preco).slice(0, 5);
}
