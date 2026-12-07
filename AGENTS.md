# Engineering rules

- Work feature by feature, one scoped branch per issue; coordinate shared contracts before parallel implementation.
- Read the issue, dependencies and relevant skills before coding. Reuse generic skills only after review of licensing, confidentiality and project-specific references. Never copy private repository content into public commits without approval.
- Prefer modular TypeScript, pure domain rules, typed adapters and accessible reusable UI. Production files <=300 lines, test files <=400 lines; split by responsibility. EditorConfig and Prettier; lowercase documentation filenames (standard root files excepted).
- Local CI is mandatory before PR: format check, lint, typecheck, unit/integration tests and build; E2E for critical flows. No merge with failing checks. PR must link issue, include checklist and evidence, and have maintainer assigned. Delete feature branches after merge. Never claim tests not run.
- Use synthetic fixtures exclusively. No production IDs, names, balances, credentials, personal photos, logs or backups in git, CI, public artifacts, demo, screenshots or issues. Narrow exception approved for the final Pages production build only: public OAuth client ID and configured spreadsheet ID supplied by the owner/orchestrator via deployment variables; these identifiers are public in the browser bundle, not secrets. No real values in source, PRs, agent prompts, test/CI artifacts or logs. No client secrets, tokens or financial data in any published build. Never connect a development agent to live data.
- MVP web is read-only. Use least-privilege Google authorization; private Sheets permissions are the data boundary, not a client-side login screen. No custom MFA promises: Google account 2SV is managed by Google and may reuse an authenticated session. Tokens in memory only; no sensitive service-worker cache or offline data by default.
- Google Sheets is source of truth. Use stable IDs, typed schema, centavo integer arithmetic, explicit unknown dates, receipt competence fallback, nonduplicated aggregates, validation and history. Provisional event balances never enter finalized totals. No automatic netting of unrelated obligations.
- Production changes: confirm exact canonical file ID, never write backups, snapshot before structural edits, preserve history, no hard deletion of financial records, verify after writes. Backups are not immutable against their owner; document the limitation.
- No paid services, new servers, custom MCP or scope expansion without approval. Respect free quotas and stop on unexpected costs. Use issue acceptance criteria and document blockers.

## Idioma e governança

- Issues, PRs, commits, comentários, roadmap, milestones e relatórios em português brasileiro. README e manuais públicos bilíngues; código e identificadores técnicos podem permanecer em inglês.
- Conventional Commits com descrição em português: feat, fix, docs, test, refactor, chore, ci, style, perf, build. Branch curta por feature.
- Usuário e orquestrador definem decisões de produto e arquitetura. Agentes executam tarefas prescritas, sem pesquisa exploratória, sem improvisar regras, sem acessar outros projetos ou dados reais. Verificações técnicas necessárias são permitidas.
- Missão autorizada pode abranger várias issues: continuar sem parar entre marcos. Reportar bloqueios reais e não contornar segurança. Merge somente sob autorização explícita do orquestrador, inclusive autorização condicional de uma missão, com revisão do diff, CI verde e dependências integradas. Squash com mensagem em português. GitHub remove branch remota após merge; atualizar/prune local, limpar apenas branches comprovadamente integradas e nunca apagar worktrees ativos.
- PR com responsável byetevinn, issue vinculada, resumo, checklist e evidências reais. Executar `pnpm run ci` (não `pnpm ci`).

## Critérios de entrega

- Usar `.github/ISSUE_TEMPLATE/feature.md`, `.github/ISSUE_TEMPLATE/bug.md` e `.github/pull_request_template.md` como padrões. Issues: contexto, escopo, fora de escopo, dependências, governança (Fibonacci, responsável, onda, domínio, prioridade), requisitos, critérios de aceite, cenários de teste, entregáveis e Definition of Done.
- PR: objetivo, assignee, issues, alterações, checklist específico, validações, segurança, governança, evidências, limitações e rollback. Marcar apenas o que foi comprovado. Usar Closes #N só se todos os critérios estiverem satisfeitos, Refs #N para entregas parciais. Atualizar o checklist da issue e status após comprovação, manter pendências explícitas.
- Evidências visuais somente com fixtures. Duplicação de produção ≤ 3% quando houver medição configurada; não declarar métrica não medida. Não manipular cobertura, testes ou métricas para passar CI.

## Organização estrutural e sincronização

- Seguir [organização do repositório e dos agentes](docs/architecture/organization.md): frontend feature-first, domínio domain-first, testes unitários próximos da feature/domínio e testes transversais isolados. Shared somente para reutilização efetiva. Não criar monorepo artificial no MVP.
- Vigente: Claude é o mantenedor exclusivo do checkout principal e único agente que escreve nele; não cria worktree, trabalha em uma branch de feature por vez no próprio checkout, volta à `main` limpa e executa `git pull --ff-only origin main` após cada merge e antes de cada tarefa. Antigravity atua somente no worktree `fs-12` já existente. Codex está pausado por limite de cota: não interagir, nem apagar sessão, branches ou worktrees. Nunca editar a `main` diretamente (branch e PR sempre); sem reset, force push ou limpeza de alterações de terceiros.
- Histórico (superado pela regra vigente acima): Codex mantinha o checkout principal e usava worktrees isoladas. Sincronizar via fetch/prune e fast-forward antes de cada tarefa, antes do merge e depois de merges. Preservar alterações locais e worktrees ativas; sem reset destrutivo, force push ou limpeza de branches não integradas.
- Aplicar aos novos arquivos imediatamente; reorganização física de código existente somente em PR separado, sem interromper entregas em andamento.

## Política de testes eficientes

- Reutilizar testes existentes; durante o desenvolvimento, testar pontualmente a alteração. Executar `pnpm run ci` completo uma única vez no HEAD final de cada PR, repetindo somente se falhar ou houver alteração posterior.
- Aguardar a CI remota automática do PR; não disparar outra execução para o mesmo SHA. Sem watch/polling contínuo e sem servidores órfãos.
- Não duplicar testes unitários em E2E. E2E apenas para jornadas críticas: Chromium, 1 worker, sem matriz, até 4 fluxos consolidados, sob demanda na homologação, não a cada commit/PR. Medir e registrar a duração.
- Nunca remover testes válidos nem reduzir proteção para economizar tempo.

## Interação, iconografia e ajuda contextual

- Todo controle interativo habilitado (botões, links, filtros, selects, abas, cards/linhas clicáveis) deve ter cursor pointer quando fizer sentido; campos de texto mantêm cursor de texto, itens estáticos não simulam interação e controles desabilitados têm estado visual e cursor apropriados. Preservar foco visível e navegação por teclado.
- Usar uma biblioteca SVG única, Lucide React, com imports individuais, tamanhos e traços consistentes; ícones semânticos em navegação, ações, métricas, cards, eventos e categorias quando agregarem significado. Não usar emojis como substitutos de ícones de interface. Ícones decorativos aria-hidden; controles apenas com ícone têm nome acessível.
- Seletor de idioma com bandeira SVG local do Brasil e texto PT-BR; inglês com bandeira SVG local dos EUA e texto EN (inglês americano). Identificação por texto, não apenas bandeira; sem CDN ou requisições externas para bandeiras.
- Seletor de tema com SVG Sun, Moon e Monitor para claro, escuro e sistema, respectivamente, estado selecionado explícito, rótulos acessíveis e tooltip. Preservar preferência e contraste em ambos os temas.
- Tooltips reutilizáveis, localizados em PT-BR/EN, para ações com ícone, métricas e conceitos não óbvios. Acionar por hover e foco, oferecer ajuda acessível por toque em mobile, fechar com Escape e ao sair; não ocultar informação essencial exclusivamente em tooltip. Evitar tooltip redundante em textos autoexplicativos. Não depender somente de title nativo.
- Validar ponteiro, teclado, foco, toque, contraste, temas, idiomas e consistência dos ícones em desktop/mobile; evidências com fixtures sintéticas. Regras válidas para todas as features presentes e futuras.

## Ciclo de vida dos PRs e limpeza de pendências

- PR em rascunho apenas enquanto houver implementação ativa ou dependência/critério pendente explicitamente identificado. Antes de abrir outro PR, conferir os próprios PRs abertos, respectivos checks, comentários, conflitos e dependências. Priorizar finalizar e integrar os que estiverem aptos; não acumular entregas prontas.
- Concluída uma entrega, atualizar descrição/checklists e evidências, retirar o modo draft (Ready for review), revisar o diff, corrigir findings, atualizar a base e executar CI final. Se os critérios da entrega, dependências e checks aplicáveis estiverem satisfeitos, fazer squash merge imediatamente sob a autorização condicional da missão, sem esperar nova aprovação rotineira. Não contornar proteções ou checks.
- Uma entrega parcial independente, segura e testada pode ser integrada com `Refs #N`, mantendo a issue aberta e o aceite pendente explícito; não usar `Closes #N` até cumprimento integral. Separar incrementos quando isso reduz bloqueios sem introduzir regressões, dados privados, publicação prematura ou fluxos incompletos expostos como funcionais. PRs empilhados devem ser integrados em ordem e revisados novamente contra a main, evitando duplicação de commits/diffs.
- PR bloqueado deve registrar responsável, motivo concreto, dependência, requisitos restantes e próxima ação; continuar trabalho independente e revisitar ao liberar a dependência. Não fechar/descartar trabalho válido só para reduzir o número de PRs. Ao fim de cada etapa e da missão, reconciliar todos os PRs próprios: integrar aptos, identificar ativos/bloqueados, encerrar apenas duplicados comprovados ou substituídos com vínculo e preservar trabalho não integrado.
- Após merge, confirmar remoção automática da branch remota, atualizar issue/checklist e roadmap, sincronizar main e limpar somente referências/worktrees próprias comprovadamente integradas e inativas. Codex confere a fila do repositório nos checkpoints; Claude confere a fila das features de frontend. Relatório final deve listar PRs restantes e motivo de cada um.
