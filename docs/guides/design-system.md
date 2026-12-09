# Fundação visual / Visual foundation (#61)

Documento bilíngue. / Bilingual document. Direção: Slate/Indigo, mobile first (320–430 px → tablet 768–1024 → desktop 1280+). A aprovação é de direção, não de pixels finais. / Approved as a direction, not final pixels.

## Camadas e tokens / Layers and tokens (`src/styles/tokens.css`)

- **PT-BR:** `bg` (fundo azulado off-white no claro, slate profundo no escuro) < `surface` (cards) < `surface-2` (hover/faixas). Bordas de contêiner são sutis (`border-subtle`); bordas de **controles** usam `--color-border`, com ≥ 3:1 contra a superfície. Sombras discretas (`--shadow-card`, `--shadow-pop`). Hover no escuro usa a camada `surface-2`, nunca branco. Inter é usada se instalada no dispositivo (sem download de fonte). Valores usam `tabular-nums`.
- **EN:** Layers, subtle container borders, control borders ≥ 3:1, soft shadows, dark hover never white, Inter only if installed (no webfont download), tabular numbers.
- Contraste de texto e cores semânticas ≥ 4.5:1 nas três superfícies e nos dois temas, validado por `src/shared/ui/tests/foundation-tokens.test.tsx`.

## Componentes-base / Base components

| Componente / Component                                      | Uso / Use                                                                                                                                |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `Button` (primary, secondary, ghost)                        | Ações; alvo ≥ 44 px; hover/active/disabled.                                                                                              |
| `FilterSelect`, classe `.fs-control`                        | Selects e campos; mesma borda, altura e foco.                                                                                            |
| `MetricCard`                                                | Título curto, valor dominante, ícone Lucide em chip semântico (income, expense, warning, neutral), dica opcional.                        |
| `.fs-card`                                                  | Superfície de cartão (DebtCard, PayableCard, linhas de tabela móvel).                                                                    |
| `.fs-hover`, `.fs-selected`, `.fs-solid`                    | Estados interativos; seleção com camada indigo suave e, em grupos segmentados, ícone **Check**.                                          |
| `SectionHeader`, `EmptyState`, `ErrorState`, `LoadingState` | Cabeçalho e estados; vazio e erro com ícone (Inbox, circle-alert), erro como `role="alert"`.                                             |
| `Tooltip`                                                   | Ação curta: hover/foco, Escape. Nunca guarda informação essencial.                                                                       |
| `HelpPopover` (`HelpTip` é alias)                           | Conceito: clique/toque/teclado; fecha com Escape (devolve o foco), clique fora ou saída de foco; um aberto por vez; sem corte em 320 px. |

## Ajuda contextual / Contextual help

Segue [ajuda-contextual-ux.md](../governance/ajuda-contextual-ux.md): rótulo antes de ajuda; essenciais (estimativas, inconsistência, desatualizado, consentimento, risco) sempre visíveis; ajuda não contém dado oculto. Nesta entrega nenhuma ajuda nova foi adicionada: as duas existentes no dashboard continuam justificadas por regras de cálculo não evidentes. / No new help was added; the two existing dashboard helps explain non-obvious calculation rules.

## Fora de escopo desta fundação / Out of scope

Redesenho específico de módulos (#88–#93), localização (#94), histórico (#129), gráficos/calendário (#62/#63), animações (#64; as transições de cor foram removidas porque a medição mostrou +1 frame na troca de rota sob CPU 6×). Nenhum cálculo, schema ou OAuth foi alterado.

## Formatação localizada / Localized formatting (#94, `src/shared/lib/format-locale.ts`)

- **PT-BR:** datas somente-data `DD/MM/YYYY`; **EN:** `YYYY-MM-DD` (ISO por decisão do proprietário). Meses completos (`dezembro de 2026` / `December 2026`) e abreviados (`dez. de 26` / `Dec 26`) via `Intl` com UTC: datas e meses são formatados pelas partes do calendário, nunca pelo fuso local, então nada se desloca. Só instantes reais (`formatDateTime`, hora da última atualização) usam fuso, sempre explícito. Ausente ou malformado mostra o texto de data desconhecida, nunca um palpite. Números e percentuais com separadores do idioma; BRL em centavos inteiros, sem conversão.
- **EN:** Numeric dates PT-BR `DD/MM/YYYY`, EN `YYYY-MM-DD`; long/short months through `Intl` on UTC calendar parts (no local-timezone shift); real instants take an explicit timezone; missing or malformed values show the unknown-date text; locale separators; BRL integer cents, no conversion.
- A chave interna `YYYY-MM`, inputs ISO e o contrato de dados não mudam; apenas o texto exibido. Trocar o idioma é só contexto React: sem nova leitura da planilha e com filtros preservados. / The internal key and data contract are unchanged; switching language never refetches and keeps filters.
