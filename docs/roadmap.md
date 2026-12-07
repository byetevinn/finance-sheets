# Roadmap — MVP v1.0

Meta: primeira versão gratuita, responsiva, somente leitura, com dados privados no Google Sheets.

| Onda  | Entregas                                                                    |  SP |
| ----- | --------------------------------------------------------------------------- | --: |
| 1     | Fundação (#1), skills (#2), design system (#3)                              |  10 |
| 2     | OAuth (#4), Sheets (#5), backups (#6)                                       |  13 |
| 3     | Dashboard (#7), dívidas e pagamentos (#8), eventos (#9)                     |  15 |
| 4     | PWA (#10), CI/CD (#11), privacidade (#36), homologação e documentação (#12) |  14 |
| Total | 13 issues                                                                   |  52 |

Pós-MVP: #13–#18. Não integra a primeira entrega. Sem dados reais nos testes, sem infraestrutura paga.

## Andamento de engenharia

- #4: adaptador OAuth integrado e conectado à interface (PR #34); expiração e acesso negado validados com mocks; homologação real pendente.
- #5: contratos, leitura e fixture sintética integrados parcialmente. Regras de referências especiais publicadas; implementação, alinhamento com a interface e aceite final pendentes.
- #6: script e testes sintéticos em revisão; depende da conclusão da #5 e da validação de recuperação.
- #11: CI integrada; publicação manual via workflow Pages executada em 2026-12-07 (SHA 618470b) com HTTP 200 verificado nas rotas e recursos; instalação PWA e offline em dispositivo reais não validados.
- #4/#12: CSP por `<meta>` no build de produção (política mínima compatível com GIS, Sheets somente leitura, PWA); validação com E2E pelo Antigravity pendente. `<meta>` não suporta `frame-ancestors` nem report-only e não isola projetos na mesma origem.
- #36: implementada (PR #38) e aguardando E2E/homologação manual.
- #11: Pages atualizado, homologação final pendente.
- #12: guias e testes em preparação; homologação final e E2E dependem das entregas anteriores.

Status comprovado: 15 de 52 SP encerrados (#1, #2, #3, #5, #23, #34, #35, #24 integrados). #36: entrega funcional integrada (PR #38), sem validação manual em dispositivo; segue aberta até a homologação. #12 com Antigravity (PR #28 integrado). Nenhuma homologação real realizada.
