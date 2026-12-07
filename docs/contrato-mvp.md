# Contrato de integração do MVP

## Responsabilidades

Codex: domínio, dados, autenticação, backups, CI e documentação. Claude: UI, rotas e composição do aplicativo, componentes e PWA. Codex não altera UI/rotas; Claude não altera domínio/adaptadores/autenticação. Alterações de pacote coordenadas: Codex controla dependências e lockfile, Claude usa as existentes (React, Router, Tailwind, Recharts). Sem backend, MCP, pagamentos, escrita web ou dados reais.

## Contrato de leitura

Manter DataSource.getSnapshot(): Promise<FinancialSnapshot>. IDs string, MoneyCents = inteiro seguro, IsoDate = yyyy-mm-dd ou null. Campos tipados, dados faltantes nulos, erro de referência explícito. Usar nomes de propriedade abaixo; adicionar campos opcionais somente se indispensáveis aos critérios já definidos. Todas as coleções são arrays.

- people: id, name, nickname, notes.
- debts: id, personId, description, category, originDate, originalCents, adjustmentCents, receivedCents, balanceCents, scheduledCents, undatedCents, overdueCents, status, groupId, eventSettlementId.
- debtGroups: id, personId, name, kind, balanceCents, originalCents, receivedCents, overdueCents, undatedCents, scheduledCents.
- agreements: id, obligationId, version, modality, status, startDate, datePrecision, monthlyMinimumCents, installmentCount, agreedDay, notes, endDate, scope.
- installments: id, debtId, personId, version, number, dueDate, expectedCents, receivedCents, balanceCents, status, planState, forecastKind, datePrecision, historicalExpectedCents, agreementId.
- receipts: id, debtId, installmentId, personId, date, amountCents, method, referenceMonth, monthBasis.
- payables: id, creditorId, description, eventId, settlementId, dueDate, originalCents, adjustmentCents, paidCents, balanceCents, status, datePrecision, installmentNumber.
- payments: id, payableId, personId, settlementId, date, amountCents, method, referenceMonth, monthBasis.
- events: id, name, kind, status, origin, destination, startDate, endDate, itinerary, ownerId, totalCents, ownerBalanceCents, provisionalReceivableCents, provisionalPayableCents, notes.
- participants: id, eventId, personId, name, weight, advancedCents, shareCents, transferredCents, receivedCents, balanceCents.
- expenses: id, eventId, description, category, date, payerId, currency, originalAmount, exchangeRate, amountCents, method, installmentCount, firstDueDate, lastDueDate, purchaseId, kind, reversalId, installmentCents.
- splits: id, expenseId, personId, eventId, mode, weightOrValue, shareCents.
- settlements: id, eventId, debtorId, creditorId, amountCents, kind, status, date, obligationId, paidCents, balanceCents, parentId, dueDate.
- history: id, recordedAt, effectiveDate, debtId, kind, before, after, relatedId, notes. Adicionar coleção ao snapshot mantendo as existentes.

Adaptador em src/data/google-sheets-data-source.ts exporta createGoogleSheetsDataSource({spreadsheetId, getAccessToken}) retornando DataSource; getAccessToken: () => Promise<string>. Lê valores não formatados pela API, sem writes, sem ID fixo. A planilha fica privada. Fixture em src/data/fixture-data-source.ts exporta fixtureDataSource. Snapshot de demonstração determinístico, nomes e valores inventados. Se estrutura divergir, erro claro e nunca mascarar como zero. Datas numéricas Sheets desde 1899-12-30, datas ISO sem UTC deslocar dia; datas ausentes null. Converter reais para centavos arredondados e verificar precisão.

## Autenticação

src/auth/google-auth.ts: exportar createGoogleAuth(clientId) com authorize(): Promise<void>, getAccessToken(): Promise<string>, signOut(): void, getState(): {status: 'signed-out'|'authorizing'|'authorized'|'expired'|'error', error?: string}, subscribe(listener): () => void. Implementação GIS token client, somente leitura, token em memória e expiração; não persistir tokens nem dados. Não afirmar que OAuth força novo segundo fator. clientId e spreadsheetId configurados em runtime pelo usuário, sem ID real no bundle; demo explícita sem auth. App privado falha fechado antes de carregar dados; erros 401/403 limpam estado e impedem render de dados prévios. OAuth client ID não é segredo; client secret jamais no navegador. Identidade e autorização de arquivo dependem do Google, não de tela escondida.

## Regras financeiras e apresentação

Somar dívidas individuais, não grupos. A receber = saldo aberto; a pagar = saldo aberto das contas; líquido = diferença. Provisórios de eventos separados. Competência do recebimento: data efetiva primeiro; fallback para vencimento vinculado; sem referência só total histórico. Previsto mensal = previsão histórica da parcela; em aberto = saldo ativo; recebido = receipts por referência. Data aproximada/flexível não equivale a atraso confirmado. Participante saldo = adiantou - quota + transferiu - recebeu. Sugestão de acerto por compensação determinística em centavos (devedor/credor por ID, casar menor saldo), só provisória. Não descontar obrigações não relacionadas nem duplicar acertos formalizados. Estornos negativos, rateios somam gasto, soma dos saldos do evento zero. Mostrar divergências sem corrigir dados automaticamente.

## UI

AppShell com cinco áreas: Início, Recebíveis, A pagar, Eventos, Configurações. HashRouter e tema claro/escuro/sistema, PT-BR padrão e EN. Filtros por mês, pessoa, situação, evento e categoria; cards/gráficos com labels claros. Estados loading/empty/error e acesso privado. Recharts e Tailwind existentes; não adicionar kit pesado. PWA cache somente shell público, dados em memória, logout limpa snapshot; offline sem dados privados. Formatação BRL e datas pt-BR; nome da pessoa por ID.

## Integração e entrega

Cada issue em branch própria, PR em português com Conventional Commits, checklist e pnpm run ci. Antes de merge sincronizar main; revisar diff e testar, squash autorizado somente nas issues da missão e após dependências. Não force push nem contornar checks; excluir remota após merge automaticamente. Se contrato ainda não integrado, implementar UI com dados fictícios e interfaces locais de apresentação, conectar após #4/#5; não declarar issue concluída antes disso. Sem dados reais em nenhum ambiente de agente.
