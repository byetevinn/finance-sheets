# Auditoria de segurança e privacidade (gratuita) — MVP

Relatório factual baseado em inspeção estática do repositório, histórico Git, dependências, workflows, build `dist/` e testes automatizados com fixtures sintéticas. Nenhuma ferramenta paga, conta Google real, planilha real ou serviço externo de varredura foi utilizado.

## 1. Varredura de segredos, IDs e dados de produção

- **Ferramenta**: `gitleaks` não está instalado neste ambiente; aplicada varredura por padrões no código-fonte, histórico Git (`git log --all -S`) e artefato `dist/` após build.
- **Resultado**: `0` ocorrências de chaves de API (`AIza`), client secrets (`GOCSPX`), tokens OAuth (`ya29.`), chaves privadas (`BEGIN PRIVATE KEY` / `BEGIN RSA PRIVATE KEY`) ou configurações hardcoded de `clientId` / `spreadsheetId`.
- **Configuração em runtime**: `src/app/session-services.ts` e `src/features/settings/SettingsPage.tsx` recebem `clientId` e `spreadsheetId` em memória durante a sessão do usuário; nenhum identificador real consta no bundle.

## 2. Dependências e lockfile (`pnpm audit`)

- Executado `pnpm audit --json` sobre `pnpm-lock.yaml` (custo R$ 0).
- **Resultado**: `0` vulnerabilidades em dependências de produção (`dependencies`).
- **Achados em `devDependencies`** (total `5` avisos: `3` moderados, `2` críticos, restritos ao ambiente de teste local/CI com `vitest` `3.2.7`):
  - `vitest` / `@vitest/mocker` `3.2.7` (`GHSA-82fw-gwwq-j7x9`, `GHSA-qxg6-89mg-rqv8` — moderadas, corrigidas em `>=4.1.11` / `>=4.1.12`).
  - `tinypool` `1.1.1` via `vitest` (`GHSA-5gmw-xhrv-c9v3`, `GHSA-85c8-ppgw-ccpr` — críticas de prototype pollution em opções de worker, corrigidas em `>=2.1.1` / `>=2.1.2`).
- **Recomendação**: planejar atualização coordenada de `vitest` para `>=4.1.12` em PR dedicado de dependências (fora do escopo deste PR para não alterar `package.json`/lockfile sem coordenação).

## 3. Superfície web, XSS, armazenamento, OAuth e PWA

- **XSS e URLs externas**: `0` usos de `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `eval(`, `new Function` ou `window.open` em `src/`. O único `href=` encontrado em `src/` é o link interno de acessibilidade `href="#main"` em `src/shared/ui/AppShell.tsx`. Dados vindos do Sheets são renderizados como texto React escapado.
- **OAuth e escopo mínimo**: `src/auth/google-auth.ts` utiliza exclusivamente `https://www.googleapis.com/auth/spreadsheets.readonly`, mantém o `access_token` apenas em variável de memória, agenda expiração, revoga via `oauth2.revoke` no `signOut()` e limpa estado em erros `401`/`403` via `invalidate()`. Não há promessa de novo segundo fator por sessão (2SV é gerenciada pelo Google).
- **Carregamento GIS**: `src/app/gis-loader.ts` carrega `https://accounts.google.com/gsi/client` sob demanda com timeout e sem cache no service worker.
- **Armazenamento no navegador e Service Worker**: `src/app/use-preferences.ts` persiste apenas `theme` e `locale` em `localStorage`. `public/sw.js` armazena apenas o shell público de mesma origem (`./`, `manifest.webmanifest`, `offline.html`, ícones) e ignora explicitamente requisições cross-origin (Google APIs/OAuth), cabeçalhos `Authorization` e respostas `no-store`/`private`.

## 4. CSP viável e risco de mesma origem (GitHub Pages)

- **Risco de mesma origem**: no GitHub Pages (`<usuario>.github.io/<repo>/`), todos os repositórios da mesma conta compartilham a mesma origem (`https://<usuario>.github.io`). Como tokens e snapshots financeiros ficam exclusivamente em memória JavaScript (nunca em `localStorage`, `sessionStorage`, `indexedDB` ou cache do SW), outros sites sob o mesmo domínio não acessam dados financeiros nem tokens em armazenamento persistente.
- **Limitação do GitHub Pages**: não permite cabeçalhos HTTP personalizados (`Content-Security-Policy`, `X-Frame-Options`). Uma CSP só pode ser entregue via `<meta http-equiv="Content-Security-Policy">` em `index.html` (observando que `frame-ancestors` e `report-uri` são ignorados em `<meta>`).
- **Recomendação para o frontend (Claude)**: caso seja adotada `<meta>` CSP em `index.html`, validar em fluxo real com GIS as diretivas mínimas `default-src 'self'`, `script-src 'self' https://accounts.google.com/gsi/client`, `connect-src 'self' https://sheets.googleapis.com https://accounts.google.com/gsi/ https://oauth2.googleapis.com`, `frame-src https://accounts.google.com/gsi/`, `img-src 'self' data:`, `style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style`, `object-src 'none'`, `base-uri 'self'`. Não aplicar CSP sem testar o fluxo GIS e `offline.html`.

## 5. Governança de repositório, workflows e proteções remotas

- **Workflows (`.github/workflows/ci.yml` e `pages.yml`)**: todas as actions estão pinadas por hash SHA completo (`actions/checkout`, `pnpm/action-setup`, `actions/setup-node`, `actions/upload-pages-artifact`, `actions/deploy-pages`), com `permissions: contents: read` no nível do workflow e `pages: write` / `id-token: write` restritos ao job `deploy` em `main` (acionamento `workflow_dispatch`).
- **Consultas somente leitura via GitHub API**:
  - `secret_scanning`: `enabled`.
  - `secret_scanning_push_protection`: `enabled`.
  - `dependabot_security_updates`: `disabled` (endpoint `/dependabot/alerts` retornou HTTP 403 — desabilitado no repositório).
  - `code-scanning` (CodeQL): sem análise configurada (HTTP 404).
  - Branch protection em `main`: não configurada (HTTP 404).
- **Limitação**: alteração de proteções de branch, Dependabot e CodeQL depende de configuração do proprietário do repositório; o agente não altera configurações remotas.

## 6. Estado do deploy Pages e pendências

- **Deploy publicado**: última execução registrada do workflow `pages.yml` (`47940284360`) ocorreu no commit `04f9209` (anterior à integração OAuth/Sheets `#34` em `d927498` e à `main` atual). Portanto, o site publicado ainda não contém o fluxo de login integrado.
- **Navegador headless**: `playwright`, `chromium`, `google-chrome` e `firefox` não estão instalados neste ambiente; a validação de fluxo em navegador real/E2E e a homologação da issue `#36` (ainda aberta e sem implementação integrada) permanecem pendentes.

## CSP do shell de produção

Aplicada por `<meta http-equiv="Content-Security-Policy">` injetada no build (`scripts/checks/csp-policy.ts`), antes de qualquer recurso. Permite apenas a própria origem, o script do Google Identity Services, `sheets.googleapis.com`, `oauth2.googleapis.com` e o frame/estilo do GIS. Exceção documentada: `style-src 'unsafe-inline'` porque React/Recharts usam atributos `style`; scripts não permitem `unsafe-inline` nem `unsafe-eval`. Limites: `<meta>` não suporta `frame-ancestors` nem report-only e não isola projetos servidos na mesma origem. Fonte: <https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid>. Validação em navegador com E2E pendente.
