# Camisa 10 Store — Design System (`DESIGN.md`)

## Direção Visual
Estética **Dark Athletic Editorial** inspirada na referência *Footvault*: fundo escuro profundo de estúdio fotográfico, tipografia geométrica de alto impacto, bordas finas sutis e contraste elétrico em verde-lima de gramado para ações principais.

## Paleta de Cores (Tokens)
| Token | Valor | Uso |
|---|---|---|
| `--bg` | `#090A0C` | Fundo principal da página |
| `--surface` | `#111317` | Cabeçalho, drawer, modais e cards |
| `--tile` | `#171A21` | Fundo de estúdio das camisas |
| `--border` | `rgba(255, 255, 255, 0.08)` | Bordas estruturais sutis |
| `--border-hover` | `rgba(255, 255, 255, 0.18)` | Borda em hover/foco |
| `--text` | `#F4F5F7` | Texto principal (contraste > 15:1) |
| `--muted` | `#9CA3AF` | Texto secundário e metadados (contraste > 6.5:1) |
| `--accent` | `#8CE62E` | CTA principal, badge ativo, foco |
| `--on-accent` | `#0C1206` | Texto sobre `--accent` (contraste > 12:1) |
| `--danger` | `#F87171` | Erros e alertas |

## Tipografia
- **Display & Títulos:** `Archivo` (pesos 600, 700, 800, tracking `-0.025em`, `text-wrap: balance`).
- **UI & Corpo:** `DM Sans` (pesos 400, 500, 600, 700, corpo `16px / 1.6`, `text-wrap: pretty`, `letter-spacing: 0.005em` para leitura confortável em fundo escuro).
- **Títulos Hero:** `clamp(2.85rem, 5.6vw, 4.5rem)`, `font-weight: 800`, `letter-spacing: -0.032em`, `line-height: 0.96`.
- **Números e preços:** `font-variant-numeric: tabular-nums`.

## Efeitos nas Camisas e Transições
- **Hero Studio Spotlight:** glow radial suave atrás da camisa em destaque com flutuação sutil, parallax 3D seguindo o cursor e transição cruzada entre slides (`01 / 02 / 03`).
- **Card Jersey Hover:** elevação suave (`translateY(-4px)`), spotlight dinâmico no estúdio seguindo o cursor (`--mx`, `--my`), zoom óptico na camisa (`scale(1.075)`) com inclinação 3D sutil e brilho diagonal (*fabric sheen sweep*) passando pelo tecido.
- **Transições de UI:** entrada suave dos cards (`cardReveal`), drawer lateral, modal de produto e filtros com `cubic-bezier(0.22, 1, 0.36, 1)` e respeito total a `prefers-reduced-motion: reduce`.

## Organização & Footer
- **Filtros enxutos:** abas de categoria + barra única de busca, seletor de modelo e ordenação (eliminando fileiras extras de chips).
- **Faixa de confiança leve:** 4 diferenciais horizontais com ícones vetoriais discretos sem cards pesados.
- **Footer em 4 colunas:** Marca & Pagamentos · Catálogo · Atendimento · Institucional, com barra inferior separada e espaçamento generoso.
