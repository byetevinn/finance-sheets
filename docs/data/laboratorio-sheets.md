# Laboratório Google Sheets sintético (#162, #163, #164)

Somente estrutura sanitizada e dados fictícios. Nenhuma planilha real, credencial, `.env*`, escopo OAuth novo ou chamada Google na CI. O contrato de colunas é a fonte única `src/data/sheets/contract*.ts` (#161); o laboratório vive em `src/data/lab/`, o CLI em `scripts/lab/cli.mjs` (`pnpm lab <comando>`). Nada aqui escreve em produção nem lê dados reais.

## Comandos (somente arquivos locais, sem rede)

| Comando                                                  | O que faz                                                                                                                                    |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm lab:run [--scenario S --seed N --volume N --json]` | gera → reset seguro (2×) → captura/importa estrutura → compara → lê pelo adaptador → concilia                                                |
| `pnpm lab expected [...]`                                | totais esperados do oráculo, em centavos (JSON)                                                                                              |
| `pnpm lab export-input --out DIR [...]`                  | blocos TSV só das colunas de entrada (vírgula decimal em pt_BR; recusa valores que virariam fórmula) + `indice.json` com a célula de colagem |
| `pnpm lab capture RAW.json --label L [--out F]`          | sanitiza a resposta salva de `spreadsheets.get` (descarta valores de células)                                                                |
| `pnpm lab compare OBSERVED.json [--expected BASE.json]`  | drift estrutural; saída 0 equivalente, 1 divergência, 2 não verificado                                                                       |
| `pnpm lab reconcile EXPORT.json [--scenario S ...]`      | concilia valores salvos de `values.batchGet` com o oráculo (Google × app × oráculo, em centavos)                                             |

Cenários: `empty`, `basic`, `complete`, `limits`, `volume`. O Vite sobe em modo middleware (nenhuma porta; 5173/4173 nunca são usadas). Caminhos `.env*` são recusados.

## Ambientes e autorização (F3)

| Alvo      | Quando                                       | Escrita                                                                              |
| --------- | -------------------------------------------- | ------------------------------------------------------------------------------------ |
| `mock`    | padrão; sandbox em memória (`mock:local`)    | só em memória, concessão sem operador                                                |
| `sandbox` | `LAB_TARGET=sandbox` + destino confirmado    | só com concessão completa (abaixo); writer Google real **não** existe no repositório |
| produção  | **recusada sempre** (`production_forbidden`) | nunca; ID de `VITE_SPREADSHEET_ID`/`LAB_FORBIDDEN_IDS` recusado                      |

Uma escrita exige uma **concessão** (`authorizeReset`), deny-by-default: (1) alvo emitido por `resolveLabTarget` (objeto forjado → `target_forged`); (2) ID na allowlist do operador (`LAB_SANDBOX_ALLOWLIST`), confirmação `sandbox:<id>` e lista de IDs proibidos declarada (`LAB_FORBIDDEN_IDS`, `""` = nenhum conhecido; sem ela nem `VITE_SPREADSHEET_ID` a resolução falha fechada: `forbidden_list_required`); (3) intenção `write:<id>`; (4) manifesto esperado com cobertura completa (`manifest_incomplete` caso contrário); (5) plano validado por inteiro; (6) **o operador digita o ID** num canal injetado (no CLI, o TTY), vendo rótulo, destino e resumo do plano (`sha256`). Flags e strings isoladas nunca bastam. A concessão guarda cópias congeladas do plano e do manifesto (alterar o original depois não muda o aprovado), é de uso único e é vinculada ao ID. `executeReset(grant, writer)` recusa, **sem nenhuma chamada**, concessão forjada/reutilizada ou writer de outro ID/tipo; cada chamada ao writer repete o ID e o writer o confere. Bypass de permissões do agente não amplia a autorização do laboratório.

## Reset seguro (F2)

`buildResetPlan(manifesto, tabelas)` escreve **somente colunas de entrada** (cabeçalho sem `(auto)`, dentro do contrato). Colunas automáticas, fórmulas, cabeçalhos e áreas auxiliares (Grupos Q:X) nunca são limpos nem gravados. Cada aba gera `clear` por trecho contíguo de entradas e `write` dos dados do cenário; o plano é determinístico e idempotente. `validateResetPlan` rejeita antes de qualquer chamada: ação desconhecida, aba de apresentação, intervalo malformado, linha 1, linhas além da grade, colunas fora do contrato, colunas automáticas, forma divergente, texto que começa com `=`/`+`/`-`/`@` (injeção de fórmula; a exportação TSV recusa também tabulação/quebra de linha, sem alterar o valor), números não finitos, escritas sobrepostas e excesso de células.

Execução: preflight (leitura de metadados; qualquer divergência estrutural bloqueia toda escrita; sandbox exige captura **independente** e zero não verificado nas 14 abas) → passos → pós-verificação (estrutura idêntica; fórmulas preservadas). Falha no meio gera `ResetFailure(step_failed, completed, total, [código da causa])` com `partial = true` (inclusive no 1º passo: pode ter sido aplicado antes do erro); a recuperação é nova concessão e reexecução (idempotente). `buildRestorePlan` restaura fórmulas ausentes/alteradas somente quando fórmula **e** intervalo estão comprovados e a fórmula é ancorada em uma célula (passo de uma célula na linha âncora); as demais são listadas como irrestauráveis. Na restauração, qualquer outro drift (inclusive fórmula fora das colunas do plano) bloqueia o preflight e o pós-verificação exige zero drift. Manifesto incompleto bloqueia o reset real; o caminho **mock** local funciona com manifesto parcial e declara `coverage: partial`.

O writer sintético (`createMemorySandbox`) modela que escrever numa coluna de fórmula a destrói (regressão do defeito original: o plano antigo escrevia saldos sobre `Dívidas!K`).

## Estrutura, captura e comparação (F6)

`buildStructureManifest()` descreve as 17 abas (14 operacionais) com **cobertura calculada do conteúdo**, nunca declarada: `coverageOf` (cabeçalhos, fórmulas, validações, formatos, intervalos, auxiliares, locale/fuso). Documentado hoje: cabeçalhos; fórmula só de `Grupos de dívidas!N`; validações dos vocabulários #159; Grupos Q:X. `null` = desconhecido (≠ `[]` vazio). `compareStructure(esperado, observado)`:

- desconhecido em **qualquer** lado → `notVerified` (nunca igual); cópia do manifesto ou captura de mesmo rótulo → `independent: false`, `equivalent: false`;
- detecta aba ausente/extra/duplicada, cabeçalho alterado/ausente/duplicado, fórmula/validação/formato ausente, alterado, extra ou duplicado, intervalo alterado, grade menor que o contrato, área auxiliar alterada/removida/excedente, locale e fuso;
- `resetReady` = sem erro, independente e sem não verificado nas operacionais.

`src/data/lab/lab-synthetic-structure.ts` é uma estrutura **fictícia** completa (fórmulas marcadoras `=SINTETICO(...)`, grade 5.000 linhas) usada só no mock; **não** é evidência de paridade com o Google. A estrutura real entra por captura:

1. Sandbox sintética (cópia fictícia da estrutura, sem dados). `GET /v4/spreadsheets/{ID}` com `includeGridData=true`, `ranges` = `'Aba'!1:2` e `'Aba'!<últimaLinha>:<últimaLinha>` de cada aba, `fields=properties(locale,timeZone),sheets(properties(title,sheetType,gridProperties(rowCount,columnCount)),data(startRow,startColumn,rowData(values(userEnteredValue(stringValue,formulaValue),userEnteredFormat(numberFormat),dataValidation))))`. Salvar **fora** do repositório.
2. `pnpm lab capture raw.json --label sandbox-ficticia-1 --out captura.json`: descarta todo valor de célula, rejeita fórmulas com URL/`IMPORTRANGE`/e-mail/ID longo, campos desconhecidos e excesso de tamanho. Intervalo da regra = `2:última` se aparece nas linhas 2 e última (amostragem; linhas intermediárias não verificadas), `2:2` se só na 2 (ex.: ARRAYFORMULA).
3. Revisar o JSON; a captura revisada vira a linha de base (`--expected`). Capturas posteriores são comparadas com ela.

## Cenários, oráculo e conciliação (#163)

`generateLab(cenário, { seed, volume })` é determinístico (mesmo trio → mesmas tabelas e oráculo). O **modelo-fonte** (`lab-model.ts`, centavos, datas em serial, `null` = desconhecido) é validado antes de renderizar (`validateModel`: vínculos, unicidade, rateios somando o total, conversão exata, ajustes × histórico). O **renderizador** (`lab-render*.ts`) simula o recálculo do Google nas colunas `(auto)`; o **oráculo** (`lab-oracle.ts`) deriva os resultados esperados só do modelo, com código próprio (não importa o renderizador nem os seletores). `reconcile` (`lab-reconcile.ts`) executa `openTotals`, `monthlyTotals` e `suggestSettlements` reais sobre o snapshot e compara em centavos exatos: totais abertos, série mensal, por pessoa, grupos (informativos, nunca somados), base do mês e total de recebimentos/pagamentos, conservação (mensal + fora dos meses = total), eventos (total, quotas, saldos, soma zero, sugestões quitam), rateio por despesa e acertos. Teste de integração `tests/integration/lab-reconciliation.test.ts` confere também `buildEventDetail`.

Cobertura do cenário `complete`: grupo com acordos versionados (ativo/substituído, escopo Grupo e Dívida), parcelas versionadas e ativa/substituída, vencimento desconhecido, recebimento sem data com competência da parcela, recebimento sem referência (só total histórico), recebimento sem parcela, data real em mês diferente do vencimento, histórico com ajuste de principal, pagamentos com data real/competência da conta/sem referência, estorno parcial negativo, moeda estrangeira com câmbio exato, acerto definido + transferências (ativa e cancelada) e conta vinculada. `limits`: 1 centavo, valor alto, nome ausente, 11 participantes, rateio com resto. `balanceUnknown` mantém o saldo vazio: total do app e do oráculo são `null`, distintos de zero.

Regras que o laboratório **não** inventa: a regra de arredondamento do rateio e da conversão não está documentada; o gerador declara partes explícitas (resto aos primeiros, regra **do gerador**) e usa câmbio com produto exato; o oráculo só confere conservação e `|parte − ideal| < 1 centavo`. Rótulos `Estorno`, `Substituído`, `Sem data` são sintéticos (vocabulário não catalogado). Datas ficam sempre longe de hoje (2025 ou 2099) para o resultado não depender de `TODAY()` do Google.

**Achados do app (registrados, sem correção semântica):** (a) `cents()` exige `|valor×100 − round| ≤ 1e-6` em ponto flutuante; valores acima de ~R$ 10⁸ em reais podem falhar (`Invalid cent precision`), por isso o cenário limite usa R$ 9.999.999,99. (b) 14 abas × ~234 colunas alocadas só cabem nas 2.000.000 células do adaptador com ≤ ~8.500 linhas: a grade sintética usa 5.000.

## Limites #81 do gerador (F5)

`assertLabInputs` valida cenário, seed (inteiro, 0..2³²−1) e volume (inteiro finito ≥ 1, ≤ `LAB_MAX_VOLUME` = 2.499) **antes** de alocar; `assertLabTables` confere, por tabela, linhas com cabeçalho (≤ grade 5.000 e ≤ 10.000), colunas (≤ 256), células somadas (≤ 2.000.000) e bytes serializados (≤ 8 MiB). Nada é truncado: excedeu, rejeita (`invalid_seed`, `invalid_volume`, `volume_exceeds_read_limits`, `*_exceed_limit`). A CI usa volume ≤ 500 (máximo só em 1 teste).

## Procedimento N2 — sandbox Google fictícia (**não executado**)

Ainda não há estrutura sanitizada integral, destino fictício identificado nem autorização específica de escrita real; nenhuma operação Google foi feita. Roteiro para o proprietário/orquestrador:

1. **Provisionar.** Copiar a estrutura para uma planilha NOVA e fictícia (17 abas, fórmulas, validações, formatos), apagar todos os registros e conferir que não há dados reais, `IMPORTRANGE`, scripts ou gatilhos. Anotar o ID só no ambiente local do operador.
2. **Linha de base.** Capturar a estrutura (seção acima), revisar o JSON e guardá-lo. Esperado: `compare` da captura contra ela mesma em momento posterior sai com 0.
3. **Carga.** `pnpm lab export-input --out DIR --scenario complete --seed 1` e colar cada `.tsv` na célula de `indice.json`. Nunca colar em colunas `(auto)`.
4. **Recálculo.** O Google recalcula sozinho; conferir ausência de `#REF!`/`#ERROR!` e aguardar estabilizar.
5. **Leitura real.** `GET /v4/spreadsheets/{ID}/values:batchGet` com os 14 intervalos da grade inteira, `valueRenderOption=UNFORMATTED_VALUE`, `dateTimeRenderOption=SERIAL_NUMBER`; salvar o JSON fora do repositório.
6. **Google × oráculo.** `pnpm lab reconcile export.json --scenario complete --seed 1`. Esperado: "Concilia". Qualquer discrepância é achado a registrar (fórmula do Google ≠ regra esperada); não corrigir produção.
7. **Google × app.** Abrir o app local (porta ≠ 5173/4173) apontando para a sandbox com o acesso de leitura já existente e comparar totais/série mensal com `pnpm lab expected`.
8. **Registrar** data, critério, evidência e riscos na issue/PR. Um reset real posterior exige concessão completa (allowlist + intenção + ID digitado) e writer implementado com autorização de escrita específica (#104); não existe hoje.

Evidência local não substitui N2: `pnpm lab:run` rotula `synthetic-local` e lista o que não comprova (recálculo do Google, API real, paridade com a planilha real).

## Testes (#164) e custo

`contract-characterization` (golden anterior à #161), `contract-parity`, `contract-properties`, `lab-structure`, `lab-capture`, `lab-reset`, `lab-reset-run`, `lab-seeds`, `lab-reconcile`, `lab-pipeline`, `scripts/lab/tests/cli.test.mjs` e a integração de eventos. Mutações detectáveis sobre células do app, estrutura, modelo-fonte, plano de reset e captura (cada caso nomeado no teste). Seeds fixas (`1,2,3,5,8,11,42`).

Medição comparável (09/12/2026; mesma máquina WSL2; `node node_modules/vitest/vitest.mjs run`, sem cache, 3 execuções cada; base `848e62a` extraída com `git archive` × candidato):

| Medida (mediana das 3)         | Base `848e62a` (89 arq./663 testes) | Candidato antes da otimização | Candidato final (102 arq./918 testes) |
| ------------------------------ | ----------------------------------- | ----------------------------- | ------------------------------------- |
| `Duration` (parede)            | 4,94 s (4,81–5,96)                  | 5,42–5,99 s                   | 5,84 s (5,68–6,19)                    |
| `tests` agregado               | 9,19 s (9,03–11,47)                 | 17,1 s (16,5–17,9)            | 13,3 s (13,1–14,1)                    |
| soma por teste (JSON reporter) | 8,1 s                               | 16,5 s                        | 12,7 s                                |

Investigação por teste (JSON reporter): +8,4 s antes da otimização vinham de (a) CLI com 5 processos sequenciais (3,2 s), (b) o teste de limites alocando ≈ 18 milhões de células só para provar `cells_exceed_limit` (1,7 s), (c) conciliação duplicada no caminho da fixture e volumes maiores que o necessário. Medidas: CLI com 3 processos em paralelo e recusa de `.env` antes de subir o Vite; limites por dimensões (`assertLabDimensions`) sem alocação; reconciliação só pelo ponto de entrada de produção (a paridade com a fixture já é provada em `lab-seeds`/`contract-properties`); volumes de 120 e máximo em um único teste. Nada foi removido ou enfraquecido. Resultado: as suítes anteriores permanecem equivalentes (privacy/dashboard sem variação além do ruído) e o custo restante (+≈ 4 s agregados, +≈ 0,9 s de parede, +17 %) corresponde a ≈ 250 testes novos de F2–F6 e do CLI. Limitação: execuções em máquina compartilhada variam ±10 %; a decisão é aceitar o custo da cobertura nova e não otimizar mais (microbenchmark instável).

## Evolução

Alterar o contrato → atualizar manifesto/docs/testes no mesmo PR; recapturar a estrutura da sandbox e rodar `compare` sob demanda.
