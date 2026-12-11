import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Termos de uso — Camisa 10 Store",
  description: "Regras de compra, pagamento, entrega e uso da Camisa 10 Store.",
};

export default function TermosPage() {
  return (
    <main className="pagina">
      <h1>Termos de uso</h1>
      <div className="cartao">
        <h2>Preços e disponibilidade</h2>
        <p className="muted">Os preços e a disponibilidade de estoque (estoque próprio ou via fornecedores homologados) são validados no servidor no momento da criação do pedido. Caso algum item fique indisponível após a compra, entraremos em contato para troca ou reembolso integral.</p>
        <h2>Pagamento e confirmação</h2>
        <p className="muted">O pedido só é considerado confirmado após a aprovação do pagamento pelo Mercado Pago.</p>
        <h2>Envio e prazos</h2>
        <p className="muted">Itens de estoque próprio são postados em até 2 dias úteis após a confirmação do pagamento; itens enviados diretamente por fornecedor seguem o prazo informado no checkout.</p>
      </div>
    </main>
  );
}
