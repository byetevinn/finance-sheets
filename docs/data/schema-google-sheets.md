# Esquema de referência do Google Sheets

> **Integração candidata v2.2.0:** as descrições históricas abaixo sobre limite de 1.500 linhas, falha global por tabela e integração futura descrevem as branches anteriores. Na candidata, aplicam-se `limites-leitura.md` e `../quality/homologacao-v2-2-0.md`: leitura dimensionada, falha local com bloqueio dos módulos dependentes e retenção sinalizada do snapshot anterior em refresh parcial. Versão desconhecida e falhas globais continuam bloqueando a leitura.

Contrato estrutural verificado pelo orquestrador diretamente nos cabeçalhos da planilha de referência em 07/12/2026. Apenas metadados e nomes genéricos de colunas; nenhum dado financeiro, identificador de arquivo, credencial, nome pessoal ou linha de produção. O adaptador não precisa nem está autorizado a acessar a planilha real durante o desenvolvimento.

## Organização

Há 17 abas. As três abas abaixo não são tabelas operacionais do snapshot: `Dashboard` e `Dashboard de eventos` (apresentação calculada) e `Instruções` (guia de uso). Não ler suas células como registros. O adaptador consulta as 14 tabelas abaixo; o template deve conter todas as 17 abas.

Locale de referência: pt_BR; timezone: America/Sao_Paulo. Cabeçalhos na linha 1, registros desde a linha 2. Colunas automáticas são resultados calculados e devem ser lidas com UNFORMATTED_VALUE; nunca escrever nelas. Limite atual das tabelas: 1500 linhas; usar leituras delimitadas, dimensionadas pelos metadados, sem presumir expansão infinita. Ignorar linhas sem ID primário (fórmulas pré-preenchidas não constituem registros); erros em linhas com ID devem ser explicitados. Não depender de IDs numéricos de aba. Cabeçalhos são literais, incluindo acentos, espaços e sufixos.

## Cabeçalhos exatos por coluna

### Dívidas — debts (A:V)

```text
A: ID dívida
B: ID despesa compartilhada
C: ID pessoa
D: Pessoa (auto)
E: Descrição
F: Categoria
G: Data origem
H: Valor original
I: Ajuste líquido (auto)
J: Recebido (auto)
K: Saldo aberto (auto)
L: Saldo programado (auto)
M: Sem prazo (auto)
N: Atrasado (auto)
O: Situação (auto)
P: Conferência (auto)
Q: Observações
R: Comprovante / link
S: Grupo / origem
T: Atraso informado sem data
U: ID grupo de negociação
V: ID acerto de evento
```

### Grupos de dívidas — debtGroups (A:P)

```text
A: ID grupo
B: ID pessoa
C: Nome do grupo
D: Tipo
E: Data de registro
F: Original (auto)
G: Recebido (auto)
H: Saldo aberto (auto)
I: Em atraso (auto)
J: Sem prazo (auto)
K: Programado (auto)
L: Qtd. dívidas (auto)
M: Situação (auto)
N: Acordo ativo (auto)
O: Composição (auto)
P: Observações
```

### Acordos — agreements (A:N)

```text
A: ID acordo
B: ID dívida ou grupo
C: Versão
D: Modalidade
E: Estado
F: Data registro
G: Início previsto
H: Precisão da data
I: Mínimo mensal
J: Qtd. parcelas fixas
K: Dia acordado
L: Condições / observações
M: Data fim/substituição
N: Escopo do acordo
```

### Parcelas — installments (A:S)

```text
A: ID parcela
B: ID dívida
C: ID pessoa (auto)
D: Versão acordo
E: Nº parcela
F: Vencimento
G: Valor previsto
H: Estado do plano
I: Recebido (auto)
J: Saldo ativo (auto)
K: Situação (auto)
L: Data substituição
M: Observações
N: Natureza da previsão
O: Restante nominal (auto)
P: Precisão da data
Q: ID grupo (auto)
R: ID acordo consolidado
S: Previsto histórico (auto)
```

### Recebimentos — receipts (A:M)

```text
A: ID recebimento
B: ID dívida
C: ID parcela (opcional)
D: ID pessoa (auto)
E: Data recebimento
F: Valor recebido
G: Meio de pagamento
H: Referência / comprovante
I: Observações
J: ID grupo (auto)
K: ID pagamento consolidado
L: Mês de referência (auto)
M: Base do mês (auto)
```

### Pessoas — people (A:J)

```text
A: ID pessoa
B: Nome
C: Apelido / identificação
D: Observações
E: Saldo aberto (auto)
F: Em atraso (auto)
G: Sem prazo (auto)
H: Total recebido (auto)
I: A pagar (auto)
J: Pago (auto)
```

### Histórico — history (A:P)

```text
A: ID evento
B: Data/hora registro
C: Data efetiva
D: ID dívida
E: Tipo evento
F: Versão anterior
G: Nova versão
H: Condição anterior
I: Nova condição
J: Saldo antes
K: Saldo após
L: Ajuste principal (+/-)
M: Motivo / observações
N: Responsável / origem
O: ID relacionado
P: ID grupo
```

### Contas a pagar — payables (A:R)

```text
A: ID conta
B: ID pessoa credora
C: Pessoa (auto)
D: Descrição
E: ID evento
F: ID acerto
G: Data origem
H: Vencimento
I: Valor previsto
J: Ajuste (+/-)
K: Pago (auto)
L: Saldo (auto)
M: Situação (auto)
N: Precisão da data
O: Observações
P: Comprovante
Q: Nº parcela
R: Conferência (auto)
```

### Pagamentos — payments (A:K)

```text
A: ID pagamento
B: ID conta
C: ID pessoa (auto)
D: ID acerto (auto)
E: Data pagamento
F: Valor pago
G: Meio
H: Comprovante
I: Observações
J: Mês de referência (auto)
K: Base do mês (auto)
```

### Eventos e viagens — events (A:W)

```text
A: ID evento
B: Nome
C: Tipo
D: Situação
E: Origem
F: Destino / local
G: Início
H: Fim
I: Horário / roteiro
J: Regra padrão
K: Moeda base
L: ID titular
M: Data cadastro
N: Observações / agenda
O: Total despesas (auto)
P: Participantes (auto)
Q: Saldo titular (auto)
R: Conferência (auto)
S: Receber provisório (auto)
T: Pagar provisório (auto)
U: ID calendário / link
V: Data fechamento
W: Opção seletor (auto)
```

### Participantes — participants (A:P)

```text
A: ID participação
B: ID evento
C: ID pessoa
D: Nome (auto)
E: Peso padrão
F: Total adiantado (auto)
G: Sua parte (auto)
H: Transferiu (auto)
I: Recebeu (auto)
J: Saldo líquido (auto)
K: Conferência (auto)
L: Observações
M: Deve (auto)
N: Tem a receber (auto)
O: Débito acumulado (auto)
P: Crédito acumulado (auto)
```

### Despesas compartilhadas — expenses (A:V)

```text
A: ID despesa
B: ID evento
C: Descrição
D: Categoria
E: Data compra
F: ID pagador
G: Moeda original
H: Valor original
I: Câmbio BRL
J: Valor líquido BRL (auto)
K: Meio de pagamento
L: Nº parcelas
M: Primeiro vencimento
N: Último vencimento
O: ID compra (múltiplos pagadores)
P: Tipo
Q: ID despesa estornada
R: Comprovante / link
S: Observações
T: Conferência (auto)
U: Pagador (auto)
V: Valor parcela informado
```

### Rateios — splits (A:I)

```text
A: ID rateio
B: ID despesa
C: ID pessoa
D: Modo
E: Peso / valor
F: ID evento (auto)
G: Parte BRL (auto)
H: Conferência (auto)
I: Pessoa (auto)
```

### Acertos financeiros — settlements (A:Q)

```text
A: ID acerto
B: ID evento
C: ID devedor
D: ID credor
E: Valor acordado / transferido
F: Tipo
G: Estado
H: Data registro / transferência
I: ID obrigação / referência
J: Valor pago (auto)
K: Saldo (auto)
L: Conferência (auto)
M: Observações
N: Devedor (auto)
O: Credor (auto)
P: ID acerto pai
Q: Data vencimento
```

## Referências e particularidades

- Pessoas A é a chave das pessoas. Dívidas A é a chave das dívidas; C referencia Pessoas A; U referencia Grupos de dívidas A, opcional; V referencia Acertos financeiros A, opcional. B identifica origem compartilhada, podendo representar evento agregado em vez de uma despesa individual; não forçar FK exclusivamente para Despesas compartilhadas. S é texto de origem, não a chave do grupo.
- Grupos de dívidas B referencia Pessoas A; N retorna o ID ACD do acordo coletivo ativo (ou vazio), conforme a seção de validação especial. As colunas auxiliares Q:X são excluídas do adaptador (cabeçalhos: ID pessoa, Pessoa, Grupo / dívida, Saldo, Situação, Atenção (valor), Composição, ID unidade). Não somar grupos com dívidas individuais.
- Acordos B referencia Dívidas A ou Grupos de dívidas A segundo N (Dívida/Grupo). Parcelas B referencia Dívidas A; C, Pessoas A; Q, Grupos de dívidas A; R, Acordos A. Parcelas D é versão, não ID de acordo. Usar H para estado do plano, N para natureza da previsão, P para precisão da data, S para previsto histórico e J para saldo ativo. Não somar G como previsão histórica indiscriminadamente.
- Recebimentos B referencia Dívidas A, C referencia Parcelas A opcionalmente, D referencia Pessoas A, J referencia Grupos de dívidas A quando preenchido. K agrupa pagamentos consolidados; não é ID de outra linha de recebimento. L é mês de referência; M indica Data real/Competência da parcela/Sem referência (vocabulário de Recebimentos). Não inventar data efetiva.
- Histórico A identifica o registro de auditoria (não confundir com ID de viagem/evento); D referencia Dívidas A quando aplicável, P referencia Grupos de dívidas A se preenchido; O é referência polimórfica. B pode conter data e hora; manter precisão e tratar separadamente de datas civis.
- Contas a pagar B referencia Pessoas A, E referencia Eventos e viagens A e F referencia Acertos financeiros A, estes últimos opcionais. I é valor previsto, J ajuste, K pago, L saldo. Pagamentos B referencia Contas a pagar A; C referencia Pessoas A; D referencia Acertos financeiros A, se houver; J/K representam mês/base; K usa o vocabulário próprio de Pagamentos: Data real/Competência da conta/Sem referência (vazio aceito). A base de uma entidade não é aceita na outra: `Competência da parcela` não vale em Pagamentos nem `Competência da conta` em Recebimentos. O mês de referência é competência e não substitui a data real, que pode estar ausente (nunca fabricada).
- Eventos e viagens L referencia Pessoas A (titular). O é total das despesas, Q saldo do titular, S/T valores provisórios separados. P é quantidade de participantes; W auxiliar de seletor, não dado de domínio.
- Participantes B referencia Eventos e viagens A, C referencia Pessoas A; E peso padrão; F/G/H/I/J são adiantado, quota, transferido, recebido e saldo líquido. Devedor/credor por saldo, não por nome.
- Despesas compartilhadas B referencia Eventos e viagens A, F referencia Pessoas A; Q referencia Despesas compartilhadas A se estorno. O agrupa linhas da mesma compra com múltiplos pagadores. H é valor na moeda original, I câmbio e J valor líquido BRL com sinal de estorno; V valor da parcela informado, opcional. Não multiplicar a despesa integral por quantidade de parcelas. H não é necessariamente BRL.
- Rateios B referencia Despesas compartilhadas A, C referencia Pessoas A, F referencia Eventos e viagens A. D determina se E é peso ou valor fixo; G é a parte calculada em BRL com sinal do lançamento. Validar a soma das partes em centavos, sem recalcular silenciosamente valores divergentes.
- Acertos financeiros B referencia Eventos e viagens A; C/D referenciam Pessoas A, I é referência textual/polimórfica opcional, sem participação no cálculo, conforme a seção de validação especial, P referencia Acertos financeiros A para transferências filhas. F distingue Definido/Transferência; G Ativo/Cancelado; J pago e K saldo. Não contar transferências filhas duas vezes nem transformar provisórios em dívida formal.
- Campos opcionais sem valor permanecem nulos, não zero ou data fictícia. Conferências automáticas devem ser consideradas no diagnóstico; não reparar a planilha. Usar centavos inteiros para BRL, serial Sheets para datas e competência, e preservar valores de origem necessários a conversão de moeda.
- Contrato TypeScript e regras gerais: ../contrato-mvp.md. Este documento é a fonte do mapeamento de cabeçalhos; em divergência com nomes genéricos anteriores, usar os literais acima e não inventar novas colunas. Template e testes exclusivamente sintéticos.

## Validação de referências especiais — decisão do orquestrador (07/12/2026)

### Grupos de dívidas!N — Acordo ativo (auto)

Confirmado pela fórmula da planilha: `INDEX(FILTER(Acordos!A; Acordos!B=grupo; Acordos!E="Ativo"; Acordos!N="Grupo"); 1)`, com retorno vazio quando não encontra. N é **ID do acordo (ACD)**, não modalidade, versão, booleano, status ou descrição. Mapear para `activeAgreementId: string | null` (ou campo equivalente no contrato existente). Para N preenchido, resolver Acordos.A e verificar B = ID do grupo, E = Ativo, N = Grupo. Acordo de modalidade Sem acordo pode estar Ativo; não confundir modalidade com estado. N vazio é válido se não existe acordo coletivo ativo; acordos individuais de grupo informativo não preenchem N. Conferir cardinalidade: mais de um acordo coletivo ativo por grupo é divergência mesmo que a fórmula escolha o primeiro; também sinalizar se N vazio mas existe acordo coletivo ativo, ou se aponta para acordo incompatível. Não fabricar acordo nem substituir N silenciosamente.

### Acertos financeiros!I — ID obrigação / referência

A aba de referência ainda não contém registros de acertos; portanto, não há exemplos empíricos de I por tipo. As instruções e as fórmulas estabelecem os vínculos efetivos: Dívidas.V e Contas a pagar.F referenciam Acertos.A; transferências filhas usam Acertos.P. J (pago) agrega por esses vínculos, nunca por I. A regra de implementação abaixo resolve a ambiguidade sem inventar relações obrigatórias:

- I é referência opcional textual/polimórfica, não chave primária, nem FK obrigatória para todos os acertos. Preservar o valor original ou null quando vazio; não alterar a planilha. Não computar valores com base em I.
- F = Definido: se o titular é credor, o vínculo operacional é a dívida (Dívidas.V = ACE); se devedor, a conta a pagar (Contas a pagar.F = ACE, podendo haver várias linhas por parcelamento). Se I contiver exatamente um ID de obrigação interna, resolver pela chave A da tabela correta (DIV para dívida, CTA para conta conforme convenção do template) e verificar o vínculo reverso ao ACE, pessoa e direção; para conta com evento preenchido, verificar o evento. Um I vazio não é erro por si só: buscar os vínculos reversos; um I único não limita a quantidade de linhas vinculadas. Se a formalização pessoal ativa estiver sem obrigação vinculada, diagnosticar a inconsistência da formalização, não criar obrigação. Definido entre terceiros pode ter I vazio/referência informativa e não gera dívida/conta do titular. Não exigir DIV/CTA para terceiros.
- F = Transferência: I é referência informativa opcional, inclusive texto/comprovante; não exigir obrigação nem inferir acerto pai por I. P é a relação formal com o ACE pai Definido, quando houver; verificar existência, tipo, evento e mesmos devedor/credor, sem auto-referência. P vazio é válido para transferência anterior ao fechamento. Não duplicar transferências com recebimentos/pagamentos de obrigações já vinculadas. J de transferência ativa sem pai = E; com pai = 0 (pai agrega o valor); cancelados não entram no pago/saldo. P de Definido deve ser vazio.
- Se I vier em formato livre, composto ou não documentado, preservar como referência opaca e não deduzir FK. Para um único ID interno inequívoco incompatível/inexistente, emitir diagnóstico específico; jamais transformar texto em obrigação, inventar vínculo ou alterar cálculo. Não rejeitar todo snapshot por I opcional. A integridade dos vínculos formais A/B/C/D/P e dos backlinks continua validada separadamente.

### Histórico!O — ID relacionado

Confirmado na leitura da coluna E/O: referência polimórfica opcional, não FK uniforme. Histórico.A identifica a linha de auditoria; D = dívida opcional e P = grupo opcional. E = tipo de evento. Casos estruturais observados (sem valores de produção):

| Tipo E             | Referências O observadas                 |
| ------------------ | ---------------------------------------- |
| Criação            | ACD (acordo), EVE (evento/viagem), vazio |
| Agrupamento        | ACD, vazio; vínculo ao grupo está em P   |
| Recebimento        | REC (recebimento)                        |
| Correção           | PES (pessoa), DES (despesa)              |
| Divisão de despesa | DES (despesa)                            |

Tipos existentes no dropdown, mas sem ocorrências observadas nesta leitura: Definição de prazo, Renegociação, Ajuste de principal, Perdão, Cancelamento. Não estabelecer uma tabela de FK obrigatória por E apenas a partir desses exemplos. Instruções permitem registrar renegociações, ajustes, correções, pagamentos consolidados e reabertura preservando referências e histórico; para registros futuros podem aparecer ACD, REC, EVE, DES, ACE e outros IDs internos. A validação de leitura deve usar o seguinte contrato:

- O vazio => null, inclusive em Criação e Agrupamento. O preenchido => preservar string. Se for um único ID reconhecível, resolver pela entidade correspondente, não pelo tipo E exclusivamente: PES→Pessoas, DIV→Dívidas, GRP→Grupos de dívidas, ACD→Acordos, PAR→Parcelas, REC→Recebimentos, CTA→Contas a pagar, PAG→Pagamentos, EVE→Eventos e viagens, PTC→Participantes, DES→Despesas compartilhadas, RAT→Rateios, ACE→Acertos financeiros, EVT→Histórico. CTA/PAG são convenções do template, não amostra real. Identificar pelo prefixo e formato inteiro, sem extrair IDs de texto livre. Outros códigos de agrupamento (ex. PGC/CMP) não são chaves primárias de registros e não devem ser tratados como FK.
- Para referências inequívocas, verificar existência e compatibilidade com D/P quando a relação for diretamente verificável (ex.: REC vinculado à mesma dívida quando D informado; ACD vinculado à dívida ou grupo conforme escopo). Divergência de referência histórica gera diagnóstico, não exclusão de lançamento nem bloqueio global por referência opcional/legada. Não exigir D ou P quando a natureza é evento, despesa ou pessoa. Não impor relação por tipo E que não foi definida. Preservar texto/composto/desconhecido sem inventar separador ou destino; indicar referência não resolvida se pertinente. Histórico é append-only e não deve ser corrigido pelo adaptador.
- Regras de aceite: testes fictícios para N nulo/ACD válido/estado ou escopo incompatível/duplicidade ativa; I nulo, DIV/CTA com backlink, terceiro sem obrigação, transferência com/sem pai e texto livre; O Criação/ACD, Criação/EVE, Recebimento/REC, Agrupamento nulo, Correção/PES/DES, Divisão/DES, referência ausente/desconhecida, futuros tipos sem mapeamento obrigatório. Distinguir erros estruturais e diagnósticos de referências opcionais; preservar valores e nunca calcular obrigações a partir de I/O.

## Contrato lógico de leitura — versão 1 / Logical read contract — version 1

### Português

A versão corrente é `1`. Sem metadado, usa-se a versão 1. Opcionalmente, uma célula de cabeçalho de qualquer tabela operacional pode conter literalmente `Finance Sheets schema v1`; um marcador com o mesmo prefixo e versão diferente, ou mais de um marcador na mesma tabela, rejeita a leitura. O marcador é metadado, não uma coluna de dados; não há framework de migração nem escrita. Cada aba é verificada antes de seu parsing; nenhum snapshot é retornado se uma delas falhar.

A resolução usa os nomes de aba e cabeçalhos deste documento, correspondência exata após normalização Unicode NFC e remoção de espaços nas extremidades. Maiúsculas, acentos, pontuação e espaços internos continuam significativos. O único alias de coluna é `ID parcela` para `Recebimentos!ID parcela (opcional)`: ambos identificam a parcela referenciada, cujo caráter opcional já consta do cabeçalho. Não há alias de abas nem pesquisa aproximada. Uma ocorrência do nome canônico e outra do alias constituem duplicidade. Extensões desconhecidas e abas independentes não participam do parsing nem das verificações de fórmulas.

A tabela auxiliar de `Grupos de dívidas` é reconhecida somente pela sequência completa e contígua documentada acima; ela pode se deslocar com a inserção de colunas. Essa sequência não é usada como tabela principal. Duas sequências são ambíguas e rejeitadas; nome repetido fora dela também é rejeitado. Marcadores exclusivos da auxiliar (`Pessoa`, `Grupo / dívida`, `Saldo`, `Situação`, `Atenção (valor)`, `Composição`, `ID unidade`) fora de uma sequência completa também geram ambiguidade e falha; colisões com cabeçalhos principais são rejeitadas. Não há desempate por posição, conteúdo das linhas ou tentativa de adivinhar a intenção.

Campos mapeados são obrigatórios por padrão, inclusive vínculos cujo **valor** pode ser nulo: omitir sua coluna poderia esconder uma relação ou um valor financeiro. Também são exigidos `Dívidas!ID despesa compartilhada`, os IDs de grupo automáticos de Parcelas e Recebimentos, e as colunas de versões, saldos e ajuste de principal do Histórico. A chave primária de cada uma das 14 tabelas é obrigatória. Colunas não mapeadas são opcionais, salvo essas exceções; a ausência não cria dados. Entre os campos mapeados, os seguintes cabeçalhos são opcionais por não determinarem valores ou vínculos financeiros:

- Pessoas: Nome, Apelido / identificação, Observações.
- Dívidas: Descrição, Categoria, Data origem. Grupos: Nome do grupo, Tipo.
- Acordos: Condições / observações. Recebimentos: Meio de pagamento. Contas a pagar: Descrição. Pagamentos: Meio.
- Eventos: Nome, Tipo, Origem, Destino / local, Início, Fim, Horário / roteiro, Observações / agenda. Participantes: Nome (auto).
- Despesas: Descrição, Data compra, Meio de pagamento (Categoria é obrigatória para os agrupamentos de valores). Histórico: Data/hora registro, Data efetiva, Tipo evento, Condição anterior, Nova condição, Motivo / observações.

Campos opcionais ausentes no snapshot são `null`; valores ausentes não se tornam zero. IDs vazios continuam identificando linhas sem registro, inclusive fórmulas pré-preenchidas. A projeção canônica é compartilhada pelo parser e pela validação dos vínculos de grupo. O limite de linhas permanece 1.500; a consulta usa linhas inteiras (`1:1500`) para alcançar cabeçalhos deslocados, inclusive após colunas inseridas. Isso aumenta a largura consultada e não detecta dados além da linha 1.500: a detecção de excedente pertence à #81.

`resolveHeaders` retorna `ResolvedHeaders` (aba, chave, versão e índices) e `projectRow` produz uma linha na ordem canônica; `SchemaError.diagnostic` contém somente aba, campo lógico conhecido e categoria (`missing_header`, `missing_field`, `duplicate_field`, `ambiguous_table`, `unsupported_version`), sem conteúdo de células. Erros de schema bloqueiam o snapshot completo. #81 deve coordenar alterações no transporte e nos limites em `google-sheets-data-source.ts`, preservando essa interface; #80 deve coordenar o tratamento de erros e apresentação de dados incompletos ao redor dela, sem alterar a resolução simultaneamente. A integração com a sessão de #60 e a v2.1.0 exige revisão posterior sobre a base integrada.

Homologação sintética: comparar o snapshot da fixture v1 antes/depois de mover IDs e inserir colunas em todas as abas; incluir a sequência auxiliar, alias e uma aba independente; remover campo opcional e depois obrigatório; duplicar nome/alias e a sequência auxiliar; testar marcador v1, ausente e desconhecido; mover o ID de grupo e validar referência inválida; verificar linha sem ID, centavos e datas. Todos os exemplos devem usar dados fictícios.

### English

Version `1` is the default when metadata is absent. A header cell may contain the literal `Finance Sheets schema v1`; another version with that prefix or multiple markers in one table rejects the read. No migration framework or write is involved. Every operational table is checked before its rows are parsed; a schema error prevents the entire snapshot from being returned.

Sheet names and headers use the literals above, normalized only to Unicode NFC and trimmed at their ends. Case, accents, punctuation and internal spaces remain significant. The only column alias is `ID parcela` for `Recebimentos!ID parcela (opcional)`, referring to the same installment ID. There are no sheet aliases or fuzzy matches. Canonical and alias together are a duplicate. Unknown extensions and independent sheets are ignored.

The debt-group auxiliary table is excluded only when its full documented contiguous header sequence is present. Two such sequences, an auxiliary-specific marker outside a complete sequence, or a duplicate primary field outside the sequence are rejected. There is no positional or row-content fallback. Required columns include primary IDs, all mapped fields except the presentation fields listed in Portuguese above, the documented group references, shared-expense ID, and history version, balance and principal-adjustment columns. Nullable values do not make a relationship column optional. Missing optional mapped values remain `null`.

Reads retain the 1,500-row limit but cover entire rows (`1:1500`) so shifted headers remain visible. Data beyond row 1,500 are not detected; #81 owns that limitation. `resolveHeaders` and `projectRow` share the canonical mapping between parsing and reference validation; `SchemaError.diagnostic` carries only the known sheet, logical field and category. #80 owns future failure isolation and incomplete metrics; #60/v2.1.0 integration must be reviewed after its base is integrated. Validate with the synthetic v1 fixture, reordered and inserted columns on all sheets, the auxiliary block, alias, optional and required omissions, duplicates, versions, blank IDs and invalid references; compare the complete snapshot and preserve cents and dates.

### Limite de identificação / Identification limit

Se a tabela auxiliar perder todos os seus sete marcadores exclusivos e restar apenas `ID pessoa`, o cabeçalho isolado é indistinguível do campo principal; sem metadado adicional, não é possível garantir a origem ou detectar essa edição. A compatibilidade v1 pressupõe a sequência auxiliar completa ou ausência de tabela auxiliar; editar/remover parcialmente seus marcadores viola esse invariante. Como evolução retrocompatível, uma versão futura pode definir marcadores explícitos de início/fim ou intervalos identificados por metadados, sem inferência posicional; a adoção exige decisão e homologação antes de alterar a planilha. Categoria de despesa é obrigatória porque agrupa valores; datas de recebimentos, pagamentos e vencimento são obrigatórias porque afetam competência e previsões. As demais datas opcionais listadas são usadas para apresentação ou ordenação, não para esses cálculos no código atual.

If all seven auxiliary-only markers are removed and only the shared `ID pessoa` remains, its origin cannot be determined from headers alone. Version 1 requires either the complete auxiliary sequence or no auxiliary table; partial removal violates this invariant. A future backwards-compatible revision could define explicit boundary markers or metadata ranges, subject to approval and validation. Expense category is required for financial grouping; receipt, payment and due dates are required for competence and forecasts. The remaining optional dates are used for presentation or sorting, not those calculations in the current code.

## Atualização v2.2.0 / v2.2.0 update

Os trechos anteriores sobre o limite de 1.500 linhas e o bloqueio de todo o snapshot descrevem as etapas históricas de #79: na versão integrada, a leitura usa as dimensões reais da grade (`docs/data/limites-leitura.md`) e erros de uma aba isolam apenas os módulos dependentes (`docs/data/resiliencia-modulos.md`). Em atualização com falha, o snapshot anterior permanece só em memória com aviso e a cópia de resumo é bloqueada. / The earlier 1,500-row and whole-snapshot-block statements are historical; v2.2.0 reads real grid dimensions and isolates failures per module.

## Vocabulários enumerados por entidade (#159)

Fonte única tipada: `src/data/sheets/vocabulary.ts` (base do mês por entidade, tipo e estado de acerto), reutilizada pela validação integral (`validation.ts`) e parcial (`partial-validation.ts`). Regra de prevenção: nunca aplicar uma lista de uma entidade a outra nem duplicar literais nos validadores; toda nova enumeração entra em `vocabulary.ts` com teste sintético nos dois caminhos (`src/data/tests/month-basis-vocabulary.test.ts`) e valor desconhecido continua bloqueando somente a entidade e as dependências pertinentes. Auditoria de 09/12/2026: escopo de acordo (Dívida/Grupo), tipo (Definido/Transferência) e estado (Ativo/Cancelado) de acertos conferem com este contrato; sem outras divergências comprovadas.

## Contrato tipado por entidade (#161)

Fonte única, em `src/data/sheets/`: `contract-receivables.ts` e `contract-events.ts` declaram, para cada uma das 14 abas operacionais, nome, chave, última coluna, cabeçalhos canônicos e os campos (`property`, coluna, tipo `text|number|cents|date|timestamp|month|raw`, `optional`, `aliases`, `ref`, `vocabulary`). `contract.ts` agrega as entidades (`entityContracts`, `contractFor`) e deriva `referenceLinks`; `contract-types.ts` define os tipos e auxiliares; `contract-rules.ts` reúne as regras puras compartilhadas.

- Consumidores: `header-contract.ts` (resolução, obrigatoriedade e aliases), `mapping.ts` (conversores por tipo), `validation.ts` (integral, lança) e `partial-validation.ts` (parcial, reporta por aba). `schema.ts` expõe a visão de leitura (`sheetSchemas`). Nenhuma lista de colunas, opcionalidade, alias, referência ou vocabulário é repetida fora do contrato.
- Campos `raw` são exigidos no cabeçalho mas não copiados ao registro (ex.: `ID despesa compartilhada`, colunas de versão/saldo do Histórico, `ID grupo` de Parcelas e Recebimentos, cujas referências são validadas nas linhas brutas).
- Aliases comprovados: somente `Recebimentos.installmentId` aceita `ID parcela`. Vocabulários continuam distintos por entidade (`vocabulary.ts`, #159).
- Mudança de paridade: a validação integral (caminho da fixture) passou a verificar também `Grupos de dívidas.activeAgreementId`, já verificado no caminho parcial.
- Reutilizado pelo laboratório (#162/#163, `docs/data/laboratorio-sheets.md`: manifesto, colunas `(auto)`, reset só de entradas), pelos testes de contrato (#164) e, no futuro, pela escrita (#104, ainda não autorizada): importar `entityContracts`/`contractFor`; não há escrita no MVP.
- Testes: `contract-characterization.test.ts` (golden do comportamento anterior, gerado com `GEN_CONTRACT_GOLDEN=1` e revisão explícita) e `contract-parity.test.ts` (estrutura, oráculo independente de referências, paridade integral/parcial e entradas ambíguas). Dados exclusivamente sintéticos.
