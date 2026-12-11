import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Trocas e devoluções — Camisa 10 Store",
  description: "Regras de troca de tamanho, direito de arrependimento e reembolsos na Camisa 10 Store.",
};

export default function TrocasPage() {
  return (
    <main className="pagina">
      <h1>Trocas e devoluções</h1>
      <div className="cartao">
        <h2>Direito de arrependimento (7 dias)</h2>
        <p className="muted">Você pode desistir da compra em até 7 dias corridos após o recebimento, conforme o Código de Defesa do Consumidor, desde que a camisa esteja sem sinais de uso e com etiquetas preservadas.</p>
        <h2>Troca de tamanho</h2>
        <p className="muted">Não serviu? Solicite a troca em até 7 dias após o recebimento pelo nosso WhatsApp informando o número do pedido e o tamanho desejado.</p>
        <h2>Reembolsos</h2>
        <p className="muted">Após o recebimento e conferência da peça devolvida, o estorno é solicitado pelo Mercado Pago na mesma forma de pagamento utilizada na compra.</p>
      </div>
    </main>
  );
}
