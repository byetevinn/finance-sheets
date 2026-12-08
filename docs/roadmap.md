# Roadmap — MVP v1.0

Meta: primeira versão gratuita, responsiva, somente leitura, com dados privados no Google Sheets.

| Onda  | Entregas                                                                    |  SP |
| ----- | --------------------------------------------------------------------------- | --: |
| 1     | Fundação (#1), skills (#2), design system (#3)                              |  10 |
| 2     | OAuth e login direto (#4), Sheets (#5), backups (#6)                        |  13 |
| 3     | Dashboard (#7), dívidas e pagamentos (#8), eventos (#9)                     |  15 |
| 4     | PWA (#10), CI/CD (#11), privacidade (#36), homologação e documentação (#12) |  16 |
| Total | 13 issues                                                                   |  54 |

Pós-MVP: #60–#64 (21 SP, liberadas; ainda não iniciadas) e #13–#18; acompanhamento operacional #77 sem SP do MVP. Não integram a primeira entrega. Sem dados reais nos testes, sem infraestrutura paga.

## Andamento de engenharia

- #1, #2, #3, #4, #5, #7, #8, #9, #10, #11 e #36 **concluídas** (**46 de 54 SP**, 11 de 13 issues) após homologação pública pelo proprietário na versão `532d4ab` (run `47964755149`, `secrets.FINANCE_*` mascarados no log).
- #6 (3 SP, **concluída**): script `scripts/backup/Code.gs` + `Managed.gs` integrado (erros sanitizados, `BACKUP_ENV` obrigatório, rotação idempotente, marcadores estritos, semana ISO) com **46 testes sintéticos** de backup (verificados localmente) e guias bilíngues. Homologação em 08/12/2026 na amostra fictícia: 4 tiers, repetição sem mudança `0`, snapshot crítico, recuperação em cópia separada (17 abas, 34 fórmulas, 272 células), gatilho duplicado evitado, execuções automáticas (~1,5 s) e alteração detectada (~36 s) com versão anterior preservada. Produção: primeira execução manual (`created=4 trashed=0`, 263968 ms) e gatilho horário único instalado. Acompanhamento pós-MVP (#77), não bloqueante por decisão do proprietário: primeira execução automática em produção ainda não observada; confirmação da remoção do acionador temporário de teste; restauração de produção em cópia separada; rotação por excesso, falhas controladas e proteção de aviso reais. Nenhuma dessas verificações foi declarada aprovada.
- #12 (5 SP, **concluída**): auditoria gratuita (`0` vulnerabilidades no `pnpm audit`, Gitleaks, CodeQL), E2E (`4/4` em 5.9s) e roteiro do proprietário integrados. Proteção da `main` efetiva (ruleset `29024731`: PR obrigatório, checks `verify` e `gitleaks` obrigatórios, sem bypass, sem revisores, force push e exclusão bloqueados; sem exigir branch atualizada). Aceite consolidado pelo proprietário; #6 e #12 encerradas pelo PR #76, sem novas features.

**MVP concluído em 08/12/2026: 54 de 54 SP (13 de 13 issues), 100% das ondas 1–4.** Milestone MVP v1.0 encerrada; PR #76 integrado em `e1dc77b`. Aplicativo publicado na versão homologada `532d4ab` (Pages `47964755149`, sucesso); alterações posteriores de backup e documentação não exigem nova publicação. Backlog pós-MVP #60–#64 (21 SP) separado; #77 acompanha as verificações operacionais restantes, sem alterar os SP do MVP.
