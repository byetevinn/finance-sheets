# Template sintético

`src/data/fixtures/template-sintetico.json` descreve as 17 abas e os cabeçalhos literais do contrato. As três abas de apresentação estão vazias. Grupos inclui as auxiliares Q:X no template; o adaptador lê somente A:P. Os registros são inventados e abrangem grupo, acordo flexível, recebimento sem data com competência, conta, evento de duas pessoas e evento com 11 pessoas. Não contém IDs de arquivos nem credenciais.

O documento `schema-google-sheets.md` é o dicionário de colunas e referências. Este template JSON é uma fixture estrutural, não cria nem altera uma planilha Google.

O snapshot devolve `diagnostics` para divergências em referências especiais sem excluir registros históricos nem calcular obrigações a partir de referências textuais. `activeAgreementId` em grupos e `groupId` no histórico são preenchidos pelo adaptador; permanecem opcionais no tipo durante a transição da interface demonstrativa. Esses diagnósticos precisam ser apresentados pela interface antes de considerar a integração privada homologada.
