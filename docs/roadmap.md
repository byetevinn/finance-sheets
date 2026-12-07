# Roadmap — MVP v1.0

Meta: primeira versão gratuita, responsiva, somente leitura, com dados privados no Google Sheets.

| Onda  | Entregas                                                 |  SP |
| ----- | -------------------------------------------------------- | --: |
| 1     | Fundação (#1), skills (#2), design system (#3)           |  10 |
| 2     | OAuth (#4), Sheets (#5), backups (#6)                    |  13 |
| 3     | Dashboard (#7), dívidas e pagamentos (#8), eventos (#9)  |  15 |
| 4     | PWA (#10), CI/CD (#11), homologação e documentação (#12) |  11 |
| Total | 12 issues                                                |  49 |

Pós-MVP: #13–#18. Não integra a primeira entrega. Sem dados reais nos testes, sem infraestrutura paga.

## Andamento de engenharia

- #4: adaptador OAuth integrado; conexão com interface, expiração e acesso negado ponta a ponta aguardam homologação.
- #5: contratos, leitura e fixture sintética integrados parcialmente. Referências polimórficas sem regra definida falham fechado; alinhamento com a interface e aceite final pendentes.
- #6: script e testes sintéticos em revisão; depende da conclusão da #5 e da validação de recuperação.
- #11: CI integrada; publicação Pages permanece desativada até integração e validação das dependências.
- #12: guias e testes em preparação; homologação final e E2E dependem das entregas anteriores.
