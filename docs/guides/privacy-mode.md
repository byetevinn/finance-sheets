# Modo de privacidade financeira / Financial privacy mode

## PT-BR

O botão de olho no cabeçalho (desktop e celular) alterna **Ocultar valores** / **Mostrar valores**.

- Oculto: montantes viram a máscara fixa `R$ •••••`; gráficos financeiros são substituídos por um estado neutro (sem barras, escalas ou proporções); notas e antes/depois do histórico e de acordos também ficam ocultos. Nomes, descrições, datas e quantidades continuam visíveis.
- Preferência inicial sem valor salvo: **visível**. Se o navegador bloquear o armazenamento, os valores ficam **ocultos** e podem ser alternados durante a sessão.
- Persistência: apenas um booleano em `localStorage` (`fs.hideFinancialValues`), por origem/perfil/dispositivo. Mantém-se entre rotas, recarregamento, logout e reabertura do PWA; abas abertas sincronizam pelo evento `storage`. Nunca grava valores, tokens, IDs ou dados da planilha.
- Limites: protege contra observação casual da tela. Não substitui OAuth, permissões do Google nem logout, e não protege contra DevTools, extensões, memória ou gravações anteriores. Revelar não exige nova autenticação, mas não contorna sessão expirada.
- Avisos de consistência do snapshot aparecem no Início, agrupados por tipo e sem IDs de registros.

## EN

The eye button in the header (desktop and mobile) toggles **Hide values** / **Show values**.

- Hidden: amounts become the fixed mask `R$ •••••`; financial charts are replaced by a neutral state (no bars, scales or proportions); notes and before/after fields in history and agreements are hidden too. Names, descriptions, dates and counts stay visible.
- Initial preference with no saved value: **visible**. If the browser blocks storage, values stay **hidden** and can be toggled for the session.
- Persistence: a single boolean in `localStorage` (`fs.hideFinancialValues`), per origin/profile/device. It survives route changes, reloads, logout and PWA reopening; open tabs sync via the `storage` event. It never stores values, tokens, IDs or spreadsheet data.
- Limits: protects against casual screen viewing. It does not replace OAuth, Google permissions or logout, and does not protect against DevTools, extensions, memory or earlier recordings. Revealing needs no new sign-in but does not bypass an expired session.
- Snapshot consistency warnings appear on Home, grouped by type, without record IDs.

## Identificação pessoal / Personal identification (PT-BR / EN)

**PT-BR.** Um segundo botão no cabeçalho (ícone de usuário) alterna **Ocultar identificação** / **Mostrar identificação**, independente do botão de valores. Quatro modos: tudo visível; só valores ocultos; só identificação oculta; ambos ocultos.

- Oculta nomes e apelidos de pessoas, participantes, grupos e eventos (substituídos por pseudônimos estáveis em memória: Pessoa 01, Evento 01, Grupo 01…), descrições de dívidas, contas e despesas, notas, origem/destino/roteiro e textos livres do histórico. Datas, estados, contagens, categorias padronizadas e valores permanecem conforme o outro botão.
- Persistência: um booleano em `fs.hidePersonalDetails` (sem valor salvo = visível; armazenamento indisponível ou inválido = oculto). Nenhum nome, mapeamento de pseudônimos, ID ou token é gravado. Funciona só como projeção de apresentação: domínio e cálculos não mudam.
- Limites: IDs técnicos internos continuam em atributos `value` de filtros; não promete proteção contra DevTools, extensões, gravação de tela ou inferência pelo contexto.

**EN.** A second header button (user icon) toggles **Hide identification** / **Show identification**, independent from the values button. Four modes: all visible; values hidden only; identification hidden only; both hidden.

- Hides names and nicknames of people, participants, groups and events (replaced by stable in-memory pseudonyms: Person 01, Event 01, Group 01…), debt, bill and expense descriptions, notes, origin/destination/itinerary and free-text history. Dates, statuses, counts, standard categories and values follow the other button.
- Persistence: one boolean in `fs.hidePersonalDetails` (no saved value = visible; unavailable or invalid storage = hidden). No names, pseudonym maps, IDs or tokens are stored. Presentation projection only: domain and calculations are unchanged.
- Limits: internal technical IDs remain in filter `value` attributes; no protection against DevTools, extensions, screen recording or inference from context.

## Campos protegidos e limitações / Protected fields and limits

**PT-BR.** Identificação oculta: nomes de pessoas, participantes, grupos e eventos (pseudônimos), descrições de dívidas, contas e despesas, notas, origem/destino/roteiro, texto livre do histórico, categoria de despesa que não seja uma das padronizadas (hospedagem, transporte, alimentação, passeios, compras, voo) — vira "Categoria não padronizada" em um único grupo neutro, sem alterar totais —, tipo de histórico, modalidade e estado de acordo fora do vocabulário do esquema, referência da obrigação vinculada em acertos e pessoa não encontrada (sem mostrar ID bruto). Valores ocultos: montantes, gráficos, referência vinculada e fragmentos com cara de valor ("R$ 1.234,56", "12,50") em descrições e nomes; o restante do texto permanece legível (trade-off consciente: texto livre sem formato monetário, como "mil reais", não é detectado). IDs técnicos continuam em atributos `value` de filtros e como chaves; nunca aparecem como rótulo. Não protege contra DevTools, extensões, gravação nem inferência pelo contexto.

**EN.** Identification hidden: names of people, participants, groups and events (pseudonyms), descriptions of debts, bills and expenses, notes, origin/destination/itinerary, free-text history, any expense category that is not a standard one (lodging, transport, food, tours, shopping, flight) — shown as "Non-standard category" in a single neutral bucket, totals unchanged —, history kind, agreement modality and state outside the schema vocabulary, the linked-obligation reference in settlements, and unknown people (no raw ID shown). Values hidden: amounts, charts, the linked reference and amount-looking fragments ("R$ 1.234,56", "12,50") in descriptions and names; the rest of the text stays readable (conscious trade-off: free text without a monetary format, such as "one thousand", is not detected). Technical IDs remain in filter `value` attributes and as keys; they are never shown as labels. No protection against DevTools, extensions, recording or inference from context.

## Atualização: texto livre com valores ocultos / Update: free text with hidden values

**PT-BR.** Montantes escritos por extenso ("quinhentos reais") não podem ser detectados de forma confiável. Com os valores ocultos, o aplicativo não tenta adivinhar: neutraliza o campo livre inteiro — descrições de dívidas, contas e despesas viram rótulos numerados (Dívida 01, Conta 01, Despesa 01), notas, origem/destino/roteiro, texto livre do histórico, categoria livre e referência de obrigação são removidos ou generalizados. Nomes estruturados (pessoas, participantes, grupos, eventos) permanecem para navegar, apenas com trechos numéricos mascarados; um nome que escreva um montante por extenso não é coberto — oculte também a identificação para neutralizá-lo. Trade-off: com só valores ocultos, o usuário distingue dívidas e despesas por posição, data e pessoa, não pela descrição. Não é anonimização irreversível; IDs técnicos não visíveis seguem no DOM.

**EN.** Amounts written out in words ("five hundred reais") cannot be reliably detected. With values hidden the app does not guess: it neutralizes whole free-text fields — debt, bill and expense descriptions become numbered labels (Debt 01, Bill 01, Expense 01); notes, origin/destination/itinerary, free history text, free categories and obligation references are removed or generalized. Structured names (people, participants, groups, events) stay for navigation with only numeric-looking fragments masked; a name that spells an amount out in words is not covered — also hide identification to neutralize it. Trade-off: with values-only hidden, debts and expenses are told apart by position, date and person rather than description. Not irreversible anonymization; non-visible technical IDs remain in the DOM.

## Nomes com indicação monetária / Names mentioning money (PT-BR / EN)

**PT-BR.** Com só os valores ocultos, nomes de pessoas, participantes, grupos e eventos continuam visíveis, **exceto** os que mencionam dinheiro: número com cara de valor ("12,50"), símbolo ou código de moeda ($, €, £, ¥, USD, BRL…) ou unidade de moeda por extenso (reais, centavos, dólares, euros, pesos, dollars, cents…). Esses nomes recebem o mesmo pseudônimo estável usado quando a identificação está oculta (Evento 01, Grupo 01…), igual no seletor, no detalhe e nas legendas. Limite intrínseco: um nome que escreva um montante sem qualquer indicação de moeda ("Viagem mil", "Trip five hundred") não se distingue de um nome comum; para neutralizar todos os nomes, oculte também a identificação. Com valores ocultos, o gráfico nem é criado (placeholder no lugar): nenhuma série, escala ou proporção é passada a componentes de gráfico.

**EN.** With values-only hidden, names of people, participants, groups and events stay visible **unless** they mention money: an amount-looking number ("12.50"), a currency symbol or code ($, €, £, ¥, USD, BRL…) or a spelled-out currency unit (reais, centavos, dollars, euros, pesos, cents…). Those names get the same stable pseudonym used when identification is hidden (Event 01, Group 01…), identical in the selector, detail and legends. Intrinsic limit: a name that spells an amount with no currency indication ("Trip five hundred") cannot be told apart from a normal name; hide identification as well to neutralize every name. With values hidden the chart is not even created (placeholder instead): no series, scale or proportion is passed to chart components.
