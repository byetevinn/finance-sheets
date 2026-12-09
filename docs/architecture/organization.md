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
- Reorganizações físicas de arquivos existentes em PR próprio, usando `git mv`, sem misturar alterações de lógica. Não interromper as features em curso para uma migração estrutural desnecessária. Aplicar o padrão imediatamente aos novos arquivos e corrigir desvios nos PRs pertinentes ou em manutenção isolada.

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
