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

- #1, #2, #3 e #5 concluídas (15 SP); contratos e adaptador integrados, inclusive referências especiais (#35).
- #4: OAuth, CSP (#41) e login direto (#55) integrados; E2E simulado aprovado (`47952087515`). Proprietário confirmou login real no desktop; restam logout/relogin físico e tentativa de conta sem permissão.
- #6: backups rotativos, lock, proteção de aviso e recuperação simulada integrados (#24, #28, 8/8 testes); instalação, gatilho único e recuperação real pelo proprietário pendentes.
- #7, #8 e #9: interfaces financeiras integradas (#27, #29, #30, #34); conciliação centavo a centavo com planilha real pendente pelo proprietário.
- #10: PWA integrada (#31) e instalada no celular do proprietário; correção de layout mobile em andamento pelo Claude e reteste offline físico pendente.
- #11: Pages publicado no SHA `5b4a573` (run `47954212719` `SUCCESS`); PR `#54` integrado. Pendente decisão do proprietário sobre exposição das duas variáveis públicas `vars.FINANCE_*` no cabeçalho `env:` do log de build (migrar para `secrets.*` ou aceitar exceção documentada) e merge do PR `#65` (`if: github.ref == 'refs/heads/main'` no job `build`).
- #36: quatro modos independentes e mascaramento de categorias/referências integrados (#56, #58) e validados em unitários/E2E (`47952087515`); validação física nos 4 modos pendente.
- #12: Gitleaks (`47952093470`), CodeQL (`47952079882`), Dependabot (`#53`, 0 vulnerabilidades no `pnpm audit`), E2E (`47952087515`) e roteiro do proprietário integrados; aguarda reteste após correção mobile/privacidade e configuração de proteção da branch `main`.

Status comprovado: 15 de 54 SP encerrados (4 de 13 issues). Backlog pós-MVP #60–#64 (21 SP) separado e bloqueado por #12.
