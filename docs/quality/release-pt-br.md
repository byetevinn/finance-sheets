# Checklist de homologação e release

Este checklist registra o estado factual da homologação com dados exclusivamente fictícios. Itens pendentes permanecem desmarcados até comprovação objetiva pelo proprietário.

- [x] Executar `pnpm run ci` na branch sincronizada: formatação, lint, typecheck, **30 arquivos / 164 testes** (Vitest 4.1.12) e `vite build`.
- [x] Executar `pnpm audit --json` após atualização do Vitest: **0** vulnerabilidades.
- [x] Executar varredura Gitleaks `v8.30.1` (`--redact=100`) em todo o histórico (`65` commits) e `dist/`: **0** vazamentos; workflows `security.yml`, `codeql.yml` e `dependabot.yml` integrados.
- [x] Executar `pnpm test:e2e` (Chromium, 1 worker, sem retry): **4/4** fluxos críticos aprovados em **5.2s** (demo/rotas/refresh/i18n/tema, privacidade global `#36`/`#38` com armazenamento booleano, OAuth simulado 403/200/logout e mobile/teclado/PWA offline).
- [x] Validar acesso negado (`403`), token em memória, expiração/logout e limpeza de snapshot com serviços simulados.
- [x] Conciliar valores, competências, estornos, saldos de eventos e validações de referências com fixtures sintéticas.
- [x] Simular falha de cópia, retenção `4/3/2/1`, snapshots críticos e restauração seletiva em cópias fictícias (`scripts/tests/backup-script.test.ts`, 8/8 testes).
- [x] Revisar guias bilíngues de instalação, OAuth, Sheets, backups, Pages e PWA e registrar limitações.
- [x] Confirmar deploy Pages atualizado (`47943718223` no commit `618470b`, incluindo `#34` e `#38`).
- [ ] Executar homologação real controlada pelo proprietário (Google OAuth, planilha real privada, instalação/gatilho/recuperação do Apps Script `#6` e configuração de branch protection).

Não foi executado teste com Google Drive, Google Sheets ou conta Google real; a autenticação Google, 2SV da conta e permissões do arquivo são responsabilidades da plataforma e do proprietário.
