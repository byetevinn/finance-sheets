# Copiar resumo de débitos / Copy debt summary

## Português (Brasil)

Em **Recebíveis**, ao selecionar uma pessoa, a ação **Copiar resumo** abre um painel com período, formato, prévia e cópia explícita. Nada é enviado: não há API do WhatsApp, e-mail, PDF ou link. O texto é gerado na tela, nunca é gravado, em cache ou registrado; ao copiar, ele fica na área de transferência **deste dispositivo**.

- **Períodos:** este mês (padrão), mês específico, próximos meses (competências posteriores à atual) e todos em aberto.
- **Formatos:** texto simples e WhatsApp (`*negrito*`, sem saudação nem mensagem de cobrança).
- **Regra financeira:** usa o saldo aberto de cada **parcela ativa** (nunca o saldo integral da dívida como valor mensal), em centavos inteiros. Quitadas, parcelas de planos substituídos/cancelados e grupos informativos não entram. Cada obrigação aparece uma vez.
- **Seções:** _Atraso anterior_ (vencidas antes do período), meses do período com subtotal próprio, _Data aproximada_ (previsão não confirmada), _Sem prazo_. Só os meses entram em subtotais de competência; o total do período soma todas as seções exibidas. Itens com vencimento confirmado em outra competência ainda não vencida (por exemplo, o mês atual ao escolher um mês futuro) ficam fora do recorte; datas aproximadas anteriores ao mês atual continuam visíveis por ainda serem devidas.
- **Dados incompletos:** valor desconhecido, divergência entre parcelas e saldo da dívida, ou saldo sem detalhe por parcela não são inventados; o total é marcado como **parcial**, na prévia e no texto.
- **Privacidade:** com valores ou identificações ocultos, a prévia e a cópia ficam bloqueadas e nada é gerado.
- **Falhas:** se o navegador negar ou não tiver a API de área de transferência, o sucesso não é anunciado; o texto da prévia é selecionado para cópia manual.
- **Datas:** PT-BR `DD/MM/YYYY`; EN `YYYY-MM-DD`.

**Vocabulário a validar pelo proprietário:** os estados de plano reconhecidos como inativos (substituído, cancelado e equivalentes) estão em `debt-summary-model.ts`; o contrato não cataloga os valores reais de `Estado do plano` e `Natureza da previsão`. Qualquer divergência aparece como total parcial, não como valor silencioso.

## English

In **Receivables**, after selecting a person, **Copy summary** opens a panel with period, format, preview and an explicit copy button. Nothing is sent anywhere: no WhatsApp API, email, PDF or link. The text is generated on screen and is never stored, cached or logged; once copied it lives on **this device's** clipboard.

- **Periods:** this month (default), a specific month, upcoming months (competences after the current one), and all outstanding.
- **Formats:** plain text and WhatsApp (`*bold*`, no greeting or collection message).
- **Financial rule:** uses the open balance of each **active installment** (never the full debt balance as a monthly figure), in integer centavos. Paid items, installments of superseded/cancelled plans and informational groups are excluded. Each obligation appears once.
- **Sections:** _Previously overdue_, period months with their own subtotals, _Approximate date_ (unconfirmed forecast), _No due date_. Only months feed competence subtotals; the period total sums every displayed section. Items with a confirmed due date in another, not-yet-late competence (for example the current month when a future month is chosen) are outside the selection; approximate dates before the current month stay visible because they are still owed.
- **Incomplete data:** unknown values, installment/debt balance mismatches or balances without installment detail are never invented; the total is flagged **partial**, in the preview and in the text.
- **Privacy:** while values or identification are hidden, preview and copy are blocked and nothing is generated.
- **Failures:** if the browser denies or lacks the clipboard API, success is not announced; the preview text is selected for manual copy.
- **Dates:** PT-BR `DD/MM/YYYY`; EN `YYYY-MM-DD`.
