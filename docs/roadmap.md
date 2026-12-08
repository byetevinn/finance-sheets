# Roadmap — MVP v1.0

Meta: primeira versão gratuita, responsiva, somente leitura, com dados privados no Google Sheets.

| Onda  | Entregas                                                                    |  SP |
| ----- | --------------------------------------------------------------------------- | --: |
| 1     | Fundação (#1), skills (#2), design system (#3)                              |  10 |
| 2     | OAuth e login direto (#4), Sheets (#5), backups (#6)                        |  13 |
| 3     | Dashboard (#7), dívidas e pagamentos (#8), eventos (#9)                     |  15 |
| 4     | PWA (#10), CI/CD (#11), privacidade (#36), homologação e documentação (#12) |  16 |
| Total | 13 issues                                                                   |  54 |

Pós-MVP: #60–#64 (21 SP, bloqueadas até o encerramento da #12) e #13–#18. Não integram a primeira entrega. Sem dados reais nos testes, sem infraestrutura paga.

## Andamento de engenharia

- #1, #2, #3, #4, #5, #7, #8, #9, #10, #11 e #36 **concluídas** (**46 de 54 SP**, 11 de 13 issues) após homologação pública pelo proprietário na versão `532d4ab` (run `47964755149`, `secrets.FINANCE_*` mascarados no log).
- #6 (3 SP): script `scripts/backup/Code.gs`, limpeza segura de cópia falha, observabilidade sanitizada, detecção de gatilho duplicado, 11 testes sintéticos e guias bilíngues (`docs/guides/backup-pt-br.md`/`en.md`) prontos; instalação, autorização Google, gatilho único e recuperação real pelo proprietário pendentes.
- #12 (5 SP): auditoria gratuita (`0` vulnerabilidades no `pnpm audit`, Gitleaks, CodeQL), E2E (`4/4` em 5.9s) e roteiro do proprietário integrados; aguarda conclusão da `#6` e configuração de proteção da branch `main` pelo proprietário.

Status comprovado: 46 de 54 SP encerrados (11 de 13 issues). Backlog pós-MVP #60–#64 (21 SP) separado e bloqueado por #12.
