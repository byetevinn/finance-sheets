# Checklist de homologação e release

Este checklist registra o estado factual da homologação com dados exclusivamente fictícios. Itens pendentes permanecem desmarcados até comprovação objetiva.

- [x] Executar `pnpm run ci` na branch sincronizada (`feat/fs-12-release` + `main`): formatação, lint, typecheck, testes unitários/integração e build.
- [x] Validar acesso negado (`403`), token em memória, expiração/logout e limpeza de snapshot com serviços simulados (`tests/integration/auth-sheets.test.ts` e suíte de sessão/PWA).
- [x] Verificar que dados privados e tokens não são persistidos em `localStorage`/SW nem incluídos no bundle `dist/` (ver [auditoria de segurança](../security/audit-pt-br.md)).
- [x] Conciliar valores, competências, estornos, saldos de eventos e validações de referências com fixtures sintéticas (suíte de domínio e dados).
- [x] Simular falha de cópia, retenção `4/3/2/1`, snapshots críticos e restauração seletiva em cópias fictícias (`scripts/tests/backup-script.test.ts`), mantendo separada a validação real do proprietário.
- [x] Revisar guias bilíngues de instalação, OAuth, Sheets, backups, Pages e PWA e registrar limitações.
- [ ] Confirmar integração e homologação da issue `#36` (modo de privacidade global, gráficos/tooltips e armazenamento restrito ao booleano).
- [ ] Validar fluxos críticos em navegador real/E2E (demo pública, rotas hash, refresh, offline/PWA e login simulado) — ferramenta de navegador ausente neste ambiente.
- [ ] Atualizar deploy do GitHub Pages para incluir a integração `#34` (deploy atual em `04f9209` é anterior a `d927498`) e executar validação real controlada pelo proprietário (OAuth/Sheets/Apps Script).

Não foi executado teste com Google Drive, Google Sheets ou conta Google real; a autenticação Google, 2SV da conta e permissões do arquivo são responsabilidades da plataforma e do proprietário.
