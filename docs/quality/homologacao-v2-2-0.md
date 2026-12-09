# Homologação v2.2.0 — roteiro do proprietário

**Aceite técnico (política vigente em `AGENTS.md`), não homologação real.** A v2.2.0 (#79, #80, #81) foi aceita por critérios verificáveis, auditoria do código, CI local e remota e E2E sintético; nenhum teste real com Google e planilha do proprietário foi executado. Os testes automatizados usam exclusivamente fixtures e mocks. O roteiro abaixo é opcional e serve para o proprietário investigar por conta própria; falhas serão tratadas por patches. Limitações conhecidas: a releitura de metadados não é transação contra edições simultâneas; tabela auxiliar sem marcadores exclusivos é indistinguível do cabeçalho principal (regra conservadora); diagnósticos especiais históricos e de acertos são omitidos em falhas parciais, mas os módulos dependentes ficam bloqueados e nenhum total é exibido; durante atualização com falha mantém-se o snapshot anterior em memória e a cópia do resumo é bloqueada com aviso.

O proprietário deve primeiro homologar uma cópia fictícia estável com as 14 abas, mais de 1.500 linhas, lacunas, colunas reordenadas, alias, grupos e tabela auxiliar íntegra. Comparar centavos, vencimentos, competência, histórico, acertos e valores provisórios com os esperados. Testar separadamente cabeçalho obrigatório ausente, duplicado, versão desconhecida e grade acima dos limites; conferir que módulos dependentes e cópia são bloqueados, enquanto módulos comprovadamente independentes indicam os diagnósticos. Retornar à fixture íntegra e confirmar recuperação. Uma tabela auxiliar com apenas `ID pessoa` remanescente é indistinguível do cabeçalho principal: não modificar parcialmente seus marcadores; revisar `docs/data/schema-google-sheets.md`.

Na primeira leitura parcial, apresentar somente módulos independentes com diagnóstico. Em sessão privada válida, se uma atualização retorna snapshot parcial, manter o snapshot anterior em memória, com aviso e horário anterior; 401/403, expiração, logout e revogação limpam os dados. Conferir refresh sem novo login, erros e recuperação, quatro modos de privacidade, temas, PT-BR/EN, teclado e mobile. A releitura de metadados detecta mudanças de grade entre observações, mas não é uma transação contra edições simultâneas. Na leitura parcial, os diagnósticos especiais de referências históricas e acertos são omitidos até todas as tabelas voltarem a estar disponíveis; isso deve permanecer explícito na auditoria. Registrar apenas categorias, sem valores, identificadores, e-mails ou capturas privadas.

## Candidato local real — somente proprietário

Após aceitar os riscos e assegurar uma origem OAuth já autorizada, o proprietário pode configurar privadamente a própria cópia local e iniciar o comando abaixo **na branch integrada**, na porta 5173 depois de o proprietário liberá-la, ou em outra porta livre já autorizada como origem OAuth; não compartilhar nem registrar configuração, identificadores ou credenciais. O agente não deve iniciá-lo. A porta precisa corresponder à origem já autorizada no OAuth; não alterar Cloud nesta missão.

```sh
VITE_RELEASE_CHANNEL=candidate pnpm exec vite --host 127.0.0.1 --port 5173 --strictPort
```

Interromper com Ctrl+C. Não abrir portas externas nem usar túneis. Não realizar rollback para o leitor antigo de 1.500 linhas sobre planilha expandida.

## English

v2.2.0 was accepted technically (not real homologation); the checks below are optional for the owner. Validate only a stable synthetic copy first: 14 sheets, more than 1,500 rows, gaps, reordered headers, group boundaries, duplicates, unknown versions and oversized grids. Check independent modules, blocked dependent totals and copy, recovery and privacy. A partial refresh retains the previous in-memory snapshot with a stale warning; denial, expiry, logout and revocation clear it. The owner alone may run the loopback candidate command above after confirming the OAuth origin is already authorized. Do not share private configuration or data.
