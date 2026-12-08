# Resiliência dos módulos / Module resilience

## Levantamento inicial / Initial inventory

Esta matriz descreve leituras observadas no código, não uma autorização para publicar resultados parciais. A disponibilidade transitiva e a integridade cruzada ainda precisam ser implementadas e verificadas.

This table describes reads observed in code; it does not authorize publishing partial results. Transitive availability and cross-table integrity still need implementation and verification.

| Superfície / Surface              | Coleções lidas / Collections read                                      |
| --------------------------------- | ---------------------------------------------------------------------- |
| Dashboard                         | debts, payables, installments, receipts, payments, people, events      |
| Receber / Receivables             | debts, people, debtGroups, installments, receipts, agreements, history |
| Pagar / Payables                  | payables, people, payments                                             |
| Detalhe de evento / Event details | events, people, participants, expenses, splits, settlements            |
| Cópia de dívidas / Debt copy      | people, debts, installments                                            |

O inventário não cobre ainda todas as superfícies, campos calculados na planilha ou dependências transitivas. Uma coleção indisponível não pode ser substituída por uma lista vazia para calcular saldos ou gerar cópias.

The inventory does not yet cover every surface, spreadsheet-calculated field, or transitive dependency. An unavailable collection must not be replaced by an empty list when calculating balances or generating copies.

## Integração pendente / Pending integration

- #81: integrar `readSheetValues(options)` e sua união `SheetReadResult`; erros globais de autorização e rede devem continuar propagados. A leitura atual permanece em lote e rejeita o snapshot inteiro.
- #60: reconciliar mudanças em `session-controller.ts`; preservar snapshot anterior apenas durante sessão válida, com aviso e horário, e limpar imediatamente em logout, expiração, revogação ou 401/403. Esta integração não foi validada.
- #80: implementar diagnósticos tipados e sanitizados, isolamento de tabelas, gates de módulos e métricas, testes cruzados e recuperação antes de considerar o aceite.

- #81: integrate `readSheetValues(options)` and its `SheetReadResult` union; global authorization and network failures must still propagate. The current batch reader rejects the entire snapshot.
- #60: reconcile changes in `session-controller.ts`; retain the previous snapshot only during a valid session, with a stale warning and timestamp, and immediately clear it on sign-out, expiry, revocation or 401/403. This integration has not been verified.
- #80: implement typed, sanitized diagnostics, table isolation, module and metric gates, cross-table tests and recovery before acceptance.
