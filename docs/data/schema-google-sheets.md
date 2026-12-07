# Esquema de referência do Google Sheets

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
- Recebimentos B referencia Dívidas A, C referencia Parcelas A opcionalmente, D referencia Pessoas A, J referencia Grupos de dívidas A quando preenchido. K agrupa pagamentos consolidados; não é ID de outra linha de recebimento. L é mês de referência; M indica Data real/Competência da parcela/Sem referência. Não inventar data efetiva.
- Histórico A identifica o registro de auditoria (não confundir com ID de viagem/evento); D referencia Dívidas A quando aplicável, P referencia Grupos de dívidas A se preenchido; O é referência polimórfica. B pode conter data e hora; manter precisão e tratar separadamente de datas civis.
- Contas a pagar B referencia Pessoas A, E referencia Eventos e viagens A e F referencia Acertos financeiros A, estes últimos opcionais. I é valor previsto, J ajuste, K pago, L saldo. Pagamentos B referencia Contas a pagar A; C referencia Pessoas A; D referencia Acertos financeiros A, se houver; J/K representam mês/base.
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
