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

## Navegação e busca / Navigation and search (#88)

- **PT-BR:** barra inferior no mobile (4 áreas + Mais) e sidebar recolhível a partir de 768 px: trilho de ícones em tablet, menu completo a partir de 1024 px (`auto`), com botão Recolher/Expandir cujo rótulo segue o estado visual; a escolha explícita é a única preferência persistida (`fs.sidebar`, só interface). A busca global (botão no cabeçalho ou Ctrl/Cmd+K) é local e em memória: lê **somente** a projeção de privacidade do snapshot (o mesmo dado que as telas renderizam), indexa nomes e descrições (nunca valores, notas ou texto livre removido) e só inclui módulos cujas tabelas são válidas. Com identificação oculta, o nome real não é encontrado, só o pseudônimo. Não há sugestões, recentes ou contagem antes de digitar; a consulta vive apenas no estado do diálogo (descartado ao fechar), nunca em URL, armazenamento ou log; ids passam por uma intenção única em memória que pré-seleciona o filtro/evento da página aberta. Dados desatualizados (última atualização falhou) são avisados no diálogo. Sem requisição por tecla ou navegação.
- Filtros: "Limpar filtros", estado vazio com ação e, acima de 8 opções, caixa de busca local no select.
- **EN:** Bottom navigation on mobile (4 areas + More) and a collapsible sidebar from 768 px (icon rail on tablets, full from 1024 px) whose toggle label follows the visual state; only the explicit choice is stored (`fs.sidebar`, UI only). Global search (header button or Ctrl/Cmd+K) is local and in-memory, reads only the privacy-projected snapshot, indexes names/descriptions (never amounts or notes) and only valid modules; hidden identification means the real name cannot be found, only the pseudonym. No suggestions, history or pre-typing counts; the query is never persisted or put in URLs/logs; ids travel through a one-shot in-memory intent. Stale data is flagged in the dialog. No per-keystroke or per-navigation requests. Filters: clear action, empty state with action, local option search above 8 options.

## Movimento / Motion (#64, `src/shared/ui/motion.ts`)

- **PT-BR:** só mudanças efetivas animam, em 160 ms (gráfico 200 ms), apenas opacidade e translação (sem layout, largura estável com números tabulares): KPIs quando o texto exibido muda, listas de Recebíveis/Pagamentos quando o filtro muda e barras do gráfico quando a série muda (nunca na montagem). O valor novo já está no DOM, exato e formatado: **não há contagem progressiva** (count-up), para nunca exibir valores intermediários inexistentes em dados financeiros. Movimento reduzido desativa tudo; ocultar valores cancela a animação em curso e não anima texto mascarado; o gráfico é substituído de imediato pelo neutro. O gráfico mensal é memoizado pela série, então trocar o mês não o re-renderiza. Expansão de detalhes e esqueletos não foram animados (exigiriam animar altura/layout).
- **Medição** (Pixel 5, CPU 6×, demo sintético, 15 trocas Eventos→Receber→Pagar e 12 trocas de mês no dashboard): navegação mediana ~12–16 ms antes e ~11–13 ms depois; troca de mês mediana ~111–116 ms antes e ~48–51 ms depois (gráfico deixou de re-renderizar), tarefas longas 14 → 2; CLS 0; 0 requisições. As transições de cor de #61 continuam removidas.
- **EN:** Only real changes animate, for 160 ms (chart 200 ms), opacity and translate only (no layout; stable width with tabular numbers): KPIs when the displayed text changes, Receivables/Payables lists when the filter changes, chart bars when the series changes (never on mount). The new value is already in the DOM, exact and formatted: **no count-up**, so financial data never shows non-existent intermediate values. Reduced motion disables everything; hiding values cancels the running animation and never animates masked text; the chart is replaced at once by the neutral placeholder. The monthly chart is memoized on its series, so changing the month does not re-render it. Details expansion and skeletons were not animated (would require animating height/layout). Measured on a Pixel 5 profile at 6× CPU: month change median ~111–116 ms before, ~48–51 ms after; long tasks 14 → 2; CLS 0; no requests.
