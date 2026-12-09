# Desenvolvimento local: HMR e indicador de versão / Local development: HMR and version indicator

## Português (Brasil)

Regra permanente (#157). A versão exibida vem de `package.json` no disco, servida pelo módulo virtual `virtual:app-version` (`scripts/dev/app-version-plugin.ts`), fonte única também no build de produção/PWA.

| Alteração                                                | Efeito no `pnpm dev` já em execução                                                                                                                                                                    |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Componente React ou estilo                               | Fast Refresh/HMR; estado preservado.                                                                                                                                                                   |
| `version` em `package.json` ou troca de branch           | O plugin observa o arquivo (watcher nativo, sem polling) e propaga **uma** atualização HMR só se o valor efetivo mudou; o indicador muda sem reload e sem perder a sessão em memória.                  |
| `vite.config.ts`, `scripts/dev/*`, `.env*`, dependências | O Vite reinicia sozinho (configuração/env) ou exige `pnpm install` e reinício manual (dependências). Um reinício recarrega a página e **descarta a sessão em memória** (tokens nunca são persistidos). |

- Canal candidato: `VITE_RELEASE_CHANNEL=candidate` apenas acrescenta o rótulo "(candidata)"; a versão exibida continua sendo a efetiva de `package.json`. Não depende de issue nem simula release. Alterar o canal exige reiniciar o servidor (variável de ambiente do processo).
- Não reiniciar nem usar as portas 5173/4173 do proprietário em testes; usar cópia temporária, porta exclusiva e fixtures sintéticas, sem copiar `.env*`.
- Rodar o binário do Vite direto (`node node_modules/vite/bin/vite.js`) em cópias com `node_modules` simbólico; `pnpm exec` tentaria reinstalar.
- Limites: HMR depende do watcher do sistema de arquivos (em volumes de rede/WSL fora do ext4 pode atrasar); a troca de branch que não altera `package.json` não muda o indicador.

## English

Permanent rule (#157). The displayed version comes from `package.json` on disk through the `virtual:app-version` virtual module (`scripts/dev/app-version-plugin.ts`), also the single source for the production/PWA build.

- React/style edits: Fast Refresh with state preserved.
- `version` edits or branch switches: the native file watcher (no polling) triggers a single HMR update only when the effective value changed; the indicator updates with no reload and keeps the in-memory session.
- `vite.config.ts`, `scripts/dev/*`, `.env*` or dependency changes: Vite restarts itself (config/env) or needs `pnpm install` plus a manual restart (dependencies). A restart reloads the page and drops the in-memory session (tokens are never persisted).
- Candidate channel (`VITE_RELEASE_CHANNEL=candidate`) only adds the "(candidate)" label; the version shown remains the effective one. Changing the channel requires restarting the server.
- Never touch the owner's ports 5173/4173 in tests; use a temporary copy, an exclusive port and synthetic fixtures, without copying `.env*`.
