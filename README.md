# Camisa 10 Store — guia de configuração

Este projeto é o seu site de camisas com tudo ligado: carrinho, frete por CEP, pagamento (Pix, cartão e boleto) pelo Mercado Pago, assistente de atendimento e busca inteligente com a Claude API, rastreio de pedidos, cupons, avaliações e painel para você acompanhar os pedidos.

O site **funciona por etapas**: o que ainda não estiver configurado fica escondido ou cai para o WhatsApp. Sem nenhuma chave, ele se comporta como o site original (pedido pelo WhatsApp). Cada chave que você colocar liga um recurso novo.

> **Importante:** tudo foi testado com serviços simulados (Mercado Pago, Melhor Envio, Claude e e-mail de mentira). Nada foi testado com contas reais. Por isso, **faça sempre compras de teste** antes de divulgar a loja (passo 6).

---

## 1. O que cada recurso precisa

| Recurso | O que liga | O que você precisa |
|---|---|---|
| Pagamento (Pix, cartão, boleto) | botão “Pagar com Pix, cartão ou boleto” | conta Mercado Pago + `MP_ACCESS_TOKEN` |
| Frete por CEP | opções e prazos no carrinho | conta Melhor Envio + `ME_TOKEN` + `ORIGEM_CEP` (ou `FRETE_FIXO`) |
| Assistente e busca inteligente | botões “Assistente” e “Busca inteligente” | chave da Claude API (`ANTHROPIC_API_KEY`) |
| Painel de pedidos | `/admin.html` | senha em `ADMIN_TOKEN` |
| E-mails de pedido (opcional) | confirmação ao cliente e aviso a você | conta Resend: `RESEND_API_KEY` e `MAIL_FROM` |

O pagamento online só aparece quando **pagamento e frete** estão configurados (o pedido precisa do frete para fechar).

## 2. Antes de publicar (leia com calma)

1. **Dados da loja** — abra `public/products.json` e preencha, no começo do arquivo, o bloco `"loja"`: `razaoSocial`, `cnpj`, `enderecoEmpresa`, `emailContato` (aparecem no rodapé) e, se quiser métricas, `analytics.ga4` (ex.: `G-XXXXXXXX`) e `analytics.metaPixel`. Ali também ficam `whatsapp`, `freteGratis` (valor mínimo) e `parcelas`.
2. **Seus produtos** — o catálogo atual (60 camisas) é o do site que você enviou. Para mudar nome, preço, promoção (`"d"`: percentual) ou etiqueta (`"t"`: ex. `"Novo"`), edite `public/products.json`. **O preço cobrado é sempre o deste arquivo**, nunca o que o navegador envia.
3. **Fotos e escudos** — o site usa desenhos das camisas. Se for colocar fotos reais, use só material que você tenha autorização para usar (do fornecedor/distribuidor ou fotos suas). Escudos e marcas de clubes têm proteção legal. Eu não sou advogado: em caso de dúvida, consulte um.
4. **Parcelamento** — o site mostra “6x de R$ …” (o preço dividido por 6, sem juros). No Mercado Pago, quem paga os juros do parcelamento depende da configuração da sua conta. **Confira isso na sua conta** ou me peça para trocar o texto, para você não prometer “sem juros” se não for o caso.
5. **Textos legais** — as páginas Trocas, Privacidade e Termos descrevem o que o site realmente faz, mas foram escritas por mim, não por um advogado. **Mande revisar** (um contador ou advogado resolve) e ajuste o que não valer para o seu negócio. Em especial: quem paga o frete da troca, e o que acontece se um item estiver sem estoque.
6. **Estoque** — o site **não controla estoque**. Se uma camisa acabar, ela continua aparecendo. O texto dos Termos diz que, se faltar item, você entra em contato e devolve o valor. Atualize o `products.json` (ou tire a camisa dele) quando acabar.
7. **Cupons** — nenhum cupom vem ativo. Para criar, edite `netlify/lib/config.js`, na lista `CUPONS` (há exemplos comentados).
8. **Medidas do pacote** — em `netlify/lib/config.js` (`EMBALAGEM`) estão medidas e pesos estimados por camisa. Pese e meça uma camisa embalada e ajuste; o frete depende disso.

## 3. Publicar no Netlify (pelo GitHub)

Este projeto tem funções de servidor, então use a publicação **pelo GitHub** (ou pela linha de comando do Netlify). Não encontrei na documentação do Netlify confirmação de que o “arrastar e soltar” suporte funções com dependências, por isso não recomendo esse caminho.

1. Crie uma conta no GitHub e um repositório **privado** novo.
2. Envie para ele todos os arquivos desta pasta, **exceto** `node_modules` (se existir) e qualquer arquivo `.env`.
3. No Netlify: *Add new site → Import an existing project* → escolha o repositório. Não precisa de comando de build. As pastas já estão no `netlify.toml` (`public` e `netlify/functions`).
4. Faça o deploy. Depois, em *Site configuration → Environment variables*, cadastre as variáveis do passo 4 e faça um **novo deploy** (as variáveis só valem depois dele).
5. Quando tiver um domínio próprio, cadastre também `SITE_URL` (ex.: `https://www.minhaloja.com.br`).

## 4. Variáveis de ambiente (as senhas e chaves)

**Nunca** coloque chaves no código nem em mensagens. Elas ficam só no painel do Netlify.

| Variável | Para quê |
|---|---|
| `MP_ACCESS_TOKEN` | Access Token do Mercado Pago. Comece com o de **teste**; troque pelo de produção só no final. |
| `ME_TOKEN` | Token do Melhor Envio (ele precisa de permissão para calcular fretes). |
| `ORIGEM_CEP` | CEP de onde você despacha as camisas (só números). |
| `FRETE_FIXO` | Opcional: um valor único de frete (ex.: `25`), usado se o Melhor Envio falhar ou se você não quiser usá-lo. `FRETE_FIXO_PRAZO` define o prazo em dias. |
| `ME_SANDBOX` | `1` só se você estiver testando na conta de testes (sandbox) do Melhor Envio. |
| `ANTHROPIC_API_KEY` | Chave da Claude API (assistente e busca). |
| `ANTHROPIC_WORKSPACE_ID` | Só se a sua chave for limitada a um workspace do Console (veja o aviso do próprio Console). |
| `CLAUDE_MODEL` | Opcional. O padrão é `claude-haiku-5-5`, o mais barato e rápido. |
| `ADMIN_TOKEN` | A senha do painel `/admin.html`. Use **12 ou mais caracteres**, difícil de adivinhar. |
| `OWNER_EMAIL` | Seu e-mail, para receber aviso de cada pedido pago. |
| `RESEND_API_KEY` e `MAIL_FROM` | Opcionais: envio de e-mails (ex.: `MAIL_FROM` = `Camisa 10 Store <pedidos@seudominio.com.br>`). Sem eles, nenhum e-mail é enviado e você vê os pedidos no painel. |
| `SITE_URL` | O endereço do site (com `https://`). |

## 5. Passo a passo de cada serviço

**Mercado Pago**
1. Crie/entre na sua conta e conclua a verificação de identidade e a conta bancária.
2. Na área de desenvolvedores (*Suas integrações*), crie uma aplicação do tipo Checkout Pro.
3. Copie o **Access Token de teste** para `MP_ACCESS_TOKEN`. Não é preciso configurar webhook à mão: o site já informa o endereço de notificação ao criar cada pedido (isso só funciona em site `https`, como o do Netlify).
4. Quando os testes estiverem ok, troque pelo Access Token de **produção** e faça um novo deploy.
- No cartão, o retorno automático ao site só acontece quando o pagamento é aprovado. Quem paga com Pix ou boleto pode precisar clicar em “voltar ao site”. O pedido é confirmado de qualquer forma, pelo aviso (webhook) do Mercado Pago.

**Melhor Envio**
1. Crie a conta e cadastre o seu endereço de origem.
2. Gere um token de acesso pelo painel de desenvolvedor e copie para `ME_TOKEN` (siga a documentação do Melhor Envio para marcar as permissões de cálculo de frete).
3. Preencha `ORIGEM_CEP`.
- O site **só cota o frete**. A etiqueta você continua gerando no Melhor Envio. No painel, o botão “Copiar dados de envio” ajuda a preencher.

**Claude API**
1. Crie a conta em https://console.anthropic.com, gere uma chave e cole em `ANTHROPIC_API_KEY`.
2. **Defina um limite mensal de gasto** no Console. O site já limita cada visitante (40 mensagens por dia) e o total diário (1.500), mas o limite do Console é a sua garantia final. Esses números ficam em `netlify/lib/config.js` (`LIMITES`).
3. O uso é cobrado por mensagem, à parte da sua assinatura do app Claude.

## 6. Como testar antes de abrir a loja

1. Use as credenciais **de teste** do Mercado Pago e faça uma compra completa: camisa → CEP → frete → dados → pagamento de teste. Siga a documentação do Mercado Pago sobre contas e cartões de teste.
2. Confira o pedido em `/admin.html`: ele deve ficar “Pago” depois do pagamento de teste.
3. Em `/rastreio.html`, consulte com o número do pedido e o e-mail.
4. No painel, mude o status para “Entregue” e, em `/rastreio.html`, faça uma avaliação.
5. Teste o assistente e a busca inteligente. Peça para ele falar do que **não** sabe (estoque, tecido) e veja se ele manda você para o WhatsApp.
6. Só então troque para as credenciais de produção.

Para ver o site no seu computador sem nenhuma chave (com serviços de mentira): `npm install` e `npm run preview`, depois abra http://localhost:8888. Para testar com as funções reais do Netlify: `npm run dev` (precisa da Netlify CLI).

## 7. No dia a dia

- **Pedidos:** `/admin.html`. Informe a senha do `ADMIN_TOKEN`. Por padrão mostra os pedidos “para enviar” (pagos). Mude o status e coloque o código de rastreio; ao marcar “Enviado”, o cliente é avisado por e-mail (se o e-mail estiver configurado).
- **Pedidos com aviso amarelo:** o valor pago veio diferente do pedido. Confira no Mercado Pago antes de enviar.
- **Descrições de produto com IA:** escreva em cada camisa do `products.json` um campo `"ficha"` só com fatos reais (ex.: `"ficha": "temporada 2026, modelo torcedor"`) e rode `ANTHROPIC_API_KEY=sua-chave npm run descricoes -- --teste` para ver o resultado. Sem `--teste`, ele grava no arquivo. A IA é instruída a não inventar nada além da ficha. **Leia os textos antes de publicar.**
- **Avaliações:** só quem comprou e teve o pedido marcado como “Entregue” pode avaliar, uma vez por camisa e pedido.

## 8. Segurança e dados

- Cartão e dados de pagamento ficam com o Mercado Pago. A loja nunca vê o cartão.
- O preço, o desconto e o frete são sempre recalculados no servidor. Mexer no navegador não muda o valor cobrado.
- O pagamento só é aceito depois que o servidor **consulta o próprio Mercado Pago** e confere o valor.
- Os pedidos (nome, e-mail, telefone, endereço) ficam guardados no Netlify. Guarde bem a senha do painel e **não compartilhe o link com a senha**. O LGPD vale para você: atenda pedidos de clientes sobre os dados deles (a Política de Privacidade explica).
- O painel é protegido por uma senha simples (com bloqueio de tentativas). Para uma loja pequena é suficiente; se a loja crescer, vale trocar por um login individual.

## 9. O que NÃO está incluído

Controle de estoque, nota fiscal, geração automática de etiquetas, cálculo de impostos, login de clientes, reembolso pelo painel (faça no Mercado Pago) e recuperação de carrinho abandonado. São próximos passos possíveis.

## 10. Estrutura

```
public/            o site (index.html, loja.js, páginas de rastreio, painel, políticas, products.json)
netlify/functions/ o servidor: cotacao, pedido, mp-webhook, rastreio, avaliacoes, chat, busca, admin, status, seo
netlify/lib/       regras (preço/frete/cupom, Mercado Pago, Claude, e-mail) e configurações (config.js)
scripts/           gerar-descricoes.mjs
tests/             testes automáticos (npm test) e o servidor de teste (npm run preview)
```
