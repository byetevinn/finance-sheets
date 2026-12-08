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

- #1, #2, #3, #5 e #11 concluídas (18 SP); contratos, adaptador (#35) e publicação Pages com `secrets.FINANCE_*` mascarados (`532d4ab`, run `47964755149`) integrados.
- #4: OAuth, CSP (#41) e login direto (#55) integrados; E2E simulado aprovado (`47952087515`). Proprietário confirmou login real no desktop; restam logout/relogin físico e tentativa de conta sem permissão.
- #6: backups rotativos, lock, proteção de aviso e recuperação simulada integrados (#24, #28, 8/8 testes); instalação, gatilho único e recuperação real pelo proprietário pendentes.
- #7, #8 e #9: interfaces financeiras integradas (#27, #29, #30, #34); conciliação centavo a centavo com planilha real pendente pelo proprietário.
- #10: PWA integrada (#31) e instalada no celular do proprietário; correção de layout mobile em andamento pelo Claude e reteste offline físico pendente.
- #11: **concluída** (3 SP) no SHA `532d4ab` (run `47964755149` `SUCCESS`, PR `#68` com `secrets.FINANCE_*` mascarados no log, HTTP 200 e validação Chromium pública sem valores expostos).
- #36: quatro modos independentes e mascaramento de categorias/referências integrados (#56, #58) e validados em unitários/E2E (`47952087515`); validação física nos 4 modos pendente.
- #12: Gitleaks (`47964567083`), CodeQL (`47964552406`), Dependabot (`#53`, 0 vulnerabilidades no `pnpm audit`), E2E (`47964562126`, 4/4 em 5.9s) e roteiro do proprietário (`#70`) integrados; aguarda homologação real pelo proprietário e proteção da branch `main`.

Status comprovado: 18 de 54 SP encerrados (5 de 13 issues). Backlog pós-MVP #60–#64 (21 SP) separado e bloqueado por #12.
