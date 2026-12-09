# Laboratório Google Sheets sintético (#162, #163, #164)

Somente estrutura sanitizada e dados fictícios. Nenhuma planilha real, credencial, `.env*`, escopo OAuth novo ou chamada Google na CI. O contrato de colunas é a fonte única `src/data/sheets/contract*.ts` (#161); o laboratório vive em `src/data/lab/`.

## Ambientes (inequívocos)

| Alvo      | Quando                                       | Escrita                               |
| --------- | -------------------------------------------- | ------------------------------------- |
| `mock`    | padrão; tabelas geradas localmente           | nunca                                 |
| `sandbox` | `LAB_TARGET=sandbox` + destino confirmado    | reset bloqueado; preflight pendente   |
| produção  | **recusada sempre** (`production_forbidden`) | nunca; agentes não acessam a produção |

`resolveLabTarget` exige `LAB_SPREADSHEET_ID` e `LAB_SANDBOX_CONFIRM=sandbox:<id>` para sandbox, recusa IDs de `LAB_FORBIDDEN_IDS` e exibe sempre o rótulo do alvo. As strings de configuração não constituem autorização suficiente para escrita.

## Estrutura e drift (#162)

`buildStructureManifest()` descreve as 17 abas (14 operacionais; Dashboard, Dashboard de eventos e Instruções sem cabeçalhos), locale `pt_BR`, fuso `America/Sao_Paulo`, cabeçalhos, fórmulas e validações **documentados**. `null` = não fornecido; `compareStructure(esperado, observado)` reporta drift (cabeçalho, fórmula, validação, aba, locale, fuso) e lista `notVerified` para o que o lado observado não capturou: nunca é tratado como igual.

Cobertura atual, declarada em `coverage`: cabeçalhos completos; **fórmulas parciais** (só `Grupos de dívidas!N`, a única comprovada no esquema); **validações parciais** (vocabulários #159); **formatos não fornecidos**. Fórmulas, validações e formatos faltantes devem ser fornecidos sanitizados pelo orquestrador/proprietário; não são inferidos.

`buildResetPlan()` ainda produz um plano inseguro que inclui campos automáticos; não deve ser utilizado para escrita. `executeResetPlan` recusa todas as chamadas antes de acessar o writer, até existir manifesto completo, plano seguro e preflight com identidade e autorização verificáveis.

**Evolução:** alterar o contrato → atualizar manifesto/docs/testes no mesmo PR; exportar a estrutura sanitizada da sandbox e comparar com `compareStructure` sob demanda.

## Cenários e oráculo (#163)

`generateLab(cenário, { seed, volume })`: `empty`, `basic`, `complete`, `limits`, `volume` (≤ limites #81, validado). `generateInconsistent(falta)` aplica um erro intencional por vez (`labFaults`) sobre o cenário completo. Valores em centavos no modelo; `oracleOf` calcula totais só do modelo, nunca das linhas nem do app. Conciliação local: app × oráculo por pessoa, contas, eventos (saldo de participantes soma zero).

## Testes (#164)

`contract-characterization` (golden anterior à #161), `contract-parity`, `lab-structure`, `lab-seeds`, `contract-properties`: reordenação/colunas extras, opcionais/obrigatórios, duplicidades, conservação de centavos, paridade produção × fixture, mutações, privacidade e recuperação. Seeds fixas (`1,2,3,5,8,13,21,34`).

## Bloqueio externo (N2)

Criação/reset/recálculo e leitura pela API real exigem sandbox Google sintética com destino e autorização de escrita específicos, **ainda não fornecidos**. O mecanismo seguro de reset e o procedimento executável também estão pendentes. Sem eles não há evidência de recálculo de fórmulas reais nem de equivalência com a planilha; o aceite dessas partes permanece pendente.
