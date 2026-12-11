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
- **Display & UI:** `Plus Jakarta Sans` (pesos 400, 500, 600, 700, 800).
- **Títulos Hero:** `clamp(2.75rem, 6vw, 4.75rem)`, `font-weight: 800`, `letter-spacing: -0.03em`, `line-height: 0.98`.
- **Números e preços:** `font-variant-numeric: tabular-nums`.

## Efeitos nas Camisas e Transições
- **Hero Studio Spotlight:** glow radial suave atrás da camisa em destaque com flutuação sutil e transição cruzada entre slides (`01 / 02 / 03`).
- **Card Jersey Hover:** elevação suave (`translateY(-4px)`), zoom óptico na camisa (`scale(1.07)` com `cubic-bezier(0.22, 1, 0.36, 1)`), inclinação 3D sutil (`perspective(800px) rotateY(...)`) e brilho diagonal (*fabric sheen sweep*) passando pelo tecido.
- **Transições de UI:** drawer lateral, modal de produto e filtros com transição suave de `280ms cubic-bezier(0.22, 1, 0.36, 1)` e respeito total a `prefers-reduced-motion: reduce`.
