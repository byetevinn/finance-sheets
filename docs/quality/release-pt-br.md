# Checklist de homologação e release

Este checklist não é evidência de execução. Preencha com links e resultados sanitizados antes de liberar a versão.

- [ ] Confirmar integração das issues #4 a #11 e revisão dos PRs.
- [ ] Executar `pnpm run ci` na revisão candidata e registrar os resultados.
- [ ] Validar fluxos críticos com E2E e dados exclusivamente fictícios, incluindo rotas e atualização da página.
- [ ] Validar acesso negado, expiração, logout e remoção dos dados da interface com serviços simulados.
- [ ] Verificar que dados privados e tokens não são persistidos nem armazenados no cache offline.
- [ ] Conciliar valores, competências, estornos e saldos de eventos com fixtures sintéticas.
- [ ] Simular falha de cópia, retenção e recuperação seletiva em cópias fictícias.
- [ ] Revisar guias bilíngues de OAuth, Sheets, backups, Pages e PWA e registrar limitações.
- [ ] Inspecionar artefato e evidências para evitar segredos, IDs privados e dados pessoais.
- [ ] Registrar versão, commit, riscos e procedimento de rollback.

A integração final depende das entregas em andamento. Não foi executado teste com Google Drive ou Sheets real; a autenticação Google e permissões do arquivo são responsabilidades da plataforma e do proprietário.
