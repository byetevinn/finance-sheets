# Resiliência dos módulos / Module resilience

> **Integração candidata v2.2.0:** as descrições históricas abaixo sobre limite de 1.500 linhas, falha global por tabela e integração futura descrevem as branches anteriores. Na candidata, aplicam-se `limites-leitura.md` e `../quality/homologacao-v2-2-0.md`: leitura dimensionada, falha local com bloqueio dos módulos dependentes e retenção sinalizada do snapshot anterior em refresh parcial. Versão desconhecida e falhas globais continuam bloqueando a leitura.

## Matriz de disponibilidade / Availability matrix

A matriz registra os dados usados diretamente e as tabelas financeiras que alimentam métricas exibidas. Uma falha em Despesas, por exemplo, bloqueia Eventos e Dashboard, mas não impede Pagar ou Receber quando suas próprias tabelas e referências estão íntegrias. A disponibilidade de uma tabela de origem também é propagada quando uma referência presente aponta para uma tabela indisponível. Referências opcionais ausentes não criam uma dependência artificial.

The matrix lists directly used data and financial tables feeding displayed metrics. For example, an Expenses failure blocks Events and Dashboard but does not prevent Payables or Receivables when their own tables and references are valid. Availability also propagates to a source table when an existing reference points to an unavailable table. An absent optional reference does not create an artificial dependency.

| Superfície / Surface  | Dependências / Dependencies                                                                                     |
| --------------------- | --------------------------------------------------------------------------------------------------------------- |
| Dashboard             | people, debts, installments, receipts, payables, payments, events, participants, expenses, splits, settlements  |
| Receber / Receivables | people, debts, debtGroups, agreements, installments, receipts, history                                          |
| Pagar / Payables      | people, payables, payments                                                                                      |
| Eventos / Events      | people, events, participants, expenses, splits, settlements                                                     |
| Cópia / Copy          | people, debts, installments, agreements, receipts; acessível pela tela Receber / accessible through Receivables |

A montagem não compara referências com placeholders de tabelas indisponíveis. Uma referência presente para destino indisponível bloqueia a origem como dependência; com ambas as tabelas disponíveis, uma referência inválida gera diagnóstico na origem. Inconsistências financeiras bloqueiam as tabelas afetadas e são propagadas. Os diagnósticos contêm somente aba, campo lógico, categoria, severidade e ação; nenhum valor ou ID. Versão global incompatível, rede e autorização continuam erros globais.

Assembly never compares references against placeholders for unavailable tables. A present reference to an unavailable target blocks the source as a dependency; when both tables are available, an invalid reference produces a diagnostic on the source. Financial inconsistencies block affected tables and propagate. Diagnostics contain only sheet, logical field, category, severity and action; no values or IDs. Incompatible global version, network and authorization remain global errors.

## Integração e limites / Integration and limitations

- #81: substituir somente a leitura atual pela chamada `readSheetValues(options)` e passar seu resultado diretamente a `assembleSnapshot`; preservar exceções globais, inclusive status 401/403. A leitura antiga continua em lote, portanto falhas de transporte por aba só serão identificáveis após essa integração.
- #60: reconciliar `session-controller.ts` e preservar snapshot anterior exclusivamente em memória durante sessão válida, com aviso e horário; limpar imediatamente em logout, expiração, revogação ou 401/403. Esta integração ainda não foi validada. Na base atual a atualização falha fechada e não mantém snapshot anterior.
- A matriz é conservadora para campos calculados na planilha; um erro em Pessoas pode bloquear várias superfícies por referências efetivas.

- #81: replace only the current reader with `readSheetValues(options)` and pass its result directly to `assembleSnapshot`; preserve global exceptions, including 401/403 status. The old reader still uses a batch request, so per-sheet transport failures are identifiable only after integration.
- #60: reconcile `session-controller.ts` and retain the previous snapshot only in memory during a valid session, with a stale warning and timestamp; clear immediately on sign-out, expiry, revocation or 401/403. This integration has not been verified. The current base fails closed on refresh and does not retain the prior snapshot.
- The matrix is conservative for spreadsheet-calculated fields; a People failure can block several surfaces through actual references.

## Roteiro sintético / Synthetic procedure

Com fixtures locais, corrompa o cabeçalho de Histórico: dashboard e Pagar devem continuar disponíveis; Receber deve mostrar indisponibilidade e não oferecer cópia. Corrija o cabeçalho e reconecte para verificar recuperação. Corrompa Despesas e confirme que Pagar continua disponível, enquanto Eventos e Dashboard ficam indisponíveis. Use referências cruzadas inválidas e confirme que nenhum total ou cópia dependente é exibido. Repita em PT-BR/EN e nos quatro modos de privacidade; teste 401/403 e logout para confirmar limpeza. Nunca use planilha real.

With local fixtures, corrupt the History header: dashboard and Payables should remain available; Receivables should show unavailable and offer no copy. Fix the header and reconnect to verify recovery. Corrupt Expenses and confirm Payables remains available while Events and Dashboard are unavailable. Use invalid cross-references and confirm no dependent total or copy is displayed. Repeat in PT-BR/EN and all four privacy modes; test 401/403 and sign-out to confirm clearing. Never use a real spreadsheet.
