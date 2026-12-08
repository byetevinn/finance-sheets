# Auditoria de segurança e privacidade (gratuita) — MVP

Relatório factual para a base integrada `5b4a573` na branch `main` (incluindo `#54` `pnpm/action-setup` `v4.3.0`, `#55` login direto, `#56`/`#58` quatro modos de privacidade e `#57` E2E alinhado). Nenhuma ferramenta paga, conta Google real, planilha real ou serviço externo de varredura foi utilizado.

## 1. Varredura de segredos, IDs e dados de produção

- **Ferramenta**: Gitleaks `v8.30.1` oficial verificado via SHA256 (`551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb`), executado com `--redact=100`.
- **Resultado**: `Security` no SHA `4080588` (run `47952093470`, histórico completo e `dist/`) e no SHA `5b4a573` (run `47954065543`) concluídos com **`success`**, **0** vazamentos encontrados.
- **Identificadores públicos e exposição no log (`#11`)**: na publicação `47954212719` (`5b4a573`), o cabeçalho `env:` da etapa de build exibiu o `VITE_GOOGLE_CLIENT_ID` porque `vars.FINANCE_*` são expandidas pelo runner antes de qualquer comando (`::add-mask::`) executar. Ambos os valores são identificadores públicos não secretos que integram o bundle JS publicado, mas o cumprimento estrito de "sem logs de valores" exige decisão do proprietário entre migrar `FINANCE_*` para `secrets.*` no repositório ou aprovar exceção documentada na `#11`. O PR `#65` adiciona `if: github.ref == 'refs/heads/main'` também ao job `build` de `.github/workflows/pages.yml`.

## 2. Dependências e lockfile (`pnpm audit` e Dependabot)

- **`pnpm audit --json`**: **0** vulnerabilidades (`info: 0`, `low: 0`, `moderate: 0`, `high: 0`, `critical: 0`).
- **Política Dependabot (`#53`)**: `.github/dependabot.yml` ignora `version-update:semver-major` de rotina e agrupa `minor`/`patch` semanalmente (limite 3/ecossistema, sem auto-merge). PRs `#43`–`#49` fechados; PR `#54` integrado em `5b4a573`.

## 3. Superfície web, XSS, armazenamento, OAuth, privacidade e PWA

- **OAuth e escopo**: `src/auth/google-auth.ts` utiliza `https://www.googleapis.com/auth/spreadsheets.readonly`, mantém `access_token` e snapshot financeiro exclusivamente em memória, revoga no `signOut()` e limpa estado em `401`/`403`.
- **Limitações residuais**:
  - `spreadsheets.readonly` autoriza leitura de outras planilhas acessíveis à conta Google; o aplicativo consulta apenas a planilha configurada.
  - Origem compartilhada no GitHub Pages (`<usuario>.github.io`) sem isolamento por rota; mitigado por manter tokens e dados apenas em memória.
  - `<meta http-equiv="Content-Security-Policy">` em `index.html` não cobre `frame-ancestors` nem `report-uri` por limitação do GitHub Pages.
  - Token em memória exige novo login ao recarregar a página (evolução planejada na `#60`, pós-MVP).

## 4. Proteções remotas, checks e validações do proprietário

- **Branch protection na `main`**: consulta somente leitura retornou `HTTP 404` (não configurada). Recomendação mínima em [owner-acceptance-pt-br.md](../quality/owner-acceptance-pt-br.md): exigir PR antes de merge, exigir status checks `verify` e `gitleaks`, bloquear bypass e manter _force push_ desabilitado.
- **Checks na `main`**: `CI` (`47954065494`), `Security` (`47954065543`), `Pages` (`47954212719`), `Browser E2E` (`47952087515`), `CodeQL` (`47952079882`) todos **`success`**.
- **Homologação real**: proprietário confirmou login real no desktop e PWA instalado no celular; permanecem pendentes reteste de layout mobile e offline após correção de UI, logout/relogin, conta sem permissão, conciliação centavo a centavo, quatro modos reais e backup real (`#6`).
