# Resiliência dos módulos / Module resilience

## Matriz de disponibilidade / Availability matrix

A implementação bloqueia conservadoramente toda superfície financeira se qualquer tabela financeira central falhar. Isso inclui Pessoas, Dívidas, Grupos de dívidas, Acordos, Parcelas, Recebimentos, Contas a pagar, Pagamentos, Eventos e viagens, Participantes, Despesas compartilhadas, Rateios e Acertos financeiros. A dependência deliberadamente ampla evita assumir independência de referências ou fórmulas cruzadas. Histórico é independente do dashboard, Pagar, Eventos e da montagem da cópia; Receber usa Histórico e fica bloqueado. A cópia só é acessível dentro de Receber e também verifica sua própria disponibilidade. Não existe outra exportação ou agenda nesta versão.

The implementation conservatively blocks every financial surface if any core financial table fails. This includes People, Debts, Debt groups, Agreements, Installments, Receipts, Payables, Payments, Events, Participants, Expenses, Splits and Settlements. The intentionally broad dependency avoids assuming independence from cross-table references or formulas. History is independent of the dashboard, Payables, Events and the copy calculation; Receivables uses History and is blocked. Copy is accessible only inside Receivables and also checks its own availability. There is no other export or agenda in this version.

| Superfície / Surface                                    | Dependências / Dependencies                                                                 |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Dashboard, Pagar, Eventos / Dashboard, Payables, Events | Todas as tabelas centrais / All core tables                                                 |
| Receber / Receivables                                   | Todas as centrais e Histórico / All core tables and History                                 |
| Cópia / Copy                                            | Todas as centrais; acesso pela tela Receber / All core tables; accessed through Receivables |

A montagem registra disponibilidade por aba. Placeholders internos vazios não são dados conhecidos: gates de rota e de cálculos impedem sua interpretação como saldos. Erros de referência e consistência cruzada rejeitam a leitura inteira; versão global desconhecida, rede e autorização também falham globalmente. Os diagnósticos locais usam nomes de abas e campos do contrato, categoria controlada, severidade e ação; não carregam valores de células nem mensagens externas. A UI de configurações e os módulos apresentam aviso e orientação em PT-BR/EN.

Assembly records availability per sheet. Internal empty placeholders are not known data: route and calculation gates prevent interpreting them as balances. Cross-reference and consistency failures reject the entire read; unknown global version, network and authorization failures also fail globally. Local diagnostics use contract sheet and field names, controlled category, severity and action; they do not contain cell values or external messages. Settings and modules show a warning and corrective guidance in PT-BR/EN.

## Integração e limites / Integration and limitations

- #81: substituir somente a leitura atual pela chamada `readSheetValues(options)` e passar seu resultado diretamente a `assembleSnapshot`; preservar exceções globais, inclusive status 401/403. A leitura antiga continua em lote, portanto falhas de transporte por aba só serão identificáveis após essa integração.
- #60: reconciliar `session-controller.ts` e preservar snapshot anterior exclusivamente em memória durante sessão válida, com aviso e horário; limpar imediatamente em logout, expiração, revogação ou 401/403. Esta integração ainda não foi validada. Na base atual a atualização falha fechada e não mantém snapshot anterior.
- Verificações cruzadas continuam globais por segurança e para manter o contrato de #79; não há diagnóstico localizado de campo para essas falhas. A matriz é conservadora e pode bloquear superfícies que uma análise futura prove independentes.

- #81: replace only the current reader with `readSheetValues(options)` and pass its result directly to `assembleSnapshot`; preserve global exceptions, including 401/403 status. The old reader still uses a batch request, so per-sheet transport failures are identifiable only after integration.
- #60: reconcile `session-controller.ts` and retain the previous snapshot only in memory during a valid session, with a stale warning and timestamp; clear immediately on sign-out, expiry, revocation or 401/403. This integration has not been verified. The current base fails closed on refresh and does not retain the prior snapshot.
- Cross-table checks remain global for safety and to preserve the #79 contract; they do not yet provide field-level diagnostics. The matrix is conservative and may block surfaces that future analysis proves independent.

## Roteiro sintético / Synthetic procedure

Com fixtures locais, corrompa o cabeçalho de Histórico: dashboard e Pagar devem continuar disponíveis; Receber deve mostrar indisponibilidade e não oferecer cópia. Corrija o cabeçalho e reconecte para verificar recuperação. Corrompa tabela central ou use referências cruzadas inválidas e confirme que nenhum total ou cópia dependente é exibido. Repita em PT-BR/EN e nos quatro modos de privacidade; teste 401/403 e logout para confirmar limpeza. Nunca use planilha real.

With local fixtures, corrupt the History header: dashboard and Payables should remain available; Receivables should show unavailable and offer no copy. Fix the header and reconnect to verify recovery. Corrupt a core table or use invalid cross-references and confirm no dependent total or copy is displayed. Repeat in PT-BR/EN and all four privacy modes; test 401/403 and sign-out to confirm clearing. Never use a real spreadsheet.
