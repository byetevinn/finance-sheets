# Auditoria de segurança e privacidade (gratuita) — MVP

Relatório factual baseado em inspeção estática do repositório, histórico Git, dependências, workflows, build `dist/` e testes automatizados (unitários, integração e E2E) com fixtures sintéticas. Nenhuma ferramenta paga, conta Google real, planilha real ou serviço externo de varredura foi utilizado.

## 1. Varredura de segredos, IDs e dados de produção

- **Ferramenta**: Gitleaks `v8.30.1` oficial verificado via SHA256 (`551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb`), executado com `--redact=100`.
- **Resultado**:
  - `gitleaks git --redact=100 --log-opts="--all"`: `65` commits varridos, **0** vazamentos encontrados.
  - `gitleaks dir --redact=100` em `dist/`, `src/`, `public/`, `scripts/` e `docs/`: **0** vazamentos encontrados.
- **Configuração em runtime**: `src/app/session-services.ts` e `src/features/settings/SettingsPage.tsx` recebem `clientId` e `spreadsheetId` em memória durante a sessão do usuário; nenhum identificador real consta no bundle.

## 2. Dependências e lockfile (`pnpm audit`)

- Executado `pnpm audit --json` sobre `pnpm-lock.yaml` (custo R$ 0).
- **Antes da atualização (PR #40)**: `5` avisos em `devDependencies` (`2` críticos: `GHSA-5gmw-xhrv-c9v3`, `GHSA-85c8-ppgw-ccpr`; `3` moderados: `GHSA-82fw-gwwq-j7x9`, `GHSA-qxg6-89mg-rqv8`).
- **Depois da atualização (`vitest@4.1.12` exato, PR #40)**: **0** vulnerabilidades (`0` críticas, `0` altas, `0` moderadas, `0` baixas).

## 3. Superfície web, XSS, armazenamento, OAuth, privacidade (#36/#38) e PWA

- **XSS e URLs externas**: `0` usos de `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `eval(`, `new Function` ou `window.open` em `src/`. Dados vindos do Sheets são renderizados como texto React escapado.
- **OAuth e escopo mínimo**: `src/auth/google-auth.ts` utiliza exclusivamente `https://www.googleapis.com/auth/spreadsheets.readonly`, mantém o `access_token` apenas em memória, agenda expiração, revoga via `oauth2.revoke` no `signOut()` e limpa estado em erros `401`/`403`. Não há promessa de novo segundo fator por sessão (2SV é gerenciada pelo Google).
- **Modo de privacidade global (`#36` / `#38`)**: validado em suíte unitária e E2E (`tests/e2e/critical-flows.spec.ts`), ocultando valores no DOM e gráficos e persistindo apenas o booleano `fs.hideFinancialValues` em `localStorage` (além de `fs.theme` e `fs.locale`).
- **Service Worker (`public/sw.js`)**: armazena apenas o shell público de mesma origem e exclui requisições cross-origin (Google APIs/OAuth), cabeçalhos `Authorization` e respostas `no-store`/`private`.

## 4. CSP e risco de mesma origem (GitHub Pages)

- **CSP em `index.html`**: política `<meta http-equiv="Content-Security-Policy">` integrada e verificada por `scripts/checks/csp-policy.ts` e `scripts/tests/csp-policy.test.ts`.
- **Risco de mesma origem e limitação do GitHub Pages**: repositórios da mesma conta em `<usuario>.github.io` compartilham origem; por isso tokens e snapshots nunca são persistidos em `localStorage`/`sessionStorage`/`indexedDB`/SW. Como o Pages não suporta cabeçalhos HTTP personalizados, diretivas como `frame-ancestors` permanecem indisponíveis em `<meta>` CSP.

## 5. Governança de repositório, workflows e proteções remotas

- **Workflows integrados**: `ci.yml`, `pages.yml`, `security.yml` (Gitleaks incremental + completo sob `workflow_dispatch`), `codeql.yml` (`javascript-typescript`, `build-mode: none`, manual e `push` em código relevante na `main`), `browser-e2e.yml` (`workflow_dispatch` manual) e `.github/dependabot.yml` (`npm` e `github-actions`, semanal, limite 3 PRs/ecossistema). Todos com actions pinadas por SHA completo e permissões mínimas.
- **Proteções remotas (consulta somente leitura)**: `secret_scanning` e `secret_scanning_push_protection` ativos; branch protection na `main`, alertas Dependabot na UI e CodeQL UI aguardam configuração pelo proprietário após estabilização dos checks.

## 6. Estado do deploy Pages e pendências reais

- **Deploy publicado**: execução `47943718223` publicou o commit `618470b` (já inclui `#34` OAuth/Sheets e `#38` privacidade global).
- **Pendência para liberação real**: validação ponta a ponta controlada pelo proprietário com conta Google, planilha real privada, autorização/gatilho do Apps Script (`#6`) e verificação final em navegador contra o ambiente publicado.
