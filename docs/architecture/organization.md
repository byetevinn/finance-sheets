# Organização do repositório e dos agentes

Padrão derivado da organização de engenharia do Engineering Analytics, adaptado ao Finance Sheets. Manter a aplicação única atual; não migrar para monorepo nem criar pacotes artificiais no MVP.

## Estrutura

```text
src/
  app/                     # composição, navegação, providers
  features/
    dashboard/
    receivables/
    payables/
    events/
    settings/
  domain/                  # regras, tipos e cálculos puros por domínio
  data/                    # contratos e adaptadores de leitura
  auth/                    # OAuth e sessão
  shared/                  # UI, i18n e utilidades realmente reutilizadas
  styles/                  # tokens e estilos globais
tests/
  integration/
  e2e/
  fixtures/
  helpers/
scripts/
  backup/
  checks/
  lib/
  tests/
docs/
  architecture/
  data/
  decisions/
  design/
  governance/
  guides/
  quality/
  security/
.agents/skills/
.github/
```

- Frontend feature-first: cada feature concentra componentes, hooks, lib, tipos e testes que lhe pertencem. Criar subpastas somente quando houver conteúdo e necessidade. Expor entradas públicas claras, evitar importações de internals de outra feature e ciclos. Shared apenas quando houver reutilização efetiva.
- Domain-first: regras de dinheiro, recebíveis, contas a pagar, eventos, rateios e acertos ficam no domínio correspondente, não duplicadas em views, hooks ou adaptadores. Domínio independente de React, navegador e Google; adaptadores implementam contratos explícitos.
- Testes unitários e de componentes em `tests/` dentro da feature ou domínio pertinente. Testes transversais em `tests/integration/`, E2E em `tests/e2e/`, fixtures e helpers compartilhados apenas quando necessários. Não espelhar toda a árvore de produção em uma árvore global de testes. Testes não entram no bundle; typecheck inclui testes. Fixtures de demonstração explicitamente sintéticas e isoladas dos helpers de teste.
- Limites de 300 linhas por arquivo de implementação e 400 por teste; exceções geradas ou de formatos não modulares justificadas. Sem níveis vazios, abstrações supérfluas, dependências desnecessárias ou duplicações. Documentação organizada por tema e nomes minúsculos, preservando os links existentes; manter `docs/roadmap.md` e `docs/contrato-mvp.md` como caminhos estáveis.
- Reorganizações físicas de arquivos existentes em PR próprio, usando `git mv`, sem misturar alterações de lógica (a normalização de v2.4.1, #150, seguiu essa regra e fica registrada no PR). Não interromper as features em curso para uma migração estrutural desnecessária. Aplicar o padrão imediatamente aos novos arquivos e corrigir desvios nos PRs pertinentes ou em manutenção isolada.

## Convenções de nomenclatura (fonte única; #150)

Regra curta em `AGENTS.md`; o detalhe e as exceções vivem aqui e são verificados por `pnpm check:naming`.

| Item                                                                                          | Convenção                                                                                                       |
| --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Pastas, módulos TS, hooks (`use-*.ts`), testes, scripts, CSS, assets, docs                    | `kebab-case` ou minúsculas de uma palavra                                                                       |
| Componente React dedicado                                                                     | `PascalCase.tsx`; deve exportar ao menos um componente (hooks/utilitários nunca usam PascalCase)                |
| Módulo de contexto/provider                                                                   | `kebab-case.tsx` terminando em `-context`                                                                       |
| Testes                                                                                        | `nome.test.ts[x]` / `nome.spec.ts`, sempre dentro de uma pasta `tests/`                                         |
| Sufixos previstos                                                                             | `.test`, `.spec`, `.d`, `.config`; i18n `messages[.dominio].<en\|pt-br>.ts` (`messages.ts` é o registro)        |
| Variáveis, funções, parâmetros                                                                | `camelCase` (hooks `use*`); `PascalCase` para componentes; `UPPER_SNAKE_CASE` para constantes globais reais/env |
| Tipos, interfaces, classes, componentes                                                       | `PascalCase`                                                                                                    |
| Propriedades, campos de schema, chaves de tradução/armazenamento, APIs do navegador, formatos | preservados como o contrato externo exige (não verificados por lint)                                            |
| Booleanos                                                                                     | nomes semânticos (`isOpen`, `hasError`, `settled`); sem prefixo artificial                                      |

- **Raiz do repositório:** segue a mesma convenção (kebab-case com sufixos, ex.: `vite.config.ts`); exceções são só dotfiles e os arquivos padrão (`README.md`, `AGENTS.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `LICENSE`, `SECURITY.md`).
- **Componente dedicado (`PascalCase.tsx`)** precisa _declarar_ e exportar (valor, não tipo) uma função, classe ou wrapper (`memo`, `forwardRef`, `lazy`) que renderiza JSX, `createElement` ou `null`; o nome PascalCase sozinho não basta. Arquivos só de tipos, valores, utilitários, hooks ou reexports (`export { X } from`, `export type { X } from`) usam kebab-case. Um arquivo pode agrupar componentes da mesma responsabilidade.
- **Lint de identificadores** (`eslint.config.js`): em `.ts`, variáveis/funções/parâmetros são `camelCase`, constantes globais de módulo (`const`) podem ser `UPPER_SNAKE_CASE` e PascalCase só vale para tipos/classes; em `.tsx`, PascalCase é aceito para componentes (função/arrow que renderiza JSX ou `null`) e para parâmetros que recebem componentes (`icon: Icon`), mas barrado para valores comuns (literais, objetos, funções sem JSX, parâmetros de tipo primitivo). Sem análise de tipos, esse último critério é estrutural: um componente-valor com nome PascalCase atribuído a uma expressão não funcional (ex.: `const Alias = condition ? A : B`) não é verificável e depende de revisão.
- Subpastas (`lib/`, `copy/`, `tests/`) somente quando justificadas por responsabilidade ou tamanho.
- Colisões que diferem só por maiúsculas/minúsculas são proibidas (Windows/WSL/Linux); renomear apenas a caixa exige `git mv` em duas etapas.
- Identificadores internos são verificados pelo ESLint (`@typescript-eslint/naming-convention`, em `eslint.config.js`).
- **Exceções explícitas** (em `scripts/checks/structure-config.mjs`, cada uma com razão): `.github/` e `.agents/` (nomes exigidos por ferramentas, só colisões são verificadas); arquivos padrão da raiz (`README.md`, `AGENTS.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `LICENSE`, `SECURITY.md`) e dotfiles; `scripts/backup/Code.gs` e `Managed.gs` (Apps Script, nomes do projeto implantado pelo proprietário); `.tsx` kebab-case que não são componente dedicado: `main.tsx` (entrypoint), `flags.tsx`, `icons.tsx` (coleções) e `count-up.tsx` (contexto + funções puras); versões em nomes de docs (`mvp-v1.0.md`).

## Camadas, fronteiras e ciclos

Direção permitida em produção (`src/`), verificada por `pnpm check:imports` com a resolução do próprio TypeScript (`tsconfig.json`, modo Bundler), incluindo `import type`, reexports, side-effect, dinâmicos e `require`:

```text
app  ->  features | shared | domain | data | auth | styles
features -> shared | domain          (outra feature: só por entrada pública)
shared   -> domain
auth, data -> domain
domain   -> (nada)
```

- Entradas públicas entre features (`PUBLIC_ENTRIES` em `scripts/checks/structure-config.mjs`) são as integrações reais: `search` (`search-intent`, `search-index`), `receivables` (`copy/CopySummaryDialog`, `copy/debt-summary-model`, `copy/debt-summary-types`, `copy/due-classification`, `copy/plan-progress`, `lib/receivables-model`; os dois últimos de cópia sustentam o resumo bilateral e o histórico de Pessoas, #129/#149), `payables` (`lib/payables-model`), `events` (`lib/event-model` e `EventOriginLink` para o vínculo obrigação ↔ evento de #91) e `agenda` (`AgendaRow`, `lib/agenda-model`, `lib/agenda-cut`, `lib/agenda-dates`). Não há barrels; novas integrações exigem declarar o arquivo na lista e justificar na revisão.
- Utilitários neutros (mês/período, seções de navegação, carregador do GIS e o fluxo de cópia: diálogo, prévia, barra de cópia, `use-copy-flow` e kit de texto em `shared/copy/`) ficam em `shared/`; regras puras de estado de plano em `domain/plan-state.ts`.
- Todo módulo de produção vive em uma camada conhecida (`app`, `auth`, `data`, `domain`, `features`, `shared`, `styles`); arquivos na raiz de `src/` ou em pastas desconhecidas, e qualquer dependência _para_ eles, falham (`UNLAYERED_ALLOWED` aceita exceção exata justificada; hoje vazia).
- Produção não importa testes, fixtures (`tests/`, `*.test.*`, de qualquer extensão, inclusive JSON) nem `scripts/`; importar de fora de `src/` só por exceção exata em `EXTERNAL_IMPORT_ALLOWLIST` (hoje vazia). Testes podem compor livremente. Todo import relativo deve resolver.
- Especificadores locais são resolvidos e fiscalizados pelo destino real: relativos, absolutos da raiz Vite (`/src/x.ts`, com ou sem extensão), `/@fs/<abs>`, caminhos absolutos do sistema dentro da raiz e sufixos `?raw`/`?url`/`?inline`/`#hash`. Um absoluto que não resolve para arquivo do projeto (inexistente, fora da raiz) falha com diagnóstico; composição legítima (ex.: `app`) continua permitida. Cobertura proporcional: não há promessa sobre plugins ou aliases de runtime fora do `tsconfig`.
- Formas de dependência extraídas: `import`/`export … from` (inclusive `type`), side-effect, `import()`, `require`, `import x = require`, tipos `import("…")`, com literal ou template sem substituições. **Limite declarado:** `import()`/`require`/`import.meta.glob` com especificador computado (variável, template com `${}`) não é analisável; em produção o gate falha e pede literal estático ou exceção exata em `COMPUTED_IMPORT_ALLOWLIST` (hoje vazia). O gate não promete análise completa de runtime.
- **Ciclos de runtime** (inclui reexports e side-effects) entre arquivos ou entre features **falham** o gate. **Ciclos somente de tipos** são listados como informativos e não bloqueiam (hoje: `availability`/`financial-snapshot`, `messages`/`messages.en`, `preferences`/`AppShell`, `agenda-days`/`agenda-model`).
- Limites físicos (`pnpm check:limits`): 300 linhas de implementação, 400 de teste, em `src/`, `scripts/` e `tests/` (`.ts`, `.tsx`, `.mjs`, `.js`, `.css`, `.gs`). Exceções pontuais ficam em `LIMIT_EXCEPTIONS` com razão; atualmente nenhuma.
- `pnpm check:structure` (naming + limits + imports + testes dos verificadores) integra `pnpm run ci`.

## Coordenação e atualização do checkout principal

- O usuário e o orquestrador do chat mantêm as decisões de produto e arquitetura. Codex responde pela engenharia e pela manutenção do checkout principal; Claude, pela interface e features visuais. Responsabilidade operacional não autoriza decisões fora do escopo.
- **Regra vigente de agentes:** Claude é o mantenedor exclusivo do checkout principal e o único que escreve nele; não cria worktree, trabalha uma branch de feature por vez no próprio checkout e, após cada merge e antes de cada tarefa, retorna à `main` limpa com `git fetch --prune origin` e `git pull --ff-only origin main`. O worktree `fs-12` foi removido com segurança; worktrees secundários só existem quando autorizados e necessários. Codex está pausado por limite de cota: não interagir nem apagar sessão, branches ou worktrees. Nunca editar a `main` diretamente; sem reset, force push ou limpeza de alterações de terceiros. As diretrizes abaixo sobre Codex e worktrees de Claude descrevem o modelo anterior.
- Exceção temporária autorizada pelo proprietário em 09/12/2026 para esta rodada: Codex substitui Claude, arquivado após checkpoint, como único escritor no checkout existente, sem worktrees ou agentes adicionais. As atribuições permanentes acima não foram alteradas.
- **Fim da substituição temporária (09/12/2026):** após a renovação de cota, o proprietário autorizou o retorno do Claude como único escritor do checkout principal; a sessão do Codex foi encerrada e não há agente concorrente. O registro acima é histórico e permanece; a regra vigente de agentes volta a valer integralmente.
- O checkout principal deve representar a `main` integrada e atualizada, não uma branch de implementação. Após finalizar com segurança a branch de engenharia em andamento, Codex volta o checkout principal à `main` e usa worktrees isoladas para as próximas features. Preservar worktrees existentes e alterações locais. Claude mantém sua worktree separada.
- Antes de começar uma tarefa, antes de revisar/integrar um PR e imediatamente após cada merge próprio ou detectado do outro agente: executar `git fetch --prune origin`, verificar PRs/commits integrados, atualizar a `main` do checkout principal por fast-forward (`git pull --ff-only origin main`), e atualizar a base da worktree da feature quando necessário sem perder alterações. Conferir estado, branch e commit. Em caso de conflito ou alteração não integrada, preservar o trabalho; nunca resetar, descartar ou fazer force push.
- O Codex verifica também os merges do Claude nos checkpoints de cada etapa; o Claude sincroniza a base de sua feature antes da validação final e do merge. Não executar dois agentes no mesmo checkout de escrita. Evitar polling sem trabalho útil; não instalar automação residente nesta fase.
- Depois de cada merge: confirmar PR integrado, issue/checklist atualizados, branch remota removida automaticamente, executar fetch/prune e limpar apenas a branch/worktree própria que esteja limpa e comprovadamente integrada. Squash exige confirmação do PR integrado, não apenas comparação de ancestrais. Nunca apagar worktree ativa de outro agente.
- Se bloqueio externo impedir uma integração, registrar evidência e avançar entregas independentes da missão. Nenhuma atualização de credenciais, produção, permissões ou custos sem autorização.

## Verificação

A CI deve validar formatação, lint, tipos, testes e build (`pnpm run ci`). Antes de integrar, revisar organização, imports, limites de linhas, dados fictícios e checklist. Reportar a branch, PR, commit e evidências. Não declarar testes ou métricas não executados.
