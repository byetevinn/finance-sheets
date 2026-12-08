# Roadmap — MVP v1.0

Meta: primeira versão gratuita, responsiva, somente leitura, com dados privados no Google Sheets.

| Onda  | Entregas                                                                    |  SP |
| ----- | --------------------------------------------------------------------------- | --: |
| 1     | Fundação (#1), skills (#2), design system (#3)                              |  10 |
| 2     | OAuth e login direto (#4), Sheets (#5), backups (#6)                        |  13 |
| 3     | Dashboard (#7), dívidas e pagamentos (#8), eventos (#9)                     |  15 |
| 4     | PWA (#10), CI/CD (#11), privacidade (#36), homologação e documentação (#12) |  16 |
| Total | 13 issues                                                                   |  54 |

Pós-MVP: #13–#18. Não integra a primeira entrega. Sem dados reais nos testes, sem infraestrutura paga.

## Andamento de engenharia

- #1, #2, #3 e #5 concluídas (15 SP); contratos e adaptador integrados, inclusive referências especiais (#35).
- #4: OAuth e interface integrados (#34); CSP (#41), dependências sem avisos na auditoria (#40), E2E simulado (#50). Login direto implementado com configuração pública do build (PR de #4/#11; testes com mocks e IDs sintéticos); adaptação do E2E, gate e homologação real pendentes.
- #6: backups rotativos e recuperação simulada integrados (#24, #28); instalação e restauração controladas pelo proprietário pendentes.
- #7, #8 e #9: interfaces financeiras integradas (#27, #29, #30, #34); conciliação/aceite final pendentes.
- #10: PWA integrada (#31); validação offline, instalação e aceite final pendentes.
- #11: Pages publicado no SHA 618470b; versão final com CSP e login direto pendente de gate técnico e configuração única.
- #36: privacidade de valores integrada (#38). Ampliação aprovada para dois controles independentes (valores e identificação) e quatro modos; reestimada de 3 para 5 SP. Dois controles e quatro modos implementados no PR desta ampliação (testes sintéticos das combinações); validação manual em dispositivo, adaptação do E2E e aceite total pendentes.
- #12: Gitleaks, CodeQL, Dependabot, auditoria e E2E integrados (#40, #42, #50, #51); 164 testes e quatro jornadas E2E aprovados na revisão auditada; complementar testes das mudanças e homologação.

## Próxima rodada aprovada

- Claude: #4, #36, #11 — login direto no endereço atual, privacidade financeira/pessoal, publicação final condicionada aos checks e à configuração do proprietário.
- Antigravity: #12 — reconciliar PRs Dependabot, complementar quatro jornadas E2E existentes e consolidar auditoria; sem majors desnecessários ou testes redundantes.
- Proprietário/orquestrador: fornecer somente os dois identificadores públicos na configuração de publicação (sem credenciais secretas), homologar Google/Sheets reais, conferir os dados e posteriormente os backups.
- Meta condicional: concluir #4 (5 SP), #36 (5 SP), #11 (3 SP), total 13 SP; somente contar quando as issues tiverem todos os critérios satisfeitos. #12 permanece parcial até os gates restantes.

Status comprovado: 15 de 54 SP encerrados (4 de 13 issues); nenhuma homologação com Google ou planilha real realizada.
