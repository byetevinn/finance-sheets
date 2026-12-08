# Auditoria de segurança e privacidade (gratuita) — MVP

Relatório factual referente ao commit integrado `4080588` na branch `main` (incluindo `#55` login direto, `#56` quatro modos de privacidade, `#57` E2E alinhado e `#58` mascaramento de categorias/referências). Nenhuma ferramenta paga, conta Google real, planilha real ou serviço externo de varredura foi utilizado.

## 1. Varredura de segredos, IDs e dados de produção

- **Ferramenta**: Gitleaks `v8.30.1` oficial verificado via SHA256 (`551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb`), executado com `--redact=100`.
- **Resultado no SHA `4080588`**: workflow remoto `Security` (run `47952093470`, histórico completo e `dist/`) concluído com **`success`**, **0** vazamentos encontrados.
- **Identificadores públicos de produção**: conforme decisão aprovada no PR `#52`, a publicação de produção utiliza duas variáveis públicas não secretas (`VITE_GOOGLE_CLIENT_ID` e `VITE_SPREADSHEET_ID`) injetadas no build do Pages; nenhum valor real foi consultado, usado ou incluído no repositório ou nos testes.

## 2. Dependências e lockfile (`pnpm audit` e Dependabot)

- **`pnpm audit --json`** no SHA `4080588`: **0** vulnerabilidades (`info: 0`, `low: 0`, `moderate: 0`, `high: 0`, `critical: 0`).
- **Política Dependabot (PR `#53`)**: `.github/dependabot.yml` configurado para ignorar `version-update:semver-major` de rotina (preservando avisos de segurança) e agrupar `minor`/`patch` semanalmente (limite 3/ecossistema, sem auto-merge). PRs _major_ `#43`–`#49` fechados conforme política.
- **PR `#54` (`pnpm/action-setup` `v4.3.0`)**: verificado como _minor_ compatível com Node 24 e `pnpm 11.24.0` (`CI/verify` e `Security/gitleaks` `SUCCESS`); merge aguardando proprietário porque o token OAuth local não possui escopo `workflow` (HTTP 403).

## 3. Superfície web, XSS, armazenamento, OAuth, privacidade e PWA

- **OAuth e escopo**: `src/auth/google-auth.ts` utiliza `https://www.googleapis.com/auth/spreadsheets.readonly`, mantém o `access_token` e o snapshot financeiro exclusivamente em memória, revoga no `signOut()` e limpa estado em `401`/`403`.
- **Limitações explícitas**:
  - O escopo `spreadsheets.readonly` autoriza leitura de outras planilhas acessíveis à mesma conta Google; o aplicativo consulta apenas a planilha configurada.
  - No GitHub Pages (`<usuario>.github.io`), repositórios da mesma conta compartilham origem e não há isolamento por rota; por isso tokens e dados financeiros nunca são persistidos em `localStorage`, `sessionStorage`, `indexedDB` ou cache do Service Worker.
  - A política `<meta http-equiv="Content-Security-Policy">` em `index.html` (validada por `scripts/checks/csp-policy.ts`) não cobre `frame-ancestors` nem `report-uri` por limitação do GitHub Pages.
  - Fluxos reais de popup OAuth Google, 2SV da conta, planilha privada real, backups do Apps Script (`#6`) e instalação física do PWA não são homologados por agentes e permanecem sob responsabilidade do proprietário.

## 4. Verificações automatizadas no SHA `4080588`

- **CI (`47952079620`)**: **`success`** (localmente: Prettier, ESLint, `tsc --noEmit`, **34 arquivos / 192 testes** em 1.92s e `vite build`).
- **CodeQL (`47952079882`)**: **`success`** (`javascript-typescript`, `build-mode: none`).
- **Browser E2E**: **4/4** fluxos críticos aprovados localmente em **5.8s** e remotamente no run `47952087515` (**`success`**, 1m29s) com placeholders sintéticos.
