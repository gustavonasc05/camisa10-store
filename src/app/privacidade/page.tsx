import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Política de Privacidade — Camisa 10 Store",
  description: "Como a Camisa 10 Store coleta, usa e protege os seus dados pessoais conforme a LGPD.",
};

export default function PrivacidadePage() {
  return (
    <main className="pagina">
      <h1>Política de Privacidade</h1>
      <div className="cartao">
        <h2>Dados coletados</h2>
        <p className="muted">Coletamos apenas os dados necessários para criar sua conta, processar pedidos e entregar suas compras: nome, CPF/CNPJ, data de nascimento, e-mail, telefone e endereço de entrega.</p>
        <h2>Pagamentos</h2>
        <p className="muted">Os pagamentos são processados diretamente pelo Mercado Pago. A Camisa 10 Store nunca tem acesso nem armazena os dados do seu cartão de crédito.</p>
        <h2>Seus direitos (LGPD)</h2>
        <p className="muted">Você pode consultar, corrigir ou solicitar a exclusão dos seus dados pessoais a qualquer momento pelo nosso atendimento no WhatsApp ou na página Meu cadastro.</p>
      </div>
    </main>
  );
}
