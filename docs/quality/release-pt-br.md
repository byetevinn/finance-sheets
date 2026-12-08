# Checklist de homologação e release

Checklist factual referente à publicação final `532d4ab` (run `47964755149`). Apenas os aceites reais exclusivos do proprietário permanecem abertos.

- [x] Executar `pnpm run ci`: formatação, lint, typecheck, **37 arquivos / 202 testes** (2.20s) e `vite build` (`CI` `47964552514`: `success`).
- [x] Executar `pnpm audit --json`: **0** vulnerabilidades; política Dependabot (`#53`) e PR `#54` integrados.
- [x] Executar Gitleaks `v8.30.1` (`--redact=100`, `Security` `47964567083`: `success`, **0** vazamentos) e CodeQL (`47964552406`: `success`).
- [x] Executar `pnpm test:e2e` (Chromium, 1 worker, sem retry): **4/4** fluxos aprovados localmente em **5.9s** e remotamente (`47964562126`, `success`, 54s), incluindo `320px`/`390px` sem overflow horizontal, menu `Mais`, seletor `Mês`, tema escuro e 4 modos de privacidade.
- [x] Simular falha de cópia, retenção `4/3/2/1`, snapshots críticos, restauração, erros sanitizados, `BACKUP_ENV`, rotação idempotente e marcadores inválidos (`scripts/tests/backup-script.test.ts` e `backup-review.test.ts`: **46** testes, verificados localmente em 08/12/2026).
- [x] Homologar backup na amostra fictícia (08/12/2026): 4 tiers, repetição `0`, snapshot crítico, recuperação em cópia separada (17 abas, 34 fórmulas, 272 células, sem erros), gatilho duplicado evitado, execuções automáticas (~1,5 s) e alteração detectada (~36 s) com versão anterior preservada.
- [x] Primeira execução manual de backup em produção (08/12/2026): `created=4 trashed=0`, 263968 ms, 4 arquivos privados, 17 abas e dimensões equivalentes, `pt_BR`, `America/Sao_Paulo`; gatilho horário único instalado (sem leitura célula a célula da produção).
- [x] Proteção da `main` efetiva (ruleset `29024731`: PR obrigatório, `verify` e `gitleaks` obrigatórios, sem bypass, force push e exclusão bloqueados; sem exigir branch atualizada).
- [x] Concluir `#11`: PR `#68` integrado, publicação única `47964755149` (`532d4ab`) `success`, logs `VITE_*` mascarados (`0` exposições) e validação pública HTTP 200 / Chromium aprovada.
- [ ] Primeira execução **automática** de backup em produção e confirmação da remoção do gatilho temporário de teste.
- [ ] Pós-MVP (decisão do proprietário, **não aprovados**): rotação por excesso, falhas controladas e proteção contra edição em ambiente real.
- [ ] Concluir roteiro do proprietário em [owner-acceptance-pt-br.md](owner-acceptance-pt-br.md) (`#4` logout/relogin e conta sem permissão, `#7`–`#9` conciliação centavo a centavo, `#10` reteste mobile/offline físico, `#36` quatro modos reais, `#6` Apps Script real e `#12` aceite final).
