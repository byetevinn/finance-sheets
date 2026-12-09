# Laboratório Google Sheets sintético (#162, #163, #164)

Somente estrutura sanitizada e dados fictícios. Nenhuma planilha real, credencial, `.env*`, escopo OAuth novo ou chamada Google na CI. O contrato de colunas é a fonte única `src/data/sheets/contract*.ts` (#161); o laboratório vive em `src/data/lab/`, o CLI em `scripts/lab/cli.mjs` (`pnpm lab <comando>`). Nada aqui escreve em produção nem lê dados reais.

## Comandos (somente arquivos locais, sem rede)

| Comando                                                         | O que faz                                                                                                                                         |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm lab:run [--scenario S --seed N --volume N --json]`        | gera → reset seguro (2×) → captura/importa estrutura → compara → lê pelo adaptador → concilia                                                     |
| `pnpm lab expected [...]`                                       | totais esperados do oráculo, em centavos (JSON)                                                                                                   |
| `pnpm lab export-input --out DIR [...]`                         | blocos TSV só das colunas de entrada (vírgula decimal em pt_BR; recusa valores que virariam fórmula) + `indice.json` com a célula de colagem      |
| `pnpm lab capture-request`                                      | lista as requisições `spreadsheets.get` (uma por aba, grade inteira, ID como marcador `{SPREADSHEET_ID}`) para a captura N2                       |
| `pnpm lab capture RAW.json [RAW2.json ...] --label L [--out F]` | sanitiza respostas salvas de `spreadsheets.get`, combinando abas/blocos (descarta valores de células); imprime em stderr o que ficou desconhecido |
| `pnpm lab compare OBSERVED.json [--expected BASE.json]`         | drift estrutural; saída 0 equivalente, 1 divergência, 2 não verificado                                                                            |
| `pnpm lab reconcile EXPORT.json [--scenario S ...]`             | concilia valores salvos de `values.batchGet` com o oráculo (Google × app × oráculo, em centavos)                                                  |

Cenários: `empty`, `basic`, `complete`, `limits`, `volume`. O Vite sobe em modo middleware (nenhuma porta; 5173/4173 nunca são usadas). Caminhos `.env*` são recusados.

## Ambientes e autorização (F3)

| Alvo      | Quando                                       | Escrita                                                                              |
| --------- | -------------------------------------------- | ------------------------------------------------------------------------------------ |
| `mock`    | padrão; sandbox em memória (`mock:local`)    | só em memória, concessão sem operador                                                |
| `sandbox` | `LAB_TARGET=sandbox` + destino confirmado    | só com concessão completa (abaixo); writer Google real **não** existe no repositório |
| produção  | **recusada sempre** (`production_forbidden`) | nunca; ID de `VITE_SPREADSHEET_ID`/`LAB_FORBIDDEN_IDS` recusado                      |

Uma escrita exige uma **concessão** (`authorizeReset`), deny-by-default: (1) alvo emitido por `resolveLabTarget` (objeto forjado → `target_forged`); (2) ID na allowlist do operador (`LAB_SANDBOX_ALLOWLIST`), confirmação `sandbox:<id>` e lista de IDs proibidos declarada (`LAB_FORBIDDEN_IDS`, `""` = nenhum conhecido; sem ela nem `VITE_SPREADSHEET_ID` a resolução falha fechada: `forbidden_list_required`); (3) intenção `write:<id>`; (4) manifesto esperado com cobertura completa (`manifest_incomplete` caso contrário); (5) plano validado por inteiro; (6) **o operador digita o ID** num canal injetado (no CLI, o TTY), vendo rótulo, destino e resumo do plano (`sha256`). Flags e strings isoladas nunca bastam. A concessão guarda cópias congeladas do plano e do manifesto (alterar o original depois não muda o aprovado), é de uso único e é vinculada ao ID. `executeReset(grant, writer)` recusa, **sem nenhuma chamada**, concessão forjada/reutilizada ou writer de outro ID/tipo; cada chamada ao writer repete o ID e o writer o confere. Bypass de permissões do agente não amplia a autorização do laboratório.

## Reset seguro (F2, F7, F9)

**Colunas protegidas (F7).** O plano escreve **somente colunas de entrada**, e "entrada" é definida pelo contrato canônico (cabeçalhos e `end`), **não** apenas pelo sufixo `(auto)`. Uma coluna é protegida — nunca limpa nem gravada — se: tem cabeçalho `(auto)`; tem **qualquer** fórmula declarada/capturada (em qualquer intervalo: um `ARRAYFORMULA` ancorado em `2:2` se espalha, então a coluna inteira é protegida); recai sobre área auxiliar declarada (ex.: Grupos Q:X); ou está além do limite canônico (`end` coerente com os cabeçalhos; limite incoerente ou desconhecido = `contract_width_unknown`). **Fórmula ou auxiliar sobre coluna de entrada esperada é conflito** (`input_column_conflict`): `buildResetPlan` e `inputBlocks` (exportação TSV) lançam erro em vez de omitir a entrada em silêncio, e aba operacional sem cabeçalho/`end` também lança. Reproduzido e corrigido: fórmula em `Dívidas!A2` sem sufixo destruída após 33 mutações com erro só no pós-verificação.

`validateResetPlan(passos, esperado, observado?)` rejeita antes de qualquer chamada: ação desconhecida, aba de apresentação, intervalo malformado, linha 1, linhas além da grade (esperada **e** observada), coluna fora do limite canônico, automática (`plan_auto_column`), com fórmula (`plan_formula_column`), auxiliar (`plan_auxiliary_column`), cabeçalho observado diferente na posição (`plan_headers`), forma divergente, texto que começa com `=`/`+`/`-`/`@` (injeção de fórmula; a exportação TSV recusa também tabulação/quebra de linha, sem alterar o valor), números não finitos, escritas sobrepostas e excesso de células. Passos de restauração (`formula`) exigem **exatamente** 1×1, texto `=...` igual à fórmula comprovada, regra única na coluna (ambiguidade → `plan_formula`/irrestaurável), âncora `r:r` na mesma linha, linha dentro da grade e coluna automática no esperado **e** no observado. Nada é inferido: metadados amostrados não autorizam reset real.

**Execução.** Concessão → preflight (leitura de metadados; revalida **todas** as operações contra a estrutura observada; qualquer divergência, conflito ou falha bloqueia toda escrita; sandbox exige captura **independente** e zero não verificado nas 14 abas) → passos → pós-verificação (estrutura idêntica; na restauração, zero drift). Falhas são `ResetFailure` com código técnico sanitizado (nunca mensagem/valores), `completed/total`, `partial`, `state` e `recovery`:

| Código                  | Quando                                                                | `state`       | `partial` |
| ----------------------- | --------------------------------------------------------------------- | ------------- | --------- |
| `preflight_failed`      | leitura, análise, plano×observado ou drift **antes** da 1ª escrita    | `unchanged`   | não       |
| `step_failed`           | erro de escrita (inclusive no 1º passo, que pode ter sido aplicado)   | `partial`     | sim       |
| `postflight_drift`      | estrutura diferente após os passos (inclusive após restauração)       | `partial`     | sim       |
| `postflight_unverified` | escritas feitas, mas leitura/análise/comparação da verificação falhou | `unconfirmed` | sim       |

`recovery = new_grant_required` para todo caso parcial/não confirmado: a concessão é de uso único; reexecutar com nova concessão é seguro porque o plano é idempotente. Sucesso só é declarado com verificação concluída. `buildRestorePlan` restaura fórmulas ausentes/alteradas somente com fórmula **e** intervalo comprovados, ancorada numa célula; as demais são listadas como irrestauráveis. Manifesto incompleto bloqueia o reset real; o caminho **mock** local funciona com manifesto parcial e declara `coverage: partial`.

O writer sintético (`createMemorySandbox`) modela que escrever numa coluna de fórmula a destrói (regressão do defeito original: o plano antigo escrevia saldos sobre `Dívidas!K`).

## Estrutura, captura e comparação (F6, F8)

`buildStructureManifest()` descreve as 17 abas (14 operacionais) com **cobertura calculada do conteúdo**, nunca declarada: `coverageOf` (cabeçalhos, fórmulas, validações, formatos, intervalos, auxiliares, locale/fuso). Documentado hoje: cabeçalhos; fórmula só de `Grupos de dívidas!N`; validações dos vocabulários #159 (`ONE_OF_LIST`); Grupos Q:X. `null` = desconhecido (≠ `[]` vazio).

**Regra de validação (F8).** `{ column, condition, values, strict?, showCustomUi?, range }`: `condition` é o tipo (`ONE_OF_LIST`, `NUMBER_GREATER`, `CUSTOM_FORMULA`, ...), `values` os operandos **na ordem** (itens da lista, números, referências, fórmulas; data relativa = `relative:TODAY`). A comparação é textual e exata (`1` ≠ `1.0`: divergência conservadora). `strict`/`showCustomUi` ausentes no esperado não são exigidos; ausentes no observado quando o esperado os especifica = **não verificado**, nunca `false`. O texto de mensagens de entrada não é capturado. Vários trechos na mesma coluna (lacunas, operandos distintos por intervalo) coexistem se tiverem intervalos explícitos e disjuntos; são pareados por intervalo, e o que não tem par é `rule_missing`/`rule_extra`. Sem intervalo conhecido não há pareamento (intervalos não verificados).

`compareStructure(esperado, observado)`:

- desconhecido em **qualquer** lado → `notVerified` (nunca igual); cópia do manifesto ou captura de mesmo rótulo → `independent: false`, `equivalent: false`;
- detecta aba ausente/extra/duplicada, cabeçalho alterado/ausente/duplicado, regra ausente, alterada (condição, operando, opção, fórmula, formato), extra ou duplicada/sobreposta, intervalo alterado, grade menor que o contrato, área auxiliar alterada/removida/excedente, locale e fuso;
- `resetReady` = sem erro, independente e sem não verificado nas operacionais.

`src/data/lab/lab-synthetic-structure.ts` é uma estrutura **fictícia** completa (fórmulas marcadoras `=SINTETICO(...)`, grade 5.000 linhas) usada só no mock; **não** é evidência de paridade com o Google.

### Captura da estrutura real (sandbox fictícia), por aba e sob demanda

1. `pnpm lab capture-request` lista uma requisição por aba (17): `GET /v4/spreadsheets/{SPREADSHEET_ID}?includeGridData=true&ranges='<Aba>'&fields=<máscara fixa>`. `ranges` = o nome da aba = **grade inteira**; a máscara (`CAPTURE_FIELDS`) inclui `rowMetadata` e `columnMetadata`, que delimitam a extensão realmente devolvida. Executar com a credencial **do operador** contra a sandbox fictícia (substituindo o marcador; o ID nunca entra no repositório) e salvar cada resposta **fora** do repositório. Pode ser feito aba a aba, em momentos distintos.
2. `pnpm lab capture aba1.json aba2.json ... --label sandbox-ficticia-1 --out captura.json` combina as respostas, descarta todo valor de célula, rejeita fórmulas com URL/`IMPORTRANGE`/e-mail/ID longo, campos desconhecidos, excesso de tamanho (#81: ≤ 10.000 linhas e ≤ 256 colunas por aba, resposta ≤ 128 MiB), grade/ambiente/observação conflitantes. As regras são lidas **linha a linha em 2..última** e agrupadas em intervalos exatos (`2:2` de um `ARRAYFORMULA`, `2:4` + `6:7` numa lacuna). A **linha 1** é o cabeçalho e não é varrida por regras. Áreas auxiliares = trechos contíguos de cabeçalhos não vazios após o contrato.
3. O resumo em stderr diz, por aba, se a captura é **completa** ou **PARCIAL** e o que ficou desconhecido. A grade só é considerada observada onde os metadados do próprio bloco provam a extensão: bloco sem `rowMetadata`/`columnMetadata`, amostragem (linhas 1, 2 e última) ou colunas fora do bloco deixam fórmulas/validações/formatos **desconhecidos** (`null`), jamais "sem regra"; aba sem bloco de dados fica com tudo desconhecido. Captura parcial nunca é `equivalent` nem `resetReady`.
4. Revisar o JSON; a captura revisada vira a linha de base (`--expected`). Capturas posteriores são comparadas com ela (`pnpm lab compare`).

**Origem, escopo e limites de confiança.** A ferramenta não consegue provar de onde veio a resposta: o **rótulo** (`--label`) é declarado pelo operador e só satisfaz a checagem formal de independência (rótulo diferente do esperado) — não prova coleta independente. Também não verifica a máscara `fields` usada: se o operador omitir `dataValidation`, p. ex., a resposta pareceria "sem validações". Por isso o procedimento fixa a máscara e a revisão do JSON é obrigatória. **A suposição de que `rowMetadata`/`columnMetadata` refletem toda a extensão pedida é da documentação da API e ainda não foi confirmada contra o Google real** (primeira captura N2): se a resposta real não trouxer esses metadados, a captura sai parcial (falha fechada). Nenhum emulador do Google existe.

## Cenários, oráculo e conciliação (#163)

`generateLab(cenário, { seed, volume })` é determinístico (mesmo trio → mesmas tabelas e oráculo). O **modelo-fonte** (`lab-model.ts`, centavos, datas em serial, `null` = desconhecido) é validado antes de renderizar (`validateModel`: vínculos, unicidade, rateios somando o total, conversão exata, ajustes × histórico). O **renderizador** (`lab-render*.ts`) simula o recálculo do Google nas colunas `(auto)`; o **oráculo** (`lab-oracle.ts`) deriva os resultados esperados só do modelo, com código próprio (não importa o renderizador nem os seletores). `reconcile` (`lab-reconcile.ts`) executa `openTotals`, `monthlyTotals` e `suggestSettlements` reais sobre o snapshot e compara em centavos exatos: totais abertos, série mensal, por pessoa, grupos (informativos, nunca somados), base do mês e total de recebimentos/pagamentos, conservação (mensal + fora dos meses = total), eventos (total, quotas, saldos, soma zero, sugestões quitam), rateio por despesa e acertos. Teste de integração `tests/integration/lab-reconciliation.test.ts` confere também `buildEventDetail`.

Cobertura do cenário `complete`: grupo com acordos versionados (ativo/substituído, escopo Grupo e Dívida), parcelas versionadas e ativa/substituída, vencimento desconhecido, recebimento sem data com competência da parcela, recebimento sem referência (só total histórico), recebimento sem parcela, data real em mês diferente do vencimento, histórico com ajuste de principal, pagamentos com data real/competência da conta/sem referência, estorno parcial negativo, moeda estrangeira com câmbio exato, acerto definido + transferências (ativa e cancelada) e conta vinculada. `limits`: 1 centavo, valor alto, nome ausente, 11 participantes, rateio com resto. `balanceUnknown` mantém o saldo vazio: total do app e do oráculo são `null`, distintos de zero.

Regras que o laboratório **não** inventa: a regra de arredondamento do rateio e da conversão não está documentada; o gerador declara partes explícitas (resto aos primeiros, regra **do gerador**) e usa câmbio com produto exato; o oráculo só confere conservação e `|parte − ideal| < 1 centavo`. Rótulos `Estorno`, `Substituído`, `Sem data` são sintéticos (vocabulário não catalogado). Datas ficam sempre longe de hoje (2025 ou 2099) para o resultado não depender de `TODAY()` do Google.

**Achados do app (registrados, sem correção semântica):** (a) `cents()` exige `|valor×100 − round| ≤ 1e-6` em ponto flutuante; valores acima de ~R$ 10⁸ em reais podem falhar (`Invalid cent precision`), por isso o cenário limite usa R$ 9.999.999,99. (b) 14 abas × ~234 colunas alocadas só cabem nas 2.000.000 células do adaptador com ≤ ~8.500 linhas: a grade sintética usa 5.000.

## Limites #81 do gerador (F5)

`assertLabInputs` valida cenário, seed (inteiro, 0..2³²−1) e volume (inteiro finito ≥ 1, ≤ `LAB_MAX_VOLUME` = 2.499) **antes** de alocar; `assertLabTables` confere, por tabela, linhas com cabeçalho (≤ grade 5.000 e ≤ 10.000), colunas (≤ 256), células somadas (≤ 2.000.000) e bytes serializados (≤ 8 MiB). Nada é truncado: excedeu, rejeita (`invalid_seed`, `invalid_volume`, `volume_exceeds_read_limits`, `*_exceed_limit`). A CI usa volume ≤ 500 (máximo só em 1 teste).

## Procedimento N2 — sandbox Google fictícia (**não executado**)

**Estado:** pendente e **externo**. Faltam, fornecidos pelo proprietário/orquestrador: (a) a planilha fictícia (destino identificado), (b) a autorização específica de escrita real e (c) a captura sanitizada completa da estrutura. Nenhuma operação Google foi feita, não existe writer Google real no repositório (e nenhuma ampliação OAuth/escrita foi feita); a execução abaixo é manual pelo operador. O que já existe e foi provado **localmente** (`synthetic-local`): reset seguro, captura/comparação, leitura pelo adaptador e conciliação com o oráculo. Nada disto é homologação real.

Roteiro, com o resultado esperado de cada passo:

1. **Provisionar o destino fictício.** Copiar a estrutura para uma planilha NOVA e fictícia (17 abas, fórmulas, validações, formatos), apagar todos os registros e conferir ausência de dados reais, `IMPORTRANGE`, scripts e gatilhos. Anotar o ID só no ambiente local do operador (nunca no repositório, PR, issue ou log). _Esperado:_ planilha identificada como fictícia, fora do `LAB_FORBIDDEN_IDS`/produção.
2. **Captura sanitizada completa (linha de base).** `pnpm lab capture-request`; executar as 17 requisições com a credencial do operador; `pnpm lab capture *.json --label sandbox-ficticia-1 --out captura.json`; revisar o JSON. _Esperado:_ resumo em stderr com as 17 abas **completas** (nenhuma `PARCIAL`); `pnpm lab compare captura.json` (contra o esperado sintético) sem erro estrutural inesperado. Divergências são achados a registrar (a estrutura sintética não é a real); aba `PARCIAL` bloqueia o reset real.
3. **Autorização específica.** Definir `LAB_TARGET=sandbox`, `LAB_SPREADSHEET_ID`, `LAB_SANDBOX_CONFIRM=sandbox:<id>`, `LAB_SANDBOX_ALLOWLIST`, `LAB_FORBIDDEN_IDS` e `LAB_WRITE_AUTH=write:<id>` apenas no ambiente local do operador, e digitar o ID no canal do operador quando solicitado (concessão, ver acima). _Esperado:_ concessão emitida; sem qualquer um dos itens, recusa (`destination_not_allowlisted`, `write_not_authorized`, `manifest_incomplete`, `operator_not_confirmed`). Depende de um writer Google real **ainda inexistente** (decisão e escopo OAuth de escrita pelo mantenedor, #104): até lá a carga é manual (passo 4).
4. **Carga.** `pnpm lab export-input --out DIR --scenario complete --seed 1` e colar cada `.tsv` na célula de `indice.json`. Nunca colar em colunas `(auto)`/fórmulas (a exportação recusa estrutura com conflito). _Esperado:_ 66 passos equivalentes, 721 células de entrada.
5. **Recálculo Google.** O Google recalcula sozinho; conferir ausência de `#REF!`/`#ERROR!` e aguardar estabilizar. _Esperado:_ colunas `(auto)` preenchidas pelo Google.
6. **Leitura via API.** `GET /v4/spreadsheets/{ID}/values:batchGet` com os 14 intervalos da grade inteira, `valueRenderOption=UNFORMATTED_VALUE`, `dateTimeRenderOption=SERIAL_NUMBER`; salvar o JSON fora do repositório. Repetir a captura do passo 2 (rótulo novo) e `pnpm lab compare nova.json --expected captura.json`. _Esperado:_ estrutura **inalterada** (exit 0).
7. **Conciliação Google × oráculo.** `pnpm lab reconcile export.json --scenario complete --seed 1`. _Esperado:_ "Concilia" (centavos exatos). Qualquer discrepância é achado (fórmula do Google ≠ regra esperada); não corrigir produção.
8. **Conciliação Google × app.** Abrir o app local (porta ≠ 5173/4173) apontando para a sandbox com o acesso de leitura já existente e comparar totais/série mensal com `pnpm lab expected`. _Esperado:_ totais do app = oráculo = Google.
9. **Registrar** data, critério, evidência e riscos na issue/PR, sem IDs, e sem rotular como homologação o que não foi executado. Confirmar a suposição sobre `rowMetadata`/`columnMetadata` (passo 2) e registrar o resultado.

Evidência local não substitui N2: `pnpm lab:run` rotula `synthetic-local` e lista o que não comprova (recálculo do Google, API real, paridade com a planilha real).

## Testes (#164) e custo

`contract-characterization` (golden anterior à #161), `contract-parity`, `contract-properties`, `lab-structure`, `lab-capture`, `lab-capture-api`, `lab-capture-roundtrip`, `lab-reset`, `lab-reset-run`, `lab-reset-protection`, `lab-reset-failure`, `lab-seeds`, `lab-reconcile`, `lab-pipeline`, `scripts/lab/tests/cli.test.mjs` e a integração de eventos. Mutações detectáveis sobre células do app, estrutura, modelo-fonte, plano de reset e captura (cada caso nomeado no teste). Seeds fixas (`1,2,3,5,8,11,42`).

Medição comparável (09/12/2026; mesma máquina WSL2; `node node_modules/vitest/vitest.mjs run`, sem cache, 3 execuções cada; base `848e62a` extraída com `git archive` × candidato):

| Medida (mediana das 3)         | Base `848e62a` (89 arq./663 testes) | Candidato antes da otimização | Candidato final (102 arq./918 testes) |
| ------------------------------ | ----------------------------------- | ----------------------------- | ------------------------------------- |
| `Duration` (parede)            | 4,94 s (4,81–5,96)                  | 5,42–5,99 s                   | 5,84 s (5,68–6,19)                    |
| `tests` agregado               | 9,19 s (9,03–11,47)                 | 17,1 s (16,5–17,9)            | 13,3 s (13,1–14,1)                    |
| soma por teste (JSON reporter) | 8,1 s                               | 16,5 s                        | 12,7 s                                |

Investigação por teste (JSON reporter): +8,4 s antes da otimização vinham de (a) CLI com 5 processos sequenciais (3,2 s), (b) o teste de limites alocando ≈ 18 milhões de células só para provar `cells_exceed_limit` (1,7 s), (c) conciliação duplicada no caminho da fixture e volumes maiores que o necessário. Medidas: CLI com 3 processos em paralelo e recusa de `.env` antes de subir o Vite; limites por dimensões (`assertLabDimensions`) sem alocação; reconciliação só pelo ponto de entrada de produção (a paridade com a fixture já é provada em `lab-seeds`/`contract-properties`); volumes de 120 e máximo em um único teste. Nada foi removido ou enfraquecido. Resultado: as suítes anteriores permanecem equivalentes (privacy/dashboard sem variação além do ruído) e o custo restante (+≈ 4 s agregados, +≈ 0,9 s de parede, +17 %) corresponde a ≈ 250 testes novos de F2–F6 e do CLI. Limitação: execuções em máquina compartilhada variam ±10 %; a decisão é aceitar o custo da cobertura nova e não otimizar mais (microbenchmark instável).

## Evolução

Alterar o contrato → atualizar manifesto/docs/testes no mesmo PR; recapturar a estrutura da sandbox e rodar `compare` sob demanda.
