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
- Grupos de dívidas B referencia Pessoas A; N referencia acordo ativo quando preenchido, conforme representação da célula. As colunas auxiliares Q:X são excluídas do adaptador (cabeçalhos: ID pessoa, Pessoa, Grupo / dívida, Saldo, Situação, Atenção (valor), Composição, ID unidade). Não somar grupos com dívidas individuais.
- Acordos B referencia Dívidas A ou Grupos de dívidas A segundo N (Dívida/Grupo). Parcelas B referencia Dívidas A; C, Pessoas A; Q, Grupos de dívidas A; R, Acordos A. Parcelas D é versão, não ID de acordo. Usar H para estado do plano, N para natureza da previsão, P para precisão da data, S para previsto histórico e J para saldo ativo. Não somar G como previsão histórica indiscriminadamente.
- Recebimentos B referencia Dívidas A, C referencia Parcelas A opcionalmente, D referencia Pessoas A, J referencia Grupos de dívidas A quando preenchido. K agrupa pagamentos consolidados; não é ID de outra linha de recebimento. L é mês de referência; M indica Data real/Competência da parcela/Sem referência. Não inventar data efetiva.
- Histórico A identifica o registro de auditoria (não confundir com ID de viagem/evento); D referencia Dívidas A quando aplicável, P referencia Grupos de dívidas A se preenchido; O é referência polimórfica. B pode conter data e hora; manter precisão e tratar separadamente de datas civis.
- Contas a pagar B referencia Pessoas A, E referencia Eventos e viagens A e F referencia Acertos financeiros A, estes últimos opcionais. I é valor previsto, J ajuste, K pago, L saldo. Pagamentos B referencia Contas a pagar A; C referencia Pessoas A; D referencia Acertos financeiros A, se houver; J/K representam mês/base.
- Eventos e viagens L referencia Pessoas A (titular). O é total das despesas, Q saldo do titular, S/T valores provisórios separados. P é quantidade de participantes; W auxiliar de seletor, não dado de domínio.
- Participantes B referencia Eventos e viagens A, C referencia Pessoas A; E peso padrão; F/G/H/I/J são adiantado, quota, transferido, recebido e saldo líquido. Devedor/credor por saldo, não por nome.
- Despesas compartilhadas B referencia Eventos e viagens A, F referencia Pessoas A; Q referencia Despesas compartilhadas A se estorno. O agrupa linhas da mesma compra com múltiplos pagadores. H é valor na moeda original, I câmbio e J valor líquido BRL com sinal de estorno; V valor da parcela informado, opcional. Não multiplicar a despesa integral por quantidade de parcelas. H não é necessariamente BRL.
- Rateios B referencia Despesas compartilhadas A, C referencia Pessoas A, F referencia Eventos e viagens A. D determina se E é peso ou valor fixo; G é a parte calculada em BRL com sinal do lançamento. Validar a soma das partes em centavos, sem recalcular silenciosamente valores divergentes.
- Acertos financeiros B referencia Eventos e viagens A; C/D referenciam Pessoas A, I é referência de obrigação polimórfica/observação de vínculo conforme tipo, P referencia Acertos financeiros A para transferências filhas. F distingue Definido/Transferência; G Ativo/Cancelado; J pago e K saldo. Não contar transferências filhas duas vezes nem transformar provisórios em dívida formal.
- Campos opcionais sem valor permanecem nulos, não zero ou data fictícia. Conferências automáticas devem ser consideradas no diagnóstico; não reparar a planilha. Usar centavos inteiros para BRL, serial Sheets para datas e competência, e preservar valores de origem necessários a conversão de moeda.
- Contrato TypeScript e regras gerais: ../contrato-mvp.md. Este documento é a fonte do mapeamento de cabeçalhos; em divergência com nomes genéricos anteriores, usar os literais acima e não inventar novas colunas. Template e testes exclusivamente sintéticos.
