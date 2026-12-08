# Auditoria de segurança e privacidade (gratuita) — MVP

Relatório factual para o candidato publicado `532d4ab` na branch `main` (incluindo `#67` layout mobile/`Mais`, `#68` `secrets.FINANCE_*`, `#69` privacidade de nomes/gráfico, `#70` roteiro corrigido, `#71` correção `320px` e `#72` E2E alinhado). Nenhuma ferramenta paga, conta Google real, planilha real ou serviço externo de varredura foi utilizado.

## 1. Varredura de segredos, IDs e dados de produção

- **Ferramenta**: Gitleaks `v8.30.1` oficial verificado via SHA256 (`551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb`), executado com `--redact=100`.
- **Resultado**: `Security` no SHA `532d4ab` (run `47964567083`, histórico completo e `dist/`) concluído com **`success`**, **0** vazamentos encontrados.
- **Identificadores públicos e mascaramento no log (`#11` encerrada)**: PR `#68` migrou `.github/workflows/pages.yml` para `secrets.FINANCE_*` exclusivamente para mascaramento; na publicação `47964755149` (`532d4ab`, job `147135755617`), o log registrou `clientMasked: 1`, `sheetMasked: 1`, `clientEnvUnmasked: 0`, `sheetEnvUnmasked: 0`. Ambos os valores continuam identificadores públicos no bundle JS publicado; logs históricos anteriores não foram reescritos e `vars` antigas permanecem apenas para rollback.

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
- **Checks na `main` (`532d4ab`)**: `CI` (`47964552514`), `Security` (`47964567083`), `Pages` (`47964755149`), `Browser E2E` (`47964562126`, 54s), `CodeQL` (`47964552406`) todos **`success`**.
- **Homologação real**: proprietário confirmou login real no desktop e PWA instalado no celular; permanecem pendentes reteste de layout mobile e offline após correção de UI, logout/relogin, conta sem permissão, conciliação centavo a centavo, quatro modos reais e backup real (`#6`).
