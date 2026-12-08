# Checklist de homologação e release

Checklist factual referente à base `5b4a573` (código validado em `4080588` + PR `#54`). Itens de ambiente real e correção mobile em andamento permanecem desmarcados até comprovação objetiva.

- [x] Executar `pnpm run ci`: formatação, lint, typecheck, **34 arquivos / 192 testes** e `vite build` (`CI` `47954065494`: `success`).
- [x] Executar `pnpm audit --json`: **0** vulnerabilidades; política Dependabot (`#53`) integrada e PR `#54` integrado.
- [x] Executar Gitleaks `v8.30.1` (`--redact=100`, `Security` `47952093470` / `47954065543`: `success`, **0** vazamentos) e CodeQL (`47952079882`: `success`).
- [x] Executar `pnpm test:e2e` (Chromium, 1 worker, sem retry): **4/4** fluxos aprovados localmente em **5.8s** e remotamente (`47952087515`, `success`, 1m29s).
- [x] Simular falha de cópia, retenção `4/3/2/1`, snapshots críticos e restauração seletiva (`scripts/tests/backup-script.test.ts`, 8/8 testes).
- [x] Confirmar publicação `5b4a573` (`47954212719`), login real no desktop e PWA instalado no celular pelo proprietário.
- [ ] Resolver exposição de `vars.FINANCE_*` no cabeçalho `env:` do log de build (`#11`: migrar para `secrets.*` ou aprovar exceção documentada) e integrar PR `#65`.
- [ ] Integrar correção de layout mobile/contraste/tooltip (Claude) e revalidar E2E + publicação única do Pages.
- [ ] Concluir roteiro do proprietário em [owner-acceptance-pt-br.md](owner-acceptance-pt-br.md) (`#4` logout/relogin e conta sem permissão, `#7`–`#9` conciliação centavo a centavo, `#10` mobile/offline físico, `#36` quatro modos reais, `#6` Apps Script real e `#12` proteção da branch `main`).
