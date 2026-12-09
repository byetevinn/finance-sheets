# Homologação v2.2.0 — roteiro do proprietário

A candidata integrada ainda depende do aceite integral da v2.1.0 e da auditoria da v2.2.0. Nenhum merge, publicação, tag ou release foi autorizado. Testes automatizados aqui usam exclusivamente fixtures e mocks; não demonstram comportamento do Google com uma conta real.

O proprietário deve primeiro homologar uma cópia fictícia estável com as 14 abas, mais de 1.500 linhas, lacunas, colunas reordenadas, alias, grupos e tabela auxiliar íntegra. Comparar centavos, vencimentos, competência, histórico, acertos e valores provisórios com os esperados. Testar separadamente cabeçalho obrigatório ausente, duplicado, versão desconhecida e grade acima dos limites; conferir que módulos dependentes e cópia são bloqueados, enquanto módulos comprovadamente independentes indicam os diagnósticos. Retornar à fixture íntegra e confirmar recuperação. Uma tabela auxiliar com apenas `ID pessoa` remanescente é indistinguível do cabeçalho principal: não modificar parcialmente seus marcadores; revisar `docs/data/schema-google-sheets.md`.

Na primeira leitura parcial, apresentar somente módulos independentes com diagnóstico. Em sessão privada válida, se uma atualização retorna snapshot parcial, manter o snapshot anterior em memória, com aviso e horário anterior; 401/403, expiração, logout e revogação limpam os dados. Conferir refresh sem novo login, erros e recuperação, quatro modos de privacidade, temas, PT-BR/EN, teclado e mobile. A releitura de metadados detecta mudanças de grade entre observações, mas não é uma transação contra edições simultâneas. Na leitura parcial, os diagnósticos especiais de referências históricas e acertos são omitidos até todas as tabelas voltarem a estar disponíveis; isso deve permanecer explícito na auditoria. Registrar apenas categorias, sem valores, identificadores, e-mails ou capturas privadas.

## Candidato local real — somente proprietário

Após aceitar os riscos e assegurar uma origem OAuth já autorizada, o proprietário pode configurar privadamente a própria cópia local e iniciar o comando abaixo **na branch integrada**, em porta livre distinta de 5173/4173; não compartilhar nem registrar configuração, identificadores ou credenciais. O agente não deve iniciá-lo. A porta escolhida precisa corresponder à origem já autorizada no OAuth; não alterar Cloud nesta missão.

```sh
VITE_RELEASE_CHANNEL=candidate pnpm exec vite --host 127.0.0.1 --port 5189 --strictPort
```

Interromper com Ctrl+C. Não abrir portas externas nem usar túneis. O indicador candidato é v2.2.0 nesta branch integrada; o pacote estável permanece em v2.0.2 e a branch da #60 não foi alterada. Antes de produção: concluir homologação de #60, auditar #79/#81/#80 e integração, reconciliar governança em missão separada, obter autorização específica de merge e publicação, e validar novamente o SHA final. Não realizar rollback para o leitor antigo de 1.500 linhas sobre planilha expandida.

## English

The integrated candidate requires full v2.1.0 acceptance and v2.2.0 audit before any publication. Validate only a stable synthetic copy first: 14 sheets, more than 1,500 rows, gaps, reordered headers, group boundaries, duplicates, unknown versions and oversized grids. Check independent modules, blocked dependent totals and copy, recovery and privacy. A partial refresh retains the previous in-memory snapshot with a stale warning; denial, expiry, logout and revocation clear it. The owner alone may run the loopback candidate command above after confirming the OAuth origin is already authorized. Do not share private configuration or data.
