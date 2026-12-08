# Copiar resumo de débitos / Copy debt summary

## Português (Brasil)

Em **Recebíveis**, ao selecionar uma pessoa, a ação **Copiar resumo** abre um painel com período, formato, prévia e cópia explícita. Nada é enviado: não há API do WhatsApp, e-mail, PDF ou link. O texto é gerado na tela, nunca é gravado, em cache ou registrado; ao copiar, ele fica na área de transferência **deste dispositivo**. O texto copiado é **exatamente** a prévia.

**Períodos (recorte estrito).** Este mês = competência atual; mês específico = o escolhido; próximos meses = competências **posteriores** à atual (o mês atual ainda não vencido não entra); todos em aberto = todos os saldos válidos, inclusive atraso e sem prazo, sem duplicação. O total mostrado é o **Total confirmado do período**: só parcelas com vencimento confirmado naquela competência.

- **Estimado:** parcelas com data aproximada da competência aparecem à parte, com subtotal "estimado (não confirmado)", nunca somadas ao confirmado.
- **Outras pendências (opcional, desmarcado por padrão):** atrasos anteriores, itens sem prazo e datas aproximadas anteriores, em seção separada com subtotal próprio. Ligada, a prévia traz o **Total combinado (período + outras pendências)**, nunca chamado de total do mês. Exemplo sintético: dezembro R$350,00, atraso anterior R$200,00, sem prazo R$100,00 → padrão R$350,00; outras pendências R$300,00; combinado R$650,00; "todos em aberto" R$650,00.
- Itens confirmados de outra competência ainda não vencida (ex.: o mês atual ao escolher um mês futuro) ficam fora do recorte.

**Regra financeira.** Usa o saldo aberto de cada **parcela ativa** (nunca o saldo integral da dívida como valor mensal), em centavos inteiros, e exige que a soma das parcelas ativas **seja igual** ao saldo registrado da dívida. Quitadas, planos substituídos/cancelados e grupos informativos não entram. Cada obrigação aparece uma vez.

**Estados do plano.** Só valores canônicos exatos são reconhecidos (sem prefixos): ativo = `active`, `ativo`, `ativa`; inativo = `superseded`, `substituído/substituída`, `cancelled/canceled`, `cancelado/cancelada` (sem diferenciar maiúsculas e acentos). Qualquer outro valor, inclusive vazio, é **desconhecido**: não é tratado como ativo nem como quitado.

**Precisão da data e natureza da previsão.** São campos distintos (Parcelas, colunas P e N) e o resumo os classifica de forma conservadora, com igualdade exata (sem maiúsculas/acentos, sem prefixos). Valores aceitos hoje, os únicos conhecidos do vocabulário canônico da aplicação: _precisão_ `exact` (confirmada), `approximate` (estimada), `flexible` e `none` (sem prazo); _natureza_ `confirmed` e `flexible` (ou vazia). Regras: data preenchida **exige** precisão `exact`, `approximate` ou `flexible` (precisão vazia ou `none` com data é indeterminada, nunca confirmada); `flexible` descarta a data (sem prazo); `exact` aceita natureza `confirmed`/vazia; `approximate` exige natureza vazia; sem data só valem `none`/`flexible`/vazio. Rótulo desconhecido, combinação contraditória (ex.: `exact` + `flexible`, `approximate` + `confirmed`, `exact` sem data), data inexistente (`2026-02-31`) ou malformada isolam a obrigação e bloqueiam a cópia. Data válida não é certeza da data: só `exact` é confirmada.

**Saldo sem parcelas detalhadas.** Só é aceito se atraso, sem prazo e programado forem inteiros seguros e **não negativos**, o programado for zero e atraso + sem prazo igualar exatamente o saldo. Qualquer outra decomposição isola a obrigação. Parcelas positivas de duas versões de plano ativas ao mesmo tempo, ou linhas duplicadas (mesma versão e número), também isolam.

**Obrigação isolada.** Valor desconhecido, estado do plano ou precisão da data desconhecidos, soma das parcelas diferente do saldo (para mais ou para menos), parcela com saldo negativo, dívida quitada com parcela em aberto ou saldo sem detalhe por parcela → a obrigação inteira fica **fora de todos os totais**, com aviso. Nada é rateado, limitado ou estimado.

**Estados da tela.** _Nenhum saldo em aberto para esta pessoa_ só aparece quando realmente não há saldo nem dado duvidoso. _Nenhum saldo atribuível a este período_: há saldo, mas em outro recorte. _Saldo indeterminado_: há dados desconhecidos ou inconsistentes e nada comprovado: sem cópia. _Parcial_: a prévia mostra apenas os valores comprovados, começa com "ATENÇÃO: subtotal parcial comprovado. NÃO é o total a cobrar" e **a cópia fica bloqueada**.

**Privacidade e falhas.** Com valores ou identificações ocultos, prévia e cópia ficam bloqueadas e nada é gerado. Se o navegador negar ou não tiver a área de transferência, o sucesso não é anunciado e o texto da prévia é selecionado. **Datas:** PT-BR `DD/MM/YYYY`; EN `YYYY-MM-DD`.

**Vocabulário a confirmar pelo proprietário:** valores reais de `Estado do plano` (Parcelas, coluna H), `Natureza da previsão` (N) e `Precisão da data` (P); enquanto não confirmados, rótulos fora das listas acima bloqueiam a cópia (comportamento seguro, não perda de dados). Veja o roteiro somente leitura em [homologacao-v2-0-1.md](../quality/homologacao-v2-0-1.md).

## English

In **Receivables**, after selecting a person, **Copy summary** opens a panel with period, format, preview and an explicit copy button. Nothing is sent anywhere: no WhatsApp API, email, PDF or link. The text is generated on screen and is never stored, cached or logged; once copied it lives on **this device's** clipboard. The copied text is **exactly** the preview.

**Periods (strict selection).** This month = current competence; specific month = the chosen one; upcoming months = competences **after** the current one (the current, not-yet-late month is excluded); all outstanding = every valid balance, including overdue and undated, without duplication. The headline figure is the **Confirmed total for the period**: only installments with a confirmed due date in that competence.

- **Estimated:** installments with an approximate date in the competence appear separately with an "estimated (unconfirmed)" subtotal, never added to the confirmed total.
- **Other pending items (optional, unchecked by default):** earlier overdue, undated and earlier approximate-date items, in a separate section with its own subtotal. When on, the preview adds a **Combined total (period + other pending)**, never called the month total. Synthetic example: December 350.00, earlier overdue 200.00, undated 100.00 → default 350.00; other pending 300.00; combined 650.00; "all outstanding" 650.00.
- Confirmed items of another, not-yet-late competence (e.g. the current month when a future month is chosen) are outside the selection.

**Financial rule.** Uses the open balance of each **active installment** (never the full debt balance as a monthly figure), in integer centavos, and requires the active installments to **sum exactly** to the registered debt balance. Paid items, superseded/cancelled plans and informational groups are excluded. Each obligation appears once.

**Plan states.** Only exact canonical values are recognized (no prefixes): active = `active`, `ativo`, `ativa`; inactive = `superseded`, `substituído/substituída`, `cancelled/canceled`, `cancelado/cancelada` (case- and accent-insensitive). Any other value, including empty, is **unknown**: neither assumed active nor assumed paid.

**Date precision and forecast nature.** These are distinct fields (Installments, columns P and N) and the summary classifies them conservatively with exact matching (case/accent-insensitive, no prefixes). Values accepted today, the only ones known from the application's own canonical vocabulary: _precision_ `exact` (confirmed), `approximate` (estimated), `flexible` and `none` (no due date); _nature_ `confirmed` and `flexible` (or empty). Rules: a filled date **requires** precision `exact`, `approximate` or `flexible` (empty or `none` precision with a date is indeterminate, never confirmed); `flexible` discards the date (no due date); `exact` accepts nature `confirmed`/empty; `approximate` requires an empty nature; without a date only `none`/`flexible`/empty are valid. Unknown labels, contradictory combinations (e.g. `exact` + `flexible`, `approximate` + `confirmed`, `exact` without a date), non-existent (`2026-02-31`) or malformed dates isolate the obligation and block copy. A valid date is not certainty about the date: only `exact` is confirmed.

**Balance without installment detail.** Accepted only if overdue, undated and scheduled are safe integers that are **non-negative**, scheduled is zero and overdue + undated equal the balance exactly. Any other decomposition isolates the obligation. Positive installments of two simultaneously active plan versions, or duplicated rows (same version and number), also isolate.

**Isolated obligation.** Unknown value, unknown plan state or date precision, installments not matching the balance (higher or lower), negative installment balance, a paid debt with an open installment, or a balance without installment detail → the whole obligation is **left out of every total**, with a warning. Nothing is spread, capped or estimated.

**Screen states.** _No outstanding balance for this person_ appears only when there is truly no balance and no doubtful data. _No balance attributable to this period_: balances exist elsewhere. _Balance indeterminate_: unknown or inconsistent data and nothing proven: no copy. _Partial_: the preview shows only proven values, starts with "WARNING: proven partial subtotal. NOT the amount to bill" and **copy is blocked**.

**Privacy and failures.** While values or identification are hidden, preview and copy are blocked and nothing is generated. If the browser denies or lacks the clipboard, success is not announced and the preview text is selected. **Dates:** PT-BR `DD/MM/YYYY`; EN `YYYY-MM-DD`.

**Vocabulary the owner must confirm:** real values of `Plan state` (Installments, column H), `Forecast nature` (N) and `Date precision` (P). See the read-only script in [homologacao-v2-0-1.md](../quality/homologacao-v2-0-1.md).
