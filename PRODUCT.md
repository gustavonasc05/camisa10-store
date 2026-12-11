# Camisa 10 Store — Product Specification

## Visão do Produto
Loja especializada em camisas de futebol com operação híbrida (**estoque próprio** para modelos de maior giro + **dropshipping nacional** via fornecedores homologados para ampliar o catálogo), atendendo todo o Brasil com marca própria, transparência de procedência e experiência de compra premium.

## Modelo Comercial e Logística
- **Estoque próprio:** envio mais rápido, controle direto de qualidade, embalagem e etiqueta via Melhor Envio.
- **Dropshipping nacional:** estoque mantido pelo fornecedor; o pedido gera ordem de despacho e registra o código de rastreamento do fornecedor.
- **Separação de remessas (Fulfillment):** um pedido com itens de origens diferentes pode gerar remessas distintas mantendo um único pedido para o cliente.

## Catálogo e Categorias
- **Clubes brasileiros** (ex.: Flamengo, Corinthians, Palmeiras, São Paulo, Atlético-MG, Grêmio, Internacional, Botafogo)
- **Clubes internacionais** (ex.: Real Madrid, Barcelona, Liverpool, Manchester City, Arsenal, PSG, Bayern)
- **Seleções** (ex.: Brasil, Argentina, França, Alemanha, Portugal, Inglaterra)
- **Retrô** (modelos históricos e clássicos)

### Atributos de cada Produto
- Clube ou seleção
- Temporada (ex.: `24/25`, `25/26`, `1998`)
- Fabricante (ex.: Adidas, Nike, Puma, Umbro)
- Versão (`Torcedor`, `Jogador`, `Retrô`)
- Tamanhos disponíveis (`P`, `M`, `G`, `GG` ou infantil `4`, `6`, `8`, `10`)
- Imagens em alta definição (API de kits/escudos + fallback SVG)
- Preço de venda, preço original (promoção), custo estimado e origem (`estoque_proprio` | `fornecedor`)
- Condição de autenticidade e licenciamento transparente

## Pagamento, Frete e Stack
- **Gateway de pagamento:** Mercado Pago (Checkout Pro), com confirmação exclusiva via validação de webhook e consulta ao gateway.
- **Frete:** Melhor Envio (cotação por CEP) + suporte a frete fixo e cupom de desconto.
- **Hospedagem:** Vercel (Static + Serverless Functions `/api/*`), mantendo compatibilidade com testes locais (`npm test`) e preview (`npm run preview`).
- **Atendimento:** Assistente e busca inteligente (Claude API) + WhatsApp.
