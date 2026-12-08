# Checklist de homologação e release

Checklist factual referente ao SHA integrado `4080588` com dados exclusivamente sintéticos. Itens de ambiente real permanecem abertos para o proprietário e o orquestrador.

- [x] Executar `pnpm run ci` no SHA `4080588`: formatação, lint, typecheck, **34 arquivos / 192 testes** (1.92s) e `vite build` (check remoto `47952079620`: `success`).
- [x] Executar `pnpm audit --json`: **0** vulnerabilidades; política Dependabot (`#53`) integrada e PRs _major_ `#43`–`#49` encerrados.
- [x] Executar varredura Gitleaks `v8.30.1` (`--redact=100`) em todo o histórico e `dist/` (run `47952093470`: `success`, **0** vazamentos) e CodeQL (`47952079882`: `success`).
- [x] Executar `pnpm test:e2e` (Chromium, 1 worker, sem retry) com placeholders sintéticos: **4/4** fluxos críticos aprovados localmente em **5.8s** e remotamente no run `47952087515` (`success`, 1m29s).
- [x] Validar privacidade nos 4 modos (`#56`/`#58`), login direto sem formulário (`#55`), negação `403`, logout/relogin, SW ativo e reload offline do shell sem dados privados.
- [x] Conciliar valores, competências, estornos, saldos de eventos e validações de referências com fixtures sintéticas.
- [x] Simular falha de cópia, retenção `4/3/2/1`, snapshots críticos e restauração seletiva em cópias fictícias (`scripts/tests/backup-script.test.ts`, 8/8 testes).
- [x] Revisar guias bilíngues de instalação, OAuth, Sheets, backups, Pages, privacidade e PWA e registrar limitações.
- [ ] Executar publicação única do Pages com variáveis públicas reais pelo orquestrador/proprietário (`#11`).
- [ ] Executar homologação real controlada pelo proprietário (Google OAuth real, planilha real privada `#4`, Apps Script `#6`, instalação física do PWA e proteção da branch `main` `#12`).

Não foi executado teste com Google Drive, Google Sheets ou conta Google real; a autenticação Google, 2SV da conta e permissões do arquivo são responsabilidades da plataforma e do proprietário.
